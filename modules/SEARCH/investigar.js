import { searchWeb, aiChat } from '../../src/utils/local-api.js';

export const downloadsModule = {
    category: 'search',
    commands: {
        investigar: {
            name: 'investigar',
            alias: ['investigacion', 'inv', 'research'],
            run: async (m, { conn, text, command, usedPrefix }) => {
                if (!text?.trim()) {
                    return conn.reply(m.chat, `*Uso:* ${usedPrefix + command} <tema o consulta a investigar>`, m);
                }

                const queryParam = text.trim();

                try {
                    const results = await searchWeb(queryParam, 6);
                    if (!results.length) {
                        return conn.reply(m.chat, `⚠️ No se pudo obtener información para la investigación: "${queryParam}"`, m);
                    }

                    const contexto = results.map((r, i) =>
                        `[${i + 1}] ${r.title}\n${r.snippet}\nFuente: ${r.link}`
                    ).join('\n\n');

                    const answer = await aiChat(
                        `Investiga y responde en español la siguiente consulta usando estos resultados de búsqueda:\n\nConsulta: ${queryParam}\n\nResultados:\n${contexto}\n\nDa una respuesta clara, resumida y útil.`,
                        { system: 'Eres un asistente que investiga temas y responde con información clara en español.' }
                    );

                    let outputMessage = `🔍 *RESULTADO DE LA INVESTIGACIÓN*\n\n`;
                    outputMessage += `📌 *Consulta:* ${queryParam}\n\n`;
                    outputMessage += `💡 *Respuesta:*\n${answer}\n\n`;

                    const sources = results.slice(0, 5);
                    outputMessage += `📚 *FUENTES CONSULTADAS* (${sources.length}):\n`;
                    sources.forEach((source, index) => {
                        outputMessage += `${index + 1}. *${source.title || 'Fuente sin título'}*\n🔗 ${source.link}\n`;
                    });

                    await global.inapp({ chat: m.chat, conn: conn, text: outputMessage.trim(), title: name(conn) });

                } catch (error) {
                    console.error('Error en comando investigar:', error);
                    const safeError = (error.message || 'Error desconocido').replace(/https?:\/\/[^\s]+/g, '[URL]');
                    await conn.reply(m.chat, `❌ Error al realizar la investigación:\n\n${safeError}`, m);
                }
            }
        }
    }
};
