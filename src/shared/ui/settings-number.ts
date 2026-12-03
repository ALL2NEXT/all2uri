import { normalizeIntegerSetting, type IntegerSetting } from "../model/numeric-setting.ts";
import { createSegmentedControl, type SegmentOption } from "./settings-controls.ts";

interface NumberPresentation {
  unit: string;
  scale?: number;
  precise?: boolean;
  sliderMax?: number;
}

type NumberDisplay = Pick<NumberPresentation, "unit" | "sliderMax">;

export const secondsFromMilliseconds = { unit: "秒", scale: 1_000, precise: true };

export function mountNumberSetting(
  row: HTMLElement,
  rule: IntegerSetting,
  initial: number,
  presentation: NumberPresentation,
  onChange: (value: number) => void,
) {
  const label = row.querySelector("label");
  if (!label) throw new Error(`缺少设置标签 #${row.id}`);
  label.id = `${row.id}-label`;

  const control = document.createElement("div");
  control.className = "settings-number-control";
  const slider = document.createElement("input");
  slider.type = "range";
  slider.className = "settings-slider";
  slider.id = `${row.id}-slider`;
  label.htmlFor = slider.id;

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
  control.append(slider, amount);
  row.append(control);

  const scale = presentation.scale ?? 1;
  let currentRule = rule;
  let currentPresentation: NumberDisplay = presentation;
  let committed = normalizeIntegerSetting(initial, rule);

  function describe(value: number) {
    return `${value / scale}${currentPresentation.unit === "%" ? "" : " "}${currentPresentation.unit}`;
  }

  function showValue(value: number, fromNumber = false) {
    if (numeric) {
      if (!fromNumber) numeric.value = String(value / scale);
    } else {
      readout.textContent = String(value / scale);
    }
    slider.setAttribute("aria-valuetext", describe(value));
  }

  function positionSlider(value: number) {
    // 没有业务上限时，滑块先覆盖常用范围，并随数字输入扩展。
    const maximum = currentRule.max ?? Math.max(currentPresentation.sliderMax ?? value, value);
    slider.max = String(maximum / scale);
    slider.value = String(value / scale);
  }

  function configure(nextRule: IntegerSetting, value: number, options: NumberDisplay) {
    currentRule = nextRule;
    currentPresentation = options;
    committed = normalizeIntegerSetting(value, nextRule);
    slider.min = String(nextRule.min / scale);
    slider.step = String(1 / scale);
    unit.textContent = options.unit;
    if (numeric) {
      numeric.min = slider.min;
      if (nextRule.max === undefined) numeric.removeAttribute("max");
      else numeric.max = String(nextRule.max / scale);
      numeric.step = slider.step;
      numeric.inputMode = scale === 1 ? "numeric" : "decimal";
    }
    positionSlider(committed);
    showValue(committed);
  }

  function commit(value: number) {
    const next = normalizeIntegerSetting(value, { ...currentRule, defaultValue: committed });
    positionSlider(next);
    showValue(next);
    if (next === committed) return;
    committed = next;
    onChange(next);
  }

  // 拖动时只更新读数，提交后再通知业务模块保存。
  slider.addEventListener("input", () => {
    showValue(Math.round(slider.valueAsNumber * scale));
  });
  slider.addEventListener("change", () => commit(slider.valueAsNumber * scale));
  numeric?.addEventListener("input", () => {
    const value = numeric.valueAsNumber * scale;
    if (!Number.isFinite(value)) return;
    const normalized = normalizeIntegerSetting(value, currentRule);
    positionSlider(normalized);
    showValue(normalized, true);
  });
  numeric?.addEventListener("change", () => commit(numeric.valueAsNumber * scale));
  numeric?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) commit(numeric.valueAsNumber * scale);
  });

  configure(rule, committed, presentation);

  return {
    configure,
    setDisabled(disabled: boolean) {
      slider.disabled = disabled;
      if (numeric) numeric.disabled = disabled;
    },
  };
}

interface NumberMode<Mode extends string> extends SegmentOption<Mode> {
  unit: string;
  rule: IntegerSetting;
  sliderMax?: number;
}

export function mountModeNumberSetting<Mode extends string>(
  row: HTMLElement,
  options: Readonly<Record<Mode, NumberMode<Mode>>>,
  initialMode: Mode,
  initialValues: Readonly<Record<Mode, number>>,
  onChange: (mode: Mode, values: Record<Mode, number>) => void,
): void {
  let mode = initialMode;
  let values = { ...initialValues };
  const number = mountNumberSetting(row, options[mode].rule, values[mode], { ...options[mode], precise: true }, (value) => {
    values = { ...values, [mode]: value };
    onChange(mode, values);
  });
  const label = row.querySelector("label")!;
  const buttonGroup = createSegmentedControl(`${row.id}-mode`, Object.values<NumberMode<Mode>>(options), mode, (next) => {
    mode = next;
    number.configure(options[mode].rule, values[mode], options[mode]);
    onChange(mode, values);
  }, { name: `${label.textContent}模式` });
  row.classList.add("settings-row-with-mode");
  label.after(buttonGroup);
}
