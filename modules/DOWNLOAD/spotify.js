import { spotifyDl, spotifySearchText } from '../../src/scrapers/kirito.js';
import { isLimitError } from '../../src/utils/kiritoLimit.js';

export const spotifyDownloadModule = {
    category: 'descargas',
    commands: {
        spotify: {
            name: 'spotify',
            alias: ['spt', 'sp', 'music'],
            run: async (m, { conn, text, usedPrefix, command }) => {
                if (!text) return m.reply(`> ✎ USO: ${usedPrefix + command} <nombre de la canción o URL>`);

                await m.react('🕓');

                const SEARCH_URL = 'https://dixhub.one/v1/s/spotify';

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

                        if (!result) {
                            const searchRes = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(text)}&limit=1&apikey=${apikey}`);
                            const searchData = await searchRes.json();
                            if (searchData?.success && searchData?.data?.results?.length) {
                                const r = searchData.data.results[0];
                                result = {
                                    title: r.title,
                                    artist: r.artist,
                                    album: r.album,
                                    duration: r.duration,
                                    year: r.year || 'Desconocido',
                                    image: r.image,
                                    link: r.link
                                };
                            }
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
                        await conn.sendMessage(m.chat, {
                            document: { url: pista.url },
                            mimetype: 'audio/mpeg',
                            fileName: `${pista.title || trackInfo.title}.mp3`
                        }, { quoted: m });
                        await m.react('✅');
                    } else {
                        await m.react('✖️');
                        m.reply('> ⚔ ERROR: No se pudo generar el enlace de descarga.');
                    }

                } catch (e) {
                    await m.react('✖️');
                    if (isLimitError(e)) return m.reply('> ⚔ El servicio de búsqueda alcanzó su límite temporal. Intenta de nuevo más tarde.');
                    m.reply(`> ⚔ Lo siento no se pudo descargar el archivo`);
                }
            }
        }
    }
};
