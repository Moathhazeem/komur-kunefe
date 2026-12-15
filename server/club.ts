import 'dotenv/config';
import type { Express, Request, Response } from 'express';
import { createPrivateKey, sign } from 'node:crypto';
import { createClient, type User } from '@supabase/supabase-js';
import type { Product, Order } from './db.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const owner = process.env.KOMUR_ADMIN_EMAIL?.toLowerCase();
const auth = url && key ? createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}) : null;
const signing = process.env.KOMUR_SIGNING_KEY;
const privateKey = signing ? createPrivateKey({key:Buffer.from(signing,'base64'),type:'pkcs8',format:'der'}) : null;

export async function store<T>(cmd:string,args:Record<string,unknown>={}):Promise<T> {
  if (!url || (!privateKey && !service)) throw new Error('خدمة الطلبات بحاجة لإعداد Supabase.');
  const body = JSON.stringify({cmd,args});
  const time = Date.now().toString();
  const headers:Record<string,string> = {'Content-Type':'application/json'};
  if (privateKey) {
    headers['x-komur-time'] = time;
    headers['x-komur-signature'] = sign(null,Buffer.from(time+'.'+body),privateKey).toString('base64');
  } else if (service) {
    headers.apikey = service;
    if (!service.startsWith('sb_secret_')) headers.Authorization='Bearer '+service;
  }
  const path = privateKey ? '/functions/v1/komur-store' : '/rest/v1/rpc/komur_store';
  const response = await fetch(url+path,{method:'POST',headers,body,signal:AbortSignal.timeout(15000)});
  const text = await response.text();
  if (!response.ok) {
    if (text.includes('terminal')) throw new Error('ما بنقدر نرجع الطلب لهالحالة.');
    if (text.includes('insufficient') || text.includes('stale')) throw new Error('تغيّر الرصيد أو قيمة المكافأة، حدّث الصفحة وجرّب مرة ثانية.');
    if (text.includes('no rows')) throw new Error('ما لقينا الطلب أو رقم العضوية.');
    throw new Error('تعذّر حفظ العملية، راجع البيانات وحاول مرة ثانية.');
  }
  return JSON.parse(text || 'null');
}

export function identity(res:Response):User | undefined { return res.locals.user; }
export const account = (u:User) => ({
  uid:u.id, name:typeof u.user_metadata?.name==='string' ? u.user_metadata.name.slice(0,90) : 'عضو كُومُر',
  email:u.email || u.phone || '',
});
export const allOrders = () => store<Order[]>('orders');
export const publicOrder = ({trackingTokenHash,memberId,...order}:Order & {memberId?:string})=>order;

export function mountClub(app:Express) {
  app.get('/api/auth/config',(_req,res)=>res.json({url,key,phone:process.env.KOMUR_PHONE_AUTH==='true'}));
  app.use('/api',async(req,res,next)=>{
    const path=req.path.toLowerCase().replace(/\/+$/,'');
    const read=req.method==='GET' || req.method==='HEAD';
    if ((read && ['/products','/offers','/settings','/v1/ai/public-context'].includes(path)) ||
      (read && path==='/reviews' && req.query.all!=='true') ||
      (req.method==='POST' && ['/chat','/reviews','/delivery-interest','/geo/voucher'].includes(path))) return next();
    res.setHeader('Cache-Control','private, no-store');
    try {
      const bearer=req.header('authorization')?.match(/^Bearer (.+)$/i)?.[1];
      if (bearer) {
        const user=(await auth?.auth.getUser(bearer))?.data.user;
        if (!user || (!user.email_confirmed_at && !user.phone_confirmed_at)) return res.status(401).json({error:'سجّل دخولك من جديد.'});
        res.locals.user=user;
        res.locals.admin=!!(owner && user.email_confirmed_at && user.email?.toLowerCase()===owner);
      }
      if (res.locals.admin || (read && /^\/orders\/[^/]+$/.test(path)) ||
          (req.method==='POST' && path==='/orders') ||
          (read && ['/me','/my-orders'].includes(path) && res.locals.user)) return next();
      return res.status(res.locals.user ? 403 : 401).json({error:'ما عندك صلاحية لهالعملية.'});
    } catch { return res.status(503).json({error:'تعذّر التحقق من الحساب.'}); }
  });
  const route = (fn:(req:Request,res:Response)=>Promise<unknown>) => async(req:Request,res:Response)=>{
    try { res.json(await fn(req,res)); }
    catch (e) { res.status(409).json({error:e instanceof Error ? e.message : 'تعذّر الاتصال بالنادي.'}); }
  };
  app.get('/api/me',route(async(_,res)=>({
    admin:!!res.locals.admin,club:await store('member',account(identity(res)!)),
  })));
  app.get('/api/my-orders',route(async(_,res)=>({orders:(await store<Order[]>('orders',{uid:identity(res)!.id})).map(publicOrder)})));
  app.get('/api/club',route(req=>store('admin',{search:String(req.query.q||'').trim().slice(0,100)})));
  app.get('/api/club/:id',route(req=>store('member',{uid:req.params.id})));
  app.put('/api/club/rules',route((req,res)=>store('rules',{...req.body,actor:identity(res)!.id})));
  app.post('/api/club/:id/adjust',route((req,res)=>store('adjust',{
    actor:identity(res)!.id,uid:req.params.id,points:req.body.points,reason:req.body.reason,
  })));
}

// Ordinary menu lines use the same canonical option labels as ProductDetailsPage.
// Tray lines are separately repriced by validTrayOrder.
export function validMenuLines(items:Order['items'],products:Product[]) {
  return items.every(item=>{
    if (!Number.isSafeInteger(item.quantity) || item.quantity<=0 || !Number.isFinite(item.price) || item.price<=0) return false;
    if ('tray' in item) return true;
    const p=products.find(p=>p.id===item.productId && p.isAvailable && p.name===item.name);
    const size=p?.variants.find(v=>v.id===item.variantId);
    if (!p || !size || !size.price || typeof item.variantName!=='string') return false;
    const [label,detail,...invalid]=item.variantName.split(' · ');
    if (label!==size.name || invalid.length) return false;
    let price=size.dineInPrice ?? size.price;
    const seen=new Set<string>();
    for(const name of detail ? detail.split('، ') : []) {
      const group=p.addOnGroups?.find(g=>name.startsWith(g.name+': '));
      const key=group?.name ?? name;
      const option=group ? group.options.find(o=>group.name+': '+o.name===name) : p.addOns?.find(o=>o.name===name);
      if (!option || seen.has(key)) return false;
      seen.add(key);
      price+=option.price;
    }
    return item.price===price;
  });
}
