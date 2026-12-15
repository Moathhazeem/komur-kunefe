export const REWARD_TITLE='قربك منّا إله طعم ثاني!';
export const REWARD_BODY='اكتشفنا إنك قريب من جمر. إلك خصم خاص 15% على طلبك القادم.';
export const REWARD_DURATION='العرض متاح لمدة 30 دقيقة';
const KEY='komur_geo_voucher_v3';
export type Voucher={token:string;expiresAt:number;discountPercent:15;campaignId:string};
export function readVoucher():Voucher|null {
  try {const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v.token==='string'&&v.discountPercent===15&&typeof v.campaignId==='string'&&Number.isFinite(v.expiresAt)&&v.expiresAt>Date.now())return v;localStorage.removeItem(KEY);}catch{}return null;
}
export function saveVoucher(v:Voucher){try{localStorage.setItem(KEY,JSON.stringify(v));return true;}catch{return false;}}
export function clearVoucher(token:string){try{if(readVoucher()?.token===token)localStorage.removeItem(KEY);}catch{}}
export function remainingTime(v:Voucher,now:number){const seconds=Math.max(0,Math.ceil((v.expiresAt-now)/1000));return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
