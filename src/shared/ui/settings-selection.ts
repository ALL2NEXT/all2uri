import { createSettingCheckbox } from "./settings-controls.ts";

interface SelectionItem {
  value: string;
  title: string;
  icon?: string;
}

export interface SettingSelectionGroupElement extends HTMLElement {
  setSelection(values: readonly string[], notify?: boolean): void;
}

export function createSettingSelectionGroup(
  id: string,
  title: string,
  items: readonly SelectionItem[],
  initial: readonly string[],
  onChange: (selected: string[]) => string | void,
  headingTag: "h4" | "h5" = "h4",
): SettingSelectionGroupElement {
  let selected = new Set(initial);
  const section = document.createElement("section") as SettingSelectionGroupElement;
  section.id = id;
  section.className = "settings-service-group";
  section.dataset.settingsGroup = "";
  const heading = document.createElement(headingTag);
  heading.id = `${id}-title`;
  heading.dataset.settingsSearch = title;
  heading.textContent = title;
  section.setAttribute("aria-labelledby", heading.id);

  const count = document.createElement("output");
  count.className = "settings-summary";
  const toolbar = document.createElement("div");
  toolbar.className = "settings-service-toolbar";
  const actions = document.createElement("div");
  actions.className = "settings-inline-actions";
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", `${title}选择操作`);
  toolbar.append(heading, count, actions);

  const options = document.createElement("div");
  options.className = "settings-options";
  const feedback = document.createElement("p");
  feedback.className = "settings-feedback";
  feedback.setAttribute("role", "status");
  const choices = items.map(({ value, title, icon }) => {
    const { input, label } = createSettingCheckbox(title, selected.has(value));
    if (icon) {
      const image = document.createElement("img");
      image.className = "settings-service-icon";
      image.src = icon;
      image.alt = "";
      image.setAttribute("aria-hidden", "true");
      label.insertBefore(image, label.lastElementChild);
    }
    input.value = value;
    input.addEventListener("change", () => {
      apply(choices.filter((choice) => choice.input.checked).map((choice) => choice.value));
    });
    options.append(label);
    return { input, value };
  });

  function action(text: string, run: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "settings-button";
    button.textContent = text;
    button.addEventListener("click", run);
    actions.append(button);
    return button;
  }
  const selectAll = action("全选", () => apply(items.map((item) => item.value)));
  const clear = action("取消选择", () => apply([]));
  action("反选", () => apply(items.filter((item) => !selected.has(item.value)).map((item) => item.value)));

  function sync() {
    const focus = document.activeElement;
    for (const { input, value } of choices) input.checked = selected.has(value);
    count.textContent = `已选 ${selected.size}/${items.length}`;
    selectAll.disabled = selected.size === items.length;
    clear.disabled = selected.size === 0;
    if (focus === selectAll && selectAll.disabled) clear.focus({ preventScroll: true });
    if (focus === clear && clear.disabled) selectAll.focus({ preventScroll: true });
  }
  function apply(next: string[]) {
    const message = onChange(next);
    feedback.textContent = message ?? "";
    if (!message) selected = new Set(next);
    sync();
  }
  section.setSelection = (values, notify = true) => {
    const next = [...values];
    if (notify) {
      apply(next);
      return;
    }
    selected = new Set(next);
    feedback.textContent = "";
    sync();
  };
  sync();
  section.append(toolbar, feedback, options);
  return section;
}
