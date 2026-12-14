import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../styles/profileMotion.css";

const PETALS = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 61 + 13) % 100}%`,
  animationDuration: `${6 + (i % 5)}s`,
  animationDelay: `-${(i * 1.3) % 9}s`,
}));

/* Visual-only extras for the surrounding .profile-redesign page: hero petals, the sliding
   section-tab pill, a scroll progress bar and pointer effects on team cards. */
export default function ProfileEffects() {
  const anchor = useRef(null);
  const bar = useRef(null);
  const [heroArt, setHeroArt] = useState(null);

  useEffect(() => {
    const root = anchor.current?.closest(".profile-redesign");
    if (!root) return undefined;
    setHeroArt(root.querySelector(".profile-hero-art"));

    // sliding pill: publish the active tab's box as CSS variables on the nav
    const nav = root.querySelector(".profile-section-nav");
    const movePill = () => {
      const active = nav?.querySelector("button.is-active");
      if (!active) return;
      nav.style.setProperty("--pill-x", `${active.offsetLeft}px`);
      nav.style.setProperty("--pill-w", `${active.offsetWidth}px`);
      // classList.add records a mutation even when the class is already set, which would loop
      if (!nav.classList.contains("has-pill")) nav.classList.add("has-pill");
    };
    const classes = new MutationObserver(movePill);
    const sizes = new ResizeObserver(movePill);
    if (nav) {
      classes.observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
      sizes.observe(nav);
      movePill();
    }

    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const calm = window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)");
    const onMove = (event) => {
      const card = event.target.closest(".trainer-team-member");
      if (calm.matches || !card) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty("--mx", `${x * 100}%`);
      card.style.setProperty("--my", `${y * 100}%`);
      card.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
      card.style.setProperty("--rx", `${(0.5 - y) * 8}deg`);
    };
    const onOut = (event) => {
      const card = event.target.closest(".trainer-team-member");
      if (!card || card.contains(event.relatedTarget)) return;
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerout", onOut);

    return () => {
      classes.disconnect();
      sizes.disconnect();
      window.removeEventListener("scroll", onScroll);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerout", onOut);
    };
  }, []);

  return (
    <>
      <span ref={anchor} hidden />
      {createPortal(<div ref={bar} className="profile-scroll-progress" aria-hidden="true" />, document.body)}
      {heroArt && createPortal(
        <span className="profile-petals" aria-hidden="true">{PETALS.map((style, i) => <i key={i} style={style} />)}</span>,
        heroArt,
      )}
    </>
  );
}
