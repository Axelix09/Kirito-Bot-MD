import { bookSearch, bookInfo } from '../../src/scrapers/books.js';
import { VIDEO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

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

export const librosModule = {
    category: 'descargas',
    commands: {
        libro: {
            name: 'libro',
            alias: ['libros', 'book', 'books'],
            run: async (m, { conn, args }) => {
                const input = args.join(' ').trim();
                if (!input) return m.reply(`> ⌕ USO: .libro <título | número [pdf|epub]>\n> Ej: .libro el principito · luego .libro 1 pdf`);

                await m.react('⏳');
                try {
                    const sel = /^([1-9]\d*)(?:\s+(pdf|epub))?$/i.exec(input);
                    if (sel) {
                        const guardado = elegido(m, Number(sel[1]));
                        if (!guardado) return m.reply(`> ⚠️ No tengo una búsqueda reciente tuya. Buscá primero: .libro <título>`);

                        const formato = (sel[2] || 'pdf').toLowerCase();
                        const info = await bookInfo(guardado.url);
                        const enlace = info.download?.[formato] || info.download?.pdf || info.download?.epub;
                        if (!enlace) throw new Error(`No hay enlace ${formato.toUpperCase()} para este libro.`);

                        const { path: filePath, size } = await downloadMediaToFile(enlace, VIDEO_MAX_BYTES, { Referer: 'https://lectulandia.co' });
                        await conn.sendMessage(m.chat, {
                            document: { url: filePath },
                            mimetype: formato === 'epub' ? 'application/epub+zip' : 'application/pdf',
                            fileName: `${info.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 100)}.${formato}`,
                            caption: `◈ LIBRO: ${info.title}\n◈ AUTOR: ${info.author}\n◈ FORMATO: ${formato.toUpperCase()}\n◈ TAMAÑO: ${(size / 1048576).toFixed(1)}MB\n${global.developer}`
                        }, { quoted: m });

                        await import('node:fs/promises').then(fsp => fsp.rm(filePath, { force: true }));
                        return await m.react('✅');
                    }

                    const resultados = await bookSearch(input, 5);
                    guardar(m, resultados);

                    const lista = resultados.map((b, i) =>
                        `*${i + 1}.* ${b.title}\n   ⁘ ${b.author}`
                    ).join('\n');

                    await m.reply(`◈ LIBROS — *${input}*\n\n${lista}\n\n> ⌕ Respondé con *.libro <número> [pdf|epub]* para descargar.`);
                    await m.react('🔎');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ Error buscando el libro.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
