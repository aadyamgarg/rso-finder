import type { FeatureExtractionPipeline } from "@huggingface/transformers";

/**
 * A small AI model (all-MiniLM-L6-v2, about 23 MB) that turns sentences into vectors, so texts with
 * similar meaning end up close together. It runs entirely in the browser: no API key, no cost, and
 * the resume never leaves the computer. The browser caches the download after the first use.
 */
export const MODEL_ID = "Xenova/all-MiniLM-L6-v2";

let modelPromise: Promise<FeatureExtractionPipeline> | null = null;

function loadModel(onDownloadProgress: (percent: number) => void): Promise<FeatureExtractionPipeline> {
  modelPromise ??= import("@huggingface/transformers").then(({ pipeline }) =>
    pipeline("feature-extraction", MODEL_ID, {
      dtype: "q8",
      progress_callback: (event) => {
        if (event.status === "progress_total") onDownloadProgress(Math.round(event.progress));
      },
    }),
  );
  // A failed download shouldn't be remembered, so the next try starts over.
  modelPromise.catch(() => (modelPromise = null));
  return modelPromise;
}

/** One vector per text, in the same order. */
export async function embedTexts(
  texts: string[],
  onDownloadProgress: (percent: number) => void,
): Promise<number[][]> {
  const model = await loadModel(onDownloadProgress);
  const output = await model(texts, { pooling: "mean", normalize: true });
  return output.tolist() as number[][];
}
