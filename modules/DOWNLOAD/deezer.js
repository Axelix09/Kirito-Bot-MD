import { deezerSearch, deezerDownload } from '../../src/scrapers/zen/deezer.js';

const VIGENCIA = 10 * 60 * 1000;
const pendientes = new Map();

const clave = (m) => `${m.chat}:${m.sender}`;
const guardar = (m, resultados) => {
    pendientes.set(clave(m), { resultados, hasta: Date.now() + VIGENCIA });
    if (pendientes.size > 500) pendientes.clear();
};
const elegida = (m, n) => {
    const p = pendientes.get(clave(m));
    if (!p || p.hasta < Date.now()) return null;
    return p.resultados[n - 1] || null;
};

const duracion = (s) => {
    if (typeof s === 'string' && s.includes(':')) return s;
    const min = Math.floor((Number(s) || 0) / 60);
    const sec = String((Number(s) || 0) % 60).padStart(2, '0');
    return `${min}:${sec}`;
};

async function descargarTrack(m, conn, trackId) {
    const meta = await fetch(`https://api.deezer.com/track/${trackId}`).then(r => r.json()).catch(() => ({}));
    const title = meta.title || 'Deezer Track';
    const artist = meta.artist?.name || 'Desconocido';

    let dl = null;
    try {
        dl = await deezerDownload(trackId, 'mp3');
        if (!dl?.buffer || dl.size < 1000) dl = null;
    } catch {}

    if (!dl && !meta.preview) throw new Error('Deezer no permite la descarga completa de este tema ahora mismo.');

    const caption = `♫ DEEZER\n◈ TÍTULO: ${title}\n◈ AUTOR: ${artist}${dl ? '' : '\n> ⚠ Preview de 30s (descarga completa no disponible)'}\n${global.developer}`;
    const msg = dl
        ? { document: dl.buffer, mimetype: dl.mimeType || 'audio/mpeg', fileName: `${`${title} - ${artist}`.replace(/[\\/:*?"<>|]/g, '').slice(0, 120)}.mp3`, caption }
        : { audio: { url: meta.preview }, mimetype: 'audio/mpeg', caption };
    await conn.sendMessage(m.chat, msg, { quoted: m });
}

export const deezerModule = {
    category: 'descargas',
    commands: {
        deezer: {
            name: 'deezer',
            alias: ['dz', 'deezerdl'],
            run: async (m, { conn, args }) => {
                const input = args.join(' ').trim();
                if (!input) return m.reply(`> ⌕ USO: .deezer <búsqueda | número | enlace>\n> Ej: .deezer shape of you · luego .deezer 1`);

                await m.react('⏳');
                try {
                    const linkId = input.match(/deezer\.com\/(?:[a-z]{2}\/)?track\/(\d+)/i)?.[1];
                    if (linkId) {
                        await descargarTrack(m, conn, linkId);
                        return await m.react('✅');
                    }

                    if (/^\d+$/.test(input)) {
                        const t = elegida(m, Number(input));
                        if (!t) return m.reply(`> ⚠️ No tengo una búsqueda reciente tuya. Buscá primero: .deezer <canción>`);
                        await descargarTrack(m, conn, t.id);
                        return await m.react('✅');
                    }

                    const resultados = await deezerSearch(input, 8);
                    if (!resultados.length) return m.reply(`> ⚠️ Sin resultados para *${input}*. Probá con otro nombre.`);

                    guardar(m, resultados);
                    const lista = resultados.map((t, i) =>
                        `*${i + 1}.* ${t.title}\n   ⁘ ${t.artist?.name || 'Desconocido'} · ${duracion(t.duration)}`
                    ).join('\n');

                    await m.reply(`♫ DEEZER — *${input}*\n\n${lista}\n\n> ⌕ Respondé con *.deezer <número>* para descargar (mp3 320).`);
                    await m.react('🔎');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ Error en Deezer.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
