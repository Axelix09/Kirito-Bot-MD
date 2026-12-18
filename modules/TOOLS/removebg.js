import { removebg } from '../../src/scrapers/removebg.js';

export const removebgCommand = {
    category: 'tools',
    commands: {
        removebg: {
            name: 'removebg',
            alias: ['sinfondo', 'rmbg'],
            run: async (m, { conn }) => {
                try {
                    const quoted = m.quoted ? m.quoted : m;
                    const mime = (quoted.msg || quoted).mimetype || '';

                    if (!/image/.test(mime)) {
                        return await conn.sendMessage(
                            m.chat,
                            { text: '⚠️ Por favor, responde o envía una imagen para quitarle el fondo.' },
                            { quoted: m }
                        );
                    }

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

                    const resultado = await removebg(mediaBuffer);

                    const captionText = `🖼️ *FONDO REMOVIDO*\n\n• *Fuente:* ${resultado.fuente}`;

                    await conn.sendMessage(
                        m.chat,
                        {
                            image: resultado.buffer,
                            caption: captionText
                        },
                        { quoted: m }
                    );

                } catch (error) {
                    await conn.sendMessage(
                        m.chat,
                        { text: `❌ No se pudo quitar el fondo de la imagen.\n> ${error.message?.slice(0, 150)}` },
                        { quoted: m }
                    ).catch(sendError => {
                        console.error('Incapaz de transmitir el reporte de error al chat de origen:', sendError);
                    });
                }
            }
        }
    }
};
