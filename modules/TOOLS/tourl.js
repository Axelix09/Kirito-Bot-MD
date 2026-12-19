import { fileTypeFromBuffer } from "file-type";
import { uploadFile } from "../../src/utils/local-api.js";

export const uploadCommand = {
    category: 'tools',
    commands: {
        upload: {
            name: 'upload',
            alias: ['tourl', 'kirup'],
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
                    if (mime && /image|video|audio/.test(mime)) {
                        targets = [q];
                    }
                }

                if (!targets || targets.length === 0) {
                    return m.reply(`> ✰⋆͙̈ Responde a una imagen, video, audio o un álbum de imágenes con el comando ➠ *${command}*`);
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
                            const fileName = `file_${Date.now()}_${Math.floor(Math.random() * 1000)}.${type?.ext || 'bin'}`;

                            const uploaded = await uploadFile(buffer, fileName, mime || type?.mime || 'application/octet-stream');
                            uploadedFiles.push(uploaded);
                        } catch (err) {
                            continue;
                        }
                    }

                    if (uploadedFiles.length > 0) {
                        let txt = `*── 「 ARCHIVOS SUBIDOS 」 ──*\n\n`;

                        if (uploadedFiles.length === 1) {
                            let result = uploadedFiles[0];
                            txt += `▢ *URL:* ${result.url}\n\n`;
                        } else {
                            txt += `*Archivos subidos (${uploadedFiles.length}):*\n\n`;
                            uploadedFiles.forEach((file, index) => {
                                txt += `*${index + 1}.* ${file.url}\n`;
                            });
                            txt += `\n`;
                        }

                        txt += `> *Powered by: Axelix09.*`;

                        await conn.sendMessage(m.chat, { text: txt }, { quoted: m });
                        await m.react('✅');
                    } else {
                        await m.react('❌');
                        m.reply("> ⚔ Error al subir los archivos al servidor.");
                    }
                } catch (e) {
                    await m.react('❌');
                    m.reply(`> ⚔ Error: ${e.message}`);
                }
            }
        }
    }
};
