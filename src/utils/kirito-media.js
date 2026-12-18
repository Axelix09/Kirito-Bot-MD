import fsp from 'node:fs/promises';

export const AUDIO_MAX_BYTES = 500 * 1048576;
export const VIDEO_MAX_BYTES = 800 * 1048576;
export const VIDEO_DOCUMENT_LIMIT_BYTES = 50 * 1048576;

const IDLE_TIMEOUT = 45000;
const DOWNLOAD_TOTAL_TIMEOUT = 600000;

const mb = (bytes) => `${Math.floor(bytes / 1048576)}MB`;
const UA_DL = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export async function fetchMediaBuffer(url, maxBytes = VIDEO_MAX_BYTES, headers = {}) {
    const ctrl = new AbortController();
    let idleTimer = null;
    const totalTimer = setTimeout(() => ctrl.abort(new Error(`La descarga excedió el tiempo máximo permitido`)), DOWNLOAD_TOTAL_TIMEOUT);
    const armIdle = (msg) => {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => ctrl.abort(new Error(msg)), IDLE_TIMEOUT);
    };
    const clearTimers = () => {
        clearTimeout(totalTimer);
        clearTimeout(idleTimer);
    };
    let res;
    try {
        res = await fetch(url, { headers, signal: ctrl.signal });
    } catch (e) {
        clearTimers();
        throw e?.name === 'AbortError' ? new Error(e.reason?.message || 'Descarga abortada por timeout') : e;
    }
    if (!res.ok) {
        clearTimers();
        throw new Error(`HTTP ${res.status}`);
    }
    armIdle('El servidor de descarga tardó demasiado en responder');
    try {
        const declared = Number(res.headers.get('content-length') || 0);
        if (declared > maxBytes) throw new Error(`Archivo demasiado grande (máx ${mb(maxBytes)})`);
        const chunks = [];
        let total = 0;
        for await (const chunk of res.body) {
            armIdle('La descarga se estancó (sin datos del servidor)');
            total += chunk.length;
            if (total > maxBytes) throw new Error(`Archivo demasiado grande (máx ${mb(maxBytes)})`);
            chunks.push(chunk);
        }
        return Buffer.concat(chunks, total);
    } catch (e) {
        if (e?.name === 'AbortError') throw new Error(e.reason?.message || 'Descarga abortada por timeout');
        throw e;
    } finally {
        clearTimers();
    }
}

export function isOversizedMedia(buffer, maxBytes) {
    return buffer.length > maxBytes;
}

export function sendVideoAsDocument(buffer) {
    return buffer.length > VIDEO_DOCUMENT_LIMIT_BYTES;
}

export async function cleanupMediaFile(filePath, tempDir) {
    if (filePath) await fsp.unlink(filePath).catch(() => {});
    if (tempDir) await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
}

import fs from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { runtimePath } from './kirito-tmp.js';

export async function downloadMediaToFile(url, maxBytes = VIDEO_MAX_BYTES, headers = {}) {
    const filePath = runtimePath('dl', 'bin');
    const ctrl = new AbortController();
    let idleTimer = null;
    const totalTimer = setTimeout(() => ctrl.abort(new Error('La descarga excedió el tiempo máximo permitido')), DOWNLOAD_TOTAL_TIMEOUT);
    const armIdle = (msg) => {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => ctrl.abort(new Error(msg)), IDLE_TIMEOUT);
    };
    const clearTimers = () => {
        clearTimeout(totalTimer);
        clearTimeout(idleTimer);
    };
    const mb = (bytes) => `${Math.floor(bytes / 1048576)}MB`;
    let res;
    try {
        res = await fetch(url, { headers: { 'User-Agent': UA_DL, 'Accept-Encoding': 'identity', ...headers }, signal: ctrl.signal, redirect: 'follow' });
    } catch (e) {
        clearTimers();
        await fsp.rm(filePath, { force: true }).catch(() => {});
        throw e?.name === 'AbortError' ? new Error(e.reason?.message || 'Descarga abortada por timeout') : e;
    }
    if (!res.ok) {
        clearTimers();
        await fsp.rm(filePath, { force: true }).catch(() => {});
        throw new Error(`HTTP ${res.status}`);
    }
    armIdle('El servidor de descarga tardó demasiado en responder');
    try {
        const declared = Number(res.headers.get('content-length') || 0);
        if (declared > maxBytes) throw new Error(`Archivo demasiado grande (máx ${mb(maxBytes)})`);
        const nodeStream = typeof res.body?.getReader === 'function' ? Readable.fromWeb(res.body) : Readable.from(res.body);
        await pipeline(nodeStream, fs.createWriteStream(filePath));
        const { size } = await fs.promises.stat(filePath);
        if (size > maxBytes) throw new Error(`Archivo demasiado grande (máx ${mb(maxBytes)})`);
        return { path: filePath, size };
    } catch (e) {
        await fsp.rm(filePath, { force: true }).catch(() => {});
        if (e?.name === 'AbortError') throw new Error(e.reason?.message || 'Descarga abortada por timeout');
        throw e;
    } finally {
        clearTimers();
    }
}
