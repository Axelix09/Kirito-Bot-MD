import axios from 'axios';
import * as cheerio from 'cheerio';
import FormData from 'form-data';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
const HTML_HEADERS = { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8' };

export async function aiChat(prompt, { system = '', timeout = 60000, temperature } = {}) {
    const messages = [];
    if (system) messages.push({ role: 'system', content: String(system) });
    messages.push({ role: 'user', content: String(prompt) });

    const body = { model: 'openai', messages, private: true };
    if (typeof temperature === 'number') body.temperature = temperature;

    const { data } = await axios.post('https://text.pollinations.ai/openai', body, {
        headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
        timeout
    });

    const content = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text;
    if (!content || typeof content !== 'string' || !content.trim()) throw new Error('La IA no devolvió una respuesta.');
    return content.trim();
}

export function aiImageUrls(prompt, count = 4, size = 768) {
    const base = Date.now();
    return Array.from({ length: count }, (_, i) =>
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${size}&height=${size}&nologo=true&seed=${base + i}`
    );
}

export async function searchWeb(query, limit = 8) {
    const { data: html } = await axios.get('https://www.bing.com/search', {
        params: { q: query, setlang: 'es', count: Math.max(limit, 10) },
        headers: HTML_HEADERS,
        timeout: 15000
    });
    const $ = cheerio.load(html);
    const results = [];
    $('li.b_algo').each((_, el) => {
        if (results.length >= limit) return false;
        const a = $(el).find('h2 a').first();
        const title = a.text().trim();
        const link = a.attr('href');
        if (!title || !link || !/^https?:\/\//i.test(link)) return;
        const snippet = $(el).find('.b_caption p, .b_lineclamp2, .b_lineclamp3, .b_lineclamp4, .b_algoSlug').first().text().trim()
            || $(el).find('p').first().text().trim();
        results.push({ title, link, snippet });
    });
    return results;
}

export async function searchImages(query, limit = 10) {
    const { data: html } = await axios.get('https://www.bing.com/images/search', {
        params: { q: query, form: 'HDRSC2', first: 1 },
        headers: HTML_HEADERS,
        timeout: 15000
    });
    const $ = cheerio.load(html);
    const out = [];
    $('a.iusc').each((_, el) => {
        if (out.length >= limit) return false;
        try {
            const m = JSON.parse($(el).attr('m') || '{}');
            if (m.murl && /^https?:\/\//i.test(m.murl)) {
                out.push({ url: m.murl, thumb: m.turl || null, title: m.t || '', link: m.purl || '' });
            }
        } catch {}
    });
    return out;
}

export async function wikipediaSearch(query, lang = 'es') {
    const api = `https://${lang}.wikipedia.org/w/api.php`;
    const { data } = await axios.get(api, {
        params: { action: 'query', list: 'search', srsearch: query, format: 'json', utf8: 1, srlimit: 1 },
        headers: { 'User-Agent': UA },
        timeout: 15000
    });
    const first = data?.query?.search?.[0];
    if (!first) return null;

    const { data: summary } = await axios.get(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(first.title)}`, {
        headers: { 'User-Agent': UA },
        timeout: 15000
    }).catch(() => ({ data: null }));

    const answer = summary?.extract || first.snippet?.replace(/<[^>]+>/g, '');
    if (!answer) return null;
    return {
        title: first.title,
        answer,
        source: summary?.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(first.title)}`
    };
}

export async function lyricsSearch(query) {
    const { data } = await axios.get(`https://api.lyrics.ovh/suggest/${encodeURIComponent(query)}`, {
        headers: { 'User-Agent': UA },
        timeout: 15000
    });
    const track = data?.data?.[0];
    if (!track) return null;
    const artist = track.artist?.name || '';
    const title = track.title || '';
    if (!artist || !title) return null;

    const { data: lyr } = await axios.get(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`, {
        headers: { 'User-Agent': UA },
        timeout: 20000
    });
    const lyrics = String(lyr?.lyrics || '').trim();
    if (!lyrics) return null;

    const seconds = Number(track.duration) || 0;
    return {
        title,
        artist,
        album: track.album?.title || '',
        durationFormatted: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
        cover: track.album?.cover_xl || track.album?.cover_big || track.album?.cover || null,
        lyrics
    };
}

export async function shortenUrl(url) {
    const { data } = await axios.get('https://tinyurl.com/api-create.php', {
        params: { url },
        headers: { 'User-Agent': UA },
        timeout: 15000,
        responseType: 'text'
    });
    const out = String(data || '').trim();
    if (!/^https?:\/\//i.test(out)) throw new Error('El acortador no devolvió un enlace válido.');
    return out;
}

export async function uploadFile(buffer, filename = 'archivo.bin', contentType = 'application/octet-stream') {
    const form = new FormData();
    form.append('file', buffer, { filename, contentType });

    const { data } = await axios.post('https://tmpfiles.org/api/v1/upload', form, {
        headers: { ...form.getHeaders(), 'User-Agent': UA },
        timeout: 60000,
        maxBodyLength: Infinity
    });

    const raw = data?.data?.url;
    if (!raw) throw new Error('El servidor de subida no devolvió un enlace.');
    const direct = raw.replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/');
    return {
        url: direct,
        public_id: filename,
        expires: Math.floor(Date.now() / 1000) + 3600
    };
}

export async function ocrImage(buffer, mimetype = 'image/jpeg') {
    const form = new FormData();
    form.append('apikey', 'helloworld');
    form.append('language', 'spa');
    form.append('OCREngine', '2');
    form.append('file', buffer, { filename: 'imagen.jpg', contentType: mimetype });

    const { data } = await axios.post('https://api.ocr.space/parse/image', form, {
        headers: { ...form.getHeaders(), 'User-Agent': UA },
        timeout: 60000,
        maxBodyLength: Infinity
    });

    if (data?.IsErroredOnProcessing) {
        throw new Error(Array.isArray(data.ErrorMessage) ? data.ErrorMessage.join(' ') : (data.ErrorMessage || 'OCR falló'));
    }
    const text = (data?.ParsedResults || []).map((r) => r.ParsedText || '').join('\n').trim();
    if (!text) throw new Error('No se detectó texto en la imagen.');
    return text;
}

export async function readQr(buffer, mimetype = 'image/png') {
    const form = new FormData();
    form.append('file', buffer, { filename: 'qr.png', contentType: mimetype });

    const { data } = await axios.post('https://api.qrserver.com/v1/read-qr-code/', form, {
        headers: { ...form.getHeaders(), 'User-Agent': UA },
        timeout: 30000,
        maxBodyLength: Infinity
    });

    const value = Array.isArray(data) ? data[0]?.symbol?.[0]?.data : null;
    if (!value) throw new Error('No se pudo leer el código QR.');
    return value;
}

const STICKERLY_UA = 'androidapp.stickerly/3.17.0 (Redmi Note 4; U; Android 29; in-ID; id;)';

export async function stickerlySearch(query) {
    const { data } = await axios.post('https://api.sticker.ly/v4/stickerPack/smartSearch', {
        keyword: query,
        enabledKeywordSearch: true,
        filter: {
            extendSearchResult: false,
            sortBy: 'RECOMMENDED',
            languages: ['ALL'],
            minStickerCount: 5,
            searchBy: 'ALL',
            stickerType: 'ALL'
        }
    }, {
        headers: { 'user-agent': STICKERLY_UA, 'content-type': 'application/json' },
        timeout: 30000
    });
    return data?.result?.stickerPacks || [];
}

export async function stickerlyPack(code) {
    const id = String(code || '').trim().split('/').filter(Boolean).pop()?.toUpperCase();
    if (!id) throw new Error('ID de paquete inválido.');
    const { data } = await axios.get(`https://api.sticker.ly/v3.1/stickerPack/${id}`, {
        headers: {
            'User-Agent': 'androidapp.stickerly/1.13.3 (G011A; U; Android 22; pt-BR; br;)',
            'Host': 'api.sticker.ly'
        },
        timeout: 30000
    });
    const r = data?.result;
    if (!r?.stickers?.length) throw new Error('No se pudo obtener el paquete de Sticker.ly.');
    const prefix = r.resourceUrlPrefix || '';
    return {
        name: r.name || 'Paquete',
        author: r.authorName || 'Desconocido',
        stickers: r.stickers.map((s) => ({
            url: `${prefix}${s.fileName}`,
            isAnimated: Boolean(s.isAnimated || s.animated)
        }))
    };
}
