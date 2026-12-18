import { ytsearch } from '../../src/scrapers/kirito.js';

export const ytsearchModule = {
    category: 'descargas',
    commands: {
        ytsearch: {
            name: 'ytsearch',
            alias: ['yts', 'ytbuscar'],
            run: async (m, { args }) => {
                const query = args.join(' ').trim();
                if (!query) return m.reply(`> ⌕ USO: .ytsearch <búsqueda>\n> Ej: .ytsearch snowman sia`);

                await m.react('⏳');
                try {
                    const resultados = await ytsearch(query, 8);
                    const lista = resultados.map((v, i) =>
                        `*${i + 1}.* ${v.title}\n   ⁘ ${v.canal} · ${v.duracion} · ▷ ${Number(v.vistas).toLocaleString()}`
                    ).join('\n');

                    await m.reply(`🔎 YT SEARCH — *${query}*\n\n${lista}\n\n> ⌕ Descargá con *.play <número o enlace>* (audio) o *.playvid <número o enlace>* (video).`);
                    await m.react('🔎');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ Error en la búsqueda de YouTube.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
