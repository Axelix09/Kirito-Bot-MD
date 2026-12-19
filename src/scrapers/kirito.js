import axios from 'axios';
import https from 'node:https';
import { downloadMediaToFile } from '../utils/kirito-media.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export const extractVideoId = (input) => {
    const texto = String(input || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(texto)) return texto;
    const match = texto.match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([A-Za-z0-9_-]{11})/);
    return match ? match[1] : null;
};

export const isYoutubeUrl = (value) => {
    try {
        const u = new URL(String(value).includes('://') ? value : `https://${value}`);
        const host = u.hostname.toLowerCase().replace(/^www\./, '');
        return ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(host);
    } catch {
        return false;
    }
};

const duracionTexto = (total) => {
    const n = Math.max(0, Math.round(Number(total) || 0));
    const h = Math.floor(n / 3600);
    const m = Math.floor((n % 3600) / 60);
    const s = n % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};

export async function ytsearch(query, limit = 10) {
    const texto = String(query || '').trim();
    if (!texto) throw new Error('Debes escribir qué buscar en YouTube.');

    const payload = {
        context: { client: { hl: 'es', gl: 'US', clientName: 'WEB', clientVersion: '2.20240105.01.00' } },
        query: texto
    };

    const { data } = await axios.post('https://www.youtube.com/youtubei/v1/search', payload, {
        headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
        timeout: 12000
    });

    const results = [];
    const extractVideos = (obj) => {
        if (Array.isArray(obj)) {
            for (const item of obj) extractVideos(item);
        } else if (typeof obj === 'object' && obj !== null) {
            if (obj.videoRenderer) results.push(obj.videoRenderer);
            else for (const key of Object.keys(obj)) extractVideos(obj[key]);
        }
    };
    extractVideos(data);

    const items = [];
    for (const item of results) {
        const id = item.videoId;
        if (!id || items.some((x) => x.id === id)) continue;
        const title = item.title?.runs?.[0]?.text || item.title?.simpleText || 'Video de YouTube';
        const thumb = item.thumbnail?.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        items.push({
            id,
            url: `https://www.youtube.com/watch?v=${id}`,
            title,
            canal: item.ownerText?.runs?.[0]?.text || item.longBylineText?.runs?.[0]?.text || 'YouTube',
            duracion: item.lengthText?.simpleText || '0:00',
            miniatura: thumb,
            vistas: item.viewCountText?.simpleText?.replace(/\D/g, '') || '0',
            publicado: item.publishedTimeText?.simpleText || ''
        });
        if (items.length >= limit) break;
    }
    if (!items.length) throw new Error('No se encontraron resultados en YouTube.');
    return items;
}

const SS_BASE = 'https://apipy.ssyoutube-downloader.com';
const ssClient = axios.create({
    baseURL: SS_BASE,
    timeout: 30000,
    maxRedirects: 5,
    headers: { Accept: 'application/json, */*', 'User-Agent': UA, Referer: 'https://www.ssyoutube-downloader.com/es' },
    validateStatus: (s) => s >= 200 && s < 400
});

const cleanYoutubeUrl = (url) => {
    const value = String(url || '').trim();
    let parsed;
    try { parsed = new URL(value.includes('://') ? value : `https://${value}`); } catch { throw new TypeError('URL de YouTube inválida'); }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(host)) throw new TypeError('La URL debe pertenecer a YouTube');
    return parsed.href;
};

async function ssyoutubeInfo(videoUrl) {
    const url = cleanYoutubeUrl(videoUrl);
    const { data } = await ssClient.get('/youtube/info', { params: { url } });
    if (!data || data.error) throw new Error(data?.error || data?.message || 'Error desconocido');
    const videos = (Array.isArray(data.video_formats) ? data.video_formats : [])
        .filter((item) => Number.isFinite(Number(item.height)))
        .sort((a, b) => b.height - a.height);
    const audio = (Array.isArray(data.audio_formats) ? data.audio_formats : [])[0] || null;
    return {
        title: data.title || '',
        thumb: data.thumbnail || '',
        duration: Number(data.duration) || 0,
        videoUrl: videos.length ? `${SS_BASE}/youtube/download?url=${encodeURIComponent(url)}&type=video&height=${videos[0].height}` : null,
        audioUrl: audio ? `${SS_BASE}/youtube/download?url=${encodeURIComponent(url)}&type=audio` : null,
        quality: videos[0]?.quality || (videos[0]?.height ? `${videos[0].height}p` : null)
    };
}

const CLIPTO_API = 'https://www.clipto.com/api/youtube';
const cliptoClient = axios.create({
    baseURL: CLIPTO_API,
    timeout: 30000,
    headers: { Accept: 'application/json, */*', 'Content-Type': 'application/json', 'User-Agent': UA, Origin: 'https://www.clipto.com', Referer: 'https://www.clipto.com/' }
});

async function cliptoInfo(videoUrl) {
    const url = cleanYoutubeUrl(videoUrl);
    const { data } = await cliptoClient.post('', { url });
    if (!data || data.success === false || data.error) throw new Error(data?.error || data?.message || 'Error desconocido');
    const medias = Array.isArray(data.medias) ? data.medias : [];
    const progressive = medias.find((m) => m?.type === 'video' && /video\/mp4/i.test(m.mimeType || '') && /mp4a/i.test(m.mimeType || '') && m.url);
    const audios = medias
        .filter((m) => m?.type === 'audio' && /audio\/mp4/i.test(m.mimeType || '') && m.url)
        .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
    const audio = audios[0] || null;
    if (!progressive && !audio) throw new Error('Clipto no devolvió medios descargables');
    return {
        title: data.title || '',
        thumb: data.thumbnail || '',
        duration: Number(data.duration) || 0,
        videoUrl: progressive?.url || null,
        videoQuality: progressive?.quality || progressive?.label || '360p',
        audioUrl: audio?.url || null,
        audioMime: 'audio/mp4',
        audioExt: 'm4a',
        audioQuality: audio?.label || audio?.quality || 'm4a'
    };
}

export async function youtubeDownload(query, type = 'video') {
    const esAudio = type === 'audio';
    let videoUrl = String(query || '').trim();
    if (!isYoutubeUrl(videoUrl)) {
        const found = (await ytsearch(videoUrl, 1))[0];
        if (!found) throw new Error('No se encontraron resultados en YouTube.');
        videoUrl = found.url;
    }

    let ssError = null;
    try {
        const info = await ssyoutubeInfo(videoUrl);
        const url = esAudio ? info.audioUrl : info.videoUrl;
        if (!url) throw new Error('No se pudo obtener el enlace de descarga');
        return {
            url,
            title: info.title || 'Video de YouTube',
            canal: 'YouTube',
            duracion: duracionTexto(info.duration),
            miniatura: info.thumb || '',
            quality: esAudio ? 'MP3' : (info.quality || 'video'),
            mime: esAudio ? 'audio/mpeg' : 'video/mp4',
            ext: esAudio ? 'mp3' : 'mp4',
            source: 'ssyoutube'
        };
    } catch (error) {
        ssError = error;
    }

    let cliptoError = null;
    try {
        const info = await cliptoInfo(videoUrl);
        const url = esAudio ? info.audioUrl : info.videoUrl;
        if (!url) throw new Error('No se pudo obtener el enlace de descarga');
        return {
            url,
            title: info.title || 'Video de YouTube',
            canal: 'YouTube',
            duracion: duracionTexto(info.duration),
            miniatura: info.thumb || '',
            quality: esAudio ? info.audioQuality : info.videoQuality,
            mime: esAudio ? info.audioMime : 'video/mp4',
            ext: esAudio ? info.audioExt : 'mp4',
            source: 'clipto'
        };
    } catch (error) {
        cliptoError = error;
    }

    throw new Error(
        `No se pudo descargar de YouTube. SSYouTube: ${ssError?.message || ssError} | ` +
        `Clipto: ${cliptoError?.message || cliptoError}`
    );
}

export async function youtubeFallbackToFile(videoUrl, esAudio, maxBytes, excludeSource = null) {
    const url = cleanYoutubeUrl(videoUrl);
    const errores = [];

    if (excludeSource !== 'ssyoutube') {
        try {
            const info = await ssyoutubeInfo(url);
            const link = esAudio ? info.audioUrl : info.videoUrl;
            if (!link) throw new Error('sin enlace de descarga');
            const dl = await downloadMediaToFile(link, maxBytes);
            return {
                path: dl.path,
                tempDir: null,
                title: info.title || 'Video de YouTube',
                mime: esAudio ? 'audio/mpeg' : 'video/mp4',
                ext: esAudio ? 'mp3' : 'mp4',
                source: 'ssyoutube'
            };
        } catch (e) {
            errores.push(`ssyoutube: ${e.message || e}`);
        }
    }

    if (excludeSource !== 'clipto') {
        try {
            const info = await cliptoInfo(url);
            const link = esAudio ? info.audioUrl : info.videoUrl;
            if (!link) throw new Error('sin enlace de descarga');
            const dl = await downloadMediaToFile(link, maxBytes);
            return {
                path: dl.path,
                tempDir: null,
                title: info.title || 'Video de YouTube',
                mime: esAudio ? info.audioMime : 'video/mp4',
                ext: esAudio ? info.audioExt : 'mp4',
                source: 'clipto'
            };
        } catch (e) {
            errores.push(`clipto: ${e.message || e}`);
        }
    }

    throw new Error(`No se pudo descargar de YouTube con los respaldos. ${errores.join(' | ')}`);
}

const PLATAFORMAS_SOPORTADAS = new Set([
    'facebook', 'instagram', 'tiktok', 'twitter', 'youtube',
    'linkedin', 'soundcloud', 'threads', 'spotify'
]);

let _postfetch = null;
async function getPostfetch() {
    if (!_postfetch) _postfetch = await import('@postfetch/core');
    return _postfetch;
}

let _xazepysk = null;
async function getXazepysk() {
    if (!_xazepysk) _xazepysk = new (await import('@xazepysk/scrapers')).Scraper();
    return _xazepysk;
}

export async function socialDl(url, limit = 10) {
    const raw = String(url || '').trim();
    if (!raw) throw new Error('La URL no puede estar vacía');
    const { postfetch, detect } = await getPostfetch();
    let plataforma;
    try { plataforma = detect(raw); } catch { throw new Error('La URL no corresponde a una plataforma soportada'); }
    if (!PLATAFORMAS_SOPORTADAS.has(plataforma)) throw new Error(`La plataforma "${plataforma}" no está soportada`);

    const resultado = await Promise.race([
        postfetch(raw),
        new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 20000))
    ]);

    const items = Array.isArray(resultado?.items) ? resultado.items : [];
    if (!items.length) throw new Error('No se encontraron medios en la URL');
    const meta = resultado.metadata || {};
    return items.slice(0, Math.max(1, Math.min(Number(limit) || 10, 50))).map((it) => ({
        platform: plataforma,
        title: meta.title || it.filename || `${plataforma} media`,
        description: meta.text || null,
        url: it.url || null,
        thumb: null,
        kind: it.kind || null,
        mime: it.mime || null,
        filename: it.filename || null,
        headers: it.headers || null,
        audio: it.audio?.url || null,
        author: typeof meta.author === 'string' ? { name: meta.author } : (meta.author || null),
        stats: {
            likeCount: meta.likeCount ?? null,
            commentCount: meta.commentCount ?? null,
            shareCount: meta.shareCount ?? null,
            viewCount: meta.viewCount ?? null
        }
    }));
}

const esSocialUrl = (url, plataforma) => {
    const hosts = {
        facebook: /facebook\.com|fb\.watch/i,
        instagram: /instagram\.com/i,
        tiktok: /tiktok\.com/i,
        twitter: /(twitter\.com|x\.com)/i,
        threads: /threads\.(net|com)/i
    };
    return (hosts[plataforma] || /.*/).test(String(url || ''));
};

export async function socialDownload(plataforma, url, limit = 10) {
    if (!esSocialUrl(url, plataforma)) throw new Error(`La URL no es de ${plataforma}`);
    try {
        return await socialDl(url, limit);
    } catch (errorPrincipal) {
        const scraper = await getXazepysk();
        const metodo = { facebook: 'facebook', instagram: 'instagram', tiktok: 'tiktok', twitter: 'twitter', threads: 'threads' }[plataforma];
        if (!metodo || typeof scraper?.Download?.[metodo] !== 'function') throw errorPrincipal;
        const r = await scraper.Download[metodo](url);
        const normalizar = (arr, def) => (Array.isArray(arr) && arr.length ? arr : def);

        if (plataforma === 'tiktok') {
            if (!r?.video && !r?.images?.length) throw errorPrincipal;
            return [{
                platform: 'tiktok',
                title: r.title || 'TikTok video',
                url: r.video || null,
                images: normalizar(r.images, null),
                thumb: r.cover || null,
                music: r.music || null,
                author: typeof r.author === 'string' ? { name: r.author } : (r.author || null),
                stats: r.stats || {}
            }];
        }
        if (plataforma === 'instagram') {
            const items = normalizar(r?.items, []);
            if (!items.length) throw errorPrincipal;
            return items.map((it) => ({ platform: 'instagram', title: `Instagram ${it.type || 'media'}`, url: it.url, kind: it.type || 'video' }));
        }
        const media = normalizar(r?.media, []);
        if (!media.length) throw errorPrincipal;
        return media.map((x) => ({ platform: plataforma, title: (r.text || `${plataforma} media`).slice(0, 100), url: x.url, kind: x.type || 'video', author: r.author || null }));
    }
}

const spotifyClient = axios.create({
    baseURL: 'https://www.spotify-downloader.net',
    timeout: 12000,
    httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 4 }),
    headers: { 'User-Agent': UA, Referer: 'https://www.spotify-downloader.net/', Origin: 'https://www.spotify-downloader.net' }
});

const urlCompleta = (u) => (!u ? null : (u.startsWith('http') ? u : `https://www.spotify-downloader.net${u.startsWith('/') ? '' : '/'}${u}`));

async function esperarJobSpotify(id) {
    const t0 = Date.now();
    let i = 0;
    const delays = [300, 500, 800, 1300];
    while (Date.now() - t0 < 27000) {
        await new Promise((r) => setTimeout(r, delays[i] ?? 1300));
        i++;
        let data;
        try { ({ data } = await spotifyClient.get(`/api/convert/${id}/`)); } catch { continue; }
        if (data.status === 'error') throw new Error(data.error || 'La conversión falló en el sitio');
        const descarga = data.downloadUrl || data.tracks?.[0]?.downloadUrl;
        if ((data.status === 'ready' || data.status === 'done') && descarga) return data;
    }
    throw new Error('La conversión tardó demasiado. Probá de nuevo en unos segundos.');
}

export async function spotifyDl(url, limit = 10) {
    let job;
    try {
        const { data } = await spotifyClient.post('/api/convert/',
            { url, format: 'mp3', quality: 320 },
            { headers: { 'Content-Type': 'application/json' } }
        );
        job = data;
    } catch (e) {
        throw new Error(`No se pudo iniciar la conversión: ${String(e.response?.data?.error || e.message).slice(0, 150)}`);
    }
    if (!job?.id) throw new Error('El servicio de conversión no devolvió un trabajo válido');
    const urlDirecta = job.downloadUrl || job.tracks?.[0]?.downloadUrl;
    const final = urlDirecta && (job.status === 'done' || job.status === 'ready') ? job : await esperarJobSpotify(job.id);
    const pistas = (final.tracks || []).slice(0, limit);
    if (!pistas.length && !final.downloadUrl) throw new Error('No se encontraron pistas en el enlace');
    const items = (pistas.length ? pistas : [{ title: final.title || 'Pista de Spotify', downloadUrl: final.downloadUrl }]).map((t) => {
        const u = urlCompleta(t.downloadUrl || final.downloadUrl);
        return {
            title: t.title || 'Pista de Spotify',
            artist: t.artist || '',
            album: t.album || '',
            url: u,
            thumb: urlCompleta(t.cover) || null,
            duration: t.durationSec ? `${Math.floor(t.durationSec / 60)}:${String(t.durationSec % 60).padStart(2, '0')}` : null,
            quality: '320kbps MP3'
        };
    }).filter((it) => it.url);
    if (!items.length) throw new Error('La conversión todavía no está lista. Reintentá en unos segundos.');
    return items;
}

export async function spotifySearchText(query, limit = 1) {
    const { data: tokenData } = await axios.get('https://open.spotify.com/get_access_token', {
        params: { reason: 'transport', productType: 'embed' },
        headers: { 'User-Agent': UA },
        timeout: 12000
    });
    const token = tokenData?.accessToken;
    if (!token) throw new Error('SPOTIFY_TOKEN_UNAVAILABLE');

    const { data } = await axios.get('https://api-partner.spotify.com/pathfinder/v1/query', {
        params: {
            operationName: 'searchTracks',
            variables: JSON.stringify({ searchTerm: String(query || '').trim(), offset: 0, limit, numberOfTopResults: limit }),
            extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: 'eff59fa0a3d026b88b56fddbcf4bdfa16a186b8175a5c1a358c072e053c2e5b0' } })
        },
        headers: { Authorization: `Bearer ${token}`, 'User-Agent': UA },
        timeout: 12000
    });

    const items = data?.data?.searchV2?.tracksV2?.items || [];
    return items.map((it) => {
        const d = it.item?.data || {};
        return {
            title: d.name || 'Desconocido',
            artist: (d.artists?.items || []).map((a) => a.profile?.name).filter(Boolean).join(', ') || 'Desconocido',
            album: d.albumOfTrack?.name || '-',
            duration: d.duration?.totalSeconds ? `${Math.floor(d.duration.totalSeconds / 60)}:${String(d.duration.totalSeconds % 60).padStart(2, '0')}` : '-',
            year: (d.albumOfTrack?.releaseYear || d.albumOfTrack?.releaseDate?.year || '') + '',
            image: d.albumOfTrack?.coverArt?.sources?.at(-1)?.url || null,
            link: d.uri ? `https://open.spotify.com/track/${d.uri.split(':')[2]}` : null
        };
    }).filter((it) => it.link);
}
