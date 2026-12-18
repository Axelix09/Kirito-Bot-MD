// TTS con Edge (voces de Microsoft) — portado de Zyrix-Bot
import tts from '../../src/scrapers/tts.js';
import { runtimePath } from '../../src/utils/kirito-tmp.js';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const VOCES = {
    mx: 'es-MX-DaliaNeural', ar: 'es-AR-ElenaNeural', es: 'es-ES-ElviraNeural',
    co: 'es-CO-GonzaloNeural', cl: 'es-CL-CatalinaNeural', us: 'es-US-AlonsoNeural',
    pe: 'es-PE-CamilaNeural', ve: 'es-VE-SebastianNeural',
    en: 'en-US-JennyNeural', br: 'pt-BR-FranciscaNeural',
    it: 'it-IT-ElsaNeural', fr: 'fr-FR-DeniseNeural', de: 'de-DE-KatjaNeural',
    jp: 'ja-JP-NanamiNeural', kr: 'ko-KR-SunHiNeural'
};

const menuVoces = () => {
    let menu = `🗣️ *VOCES DISPONIBLES*\n\n`;
    menu += `Uso: \`.tts <texto> | <acento>\`\nEjemplo: \`.tts hola mundo | ar\`\n\n`;
    for (const [k, v] of Object.entries(VOCES)) menu += `[${k}] ${v}\n`;
    menu += `\n> También podés pasar una voz completa de Edge, ej: \`.tts hola | es-AR-TomasNeural\``;
    return menu;
};

export const ttsCommand = {
    category: 'tools',
    commands: {
        tts: {
            name: 'tts',
            alias: ['voz', 'decir'],
            run: async (m, { conn, text }) => {
                let bruto = (text || '').trim();
                if (!bruto && m.quoted) bruto = (m.quoted.text || m.quoted.caption || '').trim();

                if (!bruto) {
                    return conn.sendMessage(m.chat, { text: menuVoces() }, { quoted: m });
                }
                if (bruto.length > 620) {
                    return conn.sendMessage(m.chat, { text: '⚠️ Muy largo, máximo 600 caracteres.' }, { quoted: m });
                }

                const [texto, pedido] = bruto.split('|').map(p => p.trim());
                const clave = (pedido || '').toLowerCase();
                const voz = VOCES[clave] || (/^[a-z]{2}-[A-Z]{2}-\w+Neural$/.test(pedido || '') ? pedido : null);
                if (pedido && !voz) {
                    return conn.sendMessage(m.chat, { text: `⚠️ Acento no disponible. Voces: ${Object.keys(VOCES).join(', ')}.` }, { quoted: m });
                }

                await m.react('⏳');
                const audio = await tts(texto, voz).catch(e => {
                    conn.sendMessage(m.chat, { text: `⚔ No pude generar la voz. ${e.message}`.slice(0, 200) }, { quoted: m });
                    return null;
                });
                if (!audio) return m.react('❌');

                const origen = runtimePath('tts', 'mp3');
                const salida = runtimePath('tts', 'ogg');
                try {
                    await mkdir(origen.slice(0, origen.lastIndexOf('/')), { recursive: true });
                    await writeFile(origen, audio);
                    await execFileAsync('ffmpeg', ['-i', origen, '-c:a', 'libopus', '-b:a', '32k', '-vbr', 'on', '-compression_level', '10', '-application', 'voip', salida], { timeout: 60000 });
                    const buffer = await readFile(salida);
                    await conn.sendMessage(m.chat, { audio: buffer, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m });
                    await m.react('✅');
                } catch {
                    try {
                        await conn.sendMessage(m.chat, { audio, mimetype: 'audio/mpeg', ptt: false }, { quoted: m });
                        await m.react('✅');
                    } catch (e2) {
                        await m.react('❌');
                        conn.sendMessage(m.chat, { text: `⚔ No pude enviar la voz. ${String(e2?.message || '').slice(0, 150)}` }, { quoted: m });
                    }
                } finally {
                    await rm(origen, { force: true }).catch(() => {});
                    await rm(salida, { force: true }).catch(() => {});
                }
            }
        }
    }
};
