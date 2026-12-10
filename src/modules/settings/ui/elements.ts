import { getElement } from "../../../shared/ui/element.ts";

export function getSettingsElements() {
  const dialog = getElement<HTMLDialogElement>("app-settings-dialog");
  return {
    dialog,
    editorDialog: getElement<HTMLDialogElement>("settings-editor-dialog"),
    editorTitle: getElement<HTMLHeadingElement>("settings-editor-title"),
    editorContent: getElement<HTMLDivElement>("settings-editor-content"),
    editorCloseButton: getElement<HTMLButtonElement>("settings-editor-close"),
    openButton: getElement<HTMLButtonElement>("settings-button"),
    closeButton: getElement<HTMLButtonElement>("settings-dialog-close"),
    content: getElement("settings-content"),
    search: getElement<HTMLInputElement>("settings-search"),
    searchForm: getElement<HTMLFormElement>("settings-search-form"),
    searchResults: getElement("settings-search-results"),
    searchList: getElement<HTMLUListElement>("settings-search-list"),
    searchStatus: getElement("settings-search-status"),
    categories: Array.from(dialog.querySelectorAll<HTMLButtonElement>("[data-settings-category]")),
    panes: Array.from(dialog.querySelectorAll<HTMLElement>("[data-settings-pane]")),
    tabs: Array.from(dialog.querySelectorAll<HTMLButtonElement>("[data-settings-tab]")),
  };
}

export type SettingsElements = ReturnType<typeof getSettingsElements>;
