import * as pix from 'pixcore';
import fetch from 'node-fetch';
import { dispatchMediaTask } from '../../src/workers/workerPool.js';
import { ytsearch, youtubeDownload } from '../../src/scrapers/kirito.js';

const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

function parseDurationToSeconds(duracion) {
    if (!duracion || typeof duracion !== 'string') return 0;
    const parts = duracion.trim().split(':').map(Number);
    if (parts.some(n => Number.isNaN(n))) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 1) return parts[0];
    return 0;
}

function extractVideoIdFromUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const match = url.match(/(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?(?:.*&)?v=))([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : '';
}

async function getOptimizedThumbnail(url) {
    if (!url) return Buffer.alloc(0);
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`HTTP Error: ${res.status}`);
    const inputBuffer = Buffer.from(await res.arrayBuffer());

    const resizedBuffer = await (await pix.read(inputBuffer))
        .resize(300, 220, { fit: 'cover' })
        .jpeg({ quality: 70 })
        .toBuffer();

    return resizedBuffer;
}

async function buscarYouTubeKirito(query) {
    if (extractVideoIdFromUrl(query)) {
        const id = extractVideoIdFromUrl(query);
        const results = await ytsearch(`https://www.youtube.com/watch?v=${id}`, 1).catch(() => []);
        if (results.length) return results[0];
        return { id, url: `https://www.youtube.com/watch?v=${id}`, title: 'Video de YouTube', canal: 'YouTube', duracion: '0:00', miniatura: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, vistas: '0', publicado: '' };
    }
    const results = await ytsearch(query, 1);
    return results[0] || null;
}

async function descargarMusicaKirito(videoUrl) {
    const data = await youtubeDownload(videoUrl, 'audio');
    if (!data?.url) throw new Error('No se encontró el enlace de descarga.');
    return {
        title: data.title,
        downloadURL: data.url
    };
}

export const downloadsModule = {
    category: 'descargas',
    commands: {
        youtube_audio: {
            name: 'play',
            alias: ['audio', 'mp3', 'playaudio'],
            run: async (m, { conn, text, command, usedPrefix }) => {
                if (!text?.trim()) return conn.reply(m.chat, `*Uso:* ${usedPrefix + command} <búsqueda o enlace>`, m);

                const isDocument = /mp3$/i.test(command);

                try {
                    let videoSearchResult = null;

                    try {
                        videoSearchResult = await buscarYouTubeKirito(text.trim());
                    } catch (searchErr) {
                        return conn.reply(m.chat, searchErr?.message || 'Error de conexión con el servicio de búsqueda de YouTube. Intenta de nuevo.', m);
                    }

                    if (!videoSearchResult) return conn.reply(m.chat, 'No se encontraron resultados de YouTube.', m);

                    const durationSeconds = parseDurationToSeconds(videoSearchResult.duracion);
                    const maxDurationSeconds = 3600;
                    const videoId = extractVideoIdFromUrl(videoSearchResult.url) || (extractVideoIdFromUrl(text.trim()) ?? '');

                    if (durationSeconds > maxDurationSeconds) {
                        return conn.reply(m.chat,
                            `El video excede el tiempo máximo permitido (${maxDurationSeconds / 60} minutos).\n` +
                            `TÍTULO: ${videoSearchResult.title || 'No disponible'}\n` +
                            `DURACIÓN: ${videoSearchResult.duracion || durationSeconds + ' segundos'}`, m);
                    }

                    const videoUrl = videoSearchResult.url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : text.trim());
                    const thumbUrl = videoSearchResult.miniatura || '';

                    let thumbnailBuffer;
                    try {
                        thumbnailBuffer = await getOptimizedThumbnail(thumbUrl);
                    } catch (e) {
                        thumbnailBuffer = Buffer.alloc(0);
                    }

                    const infoMessage = `TÍTULO: ${videoSearchResult.title || 'No disponible'}\n` +
                        `CANAL: ${videoSearchResult.canal || 'No disponible'}\n` +
                        `DURACIÓN: ${videoSearchResult.duracion || 'No disponible'}\n` +
                        `VISTAS: ${Number(videoSearchResult.vistas)?.toLocaleString() || 'No disponible'}\n` +
                        `FECHA: ${videoSearchResult.publicado || 'No disponible'}\n\n` +
                        `${videoUrl}`;

                    await conn.sendPreviewMessage(m.chat, infoMessage, {
                        type: 1,
                        ratio: 'landscape',
                        url: videoUrl,
                        thumbnail: thumbUrl,
                        title: videoSearchResult.title,
                        body: global.developer,
                        quoted: m,
                        mentions: [m.sender],
                        contextInfo: {
                            ...global.channelInfo
                        }
                    });

                    (async () => {
                        try {
                            const scraperResult = await descargarMusicaKirito(videoUrl);
                            const downloadUrl = scraperResult.downloadURL;

                            const workerResponse = await dispatchMediaTask({ type: 'download_buffer', url: downloadUrl });
                            if (!workerResponse || !workerResponse.buffer) throw new Error('Error al descargar el búfer de audio desde el worker.');

                            const audioTitle = scraperResult.title || videoSearchResult.title;
                            const caption = `${audioTitle}`;

                            if (isDocument) {
                                let processedThumbnail = Buffer.alloc(0);
                                try {
                                    const thumbRes = await fetch(thumbUrl, { headers: { 'User-Agent': UA } }).then(res => res.arrayBuffer());
                                    processedThumbnail = await (await pix.read(Buffer.from(thumbRes)))
                                        .resize(300, 300, { fit: 'cover' })
                                        .jpeg({ quality: 80 })
                                        .toBuffer();
                                } catch (e) {
                                    processedThumbnail = Buffer.alloc(0);
                                }

                                await conn.sendMessage(m.chat, {
                                    document: workerResponse.buffer,
                                    mimetype: 'audio/mpeg',
                                    fileName: `${audioTitle}.mp3`,
                                    caption: caption,
                                    jpegThumbnail: processedThumbnail,
                                    contextInfo: { ...global.channelInfo }
                                }, { quoted: m });
                            } else {
                                await conn.sendMessage(m.chat, {
                                    audio: workerResponse.buffer,
                                    mimetype: 'audio/mpeg',
                                    ptt: false,
                                    caption: caption
                                }, { quoted: m });
                            }
                        } catch (parallelError) {
                            const errMsg = parallelError?.message || String(parallelError);
                            conn.reply(m.chat, `Error al procesar la descarga de audio: ${errMsg}`, m);
                        }
                    })();

                } catch (error) {
                    const mainErrMsg = error?.message || String(error) || 'Error interno no especificado';
                    conn.reply(m.chat, `Error: ${mainErrMsg}`, m);
                }
            }
        }
    }
};
