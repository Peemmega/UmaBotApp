// Press ripple for shared buttons. The ripple is drawn in its own overlay on <body>,
// so React-owned button contents are never touched.
const SELECTOR = [
  ".ui-button", ".green-btn", ".white-btn", ".filter-btn", ".game-nav-btn", ".ui-pagination-button",
  ".zone-save-btn", ".profile-image-btn", ".profile-image-upload-btn", ".profile-section-nav button",
].join(", ");

export function installButtonRipple() {
  if (typeof window === "undefined") return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.addEventListener("pointerdown", (event) => {
    if (reduced.matches || event.button !== 0) return;
    const button = event.target.closest?.(SELECTOR);
    if (!button || button.disabled) return;

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const style = getComputedStyle(button);
    const host = document.createElement("span");
    host.className = "ui-ripple";
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border-radius:${style.borderRadius};color:${style.color}`;
    const dot = document.createElement("i");
    dot.style.cssText = `width:${size}px;height:${size}px;left:${event.clientX - rect.left - size / 2}px;top:${event.clientY - rect.top - size / 2}px`;
    host.append(dot);
    document.body.append(host);
    window.setTimeout(() => host.remove(), 650);
  });
}
