import { ocrImage } from '../../src/utils/local-api.js';

export const ocrCommand = {
    category: 'tools',
    commands: {
        ocr: {
            name: 'ocr',
            alias: ['extraertexto'],
            run: async (m, { conn }) => {
                try {
                    const quoted = m.quoted ? m.quoted : m;
                    const mime = (quoted.msg || quoted).mimetype || '';

                    if (!/image/.test(mime)) {
                        return await conn.sendMessage(
                            m.chat,
                            { text: '⚠️ Por favor, responde o envía una imagen para extraer el texto.' },
                            { quoted: m }
                        );
                    }

                    await conn.sendMessage(m.chat, { text: '⏳ Procesando imagen y escaneando texto...' }, { quoted: m });

                    let mediaBuffer;
                    if (typeof quoted.download === 'function') {
                        mediaBuffer = await quoted.download();
                    } else if (typeof conn.downloadMediaMessage === 'function') {
                        mediaBuffer = await conn.downloadMediaMessage(quoted);
                    }

                    if (!mediaBuffer || !Buffer.isBuffer(mediaBuffer)) {
                        return await conn.sendMessage(
                            m.chat,
                            { text: '❌ No se pudo descargar el archivo de la imagen.' },
                            { quoted: m }
                        );
                    }

                    const extractedText = (await ocrImage(mediaBuffer, mime || 'image/jpeg')).trim();
                    const responseMessage = `📄 *TEXTO DETECTADO (OCR)*\n\n${extractedText}`;

                    await conn.sendMessage(m.chat, { text: responseMessage }, { quoted: m });

                } catch (error) {
                    const errorReport = `❌ *REPORTE DE ERROR INTERNO*\n\n` +
                                        `• *Módulo:* ocr.js\n` +
                                        `• *Comando:* ocr\n` +
                                        `• *Error:* ${error.message}\n\n` +
                                        `*Trazado de la pila (Stack):*\n\`\`\`${error.stack}\`\`\``;

                    try {
                        await conn.sendMessage(m.chat, { text: errorReport }, { quoted: m });
                    } catch (sendError) {
                        console.error('Incapaz de transmitir el reporte de error al chat de origen:', sendError);
                    }
                }
            }
        }
    }
};
