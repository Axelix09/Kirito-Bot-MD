import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'database');
const cache = new Map();

function loadList(file) {
  if (cache.has(file)) return cache.get(file);
  let list = [];
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    const raw = Array.isArray(parsed) ? parsed : [];
    list = raw
      .map((entry) => (typeof entry === 'string' ? entry : entry?.url))
      .filter((url) => typeof url === 'string' && /^https?:\/\//i.test(url));
  } catch {}
  cache.set(file, list);
  return list;
}

function pickRandom(list, label) {
  if (!list.length) throw new Error(`No hay contenido disponible para ${label}.`);
  return list[Math.floor(Math.random() * list.length)];
}

export function randomNsfwUrl(name) {
  return pickRandom(loadList(path.join('nsfw', `${name}.json`)), name);
}

export function randomWaifuUrl() {
  return pickRandom(loadList(path.join('anime', 'waifu.json')), 'waifu');
}
