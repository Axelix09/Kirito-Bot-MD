import { apkSearch, apkInfo } from '../../src/scrapers/zen/apk.js';
import { VIDEO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const apkModule = {
    category: 'descargas',
    commands: {
        apk: {
            name: 'apk',
            alias: ['apkpure', 'apkdl'],
            run: async (m, { conn, args }) => {
                const query = args.join(' ').trim();
                if (!query) return m.reply(`> ⌕ USO: .apk <nombre de la app>\n> Ej: .apk whatsapp`);

                await m.react('⏳');
                try {
                    const results = await apkSearch(query, 5);
                    const found = results.find(r => r.pkg) || results[0];
                    if (!found?.pkg) return m.reply(`> ⚠️ No encontré apps para *${query}*.`);

                    const info = await apkInfo(found.pkg);
                    if (!info?.download) throw new Error('No se obtuvo el enlace del APK.');

                    let descarga;
                    try {
                        descarga = await downloadMediaToFile(info.download, VIDEO_MAX_BYTES, { Referer: 'https://apkpure.net' });
                    } catch (dlErr) {
                        if (!info.downloadAlt) throw dlErr;
                        descarga = await downloadMediaToFile(info.downloadAlt, VIDEO_MAX_BYTES);
                    }
                    const { path: filePath, size } = descarga;
                    await conn.sendMessage(m.chat, {
                        document: { url: filePath },
                        mimetype: 'application/vnd.android.package-archive',
                        fileName: `${(info.name || found.name || 'app').replace(/[^\w\s.-]/g, '').trim()}.apk`,
                        caption: `◈ APP: ${info.name || found.name}\n◈ DESARROLLADOR: ${info.developer || 'N/D'}\n${info.version ? `◈ VERSIÓN: ${info.version}\n` : ''}◈ TAMAÑO: ${(size / 1048576).toFixed(1)}MB`
                    }, { quoted: m });

                    await import('node:fs/promises').then(fsp => fsp.rm(filePath, { force: true }));
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ No pude descargar ese APK.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
