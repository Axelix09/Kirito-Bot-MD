import fsp from 'node:fs/promises';
import { gdriveInfo, gdriveDownload } from '../../src/scrapers/zen/gdrive.js';
import { VIDEO_MAX_BYTES } from '../../src/utils/kirito-media.js';

export const gdriveModule = {
    category: 'descargas',
    commands: {
        gdrive: {
            name: 'gdrive',
            alias: ['drive', 'gdrivedl'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`> ⌕ USO: .gdrive <enlace o ID de Google Drive>`);
                await m.react('⏳');
                try {
                    const info = await gdriveInfo(args[0]).catch(() => null);
                    const dl = await gdriveDownload(args[0], { maxBytes: VIDEO_MAX_BYTES });

                    if (dl.tooLarge) {
                        return m.reply(`> ⚠️ El archivo pesa ${((dl.size || 0) / 1048576).toFixed(1)}MB y el máximo es 800MB.`);
                    }

                    await conn.sendMessage(m.chat, {
                        document: { url: dl.path },
                        mimetype: dl.contentType || 'application/octet-stream',
                        fileName: info?.name || `gdrive-${dl.fileId}`,
                        caption: `${info?.name || 'Archivo de Google Drive'}\n◈ TAMAÑO: ${((dl.size || 0) / 1048576).toFixed(1)}MB\n${global.developer}`
                    }, { quoted: m });

                    await fsp.rm(dl.path, { force: true }).catch(() => {});
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ No pude descargar el archivo de Google Drive.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
