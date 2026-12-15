import type { Offer } from './db';
import type { GeoPosition } from '../src/geo/model.mjs';
export const VOUCHER_MS:number;
export const GEO_DISCOUNT:15;
export function issueGeoVoucher(secret:string|undefined,campaigns:unknown,offers:Offer[],position:GeoPosition,now?:number):{token:string;expiresAt:number;discountPercent:15;campaignId:string}|null;
export function verifyGeoVoucher(secret:string|undefined,token:unknown,now?:number):{discountPercent:15;couponCode:string}|null;
