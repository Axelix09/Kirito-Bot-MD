import fs from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runFfmpeg } from '../../src/utils/ffmpeg.js';

export const tomp3Command = {
    category: 'tools',
    commands: {
        tomp3: {
            name: 'tomp3',
            alias: ['toaudio'],
            run: async (m, { conn }) => {
                try {
                    let q = m.quoted ? m.quoted : m;
                    let mime = (q.msg || q).mimetype || '';

                    if (!/video/.test(mime)) return m.reply('> ✎ Responde a un *video*.');

                    await m.react('🕓');

                    let buffer = await q.download();
                    if (!buffer) return m.reply('> ⚔ Error al obtener buffer.');

                    const tempVideo = join(tmpdir(), `v_${Date.now()}.mp4`);
                    const tempAudio = join(tmpdir(), `a_${Date.now()}.mp3`);

                    fs.writeFileSync(tempVideo, buffer);

                    try {
                        await runFfmpeg(['-y', '-i', tempVideo, '-vn', '-acodec', 'libmp3lame', '-ab', '128k', tempAudio]);
                    } catch (err) {
                        if (fs.existsSync(tempVideo)) fs.unlinkSync(tempVideo);
                        await m.react('✖️');
                        return m.reply(`> ⚔ Error en conversión: ${err.message}`);
                    }

                    {
                        if (fs.existsSync(tempVideo)) fs.unlinkSync(tempVideo);

                        const audioBuffer = fs.readFileSync(tempAudio);

                        await conn.sendMessage(m.chat, { 
                            audio: audioBuffer, 
                            mimetype: 'audio/mpeg'
                        }, { quoted: m });

                        await m.react('✅');

                        if (fs.existsSync(tempAudio)) fs.unlinkSync(tempAudio);
                    }

                } catch (e) {
                    await m.react('✖️');
                    m.reply(`> ⚔ Error: ${e.message}`);
                }
            }
        }
    }
};