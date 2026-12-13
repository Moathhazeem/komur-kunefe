import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | undefined;
export let phoneEnabled = false;
export function authClient() {
  if (!client) throw new Error('تعذّر الاتصال بخدمة الحسابات. حدّث الصفحة وجرب مرة ثانية.');
  return client;
}

export async function connect() {
  if (!client) {
    const config = await fetch('/api/auth/config').then(r=>r.json());
    if (!config.url || !config.key) throw new Error('Supabase is not configured');
    phoneEnabled = !!config.phone;
    client = createClient(config.url,config.key,{auth:{flowType:'pkce'}});
  }
  return client;
}

export async function apiFetch(url:string,init:RequestInit={}) {
  const headers=new Headers(init.headers);
  if (client && !['/api/products','/api/offers','/api/settings','/api/reviews','/api/v1/ai/public-context'].includes(init.method ? '' : url)) {
    const {data,error}=await client.auth.getSession();
    if (error) throw new Error('تعذّر تحديث الجلسة. سجّل دخولك من جديد.');
    if (data.session) headers.set('Authorization','Bearer '+data.session.access_token);
  }
  return fetch(url,{...init,headers});
}

export async function request<T>(url:string,init?:RequestInit):Promise<T> {
  const res=await apiFetch(url,init);
  const data=await res.json();
  if(!res.ok) throw new Error(data.error || 'تعذّر إتمام العملية.');
  return data;
}
