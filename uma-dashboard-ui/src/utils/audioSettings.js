// Shared, persisted audio preferences for background music and UI sound effects.
const STORAGE_KEY = "uma-audio-settings";

const DEFAULTS = Object.freeze({
  musicEnabled: true,
  musicVolume: 0.3,
  sfxEnabled: true,
  sfxVolume: 0.25,
});

const clamp01 = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : fallback;
};

function sanitize(raw) {
  return {
    musicEnabled: typeof raw.musicEnabled === "boolean" ? raw.musicEnabled : DEFAULTS.musicEnabled,
    musicVolume: clamp01(raw.musicVolume, DEFAULTS.musicVolume),
    sfxEnabled: typeof raw.sfxEnabled === "boolean" ? raw.sfxEnabled : DEFAULTS.sfxEnabled,
    sfxVolume: clamp01(raw.sfxVolume, DEFAULTS.sfxVolume),
  };
}

function load() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    return sanitize(stored && typeof stored === "object" ? stored : {});
  } catch {
    return { ...DEFAULTS };
  }
}

let state = load();
const listeners = new Set();

export function getAudioSettings() {
  return state;
}

export function updateAudioSettings(patch) {
  state = sanitize({ ...state, ...patch });
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage may be unavailable (private mode); settings still apply for this session */
  }
  listeners.forEach((listener) => listener());
}

export function subscribeAudioSettings(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
