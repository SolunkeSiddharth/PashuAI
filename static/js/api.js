// Browser-only inference adapter.
// Images are processed locally by inference.js.

import {
  predictPhotos as runInference,
  loadModel as loadInferenceModel,
  breeds,
  PredictionError,
} from "./inference.js";

export { breeds, PredictionError };

export function loadModel({ signal, onProgress } = {}) {
  return loadInferenceModel({ signal, onProgress });
}

export async function predictPhotos(photos, { signal, onProgress } = {}) {
  const result = await runInference(photos, {
    signal,
    onProgress
  });

  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new PredictionError(
      "invalid_response",
      "Inference returned an invalid prediction response."
    );
  }

  return result;
}