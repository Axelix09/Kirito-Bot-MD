// Zyrix Bot © Axelix09 — port para Kirito-Bot-MD
import { EdgeTTS } from '@andresaya/edge-tts';

const DEFAULT_VOICE = 'es-MX-DaliaNeural';
const VOICE_RE = /^[a-z]{2}-[A-Z]{2}-[A-Za-z]{3,}Neural$/;
const MAX_CHARS = 600;
const ATTEMPTS = 2;
const TIMEOUT_MS = 20000;

export const ttsVoiceOf = (value) =>
  (typeof value === 'string' && VOICE_RE.test(value) ? value : DEFAULT_VOICE);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function tts(text, voice = DEFAULT_VOICE) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  if (!clean) throw new Error('El texto es requerido');

  let lastError;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const engine = new EdgeTTS({ timeout: TIMEOUT_MS });
      const result = await engine.generate(clean, voice);
      const audio = Buffer.from(result.audio);
      if (!audio.length) throw new Error('No se pudo generar el audio');
      return audio;
    } catch (err) {
      lastError = err;
      if (attempt < ATTEMPTS) await wait(700);
    }
  }

  throw new Error(`Edge TTS falló: ${lastError?.message || 'sin respuesta'}`);
}
