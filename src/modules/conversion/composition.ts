import { createConversionSession, type ConversionSessionOptions } from "./application/session.ts";
import { shouldRetryAutomaticUserAgent } from "./application/results.ts";
import { convertInWorker } from "./data/worker-client.ts";
import type { ConversionRunner } from "./domain/pipeline.ts";
import { getConversionElements } from "./ui/elements.ts";

export function createConversionRunner(createWorker: () => Worker) {
  const convert: ConversionRunner = (sources, options) => convertInWorker(createWorker, sources, options);
  return {
    convert,
    async shouldRetryContent(content: string, sourceId: string, signal: AbortSignal): Promise<boolean> {
      const result = await convertInWorker(createWorker, [{ sourceId, sourceName: "User-Agent probe", content }],
        { deduplicate: false, signal });
      return shouldRetryAutomaticUserAgent(result);
    },
  };
}

export function mountConversion(options: Omit<ConversionSessionOptions, "onCancelling">) {
  const dom = getConversionElements();
  const session = createConversionSession({
    ...options,
    onCancelling() {
      dom.convertButton.disabled = true;
      dom.convertLabel.textContent = "正在取消…";
    },
  });
  dom.convertButton.addEventListener("click", () => {
    if (session.isRunning()) session.cancelConversion();
    else void session.startConversion();
  });
  return {
    ...session,
    refreshButton(busy: boolean) {
      dom.convertButton.disabled = false;
      dom.convertButton.classList.toggle("busy", busy);
      dom.convertLabel.textContent = busy ? "取消处理" : "开始转换";
    },
  };
}
