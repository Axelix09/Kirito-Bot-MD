export const whatmusicCommand = {
  category: 'tools',
  commands: {
    whatmusic: {
      name: 'whatmusic',
      alias: ['shazam', 'quemusica', 'reconocer'],
      run: async (m, { usedPrefix, command }) => {
        return m.reply(
          `> ⚠️ *${usedPrefix + command}* no está disponible sin un servicio externo de reconocimiento musical.`
        );
      }
    }
  }
};
