import axios from 'axios';
import { socialDownload } from '../../src/scrapers/kirito.js';
import { VIDEO_MAX_BYTES, VIDEO_DOCUMENT_LIMIT_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const VIGENCIA = 10 * 60 * 1000;
const pendientes = new Map();

const clave = (m) => `${m.chat}:${m.sender}`;
const guardar = (m, resultados) => {
    pendientes.set(clave(m), { resultados, hasta: Date.now() + VIGENCIA });
    if (pendientes.size > 500) pendientes.clear();
};
const elegido = (m, n) => {
    const p = pendientes.get(clave(m));
    if (!p || p.hasta < Date.now()) return null;
    return p.resultados[n - 1] || null;
};

async function buscar(query) {
    const { data } = await axios.post('https://www.tikwm.com/api/feed/search', {
        keywords: query, count: 8
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 15000 });
    return (data?.data?.videos || []).map(v => ({
        id: v.video_id,
        url: `https://www.tiktok.com/@${v.author?.unique_id || 'user'}/video/${v.video_id}`,
        title: (v.title || 'Sin descripción').slice(0, 80),
        autor: v.author?.nickname || v.author?.unique_id || 'Anónimo',
        vistas: v.play_count || 0,
        likes: v.digg_count || 0,
        duracion: v.duration || 0
    }));
}

async function descargar(m, conn, url) {
    const items = await socialDownload('tiktok', url);
    const d = items?.[0];
    if (d?.images?.length) {
        const album = conn.generateWAMessageFromContent(m.chat, {
            albumMessage: { expectedImageCount: d.images.length }
        }, {});
        await conn.relayMessage(m.chat, album.message, { messageId: album.key.id });
        await Promise.all(d.images.map(async (img, i) => {
            const msg = await conn.generateWAMessage(m.chat, {
                image: { url: img }, ...(i === 0 ? { caption: global.developer } : {})
            }, { upload: conn.waUploadToServer });
            msg.message.messageContextInfo = { messageAssociation: { associationType: 1, parentMessageKey: album.key } };
            return conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
        }));
        return;
    }
    if (!d?.url) throw new Error('No se encontró video descargable.');
    const { path: filePath, size } = await downloadMediaToFile(d.url, VIDEO_MAX_BYTES);
    const asDocument = size > VIDEO_DOCUMENT_LIMIT_BYTES;
    await conn.sendMessage(m.chat, {
        [asDocument ? 'document' : 'video']: { url: filePath },
        caption: global.developer,
        fileName: 'ttsearch.mp4',
        mimetype: 'video/mp4'
    }, { quoted: m });
    await import('node:fs/promises').then(fsp => fsp.rm(filePath, { force: true }).catch(() => {}));
}

export const ttsearchModule = {
    category: 'descargas',
    commands: {
        ttsearch: {
            name: 'ttsearch',
            alias: ['tiktoksearch', 'ttbusca'],
            run: async (m, { conn, args }) => {
                const input = args.join(' ').trim();
                if (!input) return m.reply(`> ⌕ USO: .ttsearch <búsqueda | número>\n> Ej: .ttsearch gatos graciosos · luego .ttsearch 1`);

                await m.react('⏳');
                try {
                    if (/^\d+$/.test(input)) {
                        const v = elegido(m, Number(input));
                        if (!v) return m.reply(`> ⚠️ No tengo una búsqueda reciente tuya. Buscá primero: .ttsearch <tema>`);
                        await descargar(m, conn, v.url);
                        return await m.react('✅');
                    }

                    const resultados = await buscar(input);
                    if (!resultados.length) return m.reply(`> ⚠️ Sin resultados para *${input}*.`);

                    guardar(m, resultados);
                    const lista = resultados.map((v, i) =>
                        `*${i + 1}.* ${v.title}\n   ⁘ @${v.autor} · ▷ ${v.vistas.toLocaleString()} · ${v.duracion}s`
                    ).join('\n');

                    await m.reply(`🔎 TIKTOK SEARCH — *${input}*\n\n${lista}\n\n> ⌕ Respondé con *.ttsearch <número>* para descargar.`);
                    await m.react('🔎');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ Error en la búsqueda de TikTok.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
