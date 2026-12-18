/*
 * NanoBanana (IA de imágenes) — scraper por AxelDev09
 * GitHub: https://github.com/AxelDev09
 */
import { nanobananaGenerate, nanobananaEdit, nanobananaUpscale } from '../../src/scrapers/nanobanana.js';

async function imagenCitada(m, conn) {
    const quoted = m.quoted ? m.quoted : m;
    const mime = (quoted.msg || quoted).mimetype || '';
    if (!/image/.test(mime)) return null;

    let mediaBuffer;
    if (typeof quoted.download === 'function') {
        mediaBuffer = await quoted.download();
    } else if (typeof conn.downloadMediaMessage === 'function') {
        mediaBuffer = await conn.downloadMediaMessage(quoted);
    }
    return Buffer.isBuffer(mediaBuffer) ? mediaBuffer : null;
}

async function enviarImagenes(conn, m, resultados, caption) {
    const buffers = resultados.map(r => r.buffer).filter(Boolean);
    if (buffers.length > 1) {
        const album = conn.generateWAMessageFromContent(m.chat, {
            albumMessage: { expectedImageCount: buffers.length }
        }, {});
        await conn.relayMessage(m.chat, album.message, { messageId: album.key.id });
        await Promise.all(buffers.map(async (buf, i) => {
            const msg = await conn.generateWAMessage(m.chat, {
                image: buf, ...(i === 0 ? { caption } : {})
            }, { upload: conn.waUploadToServer });
            msg.message.messageContextInfo = { messageAssociation: { associationType: 1, parentMessageKey: album.key } };
            return conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
        }));
    } else if (buffers.length === 1) {
        await conn.sendMessage(m.chat, { image: buffers[0], caption }, { quoted: m });
    } else {
        const url = resultados.find(r => r.url)?.url;
        if (!url) throw new Error('No se recibió ninguna imagen.');
        await conn.sendMessage(m.chat, { image: { url }, caption }, { quoted: m });
    }
}

export const nanobananaModule = {
    category: 'ai',
    commands: {
        nano: {
            name: 'nano',
            alias: ['nanogen', 'nanogenerate'],
            run: async (m, { conn, text }) => {
                const prompt = (text || '').trim();
                if (!prompt) {
                    return conn.sendMessage(m.chat, {
                        text: `[ ✰ ] Escribe tu *prompt* para generar imágenes con NanoBanana.\n\n*Ejemplo:*\n> .nano un gato astronauta en la luna`
                    }, { quoted: m });
                }

                await m.react('⏳');
                try {
                    const resultados = await nanobananaGenerate(prompt, { n: 1 });
                    await enviarImagenes(conn, m, resultados, `> *♛ NanoBanana:* "${resultados[0].revisedPrompt}"\n${global.developer}`);
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return conn.sendMessage(m.chat, { text: `> ⚔ NanoBanana: ${e.message?.slice(0, 120)}` }, { quoted: m });
                }
            }
        },
        nanoedit: {
            name: 'nanoedit',
            alias: ['nedit', 'editnano'],
            run: async (m, { conn, text }) => {
                const prompt = (text || '').trim();
                if (!prompt) {
                    return conn.sendMessage(m.chat, {
                        text: `[ ✰ ] Responde a una *imagen* con tu *prompt* de edición.\n\n*Ejemplo:*\n> .nanoedit ponle lentes de sol`
                    }, { quoted: m });
                }

                await m.react('⏳');
                try {
                    const buffer = await imagenCitada(m, conn);
                    if (!buffer) {
                        await m.react('❌');
                        return conn.sendMessage(m.chat, { text: '> ⚠️ Responde a una *imagen* para editarla.' }, { quoted: m });
                    }

                    const resultados = await nanobananaEdit(buffer, prompt);
                    await enviarImagenes(conn, m, resultados, `> *♛ NanoBanana Edit:* "${resultados[0].revisedPrompt}"\n${global.developer}`);
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return conn.sendMessage(m.chat, { text: `> ⚔ NanoBanana: ${e.message?.slice(0, 120)}` }, { quoted: m });
                }
            }
        },
        nanohd: {
            name: 'nanohd',
            alias: ['nanoupscale', 'hdnano'],
            run: async (m, { conn }) => {
                await m.react('⏳');
                try {
                    const buffer = await imagenCitada(m, conn);
                    if (!buffer) {
                        await m.react('❌');
                        return conn.sendMessage(m.chat, { text: '> ⚠️ Responde a una *imagen* para mejorar su calidad.' }, { quoted: m });
                    }

                    const resultados = await nanobananaUpscale(buffer);
                    await enviarImagenes(conn, m, resultados, `> *♛ NanoBanana Upscale*\n${global.developer}`);
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return conn.sendMessage(m.chat, { text: `> ⚔ NanoBanana: ${e.message?.slice(0, 120)}` }, { quoted: m });
                }
            }
        }
    }
};
