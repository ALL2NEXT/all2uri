import { createSettingCheckbox } from "./settings-controls.ts";

interface OrderedOption<Value extends string> {
  value: Value;
  title: string;
  description?: string;
}

export function mountOrderedChecklist<Value extends string>(
  list: HTMLElement,
  options: readonly OrderedOption<Value>[],
  initial: readonly Value[],
  onChange: (selected: Value[]) => void,
  minimumMessage?: string,
): void {
  let selected = [...initial];
  let dragging: Value | null = null;
  let dropTarget: HTMLElement | null = null;

  const feedback = document.createElement("p");
  feedback.className = "settings-feedback";
  feedback.setAttribute("role", "status");
  list.after(feedback);

  function clearDrop() {
    dropTarget?.removeAttribute("data-drop");
    dropTarget = null;
  }

  function update(next: Value[], focus?: HTMLElement) {
    selected = next;
    render(focus);
    feedback.textContent = "";
    onChange([...selected]);
  }

  function move(value: Value, to: number, focus?: HTMLElement) {
    const from = selected.indexOf(value);
    if (from < 0 || to < 0 || to >= selected.length || from === to) return;
    const next = [...selected];
    next.splice(from, 1);
    next.splice(to, 0, value);
    update(next, focus);
    feedback.textContent = `已移动到第 ${to + 1} 位`;
  }

  const rows = new Map(options.map(({ value, title, description }) => {
    const row = document.createElement("li");
    const handle = document.createElement("span");
    handle.className = "settings-drag-handle";
    handle.setAttribute("aria-hidden", "true");
    handle.textContent = "⠿";
    handle.addEventListener("dragstart", (event) => {
      if (!handle.draggable || !event.dataTransfer) return;
      dragging = value;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", value);
    });
    handle.addEventListener("dragend", () => {
      dragging = null;
      clearDrop();
    });

    const { label, input } = createSettingCheckbox(title, false);
    input.value = value;
    if (description) label.title = description;
    input.addEventListener("change", () => {
      if (!input.checked && selected.length === 1 && minimumMessage) {
        input.checked = true;
        feedback.textContent = minimumMessage;
        return;
      }
      update(input.checked ? [...selected, value] : selected.filter((item) => item !== value), input);
    });

    const priority = document.createElement("span");
    priority.className = "settings-priority";
    priority.id = `${list.id}-${value}-priority`;
    input.setAttribute("aria-describedby", priority.id);

    const buttons = [-1, 1].map((offset) => {
      const button = document.createElement("button");
      const action = offset < 0 ? "上移" : "下移";
      button.className = "settings-button settings-order-button";
      button.type = "button";
      button.textContent = offset < 0 ? "↑" : "↓";
      button.setAttribute("aria-label", `${action}${title}`);
      button.addEventListener("click", () => move(value, selected.indexOf(value) + offset, button));
      return button;
    });
    const controls = document.createElement("span");
    controls.className = "settings-inline-actions";
    controls.append(priority, ...buttons);
    row.append(handle, label, controls);

    row.addEventListener("dragover", (event) => {
      const index = selected.indexOf(value);
      if (dragging === null || dragging === value || index < 0) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      clearDrop();
      dropTarget = row;
      row.dataset.drop = index < selected.indexOf(dragging) ? "before" : "after";
    });
    row.addEventListener("dragleave", (event) => {
      if (dropTarget === row && !(event.relatedTarget instanceof Node && row.contains(event.relatedTarget))) clearDrop();
    });
    row.addEventListener("drop", (event) => {
      if (dragging === null || selected.indexOf(value) < 0) return;
      event.preventDefault();
      const source = dragging;
      dragging = null;
      clearDrop();
      move(source, selected.indexOf(value));
    });

    return [value, { row, handle, input, priority, buttons }] as const;
  }));

  function render(focus?: HTMLElement) {
    const order = [...selected, ...options.map((option) => option.value).filter((value) => !selected.includes(value))];
    const elements = order.map((value, index) => {
      const { row, handle, input, priority, buttons } = rows.get(value)!;
      input.checked = index < selected.length;
      handle.draggable = input.checked && selected.length > 1;
      priority.textContent = input.checked ? String(index + 1) : "";
      priority.setAttribute("aria-label", input.checked ? `优先级 ${index + 1}` : "未选择");
      buttons[0].disabled = !input.checked || index === 0;
      buttons[1].disabled = !input.checked || index === selected.length - 1;
      return row;
    });
    list.replaceChildren(...elements);
    if (focus?.matches(":disabled")) focus = focus.closest("li")?.querySelector("input") ?? undefined;
    focus?.focus({ preventScroll: true });
  }

  render();
}
