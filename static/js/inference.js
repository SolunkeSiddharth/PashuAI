// static/js/inference.js
// Public API: loadModel({ signal, onProgress }), predictPhotos(photos, options).

export const breeds = Object.freeze([
  "Gir", "Sahiwal", "Kankrej", "Holstein_Friesian", "Jersey",
]);

const TFJS_VERSION = "4.22.0";
const TFJS_SCRIPT =
  `https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@${TFJS_VERSION}/dist/tf.min.js`;
const ASSETS = new URL("../../model_assets/", import.meta.url);
const MODEL_URL = new URL("tfjs_model/model.json", ASSETS).href;

// Change this identifier whenever the deployed GraphModel is re-exported,
// including exports made from the same Keras checkpoint.
const GRAPH_RELEASE = "v2-stage2-20261204T151950Z_46d2567a-ensure-shape-fix-fp32";
const CACHE_SCHEMA = 1;
const CACHE_TIMEOUT_MS = 8000;
const CACHE_METADATA = "pashuaiGraphCache";

const MAX_FILES = 12;
const MAX_FILE_BYTES = 10 * 1024 ** 2;
const MAX_TOTAL_BYTES = 40 * 1024 ** 2;
const MAX_IMAGE_PIXELS = 32_000_000;
const SIZE = 224;
const STRIP_MAX_PIXELS = 262_144;

let runtimePromise = null;
let modelPromise = null;
let loadingProgress = 0;
const progressListeners = new Set();

export class PredictionError extends Error {
  constructor(code, message = code, cause) {
    super(message, { cause });
    this.name = "PredictionError";
    this.code = code;
    this.status = 0;
  }
}

function check(condition, code, message) {
  if (!condition) throw new PredictionError(code, message);
}

function checkAbort(signal) {
  if (signal?.aborted) {
    throw new DOMException("Prediction cancelled.", "AbortError");
  }
}

function waitWithSignal(promise, signal) {
  if (!signal) return promise;
  checkAbort(signal);

  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException("Prediction cancelled.", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => {
      signal.removeEventListener("abort", abort);
    });
  });
}

function reportProgress(value) {
  if (!Number.isFinite(value)) return;
  loadingProgress = Math.max(loadingProgress, Math.min(1, Math.max(0, value)));
  for (const notify of progressListeners) notify(loadingProgress);
}

function loadRuntime() {
  if (runtimePromise) return runtimePromise;

  runtimePromise = (async () => {
    if (!globalThis.tf) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = TFJS_SCRIPT;
        script.async = true;
        script.crossOrigin = "anonymous";
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(new PredictionError("network_error", "TensorFlow.js could not be loaded."));
        };
        document.head.append(script);
      });
    }

    const tf = globalThis.tf;
    check(tf?.version?.tfjs === TFJS_VERSION, "invalid_response",
      `Expected TensorFlow.js ${TFJS_VERSION}.`);

    if (tf.getBackend() !== "cpu") {
      check(await tf.setBackend("cpu"), "inference_failed",
        "TensorFlow.js CPU backend unavailable.");
    }

    await tf.ready();
    return tf;
  })().catch(error => {
    runtimePromise = null;
    throw error;
  });

  return runtimePromise;
}

async function sha256(bytes) {
  check(globalThis.crypto?.subtle, "secure", "SHA256 requires HTTPS or localhost.");
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

async function readConfig(filename) {
  const response = await fetch(new URL(filename, ASSETS), { cache: "no-cache" });
  check(response.ok, "network_error", `Could not load ${filename}.`);
  const bytes = await response.arrayBuffer();

  try {
    return { value: JSON.parse(new TextDecoder().decode(bytes)), bytes };
  } catch (cause) {
    throw new PredictionError("invalid_response", `Invalid configuration: ${filename}`, cause);
  }
}

function sameArray(a, b) {
  return Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i]);
}

// An IndexedDB open or transaction may stall when browser storage is blocked.
// Late reads return artifacts only; they cannot create a second live GraphModel.
async function withCacheTimeout(operation) {
  let timer;
  try {
    return await Promise.race([
      operation,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Model cache timed out.")), CACHE_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function getCacheURL(checkpointHash) {
  // IndexedDB is shared by all GitHub Pages repositories on the same origin.
  const deployment = encodeURIComponent(new URL(MODEL_URL).pathname);
  return `indexeddb://pashuai-${deployment}-${GRAPH_RELEASE}-${checkpointHash}` +
    `-tfjs${TFJS_VERSION}-cache${CACHE_SCHEMA}`;
}

// Hash binary weights directly, without converting them to text. TFJS HTTP
// and IndexedDB handlers can represent the same weights with different chunks.
async function artifactIntegrity(artifacts) {
  const { modelTopology, weightSpecs, weightData, signature } = artifacts;
  check(modelTopology && Array.isArray(weightSpecs) && weightSpecs.length > 0,
    "invalid_response", "Incomplete GraphModel artifacts.");

  let bytes = weightData;
  if (Array.isArray(bytes)) {
    bytes = bytes.length === 1 ? bytes[0] : await new Blob(bytes).arrayBuffer();
  }
  check(bytes instanceof ArrayBuffer && bytes.byteLength > 0,
    "invalid_response", "Missing GraphModel weights.");

  const descriptor = JSON.stringify([modelTopology, weightSpecs, signature ?? null]);
  return {
    graph: await sha256(new TextEncoder().encode(descriptor)),
    weights: await sha256(bytes),
  };
}

async function buildGraph(tf, artifacts) {
  const model = await tf.loadGraphModel(tf.io.fromMemory(artifacts));
  try {
    const input = model.inputs[0];
    const output = model.outputs[0];
    const nodeName = tensor => tensor?.name?.replace(/:0$/, "");

    check(
      model.inputs.length === 1 && nodeName(input) === "images" &&
      input.dtype === "float32" && sameArray(input.shape?.slice(1), [SIZE, SIZE, 3]) &&
      model.outputs.length === 1 && nodeName(output) === "Identity",
      "invalid_response", "Unexpected GraphModel input or output.",
    );
    return model;
  } catch (error) {
    model.dispose();
    throw error;
  }
}

async function loadDeploymentGraph(tf, checkpointHash) {
  const cacheURL = getCacheURL(checkpointHash);
  let saveHandler;

  try {
    if (globalThis.indexedDB) {
      [saveHandler] = tf.io.getSaveHandlers(cacheURL);
      const [reader] = tf.io.getLoadHandlers(cacheURL);

      if (reader) {
        const cached = await withCacheTimeout(reader.load());
        const stamp = cached.userDefinedMetadata?.[CACHE_METADATA];

        if (stamp?.key === cacheURL) {
          const actual = await artifactIntegrity(cached);
          if (actual.graph === stamp.graph && actual.weights === stamp.weights) {
            return await buildGraph(tf, cached);
          }
        }
      }
    }
  } catch {
    // Missing record, unreadable storage, or invalid cached graph.
    // A successful download can replace this exact version's record.
  }

  const source = tf.io.http(MODEL_URL, {
    requestInit: { cache: "no-cache" },
    onProgress: fraction => reportProgress(fraction * 0.99),
  });
  const artifacts = await source.load();
  const model = await buildGraph(tf, artifacts);

  if (saveHandler) {
    try {
      const integrity = await artifactIntegrity(artifacts);
      // Persist only the downloaded model artifacts and their integrity stamp.
      // Preserve the converter's graph signature and any original metadata.
      await withCacheTimeout(saveHandler.save({
        ...artifacts,
        userDefinedMetadata: {
          ...artifacts.userDefinedMetadata,
          [CACHE_METADATA]: { key: cacheURL, ...integrity },
        },
      }));
    } catch {
      // Quota or storage restrictions do not invalidate the in-memory model.
    }
  }

  return model;
}

async function initialize() {
  const tf = await loadRuntime();
  const [classes, preprocessing, calibration, uncertainty] = await Promise.all([
    readConfig("class_names.json"),
    readConfig("preprocessing.json"),
    readConfig("temperature_scaling.json"),
    readConfig("uncertainty_config.json"),
  ]);

  const prep = preprocessing.value;
  const cal = calibration.value;
  const rule = uncertainty.value;

  check([classes.value, cal.class_names, rule.class_names].every(v => sameArray(v, breeds)),
    "invalid_response", "Model class order mismatch.");

  check(
    sameArray(prep.size, [SIZE, SIZE]) &&
    prep.resampling === "BILINEAR" &&
    sameArray(prep.padding_rgb, [128, 128, 128]) &&
    sameArray(prep.centering, [0.5, 0.5]) &&
    sameArray(prep.pixel_range, [0, 255]) &&
    prep.external_normalization === false,
    "invalid_response", "Unexpected preprocessing configuration.",
  );

  check(
    cal.method === "single_scalar_temperature_scaling" &&
    Number.isFinite(cal.temperature) && cal.temperature > 0 &&
    rule.scope === "single_image" &&
    rule.temperature === cal.temperature &&
    Number.isFinite(rule.threshold) && rule.threshold >= 0 && rule.threshold <= 1 &&
    /^[0-9a-f]{64}$/.test(cal.checkpoint_sha256) &&
    rule.checkpoint_sha256 === cal.checkpoint_sha256 &&
    rule.calibration_sha256 === await sha256(calibration.bytes),
    "invalid_response", "Calibration and uncertainty configuration mismatch.",
  );

  const model = await loadDeploymentGraph(tf, cal.checkpoint_sha256);
  reportProgress(1);
  return { tf, model, temperature: cal.temperature, threshold: rule.threshold };
}

export async function loadModel({ signal, onProgress } = {}) {
  checkAbort(signal);
  const notify = typeof onProgress === "function"
    ? value => { try { onProgress(value); } catch { /* Ignore UI callback errors. */ } }
    : null;

  if (notify) {
    progressListeners.add(notify);
    notify(loadingProgress);
  }

  try {
    if (!modelPromise) {
      modelPromise = initialize().catch(error => {
        modelPromise = null;
        loadingProgress = 0;
        if (error instanceof PredictionError) throw error;
        throw new PredictionError("network_error", "Could not initialize the GraphModel.", error);
      });
    }
    return await waitWithSignal(modelPromise, signal);
  } finally {
    if (notify) progressListeners.delete(notify);
  }
}

function readU24LE(bytes, i) {
  return bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16);
}

function readImageHeader(bytes, index) {
  const fail = message => {
    throw new PredictionError("invalid_image", `Photo ${index}: ${message}`);
  };
  const u8 = i => bytes[i];
  const ascii = (i, n) => String.fromCharCode(...bytes.subarray(i, i + n));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") {
    if (bytes.length < 24) fail("truncated PNG.");
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    let offset = 8;

    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset);
      const kind = ascii(offset + 4, 4);
      if (kind === "acTL") fail("animated PNG is not supported.");
      if (kind === "IDAT" || kind === "IEND") break;
      if (length > bytes.length - offset - 12) break;
      offset += 12 + length;
    }
    return { format: "PNG", width, height };
  }

  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    if (bytes.length < 30) fail("truncated WebP.");
    let offset = 12;
    let width = 0;
    let height = 0;
    let animated = false;

    while (offset + 8 <= bytes.length) {
      const kind = ascii(offset, 4);
      const size = view.getUint32(offset + 4, true);
      if (kind === "ANIM" || kind === "ANMF") animated = true;
      const data = offset + 8;

      if (kind === "VP8X" && size >= 10) {
        if (u8(data) & 0x02) animated = true;
        width = 1 + readU24LE(bytes, data + 4);
        height = 1 + readU24LE(bytes, data + 7);
      } else if (kind === "VP8 " && size >= 10 && !width) {
        width = (u8(data + 6) | (u8(data + 7) << 8)) & 0x3fff;
        height = (u8(data + 8) | (u8(data + 9) << 8)) & 0x3fff;
      } else if (kind === "VP8L" && size >= 5 && !width) {
        width = 1 + u8(data + 1) + ((u8(data + 2) & 0x3f) << 8);
        height = 1 + (u8(data + 2) >> 6) + (u8(data + 3) << 2) +
          ((u8(data + 4) & 0x0f) << 10);
      }

      if (size > bytes.length - data) break;
      offset = data + size + (size & 1);
    }

    if (animated) fail("animated WebP is not supported.");
    if (!width || !height) fail("invalid WebP dimensions.");
    return { format: "WEBP", width, height };
  }

  if (u8(0) === 0xff && u8(1) === 0xd8 && u8(2) === 0xff) {
    let offset = 2;

    while (offset + 4 <= bytes.length) {
      if (u8(offset) !== 0xff) {
        offset++;
        continue;
      }

      const marker = u8(offset + 1);
      offset += 2;
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) break;

      const length = (u8(offset) << 8) | u8(offset + 1);
      if (length < 2 || offset + length > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9,
        0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        if (length < 7) break;
        const height = (u8(offset + 3) << 8) | u8(offset + 4);
        const width = (u8(offset + 5) << 8) | u8(offset + 6);
        return { format: "JPEG", width, height };
      }

      offset += length;
    }

    fail("could not read JPEG dimensions.");
  }

  fail("use a still JPEG, PNG or WebP photo.");
}

async function uniquePhotos(photos, signal) {
  check(Array.isArray(photos) && photos.length > 0, "missing_images", "Choose a photograph.");
  check(photos.length <= MAX_FILES, "upload_limit_exceeded", "Too many photographs.");

  const firstIndex = new Map();
  const unique = [];
  const duplicates = [];
  let totalBytes = 0;

  for (const [offset, record] of photos.entries()) {
    checkAbort(signal);
    const file = record instanceof Blob ? record : record?.file;
    const index = offset + 1;
    check(file instanceof Blob && file.size > 0, "invalid_image", `Invalid photo ${index}.`);

    totalBytes += file.size;
    check(file.size <= MAX_FILE_BYTES && totalBytes <= MAX_TOTAL_BYTES,
      "upload_limit_exceeded", "Photo byte limit exceeded.");

    const bytes = await file.arrayBuffer();
    const header = readImageHeader(new Uint8Array(bytes), index);
    check(header.width > 0 && header.height > 0 &&
      header.width * header.height <= MAX_IMAGE_PIXELS,
      "upload_limit_exceeded", `Photo ${index} exceeds the decoded pixel limit.`);

    const id = await sha256(bytes);
    checkAbort(signal);
    if (firstIndex.has(id)) {
      duplicates.push({ input_index: index, duplicate_of: firstIndex.get(id) });
    } else {
      firstIndex.set(id, index);
      unique.push({ file, index, header });
    }
  }

  return { unique, duplicates };
}

async function decodePhoto(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        image: bitmap, width: bitmap.width, height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement decoding.
    }
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return {
      image, width: image.naturalWidth, height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (cause) {
    URL.revokeObjectURL(url);
    throw new PredictionError("invalid_image", "The photograph could not be decoded.", cause);
  }
}

function roundEven(value) {
  const floor = Math.floor(value);
  return value - floor === 0.5 ? floor + (floor % 2) : Math.round(value);
}

function axisWeights(sourceSize, targetSize) {
  const scale = sourceSize / targetSize;
  const radius = Math.max(1, scale);

  return Array.from({ length: targetSize }, (_, i) => {
    const center = (i + 0.5) * scale - 0.5;
    const start = Math.max(0, Math.floor(center - radius) + 1);
    const end = Math.min(sourceSize - 1, Math.ceil(center + radius) - 1);
    const weights = new Float64Array(end - start + 1);
    let sum = 0;

    for (let j = start; j <= end; j++) {
      const weight = 1 - Math.abs(j - center) / radius;
      weights[j - start] = weight;
      sum += weight;
    }
    for (let k = 0; k < weights.length; k++) weights[k] /= sum;
    return { start, weights };
  });
}

async function preprocess(file, signal) {
  const decoded = await decodePhoto(file);
  let stripCanvas;

  try {
    checkAbort(signal);
    const { width, height } = decoded;
    check(width > 0 && height > 0 && width * height <= MAX_IMAGE_PIXELS,
      "upload_limit_exceeded", "Decoded image exceeds the pixel limit.");

    const longest = Math.max(width, height);
    const targetWidth = Math.max(1, roundEven(SIZE * width / longest));
    const targetHeight = Math.max(1, roundEven(SIZE * height / longest));
    const left = roundEven((SIZE - targetWidth) / 2);
    const top = roundEven((SIZE - targetHeight) / 2);
    const horizontal = axisWeights(width, targetWidth);
    const vertical = axisWeights(height, targetHeight);
    const pixels = new Float32Array(SIZE * SIZE * 3).fill(128);

    stripCanvas = document.createElement("canvas");
    stripCanvas.width = width;
    const stripHeight = Math.max(1, Math.min(64, Math.floor(STRIP_MAX_PIXELS / width)));
    stripCanvas.height = stripHeight;

    const ctx = stripCanvas.getContext("2d", { willReadFrequently: true });
    check(ctx, "inference_failed", "Canvas image decoding is unavailable.");
    ctx.imageSmoothingEnabled = false;

    let strip = null;
    let stripStart = -1;
    const rowCache = new Map();

    function resizedRow(y) {
      if (rowCache.has(y)) return rowCache.get(y);

      if (!strip || y < stripStart || y >= stripStart + strip.height) {
        stripStart = y;
        const rows = Math.min(stripHeight, height - y);
        ctx.clearRect(0, 0, width, stripHeight);
        ctx.drawImage(decoded.image, 0, y, width, rows, 0, 0, width, rows);
        strip = ctx.getImageData(0, 0, width, rows);
      }

      const offset = (y - stripStart) * width * 4;
      const row = new Uint8Array(targetWidth * 3);
      for (let x = 0; x < targetWidth; x++) {
        const { start, weights } = horizontal[x];
        let red = 0, green = 0, blue = 0;

        for (let k = 0; k < weights.length; k++) {
          const pos = offset + (start + k) * 4;
          red += strip.data[pos] * weights[k];
          green += strip.data[pos + 1] * weights[k];
          blue += strip.data[pos + 2] * weights[k];
        }

        row[x * 3] = Math.round(red);
        row[x * 3 + 1] = Math.round(green);
        row[x * 3 + 2] = Math.round(blue);
      }

      rowCache.set(y, row);
      return row;
    }

    for (let y = 0; y < targetHeight; y++) {
      if (y % 16 === 0) {
        await new Promise(resolve => setTimeout(resolve, 0));
        checkAbort(signal);
      }

      const { start, weights } = vertical[y];
      const sums = new Float64Array(targetWidth * 3);
      const nextStart = vertical[y + 1]?.start ?? height;

      for (let k = 0; k < weights.length; k++) {
        const sourceY = start + k;
        const row = resizedRow(sourceY);
        for (let c = 0; c < row.length; c++) sums[c] += row[c] * weights[k];
        if (sourceY < nextStart) rowCache.delete(sourceY);
      }

      const offset = ((top + y) * SIZE + left) * 3;
      for (let c = 0; c < sums.length; c++) pixels[offset + c] = Math.round(sums[c]);
    }

    return pixels;
  } finally {
    decoded.close();
    if (stripCanvas) {
      stripCanvas.width = 0;
      stripCanvas.height = 0;
    }
  }
}

function calibratedProbabilities(logits, temperature) {
  check(logits.length === breeds.length && logits.every(Number.isFinite),
    "invalid_response", "Invalid model logits.");
  const highest = Math.max(...logits);
  const weights = logits.map(value => Math.exp((value - highest) / temperature));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map(value => value / total);
}

function summarize(probabilities) {
  const confidence = Math.max(...probabilities);
  return { breed: breeds[probabilities.indexOf(confidence)], confidence, probabilities };
}

export async function predictPhotos(photos, { signal, onProgress } = {}) {
  try {
    checkAbort(signal);
    const { unique, duplicates } = await uniquePhotos(photos, signal);
    const { tf, model, temperature, threshold } = await loadModel({ signal, onProgress });

    const individual = [];
    const sums = new Array(breeds.length).fill(0);
    const votes = Object.fromEntries(breeds.map(breed => [breed, 0]));
    const lowIndices = [];

    for (const { file, index } of unique) {
      checkAbort(signal);
      const pixels = await preprocess(file, signal);
      await tf.nextFrame();
      checkAbort(signal);

      const logits = tf.tidy(() => {
        const input = tf.tensor4d(pixels, [1, SIZE, SIZE, 3], "float32");
        const output = model.execute({ images: input }, "Identity");
        check(output?.dtype === "float32" && sameArray(output.shape, [1, 5]),
          "invalid_response", "Unexpected model output shape or dtype.");
        return Array.from(output.dataSync());
      });

      const probabilities = calibratedProbabilities(logits, temperature);
      const prediction = summarize(probabilities);
      const low = prediction.confidence < threshold;

      individual.push({ input_index: index, ...prediction, low_confidence: low });
      votes[prediction.breed]++;
      if (low) lowIndices.push(index);
      probabilities.forEach((value, i) => { sums[i] += value; });
    }

    await tf.nextFrame();
    checkAbort(signal);

    const uniqueCount = individual.length;
    const combined = summarize(sums.map(value => value / uniqueCount));
    const agree = votes[combined.breed];
    const warnings = [];

    if (lowIndices.length) {
      warnings.push({ code: "low_single_image_confidence", input_indices: lowIndices });
    }
    if (uniqueCount > 1 && agree !== uniqueCount) {
      warnings.push({ code: "inconsistent_photo_predictions" });
    }

    return {
      class_names: [...breeds],
      uploaded_count: photos.length,
      unique_count: uniqueCount,
      duplicates,
      individual,
      combined,
      agreement: {
        applicable: uniqueCount > 1,
        votes_by_breed: votes,
        matching_combined: agree,
        fraction_matching_combined: uniqueCount > 1 ? agree / uniqueCount : null,
      },
      single_image_uncertainty_threshold: threshold,
      warnings,
    };
  } catch (error) {
    if (error?.name === "AbortError" || error instanceof PredictionError) throw error;
    throw new PredictionError("inference_failed", "On-device prediction failed.", error);
  }
}