import { readText, listenForFileDrops } from "../../core/desktop/input.ts";
import { open } from "../../core/desktop/dialog.ts";
import { invokeNative } from "../../core/ipc/transport.ts";
import { decodeQrFromImage } from "./data/qr-decoder.ts";
import { getImportElements } from "./ui/elements.ts";
import { mountImportController, type ImportOptions } from "./ui/controller.ts";

export function mountImport(options: ImportOptions) {
  return mountImportController({
    ...options, dom: getImportElements(), readText, decodeQrFromImage,
    pickFile: () => open({ multiple: false, directory: false }),
    readFile: path => invokeNative("read_text_file", { path }),
    captureScreens: () => invokeNative("capture_full_screens", undefined),
    listenForDrops: listenForFileDrops,
  });
}
