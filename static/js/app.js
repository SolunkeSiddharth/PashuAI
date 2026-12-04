// static/js/app.js
import { language, setLanguage, t } from "./i18n.js";
import { limits, slots, photos, addFiles, removePhoto, resetPhotos } from "./uploads.js";
import { loadModel, predictPhotos, PredictionError } from "./api.js";
import { displayResults } from "./results.js";

const $ = id => document.getElementById(id);
const cards = $("cards");
const results = $("results");
const identify = $("identify");
const feedback = $("feedback");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const guideDirectory = new URL("../images/guides/", import.meta.url);

let uploading = false;
let modelReady = false;
let activeRequest = null;
let revision = 0;
let result = null;
let resultPhotos = [];
let errors = [];
let lastCount = 0;
let scanCleanup = null;

const messages = {
  privacy: [
    "Your photos are analysed directly on this device and stay in your browser.",
    "आपकी तस्वीरों का विश्लेषण इसी डिवाइस पर होता है और वे आपके ब्राउज़र में ही रहती हैं।",
    "तुमच्या फोटोंचे विश्लेषण याच उपकरणावर होते आणि ते तुमच्या ब्राउझरमध्येच राहतात.",
  ],
  downloadHint: [
    "The model is about 12.1 MB. It may take a little longer to load on a slow connection.",
    "मॉडल लगभग 12.1 MB का है। धीमे इंटरनेट पर इसे लोड होने में थोड़ा अधिक समय लग सकता है।",
    "मॉडेल सुमारे 12.1 MB आहे. इंटरनेटचा वेग कमी असल्यास ते लोड होण्यास थोडा अधिक वेळ लागू शकतो.",
  ],
  loading: ["Loading model…", "मॉडल लोड हो रहा है…", "मॉडेल लोड होत आहे…"],
  preparing: ["Preparing model…", "मॉडल तैयार हो रहा है…", "मॉडेल तयार होत आहे…"],
  analysing: [
    "Analysing photos…",
    "तस्वीरों का विश्लेषण हो रहा है…",
    "फोटोंचे विश्लेषण सुरू आहे…",
  ],
  retryLoad: [
    "The model could not load. Check your connection, then select Identify Breed to retry.",
    "मॉडल लोड नहीं हो सका। इंटरनेट कनेक्शन जाँचें और फिर “नस्ल पहचानें” चुनें।",
    "मॉडेल लोड होऊ शकले नाही. इंटरनेट जोडणी तपासा आणि पुन्हा “जात ओळखा” निवडा.",
  ],
  modelInvalid: [
    "The model or its settings could not be verified. Reload the page and try again.",
    "मॉडल या उसकी सेटिंग्स की पुष्टि नहीं हो सकी। पेज दोबारा लोड करके कोशिश करें।",
    "मॉडेल किंवा त्याच्या सेटिंग्जची पडताळणी झाली नाही. पान पुन्हा लोड करून प्रयत्न करा.",
  ],
  secure: [
    "Open this page using HTTPS or localhost so your browser can verify the photos.",
    "तस्वीरों की जाँच के लिए इस पेज को HTTPS या localhost से खोलें।",
    "फोटो तपासण्यासाठी हे पान HTTPS किंवा localhost वापरून उघडा.",
  ],
  missing_images: [
    "Choose at least one photo.",
    "कम से कम एक तस्वीर चुनें।",
    "किमान एक फोटो निवडा.",
  ],
  invalid_image: [
    "A photo could not be used. Choose a still JPG, PNG or WebP image.",
    "एक तस्वीर इस्तेमाल नहीं हो सकी। JPG, PNG या WebP की स्थिर तस्वीर चुनें।",
    "एक फोटो वापरता आला नाही. JPG, PNG किंवा WebP स्वरूपातील स्थिर फोटो निवडा.",
  ],
  upload_limit_exceeded: [
    "The photo limit was exceeded. Try fewer photos, smaller files or lower-resolution images.",
    "तस्वीरों की सीमा पार हो गई है। कम तस्वीरें, छोटी फ़ाइलें या कम रिज़ॉल्यूशन वाली तस्वीरें चुनें।",
    "फोटोंची मर्यादा ओलांडली आहे. कमी फोटो, लहान फाइल किंवा कमी रिझोल्यूशनचे फोटो निवडा.",
  ],
  invalid_response: [
    "The prediction could not be verified. Please try again.",
    "अनुमान की पुष्टि नहीं हो सकी। फिर कोशिश करें।",
    "अंदाजाची पडताळणी झाली नाही. पुन्हा प्रयत्न करा.",
  ],
  inference_failed: [
    "This device could not finish analysing the photos. Try again with one photo.",
    "इस डिवाइस पर तस्वीरों का विश्लेषण पूरा नहीं हो सका। एक तस्वीर के साथ फिर कोशिश करें।",
    "या उपकरणावर फोटोंचे विश्लेषण पूर्ण होऊ शकले नाही. एका फोटोसह पुन्हा प्रयत्न करा.",
  ],
};

function message(key) {
  return messages[key][{ en: 0, hi: 1, mr: 2 }[language] ?? 0];
}

function errorKey(error, phase) {
  const code = error instanceof PredictionError ? error.code : "";
  if (code === "secure") return "secure";

  if (phase === "loading") {
    return code === "invalid_response" ? "modelInvalid" : "retryLoad";
  }

  return Object.hasOwn(messages, code) ? code : "inference_failed";
}

const paths = {
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  arrow: "M4 12h15m-6-6 6 6-6 6",
};

function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

function animate(node, frames, duration = 200) {
  if (!motion.matches && node?.animate) {
    node.animate(frames, { duration, easing: "ease-out" });
  }
}

function scrollToSection(section, focusTarget = section) {
  focusTarget.focus({ preventScroll: true });
  section.scrollIntoView({
    behavior: motion.matches ? "instant" : "smooth",
    block: "start",
  });
}

function stopScan() {
  scanCleanup?.();
  scanCleanup = null;
}

function startScan() {
  stopScan();
  if (motion.matches || activeRequest?.phase !== "analysis") return;

  const picture = cards.querySelector(".picture:not(.guided)");
  if (!picture?.animate) return;

  const oldPosition = picture.style.position;
  picture.style.position = "relative";

  const line = document.createElement("span");
  line.setAttribute("aria-hidden", "true");
  Object.assign(line.style, {
    position: "absolute",
    insetInline: "0",
    top: "0",
    height: "2px",
    background: "#447853",
    boxShadow: "0 -5px 12px 3px #6a9f7050",
    pointerEvents: "none",
  });
  picture.append(line);

  const animation = line.animate(
    [
      { transform: "translateY(2px)", opacity: 0 },
      { opacity: 0.8, offset: 0.2 },
      { transform: `translateY(${Math.max(2, picture.clientHeight - 4)}px)`, opacity: 0 },
    ],
    { duration: 1400, iterations: Infinity, easing: "ease-in-out" },
  );

  scanCleanup = () => {
    animation.cancel();
    line.remove();
    picture.style.position = oldPosition;
  };
}

function isCurrent(request) {
  return activeRequest === request &&
    request.revision === revision &&
    !request.controller.signal.aborted;
}

function cancelRequest() {
  revision++;
  const previous = activeRequest;
  activeRequest = null;
  previous?.controller.abort();
  stopScan();
}

function focusWorkspace() {
  scrollToSection($("workspace"), $("add"));
}

function clearResult() {
  result = null;
  resultPhotos = [];
  displayResults(results, null, [], focusWorkspace, resetWorkspace);
}

function resetWorkspace() {
  if (uploading) return;
  cancelRequest();
  clearResult();
  resetPhotos();
  errors = [];
  renderCards();
  renderStatus();
  focusWorkspace();
}

function renderLabels() {
  document.documentElement.lang = language;
  document.title = `${t("title")} · PashuAI`;
  $("lang").value = language;

  document.querySelectorAll("[data-t]").forEach(node => {
    const key = node.dataset.t;
    node.textContent = key === "privacy" ? message("privacy") : t(key);
  });
  $("limits").textContent = t("limits", limits);
}

function snapshot() {
  return photos().map(photo => ({
    ...photo,
    id: photo.id,
    file: photo.file,
    url: photo.url,
  }));
}

function samePhoto(a, b) {
  return Boolean(a && b && a.id === b.id && a.file === b.file && a.url === b.url);
}

function sameSelection(before, after) {
  return before.length === after.length &&
    before.every((photo, index) => samePhoto(photo, after[index]));
}

function renderCards(previous = null) {
  stopScan();
  const fragment = document.createDocumentFragment();
  const ordered = photos();

  slots.forEach(({ view, photo }, index) => {
    const title = view ? t(view) : t("photo", { n: ordered.indexOf(photo) + 1 });
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.slot = String(index);

    card.innerHTML = `
      <div class="cardhead">
        <div><h3></h3><small>${t("angle")}</small></div>
        ${photo ? '<button type="button" class="remove" data-action="remove">×</button>' : ""}
      </div>
      <div class="picture ${photo ? "" : "guided"}"><img alt=""></div>
      <div class="cardtools">
        <button type="button" class="choose" data-action="choose">
          ${icon("upload")}${t(photo ? "replace" : "choose")}
        </button>
        <button type="button" data-action="camera">${icon("camera")}${t("camera")}</button>
      </div>`;

    card.querySelector("h3").textContent = title;
    const image = card.querySelector("img");
    image.src = photo ? photo.url : new URL(`${view}.svg`, guideDirectory).href;
    image.alt = photo ? title : "";

    if (photo) {
      card.querySelector(".remove").setAttribute("aria-label", `${t("remove")} · ${title}`);
    }
    fragment.append(card);
  });

  cards.replaceChildren(fragment);

  if (previous) {
    slots.forEach(({ photo }, index) => {
      if (photo && !previous.some(old => samePhoto(old, photo))) {
        animate(cards.children[index].querySelector(".picture"), [
          { opacity: 0.45, transform: "translateY(4px)" },
          { opacity: 1, transform: "translateY(0)" },
        ]);
      }
    });
  }
  if (activeRequest?.phase === "analysis") startScan();
}

function loadingLabel(request) {
  if (request.percent === 100) return message("preparing");
  if (request.percent === null) return message("loading");

  const percent = new Intl.NumberFormat(language, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(request.percent / 100);
  return `${message("loading")} ${percent}`;
}

function renderStatus() {
  const n = photos().length;
  const count = $("count");
  count.textContent = t("count", { n });
  if (n !== lastCount) {
    animate(count, [{ transform: "scale(1.07)" }, { transform: "scale(1)" }], 180);
    lastCount = n;
  }

  $("add").disabled = uploading;
  cards.querySelectorAll("button").forEach(button => { button.disabled = uploading; });
  identify.disabled = uploading || Boolean(activeRequest) || n === 0;
  identify.setAttribute("aria-busy", String(uploading || Boolean(activeRequest)));

  if (activeRequest) {
    const label = activeRequest.phase === "loading"
      ? loadingLabel(activeRequest)
      : message("analysing");

    identify.innerHTML = '<span class="spinner" aria-hidden="true"></span><span></span>';
    identify.lastElementChild.textContent = label;
  } else if (uploading) {
    identify.textContent = t("checking");
  } else {
    identify.innerHTML = `${t("identify")} ${icon("arrow")}`;
  }

  const notices = errors.map(error => {
    const node = document.createElement("p");
    node.className = "notice";
    node.textContent = error.localMessage ? message(error.key) : t(error.key, error.data);
    return node;
  });

  if (activeRequest) {
    const node = document.createElement("p");
    node.textContent = activeRequest.phase === "loading"
      ? message("downloadHint")
      : message("analysing");
    notices.push(node);
  }
  feedback.replaceChildren(...notices);
}

function updateProgress(request, fraction) {
  if (!isCurrent(request) || request.phase !== "loading" || !Number.isFinite(fraction)) return;

  const percent = Math.floor(Math.min(1, Math.max(0, fraction)) * 100);
  if (percent === request.percent) return;
  request.percent = percent;

  // Keep the spinner and live-region message in place between progress updates.
  const label = identify.lastElementChild;
  if (label) label.textContent = loadingLabel(request);
}

async function ingest(files, index) {
  const incoming = Array.from(files || []);
  if (uploading || !incoming.length) return;

  cancelRequest();
  const previous = snapshot();
  uploading = true;
  errors = [];
  renderStatus();

  try {
    const update = await addFiles(incoming, index);
    errors = update.errors;
  } catch {
    errors = [{ key: "invalid", data: { name: incoming[0].name } }];
  } finally {
    uploading = false;
    if (!sameSelection(previous, photos())) {
      clearResult();
      renderCards(previous);
    }
    renderStatus();
  }
}

function picker(index, camera = false) {
  if (uploading) return;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  if (camera) input.setAttribute("capture", "environment");
  else input.multiple = true;
  input.onchange = () => ingest(input.files, index);
  input.click();
}

cards.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button || uploading) return;
  const index = Number(button.closest(".card").dataset.slot);

  if (button.dataset.action !== "remove") {
    picker(index, button.dataset.action === "camera");
    return;
  }

  cancelRequest();
  clearResult();
  removePhoto(index);
  errors = [];
  renderCards();
  renderStatus();

  const nextCard = cards.children[Math.min(index, cards.children.length - 1)];
  nextCard?.querySelector(".choose")?.focus({ preventScroll: true });
  animate(nextCard, [{ opacity: 0.65 }, { opacity: 1 }], 160);
});

cards.addEventListener("dragover", event => {
  event.preventDefault();
  const card = event.target.closest(".card");
  if (!card || uploading) return;
  event.dataTransfer.dropEffect = "copy";
  card.classList.add("over");
});

cards.addEventListener("dragleave", event => {
  const card = event.target.closest(".card");
  if (card && !card.contains(event.relatedTarget)) card.classList.remove("over");
});

cards.addEventListener("drop", event => {
  event.preventDefault();
  const card = event.target.closest(".card");
  if (!card) return;
  card.classList.remove("over");
  ingest(event.dataTransfer.files, Number(card.dataset.slot));
});

window.addEventListener("dragover", event => event.preventDefault());
window.addEventListener("drop", event => event.preventDefault());
$("add").addEventListener("click", () => picker(null));

$("lang").addEventListener("change", event => {
  setLanguage(event.target.value);
  renderLabels();
  renderCards();
  renderStatus();
  displayResults(results, result, resultPhotos, focusWorkspace, resetWorkspace);
  animate($("main"), [{ opacity: 0.85 }, { opacity: 1 }], 140);
});

identify.addEventListener("click", async () => {
  if (uploading || activeRequest) return;
  const submitted = snapshot();
  if (!submitted.length) return;

  const request = {
    controller: new AbortController(),
    revision: ++revision,
    phase: modelReady ? "analysis" : "loading",
    percent: null,
  };
  const { signal } = request.controller;
  activeRequest = request;
  errors = [];
  clearResult();
  renderStatus();

  try {
    if (!modelReady) {
      await loadModel({
        signal,
        onProgress: fraction => updateProgress(request, fraction),
      });
      if (!isCurrent(request)) return;
      modelReady = true;
      request.phase = "analysis";
      renderStatus();
    }

    startScan();
    const answer = await predictPhotos(submitted, { signal });
    if (!isCurrent(request) || !sameSelection(submitted, photos())) return;

    result = answer;
    resultPhotos = submitted;
    displayResults(results, result, resultPhotos, focusWorkspace, resetWorkspace);
    scrollToSection(results);
  } catch (error) {
    if (!isCurrent(request) || error?.name === "AbortError") return;
    clearResult();
    errors = [{ localMessage: true, key: errorKey(error, request.phase) }];
  } finally {
    if (activeRequest === request) {
      activeRequest = null;
      stopScan();
      renderStatus();
    }
  }
});

motion.addEventListener("change", () => {
  if (motion.matches) stopScan();
  else if (activeRequest?.phase === "analysis") startScan();
});

renderLabels();
renderCards();
renderStatus();
animate($("main"), [
  { opacity: 0.75, transform: "translateY(5px)" },
  { opacity: 1, transform: "translateY(0)" },
], 240);