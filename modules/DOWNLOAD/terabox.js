import { teraboxInfo, teraboxDownloadLink } from '../../src/scrapers/zen/terabox.js';

const getMimeFromFormat = (format) => {
    const map = {
        apk: 'application/vnd.android.package-archive',
        mp4: 'video/mp4',
        mkv: 'video/x-matroska',
        webm: 'video/webm',
        mp3: 'audio/mpeg',
        m4a: 'audio/mp4',
        ogg: 'audio/ogg',
        zip: 'application/zip',
        rar: 'application/x-rar-compressed',
        '7z': 'application/x-7z-compressed',
        pdf: 'application/pdf',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        gif: 'image/gif'
    };
    return map[String(format || '').toLowerCase()] || 'application/octet-stream';
};

export const teraboxDownloadModule = {
    category: 'descargas',
    commands: {
        terabox: {
            name: 'terabox',
            alias: ['tb', 'teraboxdl', 'tbox'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`*✰ Ingresa un enlace de Terabox.*`);

                const regexTerabox = /^(https?:\/\/)?(www\.)?(terabox\.com|teraboxapp\.com|terabox\.app|1024terabox\.com|freeterabox\.com|nephobox\.com|4funbox\.com|mirrobox\.com|momerybox\.com|tibibox\.com|landclouddrive\.com)\/s\/[^\s]+$/i;
                if (!regexTerabox.test(args[0])) return m.reply(`*ஐ Enlace no válido.*`);

                try {
                    if (m.react) await m.react('⏳');

                    const info = await teraboxInfo(args[0]);
                    const file = info.files[0];
                    const videoItem = info.videos[0];
                    const photoItem = info.photos[0];
                    const audioItem = info.audios[0];

                    const caption = `\t\t\t*TERABOX DOWNLOADER*\n\n> ム *Título:* ${info.title || 'N/A'}\n> ღ *Autor:* ${info.author || 'N/A'}\n> ✰ *Link:* ${args[0]}\n`;

                    const target = file || videoItem || audioItem || photoItem;
                    if (!target) throw new Error('No media found');

                    const url = await teraboxDownloadLink(info, target);
                    const format = target.format || 'mp4';

                    if (videoItem && target === videoItem) {
                        await conn.sendMessage(m.chat, { video: { url }, caption }, { quoted: m });
                    } else if (audioItem && target === audioItem) {
                        await conn.sendMessage(m.chat, { audio: { url }, mimetype: 'audio/mpeg', ptt: false }, { quoted: m });
                        await conn.sendMessage(m.chat, { text: caption }, { quoted: m });
                    } else if (photoItem && target === photoItem) {
                        await conn.sendMessage(m.chat, { image: { url }, caption }, { quoted: m });
                    } else {
                        await conn.sendMessage(m.chat, {
                            document: { url },
                            mimetype: getMimeFromFormat(format),
                            fileName: target.name,
                            caption
                        }, { quoted: m });
                    }

                    if (m.react) await m.react('✅');
                } catch (e) {
                    if (m.react) await m.react('❌');
                    console.error(e);
                    m.reply(`⍰ No se pudo descargar el contenido.\n\n> Posiblemente el enlace no sea válido o el archivo sea privado.\n> Por favor intenta de nuevo o intenta con otro link.`);
                }
            }
        }
    }
};
