import type { SettingsElements } from "./elements.ts";

export function createSettingsEditor(dom: SettingsElements) {
  const panels = new Map<string, HTMLElement>(
    Array.from(dom.dialog.querySelectorAll<HTMLElement>("[data-settings-editor-panel]"))
      .map((panel) => [panel.dataset.settingsEditorPanel!, panel] as const),
  );
  const buttons = Array.from(dom.dialog.querySelectorAll<HTMLButtonElement>("[data-settings-open-editor]"));
  const sources = new Map<string, HTMLElement>(
    Array.from(panels, ([key, panel]) => [key, panel.parentElement!] as const),
  );
  for (const button of buttons) {
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", dom.editorDialog.id);
  }
  let activePanel: HTMLElement | null = null;
  let returnFocus: HTMLElement | null = null;

  function restorePanel() {
    if (!activePanel) return;
    activePanel.hidden = true;
    sources.get(activePanel.dataset.settingsEditorPanel ?? "")?.append(activePanel);
    activePanel = null;
    dom.editorContent.replaceChildren();
    const focusTarget = returnFocus;
    returnFocus = null;
    if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
  }

  function open(key: string, opener: HTMLElement | null = null) {
    const panel = panels.get(key);
    const button = buttons.find((candidate) => candidate.dataset.settingsOpenEditor === key);
    if (!panel || !button) return;
    if (dom.editorDialog.open) dom.editorDialog.close();
    activePanel = panel;
    returnFocus = opener ?? button;
    dom.editorTitle.textContent = button.dataset.settingsEditorTitle ?? button.textContent?.trim() ?? "设置";
    panel.hidden = false;
    dom.editorContent.replaceChildren(panel);
    dom.editorDialog.showModal();
    dom.editorTitle.focus({ preventScroll: true });
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      open(button.dataset.settingsOpenEditor ?? "", button);
    });
  }
  dom.editorCloseButton.addEventListener("click", () => dom.editorDialog.close());
  dom.editorDialog.addEventListener("click", (event) => {
    if (event.target === dom.editorDialog) dom.editorDialog.close();
  });
  dom.editorDialog.addEventListener("close", restorePanel);

  return {
    close(restoreFocus = true) {
      if (!restoreFocus) returnFocus = null;
      if (dom.editorDialog.open) dom.editorDialog.close();
      else restorePanel();
    },
    openForTarget(target: HTMLElement) {
      const panel = target.closest<HTMLElement>("[data-settings-editor-panel]");
      if (panel) open(panel.dataset.settingsEditorPanel ?? "");
    },
  };
}
