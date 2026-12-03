import { normalizeIntegerSetting, type IntegerSetting } from "../model/numeric-setting.ts";

interface NumberPresentation {
  unit: string;
  sliderMin?: number;
  sliderMax?: number;
  sliderStep?: number;
  scale?: number;
  precise?: boolean;
  inputStep?: number;
  presets?: readonly number[];
}

export const secondsFromMilliseconds = { unit: "秒", scale: 1_000, precise: true, inputStep: 1 };

export function mountNumberSetting(
  row: HTMLElement,
  rule: IntegerSetting,
  initial: number,
  presentation: NumberPresentation,
  onChange: (value: number) => void,
  describeEstimate?: (value: number) => string,
) {
  const label = row.querySelector("label");
  if (!label) throw new Error(`缺少设置标签 #${row.id}`);
  label.id = `${row.id}-label`;

  const control = document.createElement("div");
  control.className = "settings-number-control";
  const track = document.createElement("div");
  track.className = "settings-slider-track";
  const slider = document.createElement("input");
  slider.type = "range";
  slider.className = "settings-slider";
  slider.id = `${row.id}-slider`;
  label.htmlFor = slider.id;
  const limits = document.createElement("div");
  limits.className = "settings-slider-limits";
  limits.setAttribute("aria-hidden", "true");
  const minimumLabel = document.createElement("span");
  const maximumLabel = document.createElement("span");
  limits.append(minimumLabel, maximumLabel);
  track.append(slider, limits);

  const amount = document.createElement("span");
  amount.className = "settings-amount";
  const numeric = presentation.precise ? document.createElement("input") : null;
  const readout = numeric ?? document.createElement("span");
  const unit = document.createElement("span");
  unit.id = `${row.id}-unit`;
  if (numeric) {
    numeric.id = `${row.id}-number`;
    numeric.type = "number";
    numeric.className = "settings-control settings-number";
    numeric.setAttribute("aria-labelledby", `${label.id} ${unit.id}`);
  } else {
    amount.setAttribute("aria-hidden", "true");
  }
  amount.append(readout, unit);
  control.append(track, amount);
  row.append(control);
  const estimate = describeEstimate ? document.createElement("p") : null;
  if (estimate) {
    estimate.id = `${row.id}-estimate`;
    estimate.className = "settings-concurrency-estimate";
    row.classList.add("settings-row-with-estimate");
    row.append(estimate);
    slider.setAttribute("aria-describedby", estimate.id);
  }

  const scale = presentation.scale ?? 1;
  const inputStep = presentation.inputStep ?? 1;
  const sliderStep = presentation.sliderStep ?? inputStep;
  let committed = normalizeIntegerSetting(initial, rule);
  let previewValue = committed;
  let sliderMinimum = rule.min;
  let sliderMaximum = rule.max ?? initial;

  function describe(value: number) {
    return `${value / scale} ${presentation.unit}`;
  }

  function refreshEstimate() {
    if (!estimate || !describeEstimate) return;
    const text = describeEstimate(previewValue);
    if (estimate.textContent !== text) estimate.textContent = text;
  }

  const presetButtons = (presentation.presets ?? []).map((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "settings-button settings-preset-button";
    button.addEventListener("click", () => commit(value));
    return { button, value };
  });
  if (presetButtons.length) {
    const presets = document.createElement("div");
    presets.className = "settings-presets";
    presets.setAttribute("role", "group");
    presets.setAttribute("aria-label", `${label.textContent}快捷预设`);
    const caption = document.createElement("span");
    caption.textContent = "预设";
    presets.append(caption, ...presetButtons.map(({ button }) => button));
    control.append(presets);
  }

  function showValue(value: number, fromNumber = false) {
    if (numeric) {
      if (!fromNumber) numeric.value = String(value / scale);
    } else {
      readout.textContent = String(value / scale);
    }
    slider.setAttribute("aria-valuetext", describe(value));
    for (const preset of presetButtons) preset.button.setAttribute("aria-pressed", String(preset.value === value));
    previewValue = value;
    refreshEstimate();
  }

  function positionSlider(value: number) {
    sliderMinimum = Math.max(rule.min, Math.min(presentation.sliderMin ?? rule.min, value));
    sliderMaximum = Math.min(rule.max ?? Infinity, Math.max(presentation.sliderMax ?? rule.max ?? value, value));
    slider.min = String(sliderMinimum / scale);
    slider.max = String(sliderMaximum / scale);
    slider.value = String(value / scale);
    minimumLabel.textContent = describe(sliderMinimum);
    maximumLabel.textContent = describe(sliderMaximum);
  }

  function commit(value: number) {
    const next = normalizeIntegerSetting(value, { ...rule, defaultValue: committed });
    positionSlider(next);
    showValue(next);
    if (next === committed) return;
    committed = next;
    onChange(next);
  }

  function clampToSlider(value: number) {
    return Math.max(sliderMinimum, Math.min(sliderMaximum, value));
  }

  // 拖动时只更新读数，提交后再通知业务模块保存。
  slider.addEventListener("input", () => {
    const raw = slider.valueAsNumber * scale;
    let value = Math.round(raw);
    if (value > sliderMinimum && value < sliderMaximum) {
      value = clampToSlider(sliderMinimum + Math.round((raw - sliderMinimum) / sliderStep) * sliderStep);
    }
    slider.value = String(value / scale);
    showValue(value);
  });
  slider.addEventListener("change", () => commit(slider.valueAsNumber * scale));
  slider.addEventListener("keydown", (event) => {
    if (slider.step !== "any") return;
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const steps = (Math.round(slider.valueAsNumber * scale) - sliderMinimum) / sliderStep;
    const from = offset > 0 ? Math.floor(steps) : Math.ceil(steps);
    commit(clampToSlider(sliderMinimum + (from + offset) * sliderStep));
  });
  numeric?.addEventListener("input", () => {
    const value = numeric.valueAsNumber * scale;
    if (!Number.isFinite(value)) return;
    const normalized = normalizeIntegerSetting(value, rule);
    positionSlider(normalized);
    showValue(normalized, true);
  });
  numeric?.addEventListener("change", () => commit(numeric.valueAsNumber * scale));
  numeric?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) commit(numeric.valueAsNumber * scale);
  });

  // 步长不同的滑块保留精确位置，只在用户拖动或按键调节时按滑块步长取值。
  slider.step = sliderStep === inputStep ? String(inputStep / scale) : "any";
  unit.textContent = presentation.unit;
  if (numeric) {
    numeric.min = String(rule.min / scale);
    if (rule.max !== undefined) numeric.max = String(rule.max / scale);
    numeric.step = String(inputStep / scale);
    numeric.inputMode = scale === 1 ? "numeric" : "decimal";
  }
  for (const preset of presetButtons) preset.button.textContent = describe(preset.value);
  positionSlider(committed);
  showValue(committed);

  return {
    refreshEstimate,
    setDisabled(disabled: boolean) {
      slider.disabled = disabled;
      if (numeric) numeric.disabled = disabled;
      for (const { button } of presetButtons) button.disabled = disabled;
    },
  };
}
