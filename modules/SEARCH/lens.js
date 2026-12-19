export const lensCommand = {
    category: 'search',
    commands: {
        lens: {
            name: 'lens',
            alias: ['googlelens', 'searchimage', 'buscarimagen'],
            run: async (m, { command }) => {
                return m.reply(`> ⚠️ *${command}* no está disponible sin un servicio externo de búsqueda visual.\n> Usa *ddg img <texto>* o *pinterest <texto>* para buscar imágenes.`);
            }
        }
    }
};
