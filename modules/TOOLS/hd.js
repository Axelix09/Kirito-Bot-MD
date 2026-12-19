import * as pix from 'pixcore';

function imageSize(buffer) {
    try {
        if (buffer[0] === 0x89 && buffer[1] === 0x50) {
            return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
        }
        if (buffer[0] === 0xff && buffer[1] === 0xd8) {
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
        }
    } catch {}
    return null;
}

export const hdCommand = {
    category: 'tools',
    commands: {
        hd: {
            name: 'hd',
            alias: ['remini', 'upscale', 'mejorar'],
            run: async (m, { conn }) => {
                const q = m.quoted ? m.quoted : m;
                try {
                    const mime = (q.msg || q).mimetype || q.mediaType || '';
                    if (!mime || !mime.startsWith('image/')) {
                        return m.reply('❯❯ 𝗘𝗥𝗥𝗢𝗥: Envía o responde a una imagen.');
                    }

                    await m.react('⚙️');

                    const buffer = await q.download();
                    if (!buffer) {
                        await m.react('✖️');
                        return m.reply('❯❯ 𝗘𝗥𝗥𝗢𝗥: No se pudo descargar la imagen.');
                    }

                    const size = imageSize(buffer) || { width: 512, height: 512 };
                    const width = Math.min(size.width * 2, 4096);
                    const height = Math.min(size.height * 2, 4096);

                    const enhancedBuffer = await (await pix.read(buffer))
                        .resize(width, height, { fit: 'fill' })
                        .jpeg({ quality: 95 })
                        .toBuffer();

                    await conn.sendMessage(m.chat, {
                        image: enhancedBuffer,
                        caption: `❯❯ 𝗦𝗬𝗦𝗧𝗘𝗠 𝗔𝗨𝗧𝗢𝗠𝗔𝗧𝗜𝗢𝗡\n\n❖ 𝗘𝗦𝗧𝗔𝗧𝗨𝗦: Optimizada\n❖ 𝗧𝗔𝗠𝗔𝗡𝗢: ${width}x${height}`
                    }, { quoted: m });

                    await m.react('✅');
                } catch (error) {
                    console.error(error);
                    await m.react('✖️');
                    m.reply(`❯❯ 𝗘𝗥𝗥𝗢𝗥: ${error.message}`);
                }
            }
        }
    }
};
