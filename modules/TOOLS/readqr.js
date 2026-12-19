import { readQr } from '../../src/utils/local-api.js';

export const downloadsModule = {
    category: 'tools',
    commands: {
        readqr: {
            name: 'readqr',
            alias: ['leerqr', 'qrreader', 'scanqr'],
            run: async (m, { conn, text, command, usedPrefix }) => {
                const q = m.quoted ? m.quoted : m;
                const mime = (q.msg || q).mimetype || '';

                try {
                    let buffer;
                    let mimetype = mime || 'image/png';

                    if (text && text.trim().startsWith('http')) {
                        const res = await fetch(text.trim());
                        if (!res.ok) throw new Error(`HTTP ${res.status}`);
                        buffer = Buffer.from(await res.arrayBuffer());
                        mimetype = (res.headers.get('content-type') || 'image/png').split(';')[0];
                    } else if (/image/.test(mime)) {
                        buffer = await q.download();
                        if (!buffer) {
                            return conn.reply(m.chat, `❌ No se pudo descargar la imagen para leer el QR.`, m);
                        }
                    } else {
                        return conn.reply(m.chat, `*Uso:* ${usedPrefix + command} <URL de la imagen>\nO responde/envía una imagen con el comando.`, m);
                    }

                    const qrText = await readQr(buffer, mimetype);

                    const outputMessage = `✅ *LECTURA DE CÓDIGO QR*\n\n` +
                        `📄 *Resultado:*\n${qrText || 'Sin texto detectado.'}`;

                    await conn.reply(m.chat, outputMessage.trim(), m);

                } catch (error) {
                    console.error('Error en comando readqr:', error);
                    const safeError = (error.message || 'Error desconocido').replace(/https?:\/\/[^\s]+/g, '[URL]');
                    await conn.reply(m.chat, `❌ Error al leer el código QR:\n\n${safeError}`, m);
                }
            }
        }
    }
};
