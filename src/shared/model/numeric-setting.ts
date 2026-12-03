export interface IntegerSetting {
  min: number;
  max?: number;
  defaultValue: number;
}

export function normalizeIntegerSetting(value: unknown, rule: IntegerSetting): number {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number)) return rule.defaultValue;
  return Math.min(rule.max ?? Infinity, Math.max(rule.min, Math.round(number)));
}
