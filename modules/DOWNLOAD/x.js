import fsp from 'node:fs/promises';
import { VIDEO_MAX_BYTES, VIDEO_DOCUMENT_LIMIT_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const twitterDownloadModule = {
    category: 'descargas',
    commands: {
        xdl: {
            name: 'x',
            alias: ['twitter', 'xdl'],
            run: async (m, { conn, text }) => {
                const url = (text || '').trim();
                if (!url) {
                    return m.reply(`*⍰ Ingresa un enlace de X.*\n> Ejemplo: *.x https://x.com/usuario/status/1234567890*`);
                }

                const match = url.match(/(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/i);
                if (!match) {
                    return m.reply(`*ஐ Enlace de X no válido.*`);
                }

                const tweetId = match[1];

                try {
                    if (m.react) await m.react("⏳");

                    const apiUrl = `https://api.fxtwitter.com/status/${tweetId}`;
                    const res = await fetch(apiUrl, {
                        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }
                    });

                    if (!res.ok) throw new Error(`La API de X respondió ${res.status}`);
                    const data = await res.json();
                    const tweet = data?.tweet;

                    if (!tweet) {
                        if (m.react) await m.react("❌");
                        return m.reply(`*ஐ Este tuit está restringido o no existe.*\n> Puede requerir iniciar sesión o ser privado.`);
                    }

                    const media = tweet.media?.videos?.[0]
                        || (tweet.media?.all || []).find(v => v?.type === 'video' || v?.type === 'gif');
                    if (!media) {
                        if (m.react) await m.react("❌");
                        return m.reply(`*ஐ El tuit no contiene un video descargable.*`);
                    }

                    const mp4s = (media.formats || [])
                        .filter(v => v?.url && (v.container === 'mp4' || /\.mp4(\?|$)/i.test(v.url)))
                        .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

                    if (!mp4s.length && !media.url) {
                        if (m.react) await m.react("❌");
                        return m.reply(`*ஐ No se encontró una variante MP4.*`);
                    }

                    const best = mp4s[0] || { url: media.url, bitrate: 0 };
                    const videoUrl = best.url;

                    const authorName = tweet.author?.name || 'Desconocido';
                    const authorHandle = tweet.author?.screen_name ? `@${tweet.author.screen_name}` : '';
                    const tweetText = (tweet.text || 'Sin texto').slice(0, 200).replace(/\n/g, ' ');
                    const durationMs = media.duration ? Math.round(media.duration * 1000) : null;
                    const durationStr = durationMs
                        ? `${Math.floor(durationMs / 60000)}m ${Math.floor((durationMs % 60000) / 1000)}s`
                        : 'Desconocida';
                    const resolutionHint = media.width && media.height ? `${media.width}x${media.height}` : 'No disponible';
                    const bitrateStr = best.bitrate ? `${Math.round(best.bitrate / 1000)} kbps` : 'No disponible';

                    const { path: videoFile, size } = await downloadMediaToFile(videoUrl, VIDEO_MAX_BYTES, { 'user-agent': 'Mozilla/5.0' });
                    const sizeMB = size / (1024 * 1024);
                    const sizeStr = `${sizeMB.toFixed(2)} MB`;

                    const caption = `\t\t\t 𝗫 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥\n\n> ღ *Autor:* ${authorName} ${authorHandle}\n> ✰ *Texto:* ${tweetText}\n> ⍰ *Duración:* ${durationStr}\n> ஐ *Resolución:* ${resolutionHint}\n> ✎ *Bitrate:* ${bitrateStr}\n> ❖ *Tamaño:* ${sizeStr}\n> ♡ *Enlace:* ${url}\n\n`;

                    const asDocument = size > VIDEO_DOCUMENT_LIMIT_BYTES;
                    await conn.sendMessage(m.chat, {
                        [asDocument ? 'document' : 'video']: { url: videoFile },
                        caption: caption,
                        fileName: `x_video_${tweetId}.mp4`,
                        mimetype: 'video/mp4'
                    }, { quoted: m });
                    await fsp.rm(videoFile, { force: true }).catch(() => {})

                    if (m.react) await m.react("✅");

                } catch (e) {
                    console.error('[X Downloader]', e);
                    if (m.react) await m.react("❌");
                    await m.reply(`*卍 Error al procesar el video de X.*\n> El enlace puede haber expirado, el video ser privado o la API no respondió.\n> Detalle: ${e.message || e}`);
                }
            }
        }
    }
};