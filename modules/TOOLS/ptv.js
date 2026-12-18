import { downloadMediaMessage } from '@whiskeysockets/baileys';

export const ptvCommand = {
    category: 'tools',
    commands: {
        ptv: {
            name: 'ptv',
            alias: ['videonota', 'notadevideo'],
            run: async (m, { conn }) => {
                const quoted = m.quoted ? m.quoted : m;
                const mime = (quoted.msg || quoted).mimetype || '';

                if (!/video/.test(mime)) {
                    return await conn.sendMessage(m.chat, { 
                        text: '❌ Responde a un video o adjunta uno para convertirlo en nota de video (PTV).' 
                    }, { quoted: m });
                }

                const media = await downloadMediaMessage(quoted, 'buffer', {});

                await conn.sendMessage(
                    m.chat,
                    {
                        video: media,
                        ptv: true,
                        mimetype: 'video/mp4',
                        contextInfo: {
                            isForwarded: true,
                            forwardingScore: 999,
                            forwardedNewsletterMessageInfo: {
                                newsletterJid: '120363429339168954@newsletter',
                                newsletterServerId: 100,
                                newsletterName: name(conn)
                            }
                        }
                    },
                    {
                        quoted: {
                            key: {
                                remoteJid: m.chat,
                                fromMe: false,
                                id: 'A59B994B0AA8DC32D6ABC580A151A811',
                                participant: m.sender
                            },
                            message: {
                                extendedTextMessage: {
                                    text: "hola",
                                    contextInfo: {
                                        isForwarded: true,
                                        forwardingScore: 999,
                                        forwardedNewsletterMessageInfo: {
                                            newsletterJid: '120363429339168954@newsletter',
                                            newsletterServerId: 100,
                                            newsletterName: 'Canal Oficial'
                                        },
                                        mentionedJid: [
                                            m.sender
                                        ],
                                        participant: m.sender,
                                        stanzaId: "A59B994B0AA8DC32D6ABC580A151A811"
                                    }
                                }
                            }
                        }
                    }
                );
            }
        }
    }
};
