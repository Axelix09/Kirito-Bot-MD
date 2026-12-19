import * as pix from 'pixcore';

async function collectImageTargets(m, q) {
    let targets = [];
    if (typeof q.getAlbum === 'function') {
        try { targets = await q.getAlbum(); } catch (_) { targets = []; }
    } else if (typeof m.getAlbum === 'function') {
        try { targets = await m.getAlbum(); } catch (_) { targets = []; }
    } else if (Array.isArray(m.album)) {
        targets = m.album;
    } else if (Array.isArray(q.album)) {
        targets = q.album;
    }
    if (!targets || targets.length === 0) {
        const mime = (q.msg || q).mimetype || '';
        if (mime && /image/.test(mime)) targets = [q];
    }
    return targets || [];
}

function jpegSize(buffer) {
    let i = 2;
    while (i < buffer.length) {
        if (buffer[i] !== 0xff) { i++; continue; }
        const marker = buffer[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
            return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
        }
        const len = buffer.readUInt16BE(i + 2);
        i += 2 + len;
    }
    throw new Error('No se pudo leer el tamaño de la imagen.');
}

function buildPdf(images) {
    const objects = [];
    const add = (body) => { objects.push(body); return objects.length; };

    const catalogId = add(null);
    const pagesId = add(null);
    const pageIds = [];

    for (const img of images) {
        const { width, height } = img;
        const scale = Math.min(595 / width, 842 / height, 1);
        const w = width * scale;
        const h = height * scale;

        const imageId = add({ dict: `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.data.length} >>\nstream\n`, stream: img.data, end: '\nendstream' });
        const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((595 - w) / 2).toFixed(2)} ${((842 - h) / 2).toFixed(2)} cm /Im0 Do Q`;
        const contentId = add({ dict: `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream` });
        const pageId = add({ dict: `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>` });
        pageIds.push(pageId);
    }

    objects[catalogId - 1] = { dict: `<< /Type /Catalog /Pages ${pagesId} 0 R >>` };
    objects[pagesId - 1] = { dict: `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>` };

    const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')];
    const offsets = [0];
    let pos = chunks[0].length;

    objects.forEach((obj, idx) => {
        offsets.push(pos);
        const head = Buffer.from(`${idx + 1} 0 obj\n${obj.dict}\n`, 'binary');
        const parts = [head];
        if (obj.stream) parts.push(obj.stream);
        if (obj.end) parts.push(Buffer.from(obj.end, 'binary'));
        parts.push(Buffer.from('\nendobj\n', 'binary'));
        for (const p of parts) { chunks.push(p); pos += p.length; }
    });

    const xrefPos = pos;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
        xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
    chunks.push(Buffer.from(xref, 'binary'));

    return Buffer.concat(chunks);
}

export const kiritoCommands = {
    category: 'tools',
    commands: {
        pdf: {
            name: 'pdf',
            alias: ['topdf', 'img2pdf'],
            run: async (m, { conn, command }) => {
                const q = m.quoted ? m.quoted : m;
                const targets = await collectImageTargets(m, q);

                if (targets.length === 0) {
                    return m.reply(`> ✰⋆͙̈ Responde a una imagen o un álbum de imágenes con el comando ➠ *${command}*`);
                }
                if (targets.length > 20) {
                    return m.reply("> ⚔ Máximo 20 imágenes por solicitud.");
                }

                await m.react('🕒');

                try {
                    const images = [];

                    for (const item of targets) {
                        try {
                            const mime = (item.msg || item).mimetype || '';
                            if (!/image/.test(mime)) continue;

                            const buffer = await item.download();
                            if (!buffer) continue;

                            const jpeg = await (await pix.read(buffer)).jpeg({ quality: 90 }).toBuffer();
                            images.push({ data: jpeg, ...jpegSize(jpeg) });
                        } catch (_) { continue; }
                    }

                    if (!images.length) {
                        await m.react('❌');
                        return m.reply("> ⚔ No se pudieron leer las imágenes.");
                    }

                    const pdfBuffer = buildPdf(images);

                    await conn.sendMessage(m.chat, {
                        document: pdfBuffer,
                        mimetype: 'application/pdf',
                        fileName: `documento_${Date.now()}.pdf`,
                        caption: `*── 「 IMG → PDF 」 ──*\n\n> *Páginas:* ${images.length}\n> *Powered by: Axelix09.*`
                    }, { quoted: m });
                    await m.react('✅');

                } catch (e) {
                    await m.react('❌');
                    m.reply(`> ⚔ Error: ${e.message}`);
                }
            }
        },

        pdfimg: {
            name: 'pdfimg',
            alias: ['pdf2img', 'topdfimg'],
            run: async (m, { usedPrefix, command }) => {
                return m.reply(`> ⚠️ *${usedPrefix + command}* no está disponible sin un servicio externo de conversión de PDF.`);
            }
        }
    }
};
