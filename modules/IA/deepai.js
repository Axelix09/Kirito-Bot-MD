import { aiChat } from '../../src/utils/local-api.js';

const userSessions = new Map();

export const deepAiModule = {
  category: 'ai',
  commands: {
    deepai: {
      name: 'deepai',
      alias: ['ai2'],
      run: async (m, { conn, text, usedPrefix, command }) => {
        if (!text) {
          return conn.sendMessage(m.chat, {
            text: `[ ✰ ] Escribe tu *pregunta* para DeepAI.\n\n*Ejemplos:*\n> ${usedPrefix + command} ¿Quién eres?\n> ${usedPrefix + command} reset ← borra contexto`
          }, { quoted: m });
        }

        const userId = m.sender;

        if (/^reset$/i.test(text.trim())) {
          userSessions.delete(userId);
          return conn.sendMessage(m.chat, { text: '[ ✅ ] Contexto reiniciado.' }, { quoted: m });
        }

        await m.react('⏳');

        try {
          const history = userSessions.get(userId) || [];
          const contexto = history.length
            ? `[Conversación anterior]\n${history.map(h => `${h.role === 'user' ? 'Usuario' : 'IA'}: ${h.content}`).join('\n')}\n\n`
            : '';

          const respuestaTexto = await aiChat(`${contexto}Usuario: ${text.trim()}`, {
            system: 'Eres un asistente útil que responde en español.'
          });

          userSessions.set(userId, [...history.slice(-8), { role: 'user', content: text.trim() }, { role: 'assistant', content: respuestaTexto }]);

          const channelInfo = global.channelInfo || {};

          await conn.sendPreviewMessage(m.chat, respuestaTexto, {
            type: 3,
            ratio: 'landscape',
            url: global.surl ? global.surl(conn) : 'https://whatsapp.com',
            thumbnail: typeof img === 'function' ? img(conn) : null,
            title: 'DEEPAI',
            body: 'CATEGORÍA: Inteligencia Artificial',
            quoted: m,
            mentions: [m.sender],
            contextInfo: {
              ...channelInfo,
              mentionedJid: [m.sender]
            }
          });

          await m.react('✅');
        } catch (e) {
          console.error(e);
          await m.react('❌');
          await conn.sendMessage(m.chat, {
            text: `> ⚔ ERROR: No se pudo conectar con el núcleo DEEPAI.`
          }, { quoted: m });
        }
      }
    }
  }
};
