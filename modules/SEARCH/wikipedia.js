import { wikipediaSearch } from '../../src/utils/local-api.js';

export const wikipediaCommand = {
    category: 'search',
    commands: {
        wikipedia: {
            name: 'wikipedia',
            alias: ['wiki', 'wikisearch'],
            run: async (m, { conn, text, command }) => {
                if (!text) return m.reply(`❯❯ 𝗨𝗦𝗢 𝗜𝗡𝗖𝗢𝗥𝗥𝗘𝗖𝗧𝗢\n\n指令: .${command} [término]`);

                m.react('🔍');

                try {
                    const result = await wikipediaSearch(text);

                    if (!result || !result.answer) {
                        m.react('❌');
                        return m.reply(`❯❯ 𝗘𝗥𝗥𝗢𝗥: No se detectaron resultados para "${text}".`);
                    }

                    const { title, answer, source } = result;

                    const mensaje = `❯❯ 𝗪𝗜𝗞𝗜𝗣𝗘𝗗𝗜𝗔 𝗦𝗘𝗔𝗥𝗖𝗛 𝗥𝗘𝗦𝗨𝗟𝗧𝗦\n\n` +
                                  `❖ 𝗧𝗜𝗧𝗨𝗟𝗢: ${title}\n` +
                                  `❖ 𝗙𝗨𝗘𝗡𝗧𝗘: ${source}\n\n` +
                                  `❖ 𝗥𝗘𝗦𝗨𝗠𝗘𝗡:\n${answer.trim()}`;

                    const thumbUrl = typeof img === 'function' ? img(conn) : null;

                    if (thumbUrl) {
                        await conn.sendMessage(m.chat, {
                            product: {
                                productImage: {
                                    url: thumbUrl
                                },
                                title: "WIKIPEDIA SEARCH",
                                description: `Información sobre: ${title}`,
                                retailerId: "1466",
                                productId: "37199733896340479",
                                productImageCount: 1,
                            },
                            businessOwnerJid: "50432955554@s.whatsapp.net",
                            footer: mensaje
                        }, { messageType: 'product', quoted: m });
                    } else {
                        await conn.sendMessage(m.chat, { text: mensaje }, { quoted: m });
                    }

                    m.react('✅');

                } catch (e) {
                    console.error(e);
                    m.react('❌');
                    m.reply('❯❯ 𝗘𝗥𝗥𝗢𝗥: Ocurrió un problema al consultar Wikipedia.');
                }
            }
        }
    }
};
