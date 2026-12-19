import axios from 'axios';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
const BASE = 'https://dm.terabox.app';

const cookieHeader = (setCookie) => {
    if (!Array.isArray(setCookie)) return '';
    return setCookie.map((c) => String(c).split(';')[0]).filter(Boolean).join('; ');
};

export function extractSurl(url) {
    const raw = String(url || '').trim();
    const m = raw.match(/\/s\/([A-Za-z0-9_-]+)/) || raw.match(/[?&]surl=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    return m[1].startsWith('1') ? m[1].slice(1) : m[1];
}

const normalizeItem = (item) => {
    const name = item.server_filename || item.filename || 'archivo';
    const ext = (name.split('.').pop() || '').toLowerCase();
    return {
        fs_id: item.fs_id,
        name,
        size: Number(item.size) || 0,
        isDir: String(item.isdir) === '1',
        format: ext,
        thumb: item.thumbs?.url3 || item.thumbs?.url2 || item.thumbs?.url1 || null,
        dlink: item.dlink || item.link || null
    };
};

export async function teraboxInfo(shareUrl) {
    const surl = extractSurl(shareUrl);
    if (!surl) throw new Error('Enlace de Terabox no válido.');

    const page = await axios.get(`${BASE}/sharing/link`, {
        params: { surl },
        headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8' },
        timeout: 25000,
        maxRedirects: 5,
        validateStatus: () => true
    });

    const html = String(page.data || '');
    const jsToken = html.match(/fn%28%22([0-9A-Fa-f]+)%22%29/)?.[1]
        || html.match(/jsToken\s*[:=]\s*["']([0-9A-Fa-f]+)["']/)?.[1];
    if (!jsToken) throw new Error('Terabox no devolvió el token de la página. El enlace puede requerir verificación.');

    const cookie = cookieHeader(page.headers?.['set-cookie']);
    const headers = {
        'User-Agent': UA,
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': `${BASE}/sharing/link?surl=${surl}`,
        ...(cookie ? { Cookie: cookie } : {})
    };

    const { data } = await axios.get(`${BASE}/share/list`, {
        params: {
            app_id: 250528,
            web: 1,
            channel: 'dubox',
            clienttype: 0,
            jsToken,
            shorturl: surl,
            root: 1,
            page: 1,
            num: 100
        },
        headers,
        timeout: 25000,
        validateStatus: () => true
    });

    if (!data || Number(data.errno) !== 0 || !Array.isArray(data.list) || !data.list.length) {
        throw new Error('No se pudo leer el contenido del enlace de Terabox.');
    }

    const items = data.list.map(normalizeItem);
    const files = items.filter((it) => !it.isDir);
    if (!files.length) throw new Error('El enlace no contiene archivos descargables.');

    const title = data.title ? String(data.title).split('/').filter(Boolean).pop() : files[0].name;

    return {
        title,
        author: data.uk ? String(data.uk) : null,
        surl,
        jsToken,
        headers,
        files,
        videos: files.filter((f) => ['mp4', 'mkv', 'webm', 'mov', 'avi'].includes(f.format)),
        audios: files.filter((f) => ['mp3', 'm4a', 'ogg', 'wav', 'flac'].includes(f.format)),
        photos: files.filter((f) => ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(f.format))
    };
}

export async function teraboxDownloadLink(info, file) {
    if (file?.dlink) return file.dlink;

    const headers = info.headers || {};
    const params = {
        app_id: 250528,
        web: 1,
        channel: 'dubox',
        clienttype: 0,
        jsToken: info.jsToken,
        shorturl: info.surl,
        root: 1
    };

    for (const body of [{ fid: file.fs_id }, { fid_list: JSON.stringify([file.fs_id]) }]) {
        try {
            const { data } = await axios.post(`${BASE}/share/download`, new URLSearchParams(body).toString(), {
                params,
                headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 25000,
                validateStatus: () => true
            });
            const link = data?.dlink || data?.list?.[0]?.dlink || data?.list?.[0]?.link;
            if (link) return link;
        } catch {}
    }

    throw new Error('Terabox no entregó el enlace de descarga sin iniciar sesión.');
}
