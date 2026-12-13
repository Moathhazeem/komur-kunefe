import {useEffect,useState} from 'react';
import {Flame,RefreshCw,ChevronDown} from 'lucide-react';
import {MIN_REDEMPTION_GOODS,tier,tiers,type Club} from './types';
import {useAuth} from '../contexts/AuthContext';
import './club.css';

const labels={earn:'طلب مكتمل',redeem:'استبدال بخصم',refund:'إرجاع جمرات',reverse:'إلغاء طلب مكتمل',adjust:'تعديل من الإدارة'};
export function Activity({events}:Pick<Club,'events'>){
  return <ul className="kc-events">{events.length ? events.map(e=><li key={e.id}>
    <span>{labels[e.kind]} <bdi>{e.number}</bdi><small>{new Date(e.created).toLocaleDateString('ar-PS')} {e.reason}</small></span>
    <bdi className={e.delta>0?'kc-credit':''}>{e.delta>0?'+':''}{e.delta}</bdi>
  </li>):<li>رح تظهر الحركات هون بعد أول عملية.</li>}</ul>;
}

function MemberCode({code}:{code:string}) {
  const [image,setImage]=useState('');
  useEffect(()=>{
    let active=true;
    import('qrcode').then(qr=>qr.toDataURL(code,{margin:3,width:240,color:{dark:'#24150cff',light:'#fff9edff'}}))
      .then(src=>{if(active)setImage(src);}).catch(()=>{});
    return ()=>{active=false;};
  },[code]);
  return <div className="kc-qr">{image && <img width="108" height="108" src={image} alt="رمز عضويتك للفرع"/>}<bdi>{code}</bdi></div>;
}

export function ClubCard({club}:{club:Club}) {
  const {member:m,rules:r}=club;
  const {refresh}=useAuth();
  const level=tier(m.earned);
  const value=Math.max(0,Math.floor(m.balance/r.block))*r.value;
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const update=()=>{if(!document.hidden)void refresh();};
    window.addEventListener('focus',update);
    const timer=setInterval(update,45000);
    return ()=>{window.removeEventListener('focus',update);clearInterval(timer);};
  },[refresh]);
  return <section className="kc kc-club" aria-label="نادي كُومُر">
    <div className={'kc-pass kc-tier-'+level.index}>
      <svg className="kc-engraving" viewBox="0 0 400 400" aria-hidden="true">
        {Array.from({length:36},(_,n)=><ellipse key={n} cx="200" cy="120" rx="50" ry="112" transform={`rotate(${n*10} 200 200)`}/>)}
      </svg>
      <div className="kc-between"><bdi className="kc-brand">KÖMÜR CLUB</bdi><span><Flame size={19}/> {level.name}</span></div>
      <div className="kc-between">
        <div><p>رصيدك</p><strong aria-live="polite">{m.balance}</strong> جمرة
          <p>{r.enabled ? value ? `متاح إلك خصم ${value} ₪` : `باقي ${r.block-m.balance} جمرة لأول خصم` : 'البرنامج متوقف مؤقتاً'}</p></div>
        <MemberCode code={m.code}/>
      </div>
      <div className="kc-between"><b>{m.name}</b><small>عضو منذ {new Date(m.joined).getFullYear()}</small></div>
    </div>
    <div className="kc-benefits">
      <div className="kc-between"><h2>نادي الجمرات</h2><button type="button" className="kc-link" disabled={busy} onClick={async()=>{setBusy(true);await refresh();setBusy(false);}}><RefreshCw size={15}/> تحديث</button></div>
      <p>{r.rate===1?'جمرة لكل شيكل':r.rate+' جمرات لكل شيكل'} من قيمة الأصناف بعد الخصومات، بدون التوصيل. كل {r.block} جمرة بتعطيك خصم {r.value} ₪ على طلب قيمته {MIN_REDEMPTION_GOODS} ₪ أو أكثر بعد الكوبون، بدون التوصيل.</p>
      <p>بالفرع، ورجي الكاشير رمز العضوية قبل تسجيل الطلب. الجمرات بتنضاف بعد الاستلام.</p>
      <div className="kc-levels">{tiers.map((name,i)=><span key={name} aria-current={i===level.index?'step':undefined} data-earned={i<=level.index}>{name}</span>)}</div>
      <small>{level.next ? `باقي ${level.next-m.earned} جمرة للمستوى التالي`:'وصلت لأعلى مستوى'} · المستوى حسب مجموع الجمرات المكتسبة.</small>
      <details><summary>سجل الجمرات <ChevronDown size={17}/></summary><Activity events={club.events}/></details>
    </div>
  </section>;
}
