import fetch from 'node-fetch';

export const nsfwRuleCommand = {
    category: 'nsfw',
    commands: {
        r34: {
            name: 'r34',
            alias: ['rule34', 'rule'],
            nsfw: true,
            run: async (m, { conn, text, usedPrefix, command }) => {
                try {
                    if (!text) return conn.reply(m.chat, `《✧》 Debes especificar tags para buscar\n> Ejemplo » *${usedPrefix + command} neko*`, m);      

                    await m.react('🕒');

                    let tags = text.trim();
                    if (!/rating:/i.test(tags)) tags += ' rating:explicit';
                    const url = `https://gelbooru.com/index.php?page=dapi&s=post&q=index&json=1&limit=20&tags=${encodeURIComponent(tags)}&user_id=1917269&api_key=98f554258c88c44f4dd28ccde0c28f36682b2a992490ab35ebcc7baf7e196a86d7550b174bce577b8cc3f544e9b3ad0f6aeb09ad63bf89a9141cc3eddb6fbfd2`

                    const res = await fetch(url, { 
                        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } 
                    });

                    if (!res.ok) throw new Error(`HTTP Error: ${res.status}`);

                    const body = await res.text();
                    if (!body || body.trim().length === 0) {
                        await m.react('✖️');
                        return conn.reply(m.chat, `《✧》 El servidor devolvió una respuesta vacía. Intenta de nuevo.`, m);
                    }

                    let json;
                    try {
                        json = JSON.parse(body);
                    } catch (parseError) {
                        await m.react('✖️');
                        return conn.reply(m.chat, `> ⚠️ Error al procesar datos del servidor. (Respuesta no válida)`, m);
                    }

                    const posts = Array.isArray(json?.post) ? json.post : (json?.post ? [json.post] : []);
                    if (!posts.length) {
                        await m.react('✖️');
                        return conn.reply(m.chat, `《✧》 No se encontraron resultados para: ${text}`, m);
                    }

                    const target = posts[Math.floor(Math.random() * posts.length)];
                    const media = target.file_url || target.sample_url;
                    if (!media) throw new Error('No se encontró URL de archivo en el resultado.');

                    const caption = `*─── [ 🔞 RULE34 ] ───*\n\n` +
                                    `*✰ Búsqueda:* ${text}\n` +
                                    `*➠ Tags:* ${target.tags || 'Sin tags'}\n\n` +
                                    `_Resultado verificado correctamente._`;

                    const isVideo = media.toLowerCase().endsWith('.mp4') || media.toLowerCase().endsWith('.webm');

                    await conn.sendMessage(m.chat, { 
                        [isVideo ? 'video' : 'image']: { url: media }, 
                        caption, 
                        mentions: [m.sender] 
                    }, { quoted: m });

                    await m.react('✔️');

                } catch (e) {
                    await m.react('✖️');
                    await m.reply(`> [Error Crítico: *${e.message}*]`);
                }
            }
        }
    }
};
