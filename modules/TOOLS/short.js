import { shortenUrl } from '../../src/utils/local-api.js';

export const shortCommand = {
    category: 'tools',
    commands: {
        short: {
            name: 'short',
            alias: ['acortar', 'short', 'corta'],
            run: async (m, { text }) => {
                if (!text) return m.reply('> ✎ ɪɴғᴏ: ɪɴɢʀᴇsᴀ ᴇʟ ᴇɴʟᴀᴄᴇ.');

                try {
                    await m.react('🕓');

                    const shortUrl = await shortenUrl(text.trim());

                    let txt = `> 🔗 *ᴇɴʟᴀᴄᴇ ᴀᴄᴏʀᴛᴀᴅᴏ*\n\n`;
                    txt += `> ✧ *ᴏʀɪɢɪɴᴀʟ:* ${text}\n`;
                    txt += `> ✧ *ᴄᴏʀᴛᴏ:* ${shortUrl}`;

                    await m.reply(txt);
                    await m.react('✅');
                } catch (e) {
                    await m.react('✖️');
                    m.reply(`❌ *Error:* ${e.message || e}`);
                }
            }
        }
    }
};
