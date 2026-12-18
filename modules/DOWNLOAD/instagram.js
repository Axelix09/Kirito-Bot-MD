import { socialDownload } from '../../src/scrapers/kirito.js';

export const instagramDownloadModule = {
    category: 'descargas',
    commands: {
        instagram: {
            name: 'instagram',
            alias: ['ig', 'reels', 'reel'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`*✰ Ingresa un enlace de Instagram.*`)

                const regexInstagram = /^(https?:\/\/)?(www\.)?(instagram\.com|instagr\.am)\/(p|reels|reel|tv)\/[^\s]+$/i
                if (!regexInstagram.test(args[0])) return m.reply(`*ஐ Enlace no válido.*`)

                try {
                    if (m.react) await m.react("⏳")

                    const items = await socialDownload('instagram', args[0])
                    const media = items[0]
                    if (!media?.url) throw new Error("No media found")

                    const caption = `\t\t\t*INSTAGRAM DOWNLOADER*\n\n> ム *Tipo:* Post/Reel\n> ღ *Link:* ${args[0]}\n`

                    const esImagen = media.kind && String(media.kind).includes('image')
                    if (esImagen) {
                        await conn.sendMessage(m.chat, {
                            image: { url: media.url },
                            caption: caption
                        }, { quoted: m })
                    } else {
                        await conn.sendMessage(m.chat, {
                            video: { url: media.url },
                            caption: caption
                        }, { quoted: m })
                    }

                    if (m.react) await m.react("✅")
                } catch (e) {
                    if (m.react) await m.react("❌")
                    console.error(e)
                    m.reply(`⍰ No se pudo descargar el contenido.\n\n> Posiblemente es privado o la URL no sea de un video de Instagram.\n> Por favor intenta de nuevo o intenta con otro link.`)
                }
            }
        }
    }
}
