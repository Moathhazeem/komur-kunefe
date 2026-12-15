import { useEffect, useRef, useState } from 'react';
import { MapPin, Sparkles, Bell, X } from 'lucide-react';
import type { Offer, StoreSettings } from '../types';
import { activeOffer, evaluateCampaigns, validateCampaigns, type GeoResult, type GeoPosition } from './model.mjs';
import { confirmedMatch, reserveNotice, DWELL_MS } from './notifications.mjs';
import { REWARD_TITLE, REWARD_BODY, REWARD_DURATION, readVoucher, saveVoucher, remainingTime, type Voucher } from './voucher';
import { deviceNoticesEnabled, enableDeviceNotices, disableDeviceNotices, showDeviceNotice } from './browserNotice';

export function GeoOffers({settings,offers,onNavigate}:{settings:StoreSettings|null;offers:Offer[];onNavigate:(tab:string)=>void}) {
  const [result,setResult]=useState<GeoResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [toast,setToast]=useState(false);
  const [voucher,setVoucher]=useState<Voucher|null>(readVoucher);
  const [clock,setClock]=useState(Date.now);
  useEffect(()=>{const id=setInterval(()=>{setClock(Date.now());setVoucher(v=>v&&v.expiresAt>Date.now()?v:null);},1000);return()=>clearInterval(id);},[]);
  const [device,setDevice]=useState(deviceNoticesEnabled);
  const [noticeBusy,setNoticeBusy]=useState(false);
  const [noticeMessage,setNoticeMessage]=useState('');
  const request=useRef(0);
  const dwell=useRef<ReturnType<typeof setTimeout>|null>(null);
  const expiry=useRef<ReturnType<typeof setTimeout>|null>(null);
  function cancelTimers(){if(dwell.current)clearTimeout(dwell.current);if(expiry.current)clearTimeout(expiry.current);}
  useEffect(()=>{
    function hide(){if(document.visibilityState!=='visible'){request.current++;cancelTimers();setBusy(false);setToast(false);setResult(null);setMessage('افحص موقعك مرة ثانية عند الرجوع.');}}
    document.addEventListener('visibilitychange',hide);
    return()=>{request.current++;cancelTimers();document.removeEventListener('visibilitychange',hide);};
  },[]);
  useEffect(()=>{request.current++;cancelTimers();setResult(null);setBusy(false);setToast(false);setMessage('');},[settings,offers]);
  let campaigns;
  try {campaigns=validateCampaigns(settings?.geoCampaigns??[]);} catch {return null;}
  if(settings?.isStoreOpen===false || !campaigns.some(c=>c.enabled&&activeOffer(offers.find(o=>o.id===c.offerId))))return null;
  const match=result?.status==='matched'?offers.find(o=>o.id===result.offerId&&activeOffer(o)):undefined;
  async function toggleDevice(){
    if(deviceNoticesEnabled()){disableDeviceNotices();setDevice(false);setNoticeMessage('تم إيقاف إشعارات الجهاز من جمر.');return;}
    setNoticeBusy(true);
    const enabled=await enableDeviceNotices();
    setDevice(enabled);setNoticeBusy(false);
    setNoticeMessage(enabled?'تم التفعيل. بنعرض إشعار الجهاز عند تأكيد عرض قريب أثناء فتح الصفحة.':'إشعارات الجهاز غير متاحة أو لم يتم السماح بها. عروض الموقع بتظل شغّالة.');
  }
  function check() {
    if(!window.isSecureContext || !navigator.geolocation){setMessage('خدمة الموقع غير متاحة على هذا المتصفح.');return;}
    const token=++request.current;
    cancelTimers();setBusy(true);setMessage('');setResult(null);setToast(false);
    const valid=()=>request.current===token&&document.visibilityState==='visible';
    const read=(success:(r:GeoResult,p:GeoPosition)=>void)=>navigator.geolocation.getCurrentPosition(p=>{
      if(!valid())return;
      const position={latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp};
      success(evaluateCampaigns(campaigns,offers,position),position);
    },e=>{if(!valid())return;setBusy(false);setResult(null);setToast(false);setMessage(e.code===1?'ما تم السماح بالموقع. بتقدر تتصفح العروض عادي.':'تعذّر تحديد الموقع، جرّب مرة ثانية.');},{enableHighAccuracy:true,maximumAge:0,timeout:12000});
    function finish(next:GeoResult){
      setBusy(false);setResult(next);
      setMessage(next.status==='no-match'?'ما في عرض قريب منك حاليًا.':next.status==='unreliable'?'الموقع مش دقيق كفاية. جرّب مرة ثانية بمكان مفتوح.':next.status==='unavailable'?'تعذّر التحقق من العرض.':'');
      expiry.current=setTimeout(()=>{if(valid()){setResult(null);setMessage('انتهى التحقق. افحص موقعك مرة ثانية.');}},60000);
    }
    read(first=>{
      if(first.status!=='matched'){finish(first);return;}
      setResult(first);setMessage('بنأكد العرض القريب خلال لحظات…');
      const started=performance.now();
      dwell.current=setTimeout(()=>{
        if(!valid())return;
        read(async (second,position)=>{
          finish(second);
          if(!confirmedMatch(first,second,performance.now()-started)||second.status!=='matched')return;
          const offer=offers.find(o=>o.id===second.offerId&&activeOffer(o));
          if(!offer||offer.discountPercent!==15||offer.includedProductNames?.length!==0)return;
          if(readVoucher())return;
          let storage:Storage|null=null;try{storage=localStorage;}catch{}
          try {
            const response=await fetch('/api/geo/voucher',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({campaignId:second.campaignId,position}),cache:'no-store'});
            if(!response.ok||!valid())return;
            const issued=await response.json() as Voucher;
            if(!valid()||issued.discountPercent!==15||issued.campaignId!==second.campaignId||typeof issued.token!=='string'||!Number.isFinite(issued.expiresAt)||issued.expiresAt<=Date.now())return;
            if(!reserveNotice(storage,second.campaignId)||!saveVoucher(issued))return;
            setVoucher(issued);setToast(true);
            void showDeviceNotice(REWARD_TITLE,`${REWARD_BODY}\n${REWARD_DURATION}`,second.campaignId);
          }catch{if(valid())setMessage('تعذّر إصدار الخصم المؤقت. جرّب لاحقًا.');}
        });
      },DWELL_MS);
    });
  }
  return <section dir="rtl" aria-label="عروض قريبة منك" className="mx-auto my-6 max-w-6xl px-4">
    <div className="rounded-3xl border border-[#DAB775]/60 bg-[#F7F0E5] p-5 sm:p-7 text-[#35241A]">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="flex items-center gap-2 text-xl font-black"><MapPin size={21}/> عروض قريبة منك</h2><p className="mt-2 text-sm">شارك موقعك لفحص العروض المناسبة إلك. بنستخدم موقعك فقط لفحص العرض وإصداره، وقد نرسله للخادم للتحقق بدون حفظ الإحداثيات ضمن نظام العروض.</p></div>
      <button type="button" disabled={busy} onClick={check} className="rounded-xl bg-[#762E20] px-5 py-3 font-bold text-white disabled:opacity-60">{busy?'بنتحقق…':'اكتشف العروض القريبة'}</button></div>
      <button type="button" disabled={noticeBusy} onClick={toggleDevice} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#DAB775] px-3 py-2 text-sm"><Bell size={16}/>{device?'إيقاف إشعارات الجهاز':'فعّل إشعارات الخصومات (اختياري)'}</button>
      <p role="status" className="mt-1 text-xs">{noticeMessage||'إشعارات الجهاز تحتاج موافقة منفصلة وتعمل عند فحص العرض والموقع مفتوح.'}</p>
      <p role="status" aria-live="polite" className="mt-2 text-sm">{message}</p>
      {match&&<div className="mt-4 rounded-2xl border border-[#DAB775] bg-white p-4"><h3 className="flex gap-2 font-bold"><Sparkles size={18}/>{match.title}</h3><p className="mt-1 text-sm">{match.description}</p>{match.type==='coupon'&&match.couponCode&&<p className="mt-2 text-sm">كود الخصم: <b dir="ltr">{match.couponCode}</b></p>}<button type="button" onClick={()=>onNavigate('menu')} className="mt-3 rounded-xl bg-[#762E20] px-4 py-2 text-white">شوف المنيو</button></div>}
      {voucher&&voucher.expiresAt>clock&&<div className="mt-4 rounded-2xl bg-[#35241A] p-4 text-white"><h3 className="font-bold text-[#F6D49B]">خصم جمر 15%</h3><p className="text-sm">الوقت المتبقي: <b dir="ltr">{remainingTime(voucher,clock)}</b></p><button type="button" onClick={()=>onNavigate('menu')} className="mt-3 rounded-xl bg-[#762E20] px-4 py-2 font-bold">شوف المنيو</button></div>}
    </div>
    {toast&&voucher&&voucher.expiresAt>clock&&<aside role="status" aria-live="polite" className="fixed bottom-24 left-4 right-4 z-40 max-w-sm rounded-2xl border border-[#DAB775] bg-[#35241A] p-4 text-white shadow-xl sm:right-auto"><button type="button" aria-label="إغلاق الإشعار" onClick={()=>setToast(false)} className="float-left rounded p-1"><X size={19}/></button><p className="text-xs text-[#F6D49B]">KÖMÜR KÜNEFE</p><h3 className="mt-2 text-xl font-bold text-[#F6D49B]">{REWARD_TITLE}</h3><p className="mt-2 text-sm">{REWARD_BODY}</p><p className="mt-3 text-sm font-bold text-[#F6D49B]">{REWARD_DURATION}</p><p className="text-xs" dir="ltr">{remainingTime(voucher,clock)}</p><button type="button" onClick={()=>{setToast(false);onNavigate('menu');}} className="mt-3 rounded-xl bg-[#762E20] px-4 py-2 font-bold">شوف المنيو</button></aside>}
  </section>;
}
