import * as pix from 'pixcore';
import fetch from 'node-fetch';
import { AUDIO_MAX_BYTES, downloadMediaToFile, cleanupMediaFile } from '../../src/utils/kirito-media.js';
import { ytsearch, youtubeDownload, youtubeFallbackToFile } from '../../src/scrapers/kirito.js';

const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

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
    if (!data?.url && !data?.filePath) throw new Error('No se encontró el enlace de descarga.');
    return {
        title: data.title,
        downloadURL: data.url,
        filePath: data.filePath || null,
        tempDir: data.tempDir || null,
        miniatura: data.miniatura || '',
        mime: data.mime || 'audio/mpeg',
        ext: data.ext || 'mp3',
        headers: data.headers || undefined,
        source: data.source || null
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

                    const videoId = extractVideoIdFromUrl(videoSearchResult.url) || (extractVideoIdFromUrl(text.trim()) ?? '');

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

                            let audioFile = null;
                            let tempDir = scraperResult.tempDir || null;
                            let audioMime = scraperResult.mime || 'audio/mpeg';
                            let audioExt = scraperResult.ext || 'mp3';
                            try {
                                audioFile = scraperResult.filePath
                                    || (await downloadMediaToFile(scraperResult.downloadURL, AUDIO_MAX_BYTES, scraperResult.headers)).path;
                            } catch (dlErr) {
                                const fb = await youtubeFallbackToFile(videoUrl, true, AUDIO_MAX_BYTES, scraperResult.source);
                                audioFile = fb.path;
                                tempDir = fb.tempDir;
                                audioMime = fb.mime || audioMime;
                                audioExt = fb.ext || audioExt;
                            }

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
                                    document: { url: audioFile },
                                    mimetype: audioMime,
                                    fileName: `${audioTitle}.${audioExt}`,
                                    caption: caption,
                                    jpegThumbnail: processedThumbnail,
                                    contextInfo: { ...global.channelInfo }
                                }, { quoted: m });
                            } else {
                                await conn.sendMessage(m.chat, {
                                    audio: { url: audioFile },
                                    mimetype: audioMime,
                                    ptt: false,
                                    caption: caption
                                }, { quoted: m });
                            }
                            await cleanupMediaFile(audioFile, tempDir);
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
