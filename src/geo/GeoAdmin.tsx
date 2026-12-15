import { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { Offer } from '../types';
import { validateCampaigns, MAX_CAMPAIGNS, type GeoCampaign } from './model.mjs';
const field='w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
export function GeoAdmin({onSaved}:{onSaved:()=>void}) {
  const [campaigns,setCampaigns]=useState<GeoCampaign[]>([]);
  const [offers,setOffers]=useState<Offer[]>([]);
  const [ready,setReady]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{let alive=true;Promise.all([api.getSettings(),api.getOffers()]).then(([s,o])=>{if(alive){setCampaigns(validateCampaigns(s.geoCampaigns??[]));setOffers(o);setReady(true);}}).catch(()=>{if(alive)setMessage('تعذّر تحميل إعدادات العروض الجغرافية.');});return()=>{alive=false;};},[]);
  function update(id:string,patch:Partial<GeoCampaign>){setCampaigns(prev=>prev.map(c=>c.id===id?{...c,...patch}:c));}
  function add(){setCampaigns(prev=>[...prev,{id:crypto.randomUUID(),name:'',offerId:offers[0]?.id??'',latitude:0,longitude:0,radiusM:500,startTime:'00:00',endTime:'00:00',startDate:'',endDate:'',priority:0,enabled:false}]);}
  async function save(){setSaving(true);setMessage('');try{const next=validateCampaigns(campaigns);if(next.some(c=>!offers.some(o=>o.id===c.offerId)|| (c.enabled&&c.latitude===0&&c.longitude===0)))throw new Error('راجع العرض والإحداثيات');await api.updateSettings({geoCampaigns:next});setCampaigns(next);setMessage('تم حفظ الحملات.');onSaved();}catch(e){setMessage(e instanceof Error?e.message:'تعذّر الحفظ.');}finally{setSaving(false);}}
  return <section dir="rtl" className="space-y-4 rounded-2xl border border-orange-200 bg-orange-50/40 p-4"><h2 className="text-xl font-black">KOMUR Geo Intelligence</h2><p className="text-sm">اربط عرضًا موجودًا بمنطقة جغرافية. الإحداثيات هنا لمركز الحملة فقط؛ لا يتم جمع مواقع الزوار. العرض الموجود يظل عامًا، وليس كوبونًا حصريًا للمنطقة.</p><p className="text-xs">التوقيت حسب فلسطين؛ تساوي وقت البداية والنهاية يعني اليوم كاملًا. تأكد من إحداثيات المكان قبل تفعيل الحملة.</p>
  <fieldset disabled={!ready||saving} className="space-y-3 disabled:opacity-70">{campaigns.map(c=><div key={c.id} className="rounded-xl border bg-white p-3 space-y-3"><div className="grid gap-3 sm:grid-cols-2">
    <label>اسم المنطقة<input className={field} value={c.name} maxLength={100} onChange={e=>update(c.id,{name:e.target.value})}/></label>
    <label>العرض المرتبط<select className={field} value={c.offerId} onChange={e=>update(c.id,{offerId:e.target.value})}><option value="">اختر العرض</option>{offers.map(o=><option key={o.id} value={o.id}>{o.title}{o.isActive?'':' (غير نشط)'}</option>)}</select></label>
    <label>Latitude<input dir="ltr" className={field} type="number" min="-90" max="90" step="any" value={Number.isFinite(c.latitude)?c.latitude:''} onChange={e=>update(c.id,{latitude:e.target.valueAsNumber})}/></label>
    <label>Longitude<input dir="ltr" className={field} type="number" min="-180" max="180" step="any" value={Number.isFinite(c.longitude)?c.longitude:''} onChange={e=>update(c.id,{longitude:e.target.valueAsNumber})}/></label>
    <label>نصف القطر (متر)<input className={field} type="number" min="100" max="10000" value={Number.isFinite(c.radiusM)?c.radiusM:''} onChange={e=>update(c.id,{radiusM:e.target.valueAsNumber})}/></label>
    <label>الأولوية (0–100)<input className={field} type="number" min="0" max="100" value={Number.isFinite(c.priority)?c.priority:''} onChange={e=>update(c.id,{priority:e.target.valueAsNumber})}/></label>
    <label>من الساعة<input className={field} type="time" value={c.startTime} onChange={e=>update(c.id,{startTime:e.target.value})}/></label>
    <label>حتى الساعة<input className={field} type="time" value={c.endTime} onChange={e=>update(c.id,{endTime:e.target.value})}/></label>
    <label>تاريخ البداية (اختياري)<input className={field} type="date" value={c.startDate} onChange={e=>update(c.id,{startDate:e.target.value})}/></label>
    <label>تاريخ النهاية (اختياري)<input className={field} type="date" value={c.endDate} onChange={e=>update(c.id,{endDate:e.target.value})}/></label>
  </div><div className="flex justify-between"><label className="flex gap-2 items-center"><input type="checkbox" checked={c.enabled} onChange={e=>update(c.id,{enabled:e.target.checked})}/> تفعيل الحملة</label><button type="button" className="text-red-700" onClick={()=>setCampaigns(prev=>prev.filter(x=>x.id!==c.id))}>حذف</button></div></div>)}
  <div className="flex flex-wrap gap-3"><button type="button" disabled={campaigns.length>=MAX_CAMPAIGNS||offers.length===0} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={add}>إضافة منطقة</button><button type="button" className="rounded-lg bg-[#762E20] px-4 py-2 text-white" onClick={save}>{saving?'جاري الحفظ…':'حفظ الحملات'}</button></div></fieldset><p role="status" className="text-sm">{message}</p></section>;
}
