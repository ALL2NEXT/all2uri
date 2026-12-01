import { getElement } from "../../../shared/ui/element.ts";

export function getSettingsElements() {
  return {
    settingsButton: getElement<HTMLButtonElement>("settings-button"),
    settingsDialog: getElement<HTMLDialogElement>("app-settings-dialog"),
    settingsDialogClose: getElement<HTMLButtonElement>("settings-dialog-close"),
    settingsHome: getElement<HTMLElement>("settings-home"),
    settingsHomeSearch: getElement<HTMLInputElement>("settings-home-search"),
    settingsHomeEmpty: getElement<HTMLParagraphElement>("settings-home-empty"),
    settingsDetail: getElement<HTMLDivElement>("settings-detail"),
    settingsDetailSearch: getElement<HTMLInputElement>("settings-detail-search"),
    settingsBackHome: getElement<HTMLButtonElement>("settings-back-home"),
    settingsContent: getElement<HTMLDivElement>("settings-content"),
    settingsTabs: Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        ".settings-home-card[data-settings-tab]",
      ),
    ),
    settingsPanes: Array.from(
      document.querySelectorAll<HTMLElement>("[data-settings-pane]"),
    ),
    settingsSubnavs: Array.from(
      document.querySelectorAll<HTMLElement>("[data-settings-subnav]"),
    ),
    settingsSubnavButtons: Array.from(
      document.querySelectorAll<HTMLButtonElement>("[data-settings-anchor]"),
    ),
  };
}

export type SettingsElements = ReturnType<typeof getSettingsElements>;
