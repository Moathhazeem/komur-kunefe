import {useCallback,useEffect,useState} from 'react';
import {Search,Flame,RefreshCw} from 'lucide-react';
import {request} from '../services/session';
import {Activity} from './ClubCard';
import {MIN_REDEMPTION_GOODS,tier,type Club,type Dashboard} from './types';

export function ClubAdmin(){
  const [data,setData]=useState<Dashboard>();
  const [query,setQuery]=useState('');
  const [detail,setDetail]=useState<Club>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const load=useCallback(async (search='',id?:string)=>{
    setError('');
    try {
      setData(await request<Dashboard>('/api/club?q='+encodeURIComponent(search)));
      if(id)setDetail(await request<Club>('/api/club/'+id));
    }catch{setError('تعذّر تحميل النادي. أعد المحاولة.');}
  },[]);
  useEffect(()=>{void load();},[load]);
  async function save(path:string,body:object){
    setBusy(true);setMessage('');setError('');
    try {
      await request(path,{method:path.endsWith('rules')?'PUT':'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}});
      setMessage('تم الحفظ.');await load(query,detail?.member.id);return true;
    }catch(e){setError(e instanceof Error?e.message:'تعذّر الحفظ.');return false;}
    finally{setBusy(false);}
  }
  return <section className="kc kc-admin" aria-label="إدارة الجمرات">
    <div className="kc-summary">
      <h2><Flame/> نادي الجمرات</h2>
      <span>الأعضاء <strong>{data?.count??'—'}</strong></span>
      <span>الرصيد المتداول <strong>{data?.outstanding??'—'}</strong></span>
      <span>خصومات الطلبات المكتملة <strong>{data?.redeemed??'—'} ₪</strong></span>
      <button type="button" aria-label="تحديث النادي" onClick={()=>load(query,detail?.member.id)}><RefreshCw size={18}/></button>
    </div>
    {!!data && <>
      <details><summary>إعدادات الكسب والاستبدال · {data.rules.enabled?'مفعّل':'متوقف'}</summary>
        <form className="kc-rules" key={JSON.stringify(data.rules)} onSubmit={e=>{
          e.preventDefault();const f=new FormData(e.currentTarget);
          void save('/api/club/rules',{enabled:f.has('enabled'),rate:Number(f.get('rate')),block:Number(f.get('block')),value:Number(f.get('value'))});
        }}>
          <label>جمرات لكل شيكل<input required type="number" name="rate" min="1" max="100" defaultValue={data.rules.rate}/></label>
          <label>جمرات للاستبدال<input required type="number" name="block" min="1" max="100000" defaultValue={data.rules.block}/></label>
          <label>قيمة الخصم بالشيكل<input required type="number" name="value" min="1" max="1000" defaultValue={data.rules.value}/></label>
          <label><input type="checkbox" name="enabled" defaultChecked={data.rules.enabled}/> تفعيل البرنامج</label>
          <button className="kc-primary" disabled={busy}>احفظ الإعدادات</button>
        </form>
        <small>الحد الأدنى للاستبدال {MIN_REDEMPTION_GOODS} ₪ بعد الكوبون، بدون التوصيل. التغييرات بتسري على الطلبات الجديدة فقط. بتتغيّر قيمة استبدال الرصيد الحالي مع الإعدادات الجديدة.</small>
      </details>
      <div className="kc-directory">
        <div>
          <form onSubmit={e=>{e.preventDefault();setDetail(undefined);setMessage('');void load(query);}} className="kc-between">
            <input aria-label="البحث عن عضو" placeholder="الاسم، البريد أو رقم العضوية" value={query} onChange={e=>setQuery(e.target.value)}/>
            <button aria-label="بحث" className="kc-primary"><Search size={18}/></button>
          </form>
          <small>أحدث {data.members.length} من النتائج</small>
          {data.members.map(m=><button key={m.id} type="button" className="kc-member" aria-pressed={detail?.member.id===m.id}
            onClick={async()=>{setMessage('');setDetail(undefined);setBusy(true);await load(query,m.id);setBusy(false);}} disabled={busy}>
            <span>{m.name}<small>{m.email}</small></span><b>{m.balance} جمرة</b>
          </button>)}
        </div>
        <div>{detail ? <>
          <h3>{detail.member.name} · {tier(detail.member.earned).name}</h3>
          <p><bdi>{detail.member.code}</bdi> · الرصيد {detail.member.balance} جمرة</p>
          <form key={detail.member.id} onSubmit={async e=>{
            e.preventDefault(); const form=e.currentTarget;const f=new FormData(form);
            const points=Number(f.get('points'));
            if(!points || !confirm(`تأكيد تعديل رصيد ${detail.member.name} بمقدار ${points} جمرة؟`))return;
            if(await save('/api/club/'+detail.member.id+'/adjust',{points,reason:f.get('reason')}))form.reset();
          }}>
            <label>تعديل الرصيد (+ أو −)<input required type="number" name="points" min="-100000" max="100000" dir="ltr"/></label>
            <label>السبب الظاهر للعضو<input required name="reason" minLength={3} maxLength={180}/></label>
            <button className="kc-primary" disabled={busy}>سجّل الحركة</button>
          </form>
          <Activity events={detail.events}/>
        </>:<p>اختار عضو لمراجعة رصيده وسجل الجمرات.</p>}</div>
      </div>
    </>}
    {error&&<p role="alert">{error}</p>}<p role="status">{message}</p>
  </section>;
}
