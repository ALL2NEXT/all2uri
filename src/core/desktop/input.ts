import { getCurrentWebview, type DragDropEvent } from "@tauri-apps/api/webview";

export { readText } from "@tauri-apps/plugin-clipboard-manager";

export function listenForFileDrops(handle: (event: DragDropEvent) => void): Promise<() => void> {
  return getCurrentWebview().onDragDropEvent(({ payload }) => handle(payload));
}
