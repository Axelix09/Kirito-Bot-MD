import { ytsearch } from '../../src/scrapers/kirito.js';

export const ytSearchCommand = {
    category: 'search',
    commands: {
        ytsearch: {
            name: 'ytsearch',
            alias: ['yts'],
            run: async (m, { conn, text, command }) => {
                if (!text) return m.reply(`❯❯ 𝗨𝗦𝗢 𝗜𝗡𝗖𝗢𝗥𝗥𝗘𝗖𝗧𝗢\n\n指令: .${command} [término]`);

                m.react('🔍');

                try {
                    const results = await ytsearch(text.trim(), 3);

                    if (!results.length) {
                        m.react('❌');
                        return m.reply(`❯❯ 𝗘𝗥𝗥𝗢𝗥: No se detectaron resultados.`);
                    }

                    let mensaje = `❯❯ 𝗬𝗢𝗨𝗧𝗨𝗕𝗘 𝗦𝗘𝗔𝗥𝗖𝗛 𝗥𝗘𝗦𝗨𝗟𝗧𝗦\n\n`;

                    results.forEach((vid, index) => {
                        const vistasTexto = typeof vid.vistas === 'number' ? vid.vistas.toLocaleString() : (vid.vistas || 'No disponible');
                        mensaje += `*# RESULTADO ${index + 1}*\n` +
                                   `❖ 𝗧𝗜𝗧𝗨𝗟𝗢: ${vid.title || 'No disponible'}\n` +
                                   `❖ 𝗗𝗨𝗥𝗔𝗖𝗜𝗢𝗡: ${vid.duracion || 'No disponible'}\n` +
                                   `❖ 𝗩𝗜𝗦𝗧𝗔𝗦: ${vistasTexto}\n` +
                                   `❖ 𝗔𝗨𝗧𝗢𝗥: ${vid.canal || 'No disponible'}\n` +
                                   `❖ 𝗘𝗡𝗟𝗔𝗖𝗘: ${vid.url || 'No disponible'}\n\n`;
                    });

                    await conn.sendMessage(m.chat, {
                        product: {
                            productImage: {
                                url: results[0].miniatura
                            },
                            title: "YOUTUBE SEARCH",
                            description: `Resultados encontrados para: ${text}`,
                            retailerId: "1466",
                            productId: "37199733896340479",
                            productImageCount: 1,
                        },
                        businessOwnerJid: "50432955554@s.whatsapp.net",
                        footer: mensaje
                    }, { messageType: 'product', quoted: m });

                    m.react('✅');

                } catch (e) {
                    console.error(e);
                    m.react('❌');
                    m.reply('❯❯ 𝗘𝗥𝗥𝗢𝗥: Ocurrió un problema con la búsqueda.');
                }
            }
        }
    }
};
