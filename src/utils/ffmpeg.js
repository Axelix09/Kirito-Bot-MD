/* Runner central de FFmpeg: binario resoluble (FFMPEG_PATH o PATH), cola con
   concurrencia limitada, timeouts y errores con stderr legible. */

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const CONCURRENCIA_MAX = 2;
const TIMEOUT_DEFAULT = 120000;

let _binario = null;
let _disponible = null;

export async function ffmpegBin() {
    if (_binario) return _binario;

    const candidata = process.env.FFMPEG_PATH || '';
    if (candidata && existsSync(candidata)) {
        _binario = candidata;
        return _binario;
    }

    try {
        const mod = await import('ffmpeg-static');
        const ruta = mod.default || mod;
        if (typeof ruta === 'string' && ruta && existsSync(ruta)) {
            _binario = ruta;
            return _binario;
        }
    } catch {}

    _binario = 'ffmpeg';
    return _binario;
}

export async function verificarFFmpeg() {
    if (_disponible !== null) return _disponible;
    try {
        await execFileAsync(await ffmpegBin(), ['-version'], { timeout: 10000 });
        _disponible = true;
    } catch (e) {
        _disponible = false;
        if (e?.code === 'ENOENT') {
            console.error('[FFMPEG] No se encontró ffmpeg en el sistema. Instalalo (apt install ffmpeg) o define FFMPEG_PATH.');
        }
    }
    return _disponible;
}

let activos = 0;
const cola = [];

const tomarTurno = () =>
    new Promise((resolve) => {
        if (activos < CONCURRENCIA_MAX) {
            activos++;
            resolve();
            return;
        }
        cola.push(resolve);
    });

const liberarTurno = () => {
    activos--;
    const siguiente = cola.shift();
    if (siguiente) {
        activos++;
        siguiente();
    }
};

export async function runFfmpeg(args, { timeout = TIMEOUT_DEFAULT } = {}) {
    await tomarTurno();
    try {
        const { stderr } = await execFileAsync(await ffmpegBin(), args, {
            timeout,
            maxBuffer: 1024 * 1024 * 4
        });
        return { stderr: String(stderr || '') };
    } catch (e) {
        if (e?.code === 'ENOENT') {
            throw new Error('FFmpeg no está instalado en el servidor (apt install ffmpeg)');
        }
        if (e?.killed || /timeout/i.test(String(e?.message))) {
            throw new Error(`FFmpeg tardó demasiado (límite ${Math.round(timeout / 1000)}s)`);
        }
        const stderr = String(e?.stderr || '').trim().split('\n').slice(-3).join(' | ');
        throw new Error(stderr ? `FFmpeg: ${stderr}` : `FFmpeg: ${e?.message || 'fallo desconocido'}`);
    } finally {
        liberarTurno();
    }
}
