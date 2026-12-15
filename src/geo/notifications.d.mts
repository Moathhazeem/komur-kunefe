import type { GeoResult } from './model.mjs';
export const DWELL_MS: number;
export const COOLDOWN_MS: number;
export function confirmedMatch(first:GeoResult|null,second:GeoResult|null,elapsed:number):boolean;
export function reserveNotice(storage:Pick<Storage,'getItem'|'setItem'>|null,id:string,now?:number):boolean;
