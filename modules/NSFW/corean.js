import fetch from 'node-fetch';
import { randomNsfwUrl } from '../../src/utils/nsfw-local.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function obtenerImagen(lista) {
    const url = randomNsfwUrl(lista);
    const res = await fetch(url, {
        headers: { 'User-Agent': UA, Referer: `${new URL(url).origin}/` }
    });
    if (!res.ok) throw new Error(`HTTP Error: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
}

const crearComando = (nombre, alias, lista, titulo) => ({
    name: nombre,
    alias,
    nsfw: true,
    run: async (m, { conn }) => {
        try {
            await m.react('🕒');
            const buffer = await obtenerImagen(lista);
            await conn.sendMessage(m.chat, {
                image: buffer,
                caption: `*─── [ 🔞 NSFW ${titulo} ] ───*`,
                mentions: [m.sender]
            }, { quoted: m });
            await m.react('✔️');
        } catch (e) {
            await m.react('✖️');
            await m.reply(`> [Error Crítico: *${e.message}*]`);
        }
    }
});

export const nsfwDeliriusCommands = {
    category: 'nsfw',
    commands: {
        corean: crearComando('corean', ['coreanas', 'korean'], 'grils', 'COREAN'),
        girls: crearComando('girls', ['nsfwgirls'], 'grils', 'GIRLS'),
        boobs: crearComando('boobs', ['titas', 'pechos'], 'boobs', 'BOOBS')
    }
};
