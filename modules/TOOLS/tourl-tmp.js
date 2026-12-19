import { fileTypeFromBuffer } from "file-type";
import { uploadFile } from "../../src/utils/local-api.js";

export const tmpUploadCommand = {
    category: 'tools',
    commands: {
        tmp: {
            name: 'tmp',
            alias: ['temporal', 'tmptime'],
            run: async (m, { conn, command }) => {
                let targets = [];

                let q = m.quoted ? m.quoted : m;

                if (typeof q.getAlbum === 'function') {
                    try {
                        targets = await q.getAlbum();
                    } catch (e) {
                        targets = [];
                    }
                } else if (typeof m.getAlbum === 'function') {
                    try {
                        targets = await m.getAlbum();
                    } catch (e) {
                        targets = [];
                    }
                } else if (Array.isArray(m.album)) {
                    targets = m.album;
                } else if (Array.isArray(q.album)) {
                    targets = q.album;
                }

                if (!targets || targets.length === 0) {
                    let mime = (q.msg || q).mimetype || '';
                    if (mime || (q.msg || q).fileSha256 || q.download) {
                        targets = [q];
                    }
                }

                if (!targets || targets.length === 0) {
                    return m.reply(`> ✰⋆͙̈ Responde a una imagen, video, audio, documento o un álbum con el comando ➠ *${command}*`);
                }

                await m.react('🕒');

                try {
                    let uploadedFiles = [];

                    for (const item of targets) {
                        try {
                            let mime = (item.msg || item).mimetype || '';
                            let buffer = await item.download();
                            if (!buffer) continue;

                            const type = await fileTypeFromBuffer(buffer);
                            const fileName = `tmp_${Date.now()}_${Math.floor(Math.random() * 1000)}.${type?.ext || 'bin'}`;

                            const uploaded = await uploadFile(buffer, fileName, mime || type?.mime || 'application/octet-stream');
                            uploadedFiles.push(uploaded);
                        } catch (err) {
                            continue;
                        }
                    }

                    if (uploadedFiles.length > 0) {
                        let txt = `*── 「 ARCHIVOS TEMPORALES 」 ──*\n\n`;

                        uploadedFiles.forEach((file, index) => {
                            if (uploadedFiles.length === 1) {
                                txt += `▢ *URL:* ${file.url}\n\n`;
                            } else {
                                txt += `*${index + 1}.* ${file.url}\n`;
                            }
                        });

                        txt += `> *El enlace expira automáticamente.*`;

                        await conn.sendMessage(m.chat, { text: txt }, { quoted: m });
                        await m.react('✅');
                    } else {
                        await m.react('❌');
                        m.reply("> ⚔ Error al subir los archivos temporales al servidor.");
                    }
                } catch (e) {
                    await m.react('❌');
                    m.reply(`> ⚔ *Error Crítico en el Cliente:*\n> ${e.message}`);
                }
            }
        }
    }
};
