import { aiChat } from '../../src/utils/local-api.js';
import tts from '../../src/scrapers/tts.js';

const userSessions = new Map();

async function enviarPromptDeepAI(text, userId) {
  const history = userSessions.get(userId) || [];
  const contexto = history.length
    ? `[Conversación anterior]\n${history.map(h => `${h.role === 'user' ? 'Usuario' : 'IA'}: ${h.content}`).join('\n')}\n\n`
    : '';

  const response = await aiChat(`${contexto}Usuario: ${text.trim()}`, {
    system: 'Eres un asistente útil que responde en español de forma clara y breve.'
  });

  userSessions.set(userId, [...history.slice(-6), { role: 'user', content: text.trim() }, { role: 'assistant', content: response }]);
  return response;
}

function limpiarTextoParaTTS(texto) {
  return texto
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`]*`/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_~#`>|[\]()\\{}]/g, " ")
    .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s,.;!?]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function dividirTextoEnFragmentos(texto, maxLongitud = 250) {
  const palabras = texto.split(" ");
  const fragmentos = [];
  let fragmentoActual = "";

  for (const palabra of palabras) {
    if ((fragmentoActual + " " + palabra).trim().length > maxLongitud) {
      fragmentos.push(fragmentoActual.trim());
      fragmentoActual = palabra;
    } else {
      fragmentoActual += (fragmentoActual === "" ? "" : " ") + palabra;
    }
  }

  if (fragmentoActual.trim() !== "") {
    fragmentos.push(fragmentoActual.trim());
  }

  return fragmentos;
}

async function obtenerAudioTTS(texto) {
  const textoLimpio = limpiarTextoParaTTS(texto);

  if (!textoLimpio) {
    throw new Error("El texto procesado quedó vacío para la lectura.");
  }

  const fragmentos = dividirTextoEnFragmentos(textoLimpio, 250);
  const buffers = [];

  for (const fragmento of fragmentos) {
    const bufferFragmento = await tts(fragmento);
    buffers.push(bufferFragmento);
  }

  return Buffer.concat(buffers);
}

export const gptCommand = {
  category: "ai",
  commands: {
    meta: {
      name: "voice",
      run: async (m, { conn, text, usedPrefix, command }) => {
        if (!text) {
          return await conn.sendMessage(m.chat, {
            text: `> ⌗ Hola, escribe tu texto o usa *${usedPrefix + command} reset* para borrar tu contexto de voz.`
          }, { quoted: m });
        }

        const userId = m.sender;

        if (/^reset$/i.test(text.trim())) {
          userSessions.delete(userId);
          return await conn.sendMessage(m.chat, { text: `> ✅ Contexto de voz reiniciado.` }, { quoted: m });
        }

        await m.react("⏳");

        try {
          const respuestaDeepAI = await enviarPromptDeepAI(text, userId);

          if (!respuestaDeepAI) {
            throw new Error("Respuesta vacía de la IA");
          }

          const audioBuffer = await obtenerAudioTTS(respuestaDeepAI);

          await m.react("✅");
          await conn.sendMessage(m.chat, {
            audio: audioBuffer,
            mimetype: "audio/mpeg",
            ptt: false
          }, { quoted: m });

        } catch (e) {
          console.error(e);
          await m.react("❌");
          await conn.sendMessage(m.chat, {
            text: e.message
          }, { quoted: m });
        }
      }
    }
  }
};
