import { socialDownload } from '../../src/scrapers/kirito.js';
import fsp from 'node:fs/promises';
import { VIDEO_MAX_BYTES, VIDEO_DOCUMENT_LIMIT_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const facebookDownloadModule = {
    category: 'descargas',
    commands: {
        facebook: {
            name: 'facebook',
            alias: ['fb', 'fbdl'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`*⍰ Ingresa un enlace de Facebook...*`)

                const regexFacebook = /^(https?:\/\/)?(www\.)?(facebook\.com|fb\.watch|fb\.gg)\/[^\s]+$/i
                if (!regexFacebook.test(args[0])) return m.reply(`*ஐ Enlace de Facebook no válido.*`)

                try {
                    if (m.react) await m.react("⏳")

                    const items = await socialDownload('facebook', args[0])
                    const media = items.find(item => item.url) || items[0]

                    if (!media || !media.url) {
                        throw new Error("No direct download link available")
                    }

                    const caption = `\t\t\t 𝗙𝗔𝗖𝗘𝗕𝗢𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥\n\n> ღ *Título:* ${media.title || 'Video de Facebook'}\n> ✰ *Calidad:* HD\n> ✎ *Enlace:* ${args[0]}\n\n`

                    if (/\/reel\//i.test(args[0]) || (media.kind && String(media.kind).includes('image'))) {
                        await conn.sendMessage(m.chat, {
                            image: { url: media.url },
                            caption: caption
                        }, { quoted: m })
                    } else {
                        const { path: videoFile, size } = await downloadMediaToFile(media.url, VIDEO_MAX_BYTES);
                        const asDocument = size > VIDEO_DOCUMENT_LIMIT_BYTES;
                        await conn.sendMessage(m.chat, {
                            [asDocument ? 'document' : 'video']: { url: videoFile },
                            caption: caption,
                            fileName: `fb_video.mp4`,
                            mimetype: 'video/mp4'
                        }, { quoted: m })
                        await fsp.rm(videoFile, { force: true }).catch(() => {})
                    }

                    if (m.react) await m.react("✅")

                } catch (e) {
                    if (m.react) await m.react("❌")
                    console.error(e)
                    m.reply(`⍰ No se pudo descargar el contenido.\n\n> Posiblemente es privado o la URL no sea de un video de Facebook.\n> Por favor intenta de nuevo o intenta con otro link.`)
                }
            }
        }
    }
}
