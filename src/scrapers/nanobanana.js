/*
 * © Created by AxelDev09 🔥
 * GitHub: https://github.com/AxelDev09
 * Instagram: @axeldev09
 * Deja los créditos we 🗣️
 *
 * Port a ESM para Kirito-Bot-MD
 */

import axios from 'axios';
import FormData from 'form-data';

const BASE = 'https://nanobanana.aikit.club';
const UA = 'Mozilla/5.0 (Linux; Android 11; Redmi Note 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const TIMEOUT = 120000;

function headersJson() {
  return {
    'User-Agent': UA,
    'Accept': 'application/json',
    'Content-Type': 'application/json'
  };
}

function headersMultipart(form) {
  return {
    'User-Agent': UA,
    'Accept': 'application/json',
    ...form.getHeaders()
  };
}

function manejarError(e, contexto) {
  if (e.response) {
    const msg = e.response.data?.error?.message || e.response.data?.message || e.response.statusText;
    throw new Error(`${contexto}: ${msg || `HTTP ${e.response.status}`}`);
  }
  if (e.code === 'ECONNABORTED' || /timeout/i.test(e.message)) {
    throw new Error(`${contexto}: tiempo de espera agotado`);
  }
  throw new Error(`${contexto}: ${String(e.message).slice(0, 150)}`);
}

export async function nanobananaGenerate(prompt, options = {}) {
  const q = String(prompt || '').trim();
  if (!q) throw new Error('El prompt no puede estar vacío');
  if (q.length > 4096) throw new Error('El prompt es demasiado largo (máx. 4096 caracteres)');

  const n = Math.max(1, Math.min(Number(options.n) || 1, 4));
  const body = {
    prompt: q,
    n,
    response_format: 'b64_json'
  };
  if (options.size) body.size = options.size;
  if (options.aspect_ratio) body.aspect_ratio = options.aspect_ratio;
  if (options.model) body.model = options.model;

  let data;
  try {
    const res = await axios.post(`${BASE}/v1/images/generations`, body, {
      headers: headersJson(),
      timeout: TIMEOUT,
      validateStatus: () => true
    });
    if (res.status >= 400) {
      const msg = res.data?.error?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    data = res.data;
  } catch (e) {
    if (e.response) manejarError(e, 'NanoBanana generar');
    throw e;
  }

  const items = data?.data || [];
  if (!items.length) throw new Error('NanoBanana no devolvió imágenes');

  return items.map((it) => ({
    buffer: it.b64_json ? Buffer.from(it.b64_json, 'base64') : null,
    url: it.url || null,
    revisedPrompt: it.revised_prompt || q
  }));
}

export async function nanobananaEdit(imageBuffer, prompt) {
  if (!imageBuffer || !Buffer.isBuffer(imageBuffer)) {
    throw new Error('Se requiere un Buffer de imagen válido');
  }
  const q = String(prompt || '').trim();
  if (!q) throw new Error('El prompt de edición no puede estar vacío');

  const form = new FormData();
  form.append('image', imageBuffer, { filename: 'image.jpg', contentType: 'image/jpeg' });
  form.append('prompt', q);
  form.append('model', 'nano-banana');
  form.append('response_format', 'b64_json');

  let data;
  try {
    const res = await axios.post(`${BASE}/v1/images/edits`, form, {
      headers: headersMultipart(form),
      timeout: TIMEOUT,
      validateStatus: () => true
    });
    if (res.status >= 400) {
      const msg = res.data?.error?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    data = res.data;
  } catch (e) {
    if (e.response) manejarError(e, 'NanoBanana editar');
    throw e;
  }

  const items = data?.data || [];
  if (!items.length) throw new Error('NanoBanana no devolvió imágenes editadas');

  return items.map((it) => ({
    buffer: it.b64_json ? Buffer.from(it.b64_json, 'base64') : null,
    url: it.url || null,
    revisedPrompt: it.revised_prompt || q
  }));
}

export async function nanobananaUpscale(imageBuffer) {
  if (!imageBuffer || !Buffer.isBuffer(imageBuffer)) {
    throw new Error('Se requiere un Buffer de imagen válido');
  }

  const form = new FormData();
  form.append('image', imageBuffer, { filename: 'image.jpg', contentType: 'image/jpeg' });
  form.append('model', 'imagen-4.0-upscale-preview');
  form.append('response_format', 'url');

  let data;
  try {
    const res = await axios.post(`${BASE}/v1/images/upscale`, form, {
      headers: headersMultipart(form),
      timeout: TIMEOUT,
      validateStatus: () => true
    });
    if (res.status >= 400) {
      const msg = res.data?.error?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    data = res.data;
  } catch (e) {
    if (e.response) manejarError(e, 'NanoBanana upscale');
    throw e;
  }

  const items = data?.data || [];
  if (!items.length) throw new Error('NanoBanana no devolvió imagen escalada');

  return Promise.all(items.map(async (it) => {
    let buffer = null;
    if (it.url) {
      try {
        const dl = await axios.get(it.url, { responseType: 'arraybuffer', timeout: 60000 });
        buffer = Buffer.from(dl.data);
      } catch {}
    }
    return {
      buffer,
      url: it.url || null,
      revisedPrompt: it.revised_prompt || 'Upscaled image'
    };
  }));
}
