import fsp from 'node:fs/promises';
import scr from '@xazepysk/scrapers';
import { mediafireInfo } from '../../src/scrapers/zen/mediafire.js';
import { VIDEO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const mediafireModule = {
    category: 'descargas',
    commands: {
        mediafire: {
            name: 'mediafire',
            alias: ['mf', 'mediafiredl'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`> ⌕ USO: .mediafire <enlace de MediaFire>`);
                if (!/mediafire\.com/i.test(args[0])) return m.reply(`> ⚠️ Ingresa un enlace válido de MediaFire.`);

                await m.react('⏳');
                let filePath = null;
                try {
                    let info;
                    try {
                        info = await mediafireInfo(args[0]);
                    } catch {
                        const scraper = new scr.Scraper();
                        const r = await scraper.Download.mediafire(args[0]);
                        info = { name: r.name || 'MediaFire File', download: r.url || r.download };
                    }

                    if (!info?.download) throw new Error('No se obtuvo el enlace de descarga.');

                    const dl = await downloadMediaToFile(info.download, VIDEO_MAX_BYTES);
                    filePath = dl.path;

                    await conn.sendMessage(m.chat, {
                        document: { url: filePath },
                        mimetype: 'application/octet-stream',
                        fileName: info.name || 'mediafire-file',
                        caption: `${info.name || ''}\n◈ TAMAÑO: ${(dl.size / 1048576).toFixed(1)}MB\n${global.developer}`
                    }, { quoted: m });

                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ No pude descargar el archivo de MediaFire.\n> ${e.message?.slice(0, 120) || ''}`);
                } finally {
                    if (filePath) await fsp.rm(filePath, { force: true }).catch(() => {});
                }
            }
        }
    }
};
