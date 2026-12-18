import { VIDEO_MAX_BYTES, downloadMediaToFile } from '../../src/utils/kirito-media.js';

export const githubModule = {
    category: 'descargas',
    commands: {
        github: {
            name: 'github',
            alias: ['gitdl', 'githubdl', 'repo'],
            run: async (m, { conn, args }) => {
                if (!args[0]) return m.reply(`> ⌕ USO: .github <owner/repo o enlace>\n> Ej: .github github.com/owner/repo`);
                await m.react('⏳');
                try {
                    const match = args[0].match(/github\.com\/([\w.-]+)\/([\w.-]+)/i) || args[0].match(/^([\w.-]+)\/([\w.-]+)$/);
                    if (!match) return m.reply(`> ⚠️ Formato inválido. Usá owner/repo o un enlace de GitHub.`);

                    const [, owner, repoRaw] = match;
                    const repo = repoRaw.replace(/\.git$/, '');

                    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers: { 'User-Agent': 'kirito-bot' } });
                    if (!res.ok) throw new Error(`Repositorio no encontrado (HTTP ${res.status})`);
                    const meta = await res.json();

                    if (/release/i.test(args.join(' '))) {
                        const rel = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, { headers: { 'User-Agent': 'kirito-bot' } });
                        const rj = await rel.json();
                        const asset = rj.assets?.[0];
                        if (!asset) throw new Error('El repo no tiene releases con archivos.');
                        await sendAsset(m, conn, asset.browser_download_url, asset.name, asset.size, `${rj.tag_name}`);
                    } else {
                        const zipUrl = `https://codeload.github.com/${owner}/${repo}/zip/refs/heads/${meta.default_branch}`;
                        const { path: filePath, size } = await downloadMediaToFile(zipUrl, VIDEO_MAX_BYTES);
                        await conn.sendMessage(m.chat, {
                            document: { url: filePath },
                            mimetype: 'application/zip',
                            fileName: `${repo}-${meta.default_branch}.zip`,
                            caption: `◈ REPO: ${meta.full_name}\n◈ TAMAÑO: ${(size / 1048576).toFixed(1)}MB\n${global.developer}`
                        }, { quoted: m });
                        await import('node:fs/promises').then(fsp => fsp.rm(filePath, { force: true }));
                    }

                    await m.react('✅');
                } catch (e) {
                    await m.react('❌');
                    return m.reply(`> ⚔ Error con GitHub: ${e.message?.slice(0, 120)}`);
                }
            }
        }
    }
};

async function sendAsset(m, conn, url, name, size, tag) {
    const { path: filePath } = await downloadMediaToFile(url, VIDEO_MAX_BYTES);
    await conn.sendMessage(m.chat, {
        document: { url: filePath },
        mimetype: 'application/octet-stream',
        fileName: name,
        caption: `◈ RELEASE: ${tag}\n◈ TAMAÑO: ${(size / 1048576).toFixed(1)}MB\n${global.developer}`
    }, { quoted: m });
    await import('node:fs/promises').then(fsp => fsp.rm(filePath, { force: true }));
}
