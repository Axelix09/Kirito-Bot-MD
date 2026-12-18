import { an1Search, an1Download } from '../../src/scrapers/zen/an1.js';
import { VIDEO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const an1Module = {
    category: 'descargas',
    commands: {
        an1: {
            name: 'an1',
            alias: ['an1dl', 'an1mod'],
            run: async (m, { conn, args }) => {
                const query = args.join(' ').trim();
                if (!query) return m.reply(`> ⌕ USO: .an1 <nombre del juego o app>\n> Ej: .an1 minecraft`);

                await m.react('⏳');
                try {
                    const isPage = /an1\.com\/\S+/i.test(query);
                    const found = isPage ? null : (await an1Search(query, 1).catch(() => []))[0];
                    const pageUrl = isPage ? query : found?.url;
                    const info = pageUrl ? await an1Download(pageUrl).catch(() => null) : null;

                    if (!info?.download) return m.reply(`> ⚠️ No encontré nada para *${query}*. Probá con otro nombre.`);

                    const title = info.title || query;
                    const version = info.version || '-';

                    await m.reply(`◈ APP: ${title}\n${found?.developer && found.developer !== 'Unknown' ? `◈ DESARROLLADOR: ${found.developer}\n` : ''}◈ VERSIÓN: ${version}\n◈ TAMAÑO: ${info.size || '-'}\n\n↗ Enviando el APK…`);

                    const { path: filePath, size } = await downloadMediaToFile(info.download, VIDEO_MAX_BYTES, { Referer: 'https://an1.com' });
                    await conn.sendMessage(m.chat, {
                        document: { url: filePath },
                        mimetype: 'application/vnd.android.package-archive',
                        fileName: `${title.replace(/[^\w\s.-]/g, '').trim()} v${version}.apk`,
                        caption: `◈ APP: ${title}\n◈ VERSIÓN: ${version}\n◈ TAMAÑO: ${(size / 1048576).toFixed(1)}MB\n${global.developer}`
                    }, { quoted: m });

                    await import('node:fs/promises').then(fsp => fsp.rm(filePath, { force: true }));
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ No pude descargar esa app de AN1.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        }
    }
};
