import { getAudioSettings, subscribeAudioSettings } from "./audioSettings";

// Background music for the dashboard. One looping track; browsers block autoplay,
// so playback begins on the first user gesture after the dashboard mounts.
export const MAIN_TRACK = Object.freeze({
  title: "Story Menu",
  src: encodeURI(`${import.meta.env.BASE_URL}music/main_bgm/(Game OST) Uma Musume - Story Menu.mp3`),
});

let audio = null;
let trackUrl = null;
let mounted = false;

function ensureAudio() {
  if (audio || typeof Audio === "undefined") return audio;
  audio = new Audio();
  audio.loop = true;
  return audio;
}

// Download the track once and play it from memory. Streaming it re-requests the
// rest of the file after pauses and tab switches, which is billed every time.
// Nothing is downloaded until music is wanted.
function loadTrack() {
  trackUrl ||= fetch(MAIN_TRACK.src)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.blob();
    })
    .then((blob) => URL.createObjectURL(blob))
    .catch((error) => {
      trackUrl = null; // try again on the next gesture
      throw error;
    });
  return trackUrl;
}

function applyVolume() {
  if (audio) audio.volume = getAudioSettings().musicVolume;
}

function wanted() {
  return mounted && getAudioSettings().musicEnabled && !document.hidden;
}

function tryPlay() {
  if (!wanted()) return Promise.resolve(false);
  const element = ensureAudio();
  if (!element) return Promise.resolve(false);
  return loadTrack().then((url) => {
    // The download takes a while: the player may have muted or left meanwhile.
    if (!wanted()) return false;
    if (!element.src) element.src = url;
    applyVolume();
    return element.play().then(() => true, () => false);
  }, () => false);
}

function sync() {
  applyVolume();
  if (wanted()) {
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
    audio?.pause(); // keep the element and the downloaded track for the next visit
  };
}
