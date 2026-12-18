import { socialDownload } from '../../src/scrapers/kirito.js';
import fsp from 'node:fs/promises';
import { VIDEO_MAX_BYTES, VIDEO_DOCUMENT_LIMIT_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const tiktokDownloadModule = {
    category: 'descargas',
    commands: {
        tiktok: {
            name: 'tiktok',
            alias: ['tt'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`> ⌕ USO: Ingresa un enlace de TikTok`);

                const tiktokRegex = /(?:https?:\/\/)?(?:www\.|vt\.|vm\.|t\.)?tiktok\.com\/[^\s]+/i;
                if (!tiktokRegex.test(args[0])) {
                    return m.reply(`> ⚠️ Por favor, ingresa un enlace válido de TikTok.`);
                }

                try {
                    await m.react("⏳");

                    const items = await socialDownload('tiktok', args[0]);
                    const data = items[0];
                    if (!data) {
                        await m.react("❌");
                        return m.reply("> ⚔ Error al procesar el enlace.");
                    }

                    const caption = `♫ TIKTOK DOWNLOAD 𝄞\n\n` +
                                    `✰ AUTOR: ${data.author?.name || data.author || 'Anónimo'}\n` +
                                    `✎ TÍTULO: ${data.title || 'Sin descripción'}\n\n` +
                                    `⌬ ESTADÍSTICAS:\n` +
                                    `◈ VISTAS: ${data.stats?.viewCount || '0'}\n` +
                                    `♡ LIKES: ${data.stats?.likeCount || '0'}\n` +
                                    `⌗ COMENTARIOS: ${data.stats?.commentCount || '0'}`;

                    if (Array.isArray(data.images) && data.images.length > 0) {
                        await sendAlbum(conn, m.chat, data.images, {
                            caption: caption,
                            quoted: m
                        });
                    } else if (data.url) {
                        const { path: videoFile, size } = await downloadMediaToFile(data.url, VIDEO_MAX_BYTES);
                        const asDocument = size > VIDEO_DOCUMENT_LIMIT_BYTES;
                        await conn.sendMessage(m.chat, {
                            [asDocument ? 'document' : 'video']: { url: videoFile },
                            caption: caption,
                            fileName: `tiktok.mp4`,
                            mimetype: 'video/mp4'
                        }, { quoted: m });
                        await fsp.rm(videoFile, { force: true }).catch(() => {})
                    } else {
                        await m.react("❌");
                        return m.reply("> ⚔ No se encontró un medio descargable válido.");
                    }

                    await m.react("✅");
                } catch (e) {
                    await m.react("❌");
                    console.error(e);
                    m.reply(`> ⚔ ERROR CRÍTICO: ${e.message}`);
                }
            }
        }
    }
};

async function sendAlbum(conn, jid, urls, options = {}) {
    const album = conn.generateWAMessageFromContent(jid, {
        albumMessage: {
            expectedImageCount: urls.length,
            ...(options.quoted ? {
                contextInfo: {
                    stanzaId: options.quoted.key.id,
                    participant: options.quoted.key.participant || options.quoted.key.remoteJid,
                    quotedMessage: options.quoted.message,
                }
            } : {}),
        }
    }, {});

    await conn.relayMessage(jid, album.message, { messageId: album.key.id });

    await Promise.all(urls.map(async (url, i) => {
        const msg = await conn.generateWAMessage(jid, {
            image: { url: url },
            ...(i === 0 ? { caption: options.caption || "" } : {})
        }, { upload: conn.waUploadToServer });

        msg.message.messageContextInfo = {
            messageAssociation: { associationType: 1, parentMessageKey: album.key }
        };

        return conn.relayMessage(jid, msg.message, { messageId: msg.key.id });
    }));
}
