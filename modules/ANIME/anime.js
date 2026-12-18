import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const WAIFU_LIST_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'database', 'anime', 'waifu.json')
const MAX_IMAGES = 6

function loadWaifuUrls() {
    const parsed = JSON.parse(fs.readFileSync(WAIFU_LIST_PATH, 'utf8'))
    const urls = (Array.isArray(parsed) ? parsed : [])
        .map(entry => (typeof entry === 'string' ? entry : entry?.url))
        .filter(url => typeof url === 'string' && /^https:\/\//.test(url))
    return [...new Set(urls)]
}

export const animeCommand = {
    category: 'fun',
    commands: {
        anime: {
            name: 'anime',
            alias: ['animes'],
            run: async (m, { conn }) => {
                const sendAlbumMessage = async (conn, jid, medias, options = {}) => {
                    if (typeof jid !== "string") throw new TypeError("jid must be string")
                    const caption = options.text || options.caption || ""
                    const delayTime = !isNaN(options.delay) ? options.delay : 500


                    const album = conn.generateWAMessageFromContent(
                        jid,
                        {
                            messageContextInfo: {},
                            albumMessage: {
                                expectedImageCount: medias.filter(m => m.type === "image").length,
                                expectedVideoCount: medias.filter(m => m.type === "video").length,
                                ...(options.quoted ? {
                                    contextInfo: {
                                        remoteJid: options.quoted.key.remoteJid,
                                        fromMe: options.quoted.key.fromMe,
                                        stanzaId: options.quoted.key.id,
                                        participant: options.quoted.key.participant || options.quoted.key.remoteJid,
                                        quotedMessage: options.quoted.message,
                                    },
                                } : {}),
                            },
                        },
                        {}
                    )

                    await conn.relayMessage(album.key.remoteJid, album.message, { messageId: album.key.id })

                    for (let i = 0; i < medias.length; i++) {
                        const { type, data } = medias[i]
                        try {
                            const img = await conn.generateWAMessage(
                                album.key.remoteJid,
                                { [type]: data, ...(i === 0 ? { caption } : {}) },
                                { upload: conn.waUploadToServer }
                            )
                            img.message.messageContextInfo = { messageAssociation: { associationType: 1, parentMessageKey: album.key } }
                            await conn.relayMessage(img.key.remoteJid, img.message, { messageId: img.key.id })
                            await conn.delay(delayTime)
                        } catch (err) {
                            continue
                        }
                    }
                    return album
                }

                try {
                    const urls = loadWaifuUrls()
                    if (!urls.length) throw new Error()

                    const picked = []
                    const pool = [...urls]
                    while (picked.length < MAX_IMAGES && pool.length) {
                        picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
                    }

                    const medias = picked.map(url => ({
                        type: 'image',
                        data: { url }
                    }))

                    await sendAlbumMessage(conn, m.chat, medias, {
                        caption: `> *ᰔᩚ Aquí tienes ${picked.length} imágenes anime ✰`,
                        quoted: m
                    })

                } catch (e) {
                    conn.reply(m.chat, '😿 Ocurrió un error al obtener las imágenes anime.', m)
                }
            }
        }
    }
};
