const MENU_ITEM_SELECTOR = '[role="menuitem"]:not(:disabled)';

export function mountDropdownMenu(root: HTMLElement) {
  const triggerElement = root.querySelector<HTMLButtonElement>("[data-menu-trigger]");
  const menuElement = root.querySelector<HTMLElement>("[role=menu]");
  if (!triggerElement || !menuElement) throw new Error("Dropdown menu markup is incomplete");
  const trigger = triggerElement;
  const menu = menuElement;

  let isOpen = false;

  function enabledItems(): HTMLElement[] {
    return Array.from(menu.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR));
  }

  function positionMenu() {
    const anchor = trigger.getBoundingClientRect();
    menu.hidden = false;
    menu.style.visibility = "hidden";
    menu.style.left = "0px";
    menu.style.top = "0px";

    const viewport = window.visualViewport;
    const leftEdge = viewport?.offsetLeft ?? 0;
    const topEdge = viewport?.offsetTop ?? 0;
    const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth);
    const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight);
    const initial = menu.getBoundingClientRect();
    const roomBelow = Math.max(0, bottomEdge - anchor.bottom - 8);
    const roomAbove = Math.max(0, anchor.top - topEdge - 8);
    const placement = initial.height <= roomBelow || roomBelow >= roomAbove
      ? "bottom"
      : "top";
    const availableHeight = placement === "bottom" ? roomBelow : roomAbove;
    menu.style.maxHeight = `${Math.max(80, availableHeight)}px`;
    const size = menu.getBoundingClientRect();
    const width = Math.min(size.width, Math.max(0, rightEdge - leftEdge - 16));
    const left = Math.min(
      Math.max(anchor.left, leftEdge + 8),
      Math.max(leftEdge + 8, rightEdge - width - 8),
    );
    const top = placement === "bottom"
      ? Math.min(anchor.bottom + 4, Math.max(topEdge + 8, bottomEdge - size.height - 8))
      : Math.max(topEdge + 8, anchor.top - size.height - 4);
    menu.style.width = `${width}px`;
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.dataset.placement = placement;
    menu.style.visibility = "";
  }

  function closeMenu(restoreFocus = false) {
    if (!isOpen) return;
    isOpen = false;
    menu.hidden = true;
    menu.style.removeProperty("max-height");
    menu.style.removeProperty("width");
    menu.style.removeProperty("left");
    menu.style.removeProperty("top");
    menu.style.removeProperty("visibility");
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus();
  }

  function openMenu(focusItem?: "first" | "last") {
    if (isOpen || trigger.disabled) return;
    isOpen = true;
    trigger.setAttribute("aria-expanded", "true");
    positionMenu();
    if (focusItem) {
      const items = enabledItems();
      (focusItem === "last" ? items[items.length - 1] : items[0])?.focus();
    }
  }

  function onViewportChange() {
    if (isOpen) positionMenu();
  }

  trigger.addEventListener("click", () => {
    if (isOpen) closeMenu();
    else openMenu();
  });
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openMenu(event.key === "ArrowUp" ? "last" : "first");
    }
  });
  menu.addEventListener("keydown", (event) => {
    const items = enabledItems();
    if (!items.length) return;
    const activeIndex = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      items[(activeIndex + direction + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  });
  menu.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest('[role="menuitem"]'))
      closeMenu(true);
  });
  root.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (next instanceof Node && !root.contains(next)) closeMenu();
  });
  document.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (isOpen && target instanceof Node && !root.contains(target)) closeMenu();
  }, true);
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("scroll", onViewportChange, true);
  window.visualViewport?.addEventListener("resize", onViewportChange);

  return { close: closeMenu };
}
