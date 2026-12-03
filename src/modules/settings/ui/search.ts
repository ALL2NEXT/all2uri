interface SearchEntry {
  category: string;
  title: string;
  path: string;
  target: HTMLElement;
}

function fold(text: string): string {
  return text.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, "");
}

const caption = (element: Element | null | undefined) => element?.textContent?.trim() ?? "";

function labelledBy(element: HTMLElement | null): string {
  const id = element?.getAttribute("aria-labelledby");
  return id ? caption(document.getElementById(id)) : "";
}

export function findSettings(panes: readonly HTMLElement[], query: string): SearchEntry[] {
  const terms = query.trim().split(/\s+/).map(fold);
  const needle = fold(query);
  if (!needle) return [];
  const entries: Array<{ entry: SearchEntry; score: number }> = [];
  for (const pane of panes) {
    const category = pane.dataset.settingsPane;
    if (!category) continue;
    const pageTitle = labelledBy(pane);
    for (const target of pane.querySelectorAll<HTMLElement>("[data-settings-search], .settings-row, .settings-option")) {
      const title = target.hasAttribute("data-settings-search")
        ? target.dataset.settingsSearch || caption(target)
        : caption(target.querySelector(":scope > label, :scope > span"));
      if (!title) continue;
      const panel = target.closest<HTMLElement>('[role="tabpanel"]');
      const group = target.closest<HTMLElement>("[data-settings-group]");
      const groupTitle = labelledBy(group);
      const path = [pageTitle, labelledBy(panel), groupTitle]
        .filter((part) => part && part !== title)
        .join(" / ");
      const name = fold(title);
      const options = Array.from(target.querySelectorAll("select option"), caption).join(" ");
      const searchText = fold(`${path} ${title} ${options}`);
      if (terms.every((term) => searchText.includes(term))) {
        const score = name === needle ? 0 : name.includes(needle) ? 1 : 2;
        entries.push({ entry: { category, title, path, target }, score });
      }
    }
  }
  return entries.sort((left, right) => left.score - right.score).map(({ entry }) => entry);
}

export function visibleSearchTarget(target: HTMLElement, dialog: HTMLDialogElement): HTMLElement {
  let visible = target;
  // 折叠的参数定位到它的控制项，搜索不会改变功能开关。
  let hidden = visible.closest<HTMLElement>("[hidden]");
  while (hidden) {
    const controller = hidden.dataset.settingsController
      ? document.getElementById(hidden.dataset.settingsController)
      : Array.from(dialog.querySelectorAll<HTMLElement>("[aria-controls]"))
          .find((control) => control.getAttribute("aria-controls") === hidden?.id);
    if (!controller || hidden.contains(controller)) break;
    visible = controller.closest<HTMLElement>(".settings-row") ?? controller;
    hidden = visible.closest<HTMLElement>("[hidden]");
  }
  return visible;
}
