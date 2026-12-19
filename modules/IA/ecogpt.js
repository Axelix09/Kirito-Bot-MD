import { aiChat } from '../../src/utils/local-api.js';

const userSessions = new Map();

export const ecoGptCommand = {
  category: 'ai',
  commands: {
    ecogpt: {
      name: 'ecogpt',
      alias: ['eco'],
      run: async (m, { conn, text, usedPrefix, command }) => {
        if (!text) {
          return conn.sendMessage(m.chat, {
            text: `[ ✰ ] Escribe tu *pregunta* para EcoGPT.\n\n*Ejemplos:*\n> ${usedPrefix + command} ¿Quién eres?\n> ${usedPrefix + command} reset ← borra contexto`
          }, { quoted: m });
        }

        const userId = m.sender;

        if (/^reset$/i.test(text.trim())) {
          userSessions.delete(userId);
          return conn.sendMessage(m.chat, { text: '[ ✅ ] Contexto reiniciado.' }, { quoted: m });
        }

        await m.react('🕓');

        try {
          const history = userSessions.get(userId) || [];
          const contexto = history.length
            ? `[Conversación anterior]\n${history.map(h => `${h.role === 'user' ? 'Usuario' : 'IA'}: ${h.content}`).join('\n')}\n\n`
            : '';

          const respuestaTexto = await aiChat(`${contexto}Usuario: ${text.trim()}`, {
            system: 'Eres EcoGPT, un asistente útil que responde en español.'
          });

          userSessions.set(userId, [...history.slice(-8), { role: 'user', content: text.trim() }, { role: 'assistant', content: respuestaTexto }]);

          const mensajeFormateado = respuestaTexto || '_Sin respuesta._';
          const channelInfo = global.channelInfo || {};

          await conn.sendPreviewMessage(m.chat, mensajeFormateado, {
            type: 3,
            ratio: 'landscape',
            url: global.surl ? global.surl(conn) : 'https://whatsapp.com',
            thumbnail: typeof img === 'function' ? img(conn) : null,
            title: 'ECOGPT',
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
          await m.react('✖️');
          await conn.sendMessage(m.chat, { text: `[ ✖️ ] Error:\n${e.message || 'desconocido'}` }, { quoted: m });
        }
      }
    }
  }
};
