import { aiChat } from '../../src/utils/local-api.js';

export const autoResponderCommand = {
    category: 'ai',
    commands: {
        kiritochat: {
            name: 'kiritochat',
            alias: ['chataux'],
            run: async (m, { conn, text }) => {
                if (!text) return conn.sendMessage(m.chat, { text: '¡Hola! Escribe un mensaje para conversar con el chat de Kirito.' }, { quoted: m });

                await m.react('💬');

                try {
                    const aiResponse = await aiChat(text, {
                        system: 'Eres Kirito, un asistente amigable que responde en español.'
                    });

                    if (!aiResponse || aiResponse.trim() === '') {
                        throw new Error("No se obtuvo una respuesta válida.");
                    }

                    await m.react('✅');
                    await conn.sendPreviewMessage(m.chat, aiResponse.trim(), {
                        type: 3,
                        ratio: 'landscape',
                        url: global.surl ? global.surl(conn) : 'https://whatsapp.com',
                        thumbnail: typeof img === 'function' ? img(conn) : null,
                        title: 'Kirito AI Chat',
                        body: 'CATEGORÍA: Inteligencia Artificial',
                        quoted: m,
                        mentions: [m.sender],
                        contextInfo: {
                            ...(global.channelInfo || {}),
                            mentionedJid: [m.sender]
                        }
                    });

                } catch (e) {
                    await m.react('❌');
                    await conn.sendMessage(m.chat, { text: `⚠️ Error: ${e.message}` }, { quoted: m });
                }
            }
        }
    }
};
