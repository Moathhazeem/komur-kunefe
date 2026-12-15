import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { evaluateCampaigns } from '../src/geo/model.mjs';
export const VOUCHER_MS = 30 * 60 * 1000;
export const GEO_DISCOUNT = 15;
const secretOk = s => typeof s === 'string' && Buffer.byteLength(s) >= 32;
const eligibleOffer = o => o && o.discountPercent === GEO_DISCOUNT && Array.isArray(o.includedProductNames) && o.includedProductNames.length === 0;
export function issueGeoVoucher(secret, campaigns, offers, position, now = Date.now()) {
  if (!secretOk(secret)) return null;
  const match = evaluateCampaigns(campaigns, offers.filter(eligibleOffer), position, new Date(now));
  if (match.status !== 'matched') return null;
  const expiresAt = now + VOUCHER_MS;
  const payload = Buffer.from(JSON.stringify({v:1, campaignId:match.campaignId, offerId:match.offerId, expiresAt, nonce:randomBytes(12).toString('hex')})).toString('base64url');
  const sig = createHmac('sha256',secret).update(payload).digest('base64url');
  return {token:payload+'.'+sig, expiresAt, discountPercent:GEO_DISCOUNT, campaignId:match.campaignId};
}
export function verifyGeoVoucher(secret, token, now = Date.now()) {
  if (!secretOk(secret) || typeof token !== 'string' || token.length > 1024 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
  const [payload,sig]=token.split('.');
  const expected=createHmac('sha256',secret).update(payload).digest('base64url');
  const a=Buffer.from(sig), b=Buffer.from(expected);
  if(a.length!==b.length || !timingSafeEqual(a,b)) return null;
  try {
    const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    if(data.v!==1 || !Number.isSafeInteger(data.expiresAt) || data.expiresAt<=now || data.expiresAt>now+VOUCHER_MS || typeof data.campaignId!=='string' || typeof data.offerId!=='string') return null;
    return {discountPercent:GEO_DISCOUNT,couponCode:'KOMUR-GEO15'};
  } catch { return null; }
}
