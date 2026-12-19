import { aiChat } from '../../src/utils/local-api.js';

export const autoResponderModule = {
    commands: {
        autoresponder_pro: {

            async before(m, { conn, chat, channelInfo }) {
                try {
                    if (!m.isGroup || !chat?.autoresponder) return false;
                    if (m.isBaileys || m.fromMe) return false;

                    const rawText = (m.text || '').trim();
                    if (!rawText) return false;

                    const text = rawText.toLowerCase();

                    const activePrefixes = ['.', '#', '/', '!'];
                    if (activePrefixes.some(p => text.startsWith(p))) return false;

                    const botJid = conn.decodeJid(conn.user?.id || '');
                    const botLid = conn.decodeJid(conn.user?.lid || '');

                    const mentions = (m.mentionedJid || []).map(j => conn.decodeJid(j));

                    const isMentioned = (botJid && mentions.includes(botJid)) || (botLid && mentions.includes(botLid));

                    const quotedSender = m.quoted ? conn.decodeJid(m.quoted.sender) : null;
                    const isQuotedBot = quotedSender && (quotedSender === botJid || quotedSender === botLid);

                    const hasBotWord = /\bbot\b/i.test(text);

                    if (!isMentioned && !isQuotedBot && !hasBotWord) return false;

                    const cleanText = rawText.replace(/@\d+/g, '').replace(/\bbot\b/gi, '').trim();
                    const queryText = cleanText.length > 0 ? cleanText : rawText;

                    const normalizedText = queryText.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

                    const reply = await aiChat(normalizedText, {
                        system: 'Eres un asistente amigable que responde en español de forma breve.'
                    }).catch(() => '');

                    if (reply && reply.trim() !== '') {
                        await conn.sendPreviewMessage(m.chat, reply.trim(), {
                            type: 3,
                            ratio: 'landscape',
                            url: global.surl ? global.surl(conn) : 'https://whatsapp.com',
                            thumbnail: typeof img === 'function' ? img(conn) : null,
                            title: name(conn),
                            body: 'Sistema de Auto-Respuesta',
                            quoted: m
                        }).catch(() => null);

                        return true;
                    }
                } catch (e) {
                    console.error('Error en Autoresponder:', e);
                }
                return false;
            }
        }
    }
};
