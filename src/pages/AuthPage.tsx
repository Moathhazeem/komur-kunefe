import {useState, type FormEvent} from 'react';
import {ArrowRight, Flame, Eye, EyeOff} from 'lucide-react';
import {authClient,phoneEnabled} from '../services/session';
import {useAuth} from '../contexts/AuthContext';
import '../club/club.css';

type Mode='login'|'signup'|'forgot'|'reset'|'phone'|'verify';
const labels={login:'تسجيل الدخول',signup:'انضم للنادي',forgot:'أرسل رابط الاستعادة',reset:'احفظ كلمة السر',phone:'أرسل رمز التحقق',verify:'تأكيد الرمز'};

export default function AuthPage({onSuccess,onClose}:{onSuccess:()=>void;onClose:()=>void}) {
  const {refresh,unavailable,loading,isAuthenticated}=useAuth();
  const [mode,setMode]=useState<Mode>(location.pathname==='/reset'?'reset':'login');
  const [email,setEmail]=useState('');
  const [phone,setPhone]=useState('');
  const [name,setName]=useState('');
  const [pass,setPass]=useState('');
  const [code,setCode]=useState('');
  const [busy,setBusy]=useState(false);
  const [visible,setVisible]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  function change(next:Mode) {
    setMode(next);setError('');setMessage('');setPass('');setVisible(false);
  }
  async function submit(e:FormEvent){
    e.preventDefault();
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try{
      const {auth}=authClient();
      if(mode==='signup'){
        const {data,error}=await auth.signUp({email:email.trim(),password:pass,
          options:{data:{name:name.trim()},emailRedirectTo:location.origin+'/account'}});
        if(error)throw error;
        if(!data.session){
          change('login');setMessage('راجع بريدك وافتح رابط التأكيد من نفس المتصفح. بعدها بتقدر تسجّل دخولك.');return;
        }
      }else if(mode==='forgot'){
        const {error}=await auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin+'/reset'});
        if(error)throw error;
        setMessage('إذا الإيميل مسجّل، رح يوصلك رابط لتغيير كلمة السر. افتحه من نفس المتصفح.');return;
      }else if(mode==='reset'){
        const {error}=await auth.updateUser({password:pass});if(error)throw error;
      }else if(mode==='phone'){
        const {error}=await auth.signInWithOtp({phone});if(error)throw error;
        change('verify');setMessage('أدخل رمز التحقق اللي وصلك على '+phone);return;
      }else if(mode==='verify'){
        const {error}=await auth.verifyOtp({phone,token:code,type:'sms'});if(error)throw error;
      }else{
        const {error}=await auth.signInWithPassword({email:email.trim(),password:pass});
        if(error)throw error;
      }
      await refresh();onSuccess();
    }catch(e){
      const reason=e instanceof Error ? e.message : '';
      setError(/rate limit|after .*seconds/i.test(reason)?'طلبات كثيرة. استنى شوي وجرّب من جديد.':
        /not confirmed/i.test(reason)?'أكّد بريدك من الرسالة اللي وصلتك أولاً.':
        mode==='login'?'تأكد من البريد وكلمة السر وتفعيل الحساب.':
        mode==='reset'?'تعذّر تغيير كلمة السر. اطلب رابط جديد.':'تعذّر إتمام العملية. راجع البيانات وحاول مرة ثانية.');
    }finally{setBusy(false);}
  }
  return <main className="kc kc-auth" dir="rtl">
    <section>
      <button className="kc-link" onClick={onClose}><ArrowRight size={17}/> رجوع</button>
      <div className="kc-emblem"><Flame size={32}/><bdi>KÖMÜR CLUB</bdi></div>
      <h1>{mode==='login'?'أهلاً برجعتك':mode==='signup'?'أول جمرة إلك':mode==='forgot'?'نسيت كلمة السر؟':mode==='reset'?'كلمة سر جديدة':'الدخول بالهاتف'}</h1>
      <p>اجمع جمرات مع طلباتك واستبدلها بخصم من السلة.</p>
      {unavailable ? <div role="alert">تعذّر الاتصال بالحسابات. <button className="kc-link" onClick={()=>location.reload()}>إعادة المحاولة</button></div> :
      <form onSubmit={submit}>
        {mode==='signup' && <label>الاسم الكامل<input required maxLength={90} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}
        {['login','signup','forgot'].includes(mode) && <label>البريد الإلكتروني<input required type="email" dir="ltr" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
        {mode==='phone' && <label>رقم الهاتف مع مفتاح الدولة<input required type="tel" dir="ltr" placeholder="+970…" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value.trim())}/></label>}
        {mode==='verify' && <label>رمز التحقق<input required inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)}/></label>}
        {['login','signup','reset'].includes(mode) && <label>كلمة السر {mode!=='login' && '· 8 خانات على الأقل'}
          <span className="kc-password"><input required minLength={mode==='login'?1:8} dir="ltr" type={visible?'text':'password'}
            autoComplete={mode==='login'?'current-password':'new-password'} value={pass} onChange={e=>setPass(e.target.value)}/>
          <button type="button" aria-label={visible?'إخفاء كلمة السر':'إظهار كلمة السر'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></span>
        </label>}
        {mode==='login' && <button type="button" className="kc-link" onClick={()=>change('forgot')}>نسيت كلمة السر؟</button>}
        {message && <p role="status">{message}</p>}
        {mode==='reset'&&!loading&&!isAuthenticated&&<p role="alert">الرابط منتهي أو غير صالح. اطلب رابط استعادة جديد.</p>}
        {error&&<p role="alert">{error}</p>}
        <button className="kc-primary" disabled={busy || loading || (mode==='reset'&&!isAuthenticated)}>{busy?'لحظة…':labels[mode]}</button>
        <button type="button" disabled={busy} className="kc-link" onClick={()=>change(mode==='login'?'signup':'login')}>
          {mode==='login'?'أول مرة؟ أنشئ حسابك':'ارجع لتسجيل الدخول'}</button>
        {phoneEnabled && mode==='login' && <button type="button" className="kc-link" onClick={()=>change('phone')}>الدخول برقم الهاتف</button>}
      </form>}
    </section>
  </main>;
}
