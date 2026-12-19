import { aiChat } from '../../src/utils/local-api.js';

function formatToWhatsApp(text) {
    if (!text) return '';
    return text
        .replace(/^#{1,6}\s+(.+)$/gm, '*$1*')
        .replace(/\*\*(.*?)\*\*/g, '*$1*')
        .replace(/^\s*[\-\*]\s+/gm, '• ');
}

export const chatgptCommand = {
    category: 'ai',
    commands: {
        chatgpt: {
            name: 'gemini',
            alias: ['ia'],
            run: async (m, { conn, text, usedPrefix, command }) => {
                const prompt = text || (m.quoted ? m.quoted.text : '');

                if (!prompt?.trim()) {
                    return await conn.sendMessage(m.chat, {
                        text: `> ⌗ Hola, ¿En qué puedo ayudarte hoy?\n\n*Uso:* ${usedPrefix + command} <tu pregunta>`
                    }, { quoted: m });
                }

                await m.react('⏳');

                try {
                    const respuestaRaw = await aiChat(prompt, {
                        system: 'Eres un asistente útil que responde en español de forma clara y concisa.'
                    });

                    const mensajeFormateado = formatToWhatsApp(respuestaRaw);
                    const thumbnail = typeof img === 'function' ? img(conn) : null;
                    const channelInfo = global.channelInfo || {};

                    await m.react('✅');

                    await conn.sendPreviewMessage(m.chat, mensajeFormateado, {
                        type: 3,
                        ratio: 'landscape',
                        url: global.surl ? global.surl(conn) : 'https://whatsapp.com',
                        thumbnail: thumbnail,
                        title: 'Gemini AI Network',
                        body: 'CATEGORÍA: Inteligencia Artificial',
                        quoted: m,
                        mentions: [m.sender],
                        contextInfo: {
                            ...channelInfo,
                            mentionedJid: [m.sender]
                        }
                    });

                } catch (e) {
                    await m.react('❌');
                    await conn.sendMessage(m.chat, {
                        text: `> ⚔ ERROR: No se pudo procesar la solicitud en este momento.\n\n${e.message}`
                    }, { quoted: m });
                }
            }
        }
    }
};
