import { searchWeb, searchImages } from '../../src/utils/local-api.js';

const MAX_ALBUM = 10;

async function sendAlbum(conn, jid, urls, options = {}) {
    if (!urls.length) return;

    const generated = await Promise.all(urls.map((url, i) =>
        conn.generateWAMessage(jid, {
            image: { url },
            ...(i === 0 ? { caption: options.caption || '' } : {})
        }, { upload: conn.waUploadToServer }).catch(() => null)
    ));

    const valid = generated.filter(Boolean);
    if (!valid.length) throw new Error('No se pudo preparar ninguna imagen');

    const album = conn.generateWAMessageFromContent(jid, {
        albumMessage: {
            expectedImageCount: valid.length,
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

    for (const msg of valid) {
        msg.message.messageContextInfo = {
            messageAssociation: { associationType: 1, parentMessageKey: album.key }
        };
    }

    for (const msg of valid) {
        await conn.relayMessage(jid, msg.message, { messageId: msg.key.id });
    }
}

async function searchWebCommand(m, conn, query) {
    const results = await searchWeb(query, 8);

    if (!results.length) {
        await m.react('❌');
        return conn.reply(m.chat, `⚠️ No se encontraron resultados para: "${query}"`, m);
    }

    let output = `🎯 *RESULTADOS DE BÚSQUEDA*\n📌 Consulta: *${query}*\n📊 Total: ${results.length}\n\n`;

    results.forEach((item, i) => {
        const title = item.title || 'Sin título';
        const snippetRaw = item.snippet || 'Sin descripción';
        const snippet = snippetRaw.length > 160 ? snippetRaw.slice(0, 160) + '…' : snippetRaw;
        output += `*${i + 1}. ${title}*\n📝 ${snippet}\n🔗 ${item.link}\n\n`;
    });

    await conn.reply(m.chat, output.trim(), m);
    await m.react('✅');
}

async function searchImagesCommand(m, conn, query) {
    const rawResults = await searchImages(query, MAX_ALBUM);
    const images = rawResults
        .filter(img => img.url && /^https?:\/\//.test(img.url))
        .slice(0, MAX_ALBUM);

    if (!images.length) {
        await m.react('❌');
        return conn.reply(m.chat, `⚠️ No se encontraron imágenes para: "${query}"`, m);
    }

    const caption =
        `\t\t\t *BÚSQUEDA DE IMÁGENES*\n\n` +
        `▢ *BÚSQUEDA:* ${query}\n` +
        `▢ *ENVIADAS:* ${images.length}\n`;

    try {
        await sendAlbum(conn, m.chat, images.map(i => i.url), { caption, quoted: m });
        await m.react('✅');
    } catch (albumError) {
        console.warn('[IMAGES] Álbum falló, usando envío individual:', albumError.message);
        for (let i = 0; i < images.length; i++) {
            try {
                await conn.sendMessage(m.chat, {
                    image: { url: images[i].url },
                    caption: i === 0 ? caption : ''
                }, { quoted: m });
            } catch (e) {}
        }
        await m.react('✅');
    }
}

export const downloadsModule = {
    category: 'search',
    commands: {
        duckduckgo: {
            name: 'duckduckgo',
            alias: ['ddg', 'search', 'buscar'],
            run: async (m, { conn, text, command, usedPrefix }) => {
                if (!text?.trim()) {
                    return conn.reply(m.chat,
                        `*Uso:*\n` +
                        `• ${usedPrefix + command} <consulta>        — Búsqueda web\n` +
                        `• ${usedPrefix + command} img <consulta>    — Búsqueda de imágenes`,
                        m);
                }

                let query = text.trim();
                let mode = 'web';

                if (/^images?\s+/i.test(query)) {
                    mode = 'images';
                    query = query.replace(/^images?\s+/i, '').trim();
                }

                if (!query) {
                    return conn.reply(m.chat, `⚠️ Debes especificar un término de búsqueda.`, m);
                }

                await m.react('🔍');

                try {
                    if (mode === 'images') {
                        await searchImagesCommand(m, conn, query);
                    } else {
                        await searchWebCommand(m, conn, query);
                    }
                } catch (error) {
                    await m.react('❌');
                    const safeError = (error.message || 'Error desconocido').replace(/https?:\/\/[^\s]+/g, '[URL]');
                    await conn.reply(m.chat, `❌ Error al realizar la búsqueda:\n\n${safeError}`, m);
                }
            }
        }
    }
};
