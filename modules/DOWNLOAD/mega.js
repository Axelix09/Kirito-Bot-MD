import fsp from 'node:fs/promises';
import { File } from 'megajs';
import { runtimePath } from '../../src/utils/kirito-tmp.js';
import { VIDEO_MAX_BYTES } from '../../src/utils/kirito-media.js';

const MAX_BYTES = VIDEO_MAX_BYTES;

export const megaModule = {
    category: 'descargas',
    commands: {
        mega: {
            name: 'mega',
            alias: ['megadl', 'meganz'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`> ⌕ USO: .mega <enlace de mega.nz>`);
                if (!/mega\.(nz|io)/i.test(args[0])) return m.reply(`> ⚠️ Ingresa un enlace válido de Mega.`);

                await m.react('⏳');
                let filePath = null;
                try {
                    const file = File.fromURL(args[0]);
                    await file.loadAttributes();

                    if (file.size > MAX_BYTES) {
                        return m.reply(`> ⚠️ El archivo pesa ${(file.size / 1048576).toFixed(1)}MB y el máximo es 800MB.`);
                    }

                    const data = await file.downloadBuffer({});
                    filePath = runtimePath('mega', 'bin');
                    await fsp.writeFile(filePath, data);

                    const mb = (data.length / 1048576).toFixed(1);
                    await conn.sendMessage(m.chat, {
                        document: { url: filePath },
                        mimetype: file.mime?.type || 'application/octet-stream',
                        fileName: file.name || 'mega-file',
                        caption: `${file.name || 'Archivo Mega'}\n◈ TAMAÑO: ${mb}MB\n${global.developer}`
                    }, { quoted: m });

                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ No pude descargar el archivo de Mega.\n> ${e.message?.slice(0, 120) || ''}`);
                } finally {
                    if (filePath) await fsp.rm(filePath, { force: true }).catch(() => {});
                }
            }
        }
    }
};
