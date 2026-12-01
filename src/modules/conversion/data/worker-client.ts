import type { ConversionOptions, ConversionResult, SourceDocument } from "../domain/pipeline.ts";
import type { ConversionWorkerRequest, ConversionWorkerResponse } from "../domain/worker-messages.ts";

export function convertInWorker(
  createWorker: () => Worker,
  sources: SourceDocument[],
  options: ConversionOptions = {},
): Promise<ConversionResult> {
  const worker = createWorker();
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  const signal = options.signal;
  const { signal: _signal, ...serializableOptions } = options;

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      signal?.removeEventListener("abort", cancel);
      worker.terminate();
    };
    const post = (message: ConversionWorkerRequest) => worker.postMessage(message);
    const cancel = () => post({ type: "cancel", id });

    worker.onmessage = (event: MessageEvent<ConversionWorkerResponse>) => {
      if (event.data.id !== id) return;
      cleanup();
      if ("result" in event.data) resolve(event.data.result);
      else reject(new Error(event.data.error || "Conversion worker returned an empty result."));
    };
    worker.onerror = event => {
      cleanup();
      reject(new Error(event.message || "Conversion worker failed."));
    };
    worker.onmessageerror = () => {
      cleanup();
      reject(new Error("Conversion worker response could not be read."));
    };
    try {
      signal?.addEventListener("abort", cancel, { once: true });
      post({ type: "convert", id, sources, options: serializableOptions });
      if (signal?.aborted) cancel();
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
