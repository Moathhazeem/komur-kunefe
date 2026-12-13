// Merchandise after coupons, before club rewards and without delivery.
export const MIN_REDEMPTION_GOODS = 30;

export type Rules = { enabled:boolean; rate:number; block:number; value:number };
export type Member = {id:string; code:string; balance:number; earned:number; name:string; email:string; joined:string};
export type Club = {member:Member; rules:Rules; events:Array<{
  id:number; kind:'redeem'|'earn'|'refund'|'reverse'|'adjust'; number?:string; delta:number; reason?:string; created:string
}>};
export type Dashboard = {members:Member[]; count:number; outstanding:number; redeemed:number; rules:Rules};

export const tiers = ['شرارة','جمرة','اللهب الذهبي','KÖMÜR BLACK'];
export function tier(earned:number) {
  const thresholds=[0,100,300,1000];
  const index=thresholds.filter(n=>earned>=n).length-1;
  return {index,name:tiers[index],next:thresholds[index+1],start:thresholds[index]};
}
