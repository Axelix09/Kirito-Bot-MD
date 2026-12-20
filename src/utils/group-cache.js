const TTL = 15000;
const MAX = 500;
const cache = new Map();
const pending = new Map();

const prune = () => {
    while (cache.size > MAX) cache.delete(cache.keys().next().value);
};

export function getCachedGroupMetadata(conn, jid) {
    if (!conn || typeof jid !== 'string' || !jid.endsWith('@g.us')) return Promise.resolve(undefined);
    const now = Date.now();
    const hit = cache.get(jid);
    if (hit && now - hit.at < TTL) return Promise.resolve(hit.data);
    if (pending.has(jid)) return pending.get(jid);

    const fetchFn = conn.groupMetadataRaw || conn.groupMetadata;
    if (typeof fetchFn !== 'function') return Promise.resolve(undefined);

    const task = Promise.resolve()
        .then(() => fetchFn.call(conn, jid))
        .then((metadata) => {
            if (metadata && Array.isArray(metadata.participants)) {
                cache.set(jid, { at: Date.now(), data: metadata });
                prune();
                return metadata;
            }
            return undefined;
        })
        .catch(() => undefined)
        .finally(() => pending.delete(jid));

    pending.set(jid, task);
    return task;
}

export function invalidateGroupMetadata(jid) {
    if (jid) cache.delete(jid);
}
