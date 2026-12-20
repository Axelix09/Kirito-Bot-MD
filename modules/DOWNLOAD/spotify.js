import fsp from 'node:fs/promises';
import { spotifyDl, spotifySearchText } from '../../src/scrapers/kirito.js';
import { AUDIO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

const limpiarNombre = (v) => String(v || '').replace(/[\\/:*?"<>|]/g, '').trim();

export const spotifyDownloadModule = {
    category: 'descargas',
    commands: {
        spotify: {
            name: 'spotify',
            alias: ['spt', 'sp', 'music'],
            run: async (m, { conn, text, usedPrefix, command }) => {
                if (!text) return m.reply(`> ✎ USO: ${usedPrefix + command} <nombre de la canción o URL>`);

                await m.react('🕓');

                try {
                    const isUrl = text.match(/^(https?:\/\/)?(www\.)?(open\.spotify\.com|spotify\.link)\/.+$/gi);
                    let trackUrl = '';
                    let trackInfo = {};

                    if (isUrl) {
                        trackUrl = text;
                        trackInfo = { title: 'Spotify Track', artist: 'Desconocido', album: '-', duration: '-', year: '-' };
                    } else {
                        let result = null;
                        try {
                            const resultados = await spotifySearchText(text, 1);
                            result = resultados[0] || null;
                        } catch (searchErr) {
                            result = null;
                        }

                        if (!result?.link) {
                            await m.react('✖️');
                            return m.reply('> ⚔ ERROR: No se encontraron resultados.');
                        }

                        trackUrl = result.link;
                        trackInfo = result;

                        let txt = `♫ SPOTIFY DOWNLOAD 𝄞\n\n`;
                        txt += `✰ TÍTULO: ${trackInfo.title}\n`;
                        txt += `♛ ARTISTA: ${trackInfo.artist}\n`;
                        txt += `✎ ÁLBUM: ${trackInfo.album}\n`;
                        txt += `⌬ DURACIÓN: ${trackInfo.duration}\n`;
                        txt += `◈ PUBLICADO: ${trackInfo.year || 'Desconocido'}\n\n`;
                        txt += `⌗ Procesando audio, espere un momento...`;

                        if (trackInfo.image) {
                            await conn.sendMessage(m.chat, {
                                image: { url: trackInfo.image },
                                caption: txt
                            }, { quoted: m });
                        } else {
                            await m.reply(txt);
                        }
                    }

                    const pistas = await spotifyDl(trackUrl);
                    const pista = pistas[0];

                    if (pista?.url) {
                        let filePath = null;
                        try {
                            const dl = await downloadMediaToFile(pista.url, AUDIO_MAX_BYTES);
                            filePath = dl.path;
                            const nombre = [limpiarNombre(pista.title || trackInfo.title), limpiarNombre(pista.artist || trackInfo.artist)].filter(Boolean).join(' - ') || 'spotify';
                            await conn.sendMessage(m.chat, {
                                document: { url: filePath },
                                mimetype: 'audio/mpeg',
                                fileName: `${nombre.slice(0, 100)}.mp3`
                            }, { quoted: m });
                            await m.react('✅');
                        } finally {
                            if (filePath) await fsp.rm(filePath, { force: true }).catch(() => {});
                        }
                    } else {
                        await m.react('✖️');
                        m.reply('> ⚔ ERROR: No se pudo generar el enlace de descarga.');
                    }

                } catch (e) {
                    await m.react('✖️');
                    m.reply(`> ⚔ Lo siento no se pudo descargar el archivo\n> ${String(e?.message || '').slice(0, 120)}`);
                }
            }
        }
    }
};
