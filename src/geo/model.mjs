/** Privacy-first circular geofencing. No browser or server state. */
const EARTH_RADIUS_M = 6371008.8;
export const MAX_CAMPAIGNS = 30;
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const coords = (p) => p && num(p.latitude) && Math.abs(p.latitude) <= 90 && num(p.longitude) && Math.abs(p.longitude) <= 180;
const id = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(v);
const clock = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
export function validateCampaigns(input) {
  if (!Array.isArray(input) || input.length > MAX_CAMPAIGNS) throw new Error('Invalid campaign list');
  const seen = new Set();
  return input.map(c => {
    if (!c || !id(c.id) || seen.has(c.id) || !id(c.offerId) || typeof c.name !== 'string' || !c.name.trim() || c.name.length > 100 || typeof c.enabled !== 'boolean' || !coords(c) || !num(c.radiusM) || c.radiusM < 100 || c.radiusM > 10000 || !Number.isInteger(c.radiusM) || !clock(c.startTime) || !clock(c.endTime) || !Number.isInteger(c.priority) || c.priority < 0 || c.priority > 100 || (c.startDate !== '' && !date(c.startDate)) || (c.endDate !== '' && !date(c.endDate)) || (c.startDate && c.endDate && c.startDate > c.endDate)) throw new Error('Invalid campaign');
    seen.add(c.id);
    return {id:c.id, offerId:c.offerId, name:c.name.trim(), enabled:c.enabled, latitude:c.latitude, longitude:c.longitude, radiusM:c.radiusM, startTime:c.startTime, endTime:c.endTime, startDate:c.startDate, endDate:c.endDate, priority:c.priority};
  });
}
export function distanceMeters(a,b) {
  if (!coords(a) || !coords(b)) throw new Error('Invalid coordinates');
  const rad = Math.PI / 180;
  const dLat=(b.latitude-a.latitude)*rad, dLon=(b.longitude-a.longitude)*rad;
  const h=Math.sin(dLat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dLon/2)**2;
  return 2*EARTH_RADIUS_M*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
const format = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Hebron',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function localParts(now) {
  const p=Object.fromEntries(format.formatToParts(now).map(x=>[x.type,x.value]));
  return {day:p.year+'-'+p.month+'-'+p.day, time:p.hour+':'+p.minute};
}
function previousDay(day) {return new Date(Date.parse(day)-86400000).toISOString().slice(0,10);}
function schedule(c, now) {
  const {day,time}=localParts(now);
  let activeDay=day;
  if(c.startTime!==c.endTime) {
    if(c.startTime<c.endTime) { if(time<c.startTime || time>=c.endTime) return false; }
    else { if(time<c.startTime && time>=c.endTime) return false; if(time<c.endTime) activeDay=previousDay(day); }
  }
  return (!c.startDate || c.startDate<=activeDay) && (!c.endDate || c.endDate>=activeDay);
}
export function activeOffer(offer,now=new Date()) {
  // Match the existing checkout's UTC date semantics for coupon validity.
  const day=now.toISOString().slice(0,10);
  return !!offer && offer.isActive === true && (!offer.startDate || offer.startDate<=day) && (!offer.endDate || offer.endDate>=day) && num(offer.discountPercent) && offer.discountPercent>=0 && offer.discountPercent<=100;
}
export function evaluateCampaigns(campaigns,offers,position,now=new Date()) {
  if(!coords(position) || !num(position.accuracy) || position.accuracy<0 || !num(position.timestamp) || !Number.isFinite(now.getTime()) || position.timestamp>now.getTime()+5000 || now.getTime()-position.timestamp>60000) return {status:'unreliable'};
  let valid;
  try {valid=validateCampaigns(campaigns);} catch {return {status:'unavailable'};}
  const matches=[]; let uncertain=false;
  for(const c of valid) {
    const offer=offers.find(o=>o.id===c.offerId);
    if(!c.enabled || !schedule(c,now) || !activeOffer(offer,now)) continue;
    const distance=distanceMeters(position,c);
    // Require the entire reported uncertainty circle to be within the zone.
    if(distance+position.accuracy<=c.radiusM && position.accuracy<=Math.min(150,c.radiusM/2)) matches.push({campaign:c,offer,distance});
    else if(distance-position.accuracy<=c.radiusM) uncertain=true;
  }
  matches.sort((a,b)=>b.campaign.priority-a.campaign.priority || b.offer.discountPercent-a.offer.discountPercent || a.distance-b.distance || a.campaign.id.localeCompare(b.campaign.id));
  return matches.length ? {status:'matched',campaignId:matches[0].campaign.id,offerId:matches[0].offer.id} : {status:uncertain?'unreliable':'no-match'};
}
