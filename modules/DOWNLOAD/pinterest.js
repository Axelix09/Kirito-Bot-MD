import fsp from 'node:fs/promises';
import { pinimg, pinvid, convertHlsToMp4 } from '../../src/scrapers/zen/pinterest.js';
import { runtimePath } from '../../src/utils/kirito-tmp.js';
import { VIDEO_MAX_BYTES, VIDEO_DOCUMENT_LIMIT_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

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

export const pinterestModule = {
    category: 'descargas',
    commands: {
        pin: {
            name: 'pin',
            alias: ['pinterest', 'pinimg'],
            run: async (m, { conn, args }) => {
                const query = args.join(' ').trim();
                if (!query) return m.reply(`> ⌕ USO: .pin <búsqueda>\n> Ej: .pin anime wallpaper`);

                await m.react('⏳');
                try {
                    const items = await pinimg(query, 6);
                    await sendAlbum(conn, m.chat, items.map(i => i.url), {
                        caption: `◈ PINTEREST: ${query}\n${global.developer}`,
                        quoted: m
                    });
                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ Sin resultados en Pinterest.\n> ${e.message?.slice(0, 120) || ''}`);
                }
            }
        },
        pinvid: {
            name: 'pinvid',
            alias: ['pinvideo', 'pvid'],
            run: async (m, { conn, args }) => {
                const query = args.join(' ').trim();
                if (!query) return m.reply(`> ⌕ USO: .pinvid <búsqueda>\n> Ej: .pinvid gatos graciosos`);

                await m.react('⏳');
                let filePath = null;
                try {
                    const items = await pinvid(query, 3);
                    const item = items[0];
                    let buffer = null;

                    if (/\.m3u8/i.test(item.url)) {
                        buffer = await convertHlsToMp4(item.url);
                        filePath = runtimePath('pinvid', 'mp4');
                        await fsp.writeFile(filePath, buffer);
                    } else {
                        const dl = await downloadMediaToFile(item.url, VIDEO_MAX_BYTES);
                        filePath = dl.path;
                    }

                    const size = (await fsp.stat(filePath)).size;
                    const asDocument = size > VIDEO_DOCUMENT_LIMIT_BYTES;
                    await conn.sendMessage(m.chat, {
                        [asDocument ? 'document' : 'video']: { url: filePath },
                        caption: `◈ PINTEREST VIDEO\n◈ TAMAÑO: ${(size / 1048576).toFixed(1)}MB\n${global.developer}`,
                        fileName: 'pinvid.mp4',
                        mimetype: 'video/mp4'
                    }, { quoted: m });

                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    const hint = /ffmpeg/i.test(e.message || '') ? '\n> (Este video necesita ffmpeg en el servidor)' : '';
                    return m.reply(`> ⚔ No pude descargar ese video de Pinterest.\n> ${e.message?.slice(0, 120) || ''}${hint}`);
                } finally {
                    if (filePath) await fsp.rm(filePath, { force: true }).catch(() => {});
                }
            }
        }
    }
};
