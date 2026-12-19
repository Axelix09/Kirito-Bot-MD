/* Protección de moderación: nunca aplicar antis/warn/kick a admins ni al creador del bot.
   Las comparaciones son por dígitos para que funcionen aunque el remitente venga como JID LID. */

export const digitsDe = (jid) => {
    const num = String(jid || '').split('@')[0].replace(/\D/g, '');
    return num || null;
};

export const esOwnerBot = (jid) => {
    const num = digitsDe(jid);
    if (!num) return false;
    return (global.owner || []).some((o) => {
        if (!o) return false;
        if (Array.isArray(o)) return o[0] ? digitsDe(o[0]) === num : false;
        if (typeof o === 'string') return digitsDe(o) === num;
        return false;
    });
};

export const esAdminDe = (jid, participants) => {
    const num = digitsDe(jid);
    if (!num || !Array.isArray(participants)) return false;
    return participants.some((p) => {
        const role = p.admin || (p.isSuperAdmin ? 'superadmin' : (p.isAdmin ? 'admin' : null));
        if (!role) return false;
        return digitsDe(p.phoneNumber || p.lid || p.id) === num;
    });
};

export const esProtegido = (jid, participants = []) => esOwnerBot(jid) || esAdminDe(jid, participants);
