import fsp from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { soundcloudDownload } from '../../src/scrapers/zen/soundcloud.js';
import { runtimePath } from '../../src/utils/kirito-tmp.js';
import { AUDIO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

const execFileAsync = promisify(execFile);

async function hlsToMp3(hlsUrl) {
    const filePath = runtimePath('soundcloud', 'mp3');
    await execFileAsync('ffmpeg', [
        '-v', 'quiet',
        '-i', hlsUrl,
        '-vn',
        '-c:a', 'libmp3lame',
        '-b:a', '160k',
        '-y', filePath
    ], { timeout: 120000 });
    return filePath;
}

export const soundcloudModule = {
    category: 'descargas',
    commands: {
        soundcloud: {
            name: 'soundcloud',
            alias: ['scdl', 'soundclouddl'],
            run: async (m, { conn, args }) => {
                const input = args.join(' ').trim();
                if (!input) return m.reply(`> ⌕ USO: .soundcloud <enlace o búsqueda>\n> Ej: .soundcloud https://soundcloud.com/edsheeran/shape-of-you`);

                await m.react('⏳');
                let filePath = null;
                try {
                    const track = await soundcloudDownload(input);

                    if (/\.m3u8/i.test(track.url)) {
                        filePath = await hlsToMp3(track.url);
                    } else {
                        const dl = await downloadMediaToFile(track.url, AUDIO_MAX_BYTES);
                        filePath = dl.path;
                    }

                    const ext = /\.mp3$/i.test(filePath) ? 'mp3' : (track.ext || 'mp3');
                    const mime = ext === 'mp3' ? 'audio/mpeg' : 'audio/mp4';
                    await conn.sendMessage(m.chat, {
                        document: { url: filePath },
                        mimetype: mime,
                        fileName: `${track.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 100)}.${ext}`,
                        caption: `♫ SOUNDCLOUD\n◈ TÍTULO: ${track.title}\n◈ AUTOR: ${track.author}\n◈ DURACIÓN: ${track.duration}\n${global.developer}`
                    }, { quoted: m });

                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    const hint = /ENOENT|ffmpeg/i.test(e.message || '') ? '\n> (El servidor no tiene ffmpeg instalado)' : '';
                    return m.reply(`> ⚔ No pude descargar esa pista de SoundCloud.\n> ${e.message?.slice(0, 120) || ''}${hint}`);
                } finally {
                    if (filePath) await fsp.rm(filePath, { force: true }).catch(() => {});
                }
            }
        }
    }
};
