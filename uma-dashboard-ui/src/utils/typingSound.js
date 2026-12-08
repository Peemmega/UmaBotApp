import { getAudioSettings } from "./audioSettings";
import textSound from "../assets/training/text_sound.mp3";

const TEXT_SOUND = textSound;

/* One shared element: once a click has unlocked it, later steps can play without another gesture. */
let typingAudio = null;
function getTypingAudio() {
  if (typeof Audio === "undefined") return null;
  if (!typingAudio) {
    typingAudio = new Audio(TEXT_SOUND);
    typingAudio.loop = true;
    typingAudio.preload = "auto";
  }
  return typingAudio;
}

let typingWanted = false;

export function startTypingSound() {
  const { sfxEnabled, sfxVolume } = getAudioSettings();
  const audio = getTypingAudio();
  if (!audio || !sfxEnabled) return;
  typingWanted = true;
  audio.volume = sfxVolume;
  audio.play().catch(() => { /* autoplay blocked until the learner interacts */ });
}

export function stopTypingSound() {
  typingWanted = false;
  if (!typingAudio) return;
  typingAudio.pause();
  typingAudio.currentTime = 0;
}

/* Call from a click handler (for example the start button) so the browser allows later playback.
   If narration has already started by the time the unlock resolves, leave the sound running. */
export function primeTypingSound() {
  const audio = getTypingAudio();
  if (!audio || typingWanted) return;
  audio.volume = 0;
  audio.play().then(() => {
    if (typingWanted) return;
    audio.pause();
    audio.currentTime = 0;
  }).catch(() => { /* ignored: unlock is best effort */ });
}
