import { useEffect } from "react";

/* Publishes the active tab's box as --pill-x / --pill-w on the nav, so CSS can slide a highlight.
   `getNav` returns the nav element; `activeClass` marks the current button. */
export default function useSlidingPill(getNav, activeClass, ready = true) {
  useEffect(() => {
    const nav = ready ? getNav() : null;
    if (!nav) return undefined;
    const move = () => {
      const active = nav.querySelector(`button.${activeClass}`);
      if (!active) return;
      nav.style.setProperty("--pill-x", `${active.offsetLeft}px`);
      nav.style.setProperty("--pill-w", `${active.offsetWidth}px`);
      // classList.add records a mutation even when the class is already set, which would loop
      if (!nav.classList.contains("has-pill")) nav.classList.add("has-pill");
    };
    const classes = new MutationObserver(move);
    const sizes = new ResizeObserver(move);
    classes.observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    sizes.observe(nav);
    move();
    return () => {
      classes.disconnect();
      sizes.disconnect();
    };
  }, [getNav, activeClass, ready]);
}
