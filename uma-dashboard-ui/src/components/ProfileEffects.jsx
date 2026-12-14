import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSlidingPill from "../hooks/useSlidingPill";
import "../styles/profileMotion.css";

const PETALS = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 61 + 13) % 100}%`,
  animationDuration: `${6 + (i % 5)}s`,
  animationDelay: `-${(i * 1.3) % 9}s`,
}));

/* Visual-only extras for the surrounding .profile-redesign page: hero petals, the sliding
   section-tab pill and a scroll progress bar. */
export default function ProfileEffects() {
  const anchor = useRef(null);
  const bar = useRef(null);
  const [heroArt, setHeroArt] = useState(null);
  const getNav = useCallback(() => anchor.current?.closest(".profile-redesign")?.querySelector(".profile-section-nav"), []);
  useSlidingPill(getNav, "is-active");

  useEffect(() => {
    const root = anchor.current?.closest(".profile-redesign");
    if (!root) return undefined;
    setHeroArt(root.querySelector(".profile-hero-art"));

    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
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
