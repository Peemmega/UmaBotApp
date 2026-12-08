import { getAudioSettings, subscribeAudioSettings } from "./audioSettings";

// Background music for the dashboard. One looping track; browsers block autoplay,
// so playback begins on the first user gesture after the dashboard mounts.
export const MAIN_TRACK = Object.freeze({
  title: "Story Menu",
  src: encodeURI(`${import.meta.env.BASE_URL}music/main_bgm/(Game OST) Uma Musume - Story Menu.mp3`),
});

let audio = null;
let mounted = false;

function ensureAudio() {
  if (audio || typeof Audio === "undefined") return audio;
  audio = new Audio();
  audio.src = MAIN_TRACK.src;
  audio.loop = true;
  audio.preload = "none"; // nothing is downloaded until playback is allowed and wanted
  return audio;
}

function applyVolume() {
  if (audio) audio.volume = getAudioSettings().musicVolume;
}

function tryPlay() {
  const { musicEnabled } = getAudioSettings();
  if (!mounted || !musicEnabled || document.hidden) return Promise.resolve(false);
  const element = ensureAudio();
  if (!element) return Promise.resolve(false);
  applyVolume();
  return element.play().then(() => true, () => false);
}

function sync() {
  applyVolume();
  if (mounted && getAudioSettings().musicEnabled && !document.hidden) {
    if (!audio || audio.paused) tryPlay();
  } else if (audio) {
    audio.pause();
  }
}

// Mount while the dashboard is open. Returns a cleanup that stops the music.
export function mountBackgroundMusic() {
  mounted = true;
  // Changing a setting from the audio control is itself a user gesture, so play() is allowed.
  const unsubscribe = subscribeAudioSettings(sync);

  const onGesture = () => {
    tryPlay().then((started) => {
      if (started) removeGestureListeners();
    });
  };
  const removeGestureListeners = () => {
    window.removeEventListener("pointerdown", onGesture, true);
    window.removeEventListener("keydown", onGesture, true);
  };
  window.addEventListener("pointerdown", onGesture, true);
  window.addEventListener("keydown", onGesture, true);

  const onVisibility = () => sync();
  document.addEventListener("visibilitychange", onVisibility);

  // Works immediately when the browser already allows autoplay for this site.
  tryPlay().then((started) => { if (started) removeGestureListeners(); });

  return () => {
    mounted = false;
    unsubscribe();
    removeGestureListeners();
    document.removeEventListener("visibilitychange", onVisibility);
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio = null;
    }
  };
}
