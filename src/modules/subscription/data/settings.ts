import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import { normalizeSubscriptionSettings, type SubscriptionSettings } from "../domain/preferences.ts";

const SETTINGS_KEY = "all2uri.subscription-settings";

export function loadSubscriptionSettings(): SubscriptionSettings {
  try {
    const stored = readPreference(SETTINGS_KEY);
    return normalizeSubscriptionSettings(stored === null ? null : JSON.parse(stored));
  } catch {
    return normalizeSubscriptionSettings(null);
  }
}

export function saveSubscriptionSettings(settings: SubscriptionSettings): void {
  writePreference(SETTINGS_KEY, JSON.stringify(settings));
}
