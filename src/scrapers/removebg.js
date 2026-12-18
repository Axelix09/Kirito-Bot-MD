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

const UA = 'Mozilla/5.0 (Linux; Android 11; Redmi Note 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const TIMEOUT = 120000;

const NOBG_URL = 'https://api.nobg.akshit.io/api/v1/remove-background';
const RMBG_URL = 'https://asd23e-idphoto.hf.space/api/v1/remove-bg';
const RMBG_BASE = 'https://asd23e-idphoto.hf.space';

function esperar(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function conReintento(fn, intentos = 2) {
  let ultimoError;
  for (let i = 0; i < intentos; i++) {
    try {
      return await fn();
    } catch (e) {
      ultimoError = e;
      if (e && e.noReintentar) throw e;
      if (i < intentos - 1) await esperar(1500 * (i + 1));
    }
  }
  throw ultimoError;
}

async function intentarNobg(imageBuffer) {
  const form = new FormData();
  form.append('image', imageBuffer, { filename: 'image.jpg', contentType: 'image/jpeg' });

  const res = await axios.post(NOBG_URL, form, {
    headers: { 'User-Agent': UA, ...form.getHeaders() },
    responseType: 'arraybuffer',
    timeout: TIMEOUT,
    validateStatus: () => true
  });

  if (res.status === 429) {
    const err = new Error('nobg: límite diario alcanzado');
    err.noReintentar = true;
    throw err;
  }
  if (res.status >= 400) {
    const ct = res.headers['content-type'] || '';
    let msg = `HTTP ${res.status}`;
    if (ct.includes('json') && res.data) {
      try {
        const j = JSON.parse(Buffer.from(res.data).toString('utf8'));
        msg = j.error || j.message || msg;
      } catch {}
    }
    const err = new Error(`nobg: ${msg}`);
    if (res.status >= 400 && res.status < 500) err.noReintentar = true;
    throw err;
  }

  const buffer = Buffer.from(res.data);
  if (!buffer.length || buffer.length < 100) {
    const err = new Error('nobg: respuesta vacía');
    err.noReintentar = true;
    throw err;
  }
  return buffer;
}

async function intentarRmbg(imageBuffer) {
  const form = new FormData();
  form.append('image', imageBuffer, { filename: 'image.jpg', contentType: 'image/jpeg' });

  const res = await axios.post(RMBG_URL, form, {
    headers: { 'User-Agent': UA, ...form.getHeaders() },
    timeout: TIMEOUT,
    validateStatus: () => true
  });

  if (res.status >= 400) {
    const err = new Error(`RMBG: HTTP ${res.status}`);
    if (res.status >= 400 && res.status < 500) err.noReintentar = true;
    throw err;
  }

  const data = res.data;
  if (!data?.success) {
    const err = new Error(`RMBG: ${data?.message || 'no devolvió éxito'}`);
    err.noReintentar = true;
    throw err;
  }

  const urlRel = data?.results?.[0]?.url;
  if (!urlRel) {
    const err = new Error('RMBG: no devolvió URL');
    err.noReintentar = true;
    throw err;
  }

  const url = urlRel.startsWith('http')
    ? urlRel
    : RMBG_BASE + (urlRel.startsWith('/') ? urlRel : '/' + urlRel);

  const imgRes = await axios.get(url, {
    headers: { 'User-Agent': UA },
    responseType: 'arraybuffer',
    timeout: 30000,
    validateStatus: () => true
  });

  if (imgRes.status >= 400) throw new Error(`RMBG descarga HTTP ${imgRes.status}`);
  const buffer = Buffer.from(imgRes.data);
  if (!buffer.length || buffer.length < 100) throw new Error('RMBG: imagen vacía');
  return buffer;
}

export async function removebg(imageBuffer) {
  if (!imageBuffer || !Buffer.isBuffer(imageBuffer)) {
    throw new Error('Se requiere un Buffer de imagen válido');
  }
  if (imageBuffer.length < 100) {
    throw new Error('La imagen es demasiado pequeña o está corrupta');
  }

  const errores = [];

  try {
    const buffer = await conReintento(() => intentarNobg(imageBuffer), 2);
    return { buffer, fuente: 'nobg' };
  } catch (e) {
    errores.push(e.message);
  }

  try {
    const buffer = await conReintento(() => intentarRmbg(imageBuffer), 2);
    return { buffer, fuente: 'rmbg' };
  } catch (e) {
    errores.push(e.message);
  }

  throw new Error(`No se pudo quitar el fondo. Intentos: ${errores.join(' | ')}`);
}
