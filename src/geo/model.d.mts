import type { Offer } from '../types';
export interface GeoCampaign { id:string; offerId:string; name:string; enabled:boolean; latitude:number; longitude:number; radiusM:number; startTime:string; endTime:string; startDate:string; endDate:string; priority:number; }
export interface GeoPosition { latitude:number; longitude:number; accuracy:number; timestamp:number; }
export type GeoResult = {status:'matched';campaignId:string;offerId:string} | {status:'unreliable'|'unavailable'|'no-match'};
export const MAX_CAMPAIGNS: number;
export function validateCampaigns(input:unknown):GeoCampaign[];
export function distanceMeters(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}):number;
export function activeOffer(offer:Offer|undefined,now?:Date):boolean;
export function evaluateCampaigns(campaigns:unknown,offers:Offer[],position:GeoPosition,now?:Date):GeoResult;
