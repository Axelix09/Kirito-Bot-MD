export const transcribeModule = {
    category: 'tools',
    commands: {
        transcribe: {
            name: 'transcribe',
            alias: ['transcribir', 'totext', 'to-text', 'iaaudio'],
            run: async (m, { usedPrefix, command }) => {
                return m.reply(
                    `> ⚠️ *${usedPrefix + command}* no está disponible sin un servicio externo de transcripción de audio.`
                );
            }
        }
    }
};
