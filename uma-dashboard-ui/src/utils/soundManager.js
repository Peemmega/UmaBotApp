import openSound from "../assets/sounds/click.mp3";
import closeSound from "../assets/sounds/close.mp3";
import clickSound from "../assets/sounds/click.mp3";
import saveSound from "../assets/sounds/click.mp3";
import { getAudioSettings, updateAudioSettings } from "./audioSettings";

const sounds = {
  open: new Audio(openSound),
  close: new Audio(closeSound),
  click: new Audio(clickSound),
  save: new Audio(saveSound),
};

export function playSound(name) {
  const { sfxEnabled, sfxVolume } = getAudioSettings();
  if (!sfxEnabled) return;

  const sound = sounds[name];
  if (!sound) return;

  sound.pause();
  sound.currentTime = 0;
  sound.volume = sfxVolume;
  sound.play().catch(() => {});
}

export function setSoundEnabled(value) {
  updateAudioSettings({ sfxEnabled: Boolean(value) });
}

export function toggleSound() {
  const next = !getAudioSettings().sfxEnabled;
  updateAudioSettings({ sfxEnabled: next });
  return next;
}

export function isSoundEnabled() {
  return getAudioSettings().sfxEnabled;
}

export function setSoundVolume(value) {
  updateAudioSettings({ sfxVolume: value });
}
