import axios from 'axios';
import * as cheerio from 'cheerio';

const UA      = 'Mozilla/5.0 (Linux; Android 11; Redmi Note 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const BASE    = 'https://apkpure.net';
const DL_BASE = 'https://d.apkpure.net';
const HEADERS = { 'User-Agent': UA, 'Referer': BASE };
const APTOIDE = 'https://ws75.aptoide.com/api/7';

function extractPkg(href) {
  const m = href?.match(/\/((?:com|org|net|io|co)\.[a-zA-Z0-9_.]+)(?:\/|$)/i)
  return m ? m[1] : ''
}

function extractPkgFromEl($, el) {
  const fromAttr = $(el).find('[data-dt-pkg]').attr('data-dt-pkg')
  if (fromAttr) return fromAttr
  const href = $(el).find('a.top').first().attr('href') || ''
  return extractPkg(href)
}

function parsePageData(data) {
  try {
    const m = data.match(/window\.apkpure\s*=\s*\{pageData:\s*(\{.*?\})\s*[,;]/s);
    if (m) return JSON.parse(m[1]);
  } catch {}
  return null;
}

function apkpureUrl(pkg) {
  const shortName = String(pkg).split('.').slice(-2).join('-').toLowerCase();
  return `${BASE}/${shortName}/${pkg}`;
}

async function aptoideSearch(query, limit = 5) {
  const { data } = await axios.get(`${APTOIDE}/apps/search`, {
    params: { query, limit: Math.max(limit, 10) },
    headers: { 'User-Agent': UA },
    timeout: 15000
  });
  const list = data?.datalist?.list || [];
  const results = [];
  const seen = new Set();
  for (const item of list) {
    const pkg = item?.package;
    const name = item?.name;
    if (!pkg || !name || seen.has(pkg)) continue;
    seen.add(pkg);
    results.push({
      name,
      developer: item.developer?.name || 'Unknown',
      pkg,
      date: '',
      icon: item.icon || '',
      appUrl: apkpureUrl(pkg),
      dlUrl: `${DL_BASE}/b/APK/${pkg}?version=latest`
    });
    if (results.length >= limit) break;
  }
  return results;
}

async function aptoideInfo(pkg) {
  const { data } = await axios.get(`${APTOIDE}/app/get`, {
    params: { package_name: pkg },
    headers: { 'User-Agent': UA },
    timeout: 15000
  });
  const meta = data?.nodes?.meta?.data;
  if (!meta?.package) return null;
  const sizeBytes = Number(meta.size) || 0;
  return {
    name: meta.name || '',
    developer: meta.developer?.name || '',
    pkg: meta.package,
    version: meta.file?.vername || '',
    size: sizeBytes ? `${(sizeBytes / 1048576).toFixed(1)} MB` : '',
    icon: meta.icon || '',
    download: `${DL_BASE}/b/APK/${meta.package}?version=latest`,
    downloadXapk: `${DL_BASE}/b/XAPK/${meta.package}?version=latest`,
    dlLinks: [],
    url: apkpureUrl(meta.package),
    downloadAlt: meta.file?.path || null
  };
}

export async function apkSearch(query, limit = 5) {
  if (!query?.trim()) throw new Error('Query vacío');

  const results = [];
  const seen = new Set();

  try {
    const { data } = await axios.get(`${BASE}/search?q=${encodeURIComponent(query)}`, {
      headers: HEADERS, timeout: 15000
    });

    if (data && !/Just a moment|cf-browser-verification/i.test(String(data))) {
      const $ = cheerio.load(data);
      $('.search-brand-container').each((_, el) => {
        if (results.length >= limit) return false;

        const name    = $(el).find('a.top').first().text().trim();
        const dev     = $(el).find('a.developer').first().text().trim();
        const date    = $(el).find('span.time').first().text().trim();
        const icon    = $(el).find('img.app-icon-img').first().attr('data-original') || '';
        const appHref = $(el).find('a.top').first().attr('href') || '';
        const pkg     = extractPkgFromEl($, el);

        if (!name || !pkg || seen.has(pkg)) return;
        seen.add(pkg);

        const appUrl = appHref.startsWith('http') ? appHref : `${BASE}${appHref}`;
        results.push({
          name,
          developer: dev,
          pkg,
          date,
          icon,
          appUrl,
          dlUrl: `${DL_BASE}/b/APK/${pkg}?version=latest`
        });
      });
    }
  } catch {}

  if (!results.length) {
    const temp = await aptoideSearch(query.trim(), limit).catch(() => []);
    results.push(...temp);
  }

  if (!results.length) throw new Error('No se encontraron resultados');
  return results;
}

export async function apkInfo(pkgOrUrl) {
  if (!pkgOrUrl) throw new Error('Se requiere un package o URL válido');

  let pkg = pkgOrUrl;
  let forceUrl = null;

  if (typeof pkgOrUrl === 'string' && pkgOrUrl.includes('apkpure')) {
    pkg = extractPkg(pkgOrUrl);
    forceUrl = `${BASE}${pkgOrUrl.replace(BASE, '').split('/').slice(0, 3).join('/')}/download`;
  }
  if (!pkg) pkg = pkgOrUrl;

  const shortName = pkg.split('.').slice(-2).join('-').toLowerCase();
  const url = forceUrl || `${BASE}/${shortName}/${pkg}/download`;

  let data = '';
  let status = 0;
  try {
    const res = await axios.get(url, {
      headers: HEADERS, timeout: 15000, validateStatus: () => true
    });
    status = res.status;
    data = String(res.data || '');
  } catch {}
  const $ = cheerio.load(data);
  const pageData = parsePageData(data);

  if (status !== 200 || !data || /Just a moment|cf-browser-verification/i.test(data)) {
    const alt = await aptoideInfo(pkg).catch(() => null);
    if (alt) return alt;
  }

  let version = pageData?.versionName || '';
  if (!version) {
    const verEl = $('[data-dt-version], .version-name, [class*="version-name"]').first().text().trim();
    version = verEl.match(/[\d.]+/)?.[0] || '';
  }
  if (!version || version === $('span.file-size, [class*="file-size"]').first().text().trim().match(/[\d.]+/)?.[0]) {
    version = $('h1').first().text().match(/[\d.]+/)?.[0] || '';
  }

  const name = pageData?.appName
    || $('title').text().split(' APK')[0].replace('Download ', '').trim()
    || $('h1').first().text().trim();
  const size = $('span.file-size, [class*="file-size"], [class*="size"]').first().text().trim();
  const icon = $('img.app-icon-img, img.app-icon').first().attr('data-original')
    || $('img[src*="winudf"]').first().attr('src') || '';
  const dev = $('[class*="developer"], .dev-info, [itemprop="author"]').first().text().trim();

  const dlLinks = [];
  $(`a[href*="d.apkpure.net"]`).each((_, a) => {
    const href = $(a).attr('href') || '';
    if (href.includes(pkg)) dlLinks.push(href);
  });

  return {
    name,
    developer: dev,
    pkg,
    version,
    size,
    icon,
    download: `${DL_BASE}/b/APK/${pkg}?version=latest`,
    downloadXapk: `${DL_BASE}/b/XAPK/${pkg}?version=latest`,
    downloadAlt: null,
    dlLinks: [...new Set(dlLinks)],
    url: forceUrl || `${BASE}/${shortName}/${pkg}`,
  };
}
