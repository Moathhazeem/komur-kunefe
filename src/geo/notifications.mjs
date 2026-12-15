export const DWELL_MS = 15000;
export const COOLDOWN_MS = 6 * 60 * 60 * 1000;
const KEY = 'komur_geo_notice_v2';
const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(id);
export function confirmedMatch(first, second, elapsed) {
  return Number.isFinite(elapsed) && elapsed >= DWELL_MS && elapsed <= 60000 && first?.status === 'matched' && second?.status === 'matched' && first.campaignId === second.campaignId && first.offerId === second.offerId;
}
// Stores only public campaign identifiers and notification timestamps. No location or identity.
export function reserveNotice(storage, id, now = Date.now()) {
  if (!validId(id) || !Number.isFinite(now) || !storage) return false;
  try {
    const raw = JSON.parse(storage.getItem(KEY) || '[]');
    const entries = Array.isArray(raw) ? raw.filter(e => Array.isArray(e) && validId(e[0]) && Number.isFinite(e[1]) && e[1] <= now && now-e[1] < COOLDOWN_MS) : [];
    if (entries.some(e => e[0] === id)) return false;
    storage.setItem(KEY, JSON.stringify([...entries.slice(-29), [id, now]]));
    return true;
  } catch { return false; } // fail closed when storage is blocked
}
