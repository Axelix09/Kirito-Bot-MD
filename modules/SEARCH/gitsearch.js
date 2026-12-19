import fetch from "node-fetch";

function buildQuery(m, command, args, text) {
    if (Array.isArray(args) && args.length) return args.join(' ').trim();
    if (typeof text === 'string' && text.trim()) {
        const parts = text.trim().split(/\s+/);
        if (parts[0] && parts[0].toLowerCase().includes(command.toLowerCase())) parts.shift();
        return parts.join(' ').trim();
    }
    if (typeof m.text === 'string') {
        const parts = m.text.trim().split(/\s+/);
        if (parts[0] && /^[./!#]/.test(parts[0])) parts.shift();
        return parts.join(' ').trim();
    }
    return '';
}

export const gittrackerCommand = {
    category: 'tools',
    commands: {
        gittracker: {
            name: 'gittracker',
            alias: ['gt', 'gitsearch', 'ghsearch'],
            run: async (m, { conn, command, args, text }) => {
                const query = buildQuery(m, command, args, text);

                if (!query) {
                    return m.reply(`> ✰⋆͙̈ Escribe un término de búsqueda ➠ *${command} Kirito-Bot-MD*`);
                }

                await m.react('🕒');

                try {
                    const endpoint = new URL('https://api.github.com/search/repositories');
                    endpoint.searchParams.set('q', query);
                    endpoint.searchParams.set('per_page', '10');

                    const res = await fetch(endpoint.toString(), {
                        method: 'GET',
                        headers: {
                            'Accept': 'application/vnd.github+json',
                            'User-Agent': 'Kirito-Bot-MD'
                        }
                    });

                    let json;
                    try { json = await res.json(); } catch (_) { json = null; }

                    if (!res.ok || !json || !Array.isArray(json.items)) {
                        await m.react('❌');
                        return m.reply(`> ⚔ Error: ${json?.message || `HTTP ${res.status}`}`);
                    }

                    const repos = json.items;

                    let txt = `*── 「 GITHUB SEARCH 」 ──*\n\n`;
                    txt += `▢ *Consulta:* ${query}\n`;
                    txt += `▢ *Repos:* ${json.total_count ?? repos.length}\n\n`;

                    if (repos.length) {
                        repos.forEach((r, i) => {
                            txt += `*${i + 1}.* ${r.full_name}\n   ↳ ${r.html_url}\n`;
                            if (r.description) txt += `   ↳ ${String(r.description).slice(0, 100)}\n`;
                            if (r.language) txt += `   ↳ ${r.language} · ⭐ ${r.stargazers_count ?? 0}\n`;
                            txt += `\n`;
                        });
                    }

                    txt += `> *Powered by Axelix09.*`;

                    await conn.sendMessage(m.chat, { text: txt }, { quoted: m });
                    await m.react('✅');

                } catch (e) {
                    await m.react('❌');
                    m.reply(`> ⚔ Error: ${e.message}`);
                }
            }
        }
    }
};
