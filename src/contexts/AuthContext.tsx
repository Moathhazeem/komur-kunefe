import React, {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import type {User} from '@supabase/supabase-js';
import {authClient,connect,request} from '../services/session';
import type {Club} from '../club/types';

export interface AuthUser {
  id:string; name:string; email:string; role:'ADMIN'|'USER'; phone?:string;
  addresses:string[]; dietaryNotes:string;
}
type Result={ok:boolean;error?:string};
type Profile=Partial<Omit<AuthUser,'id'|'role'>>;
interface Context {
  user:AuthUser|null; isAuthenticated:boolean; isAdmin:boolean; club:Club|null;
  loading:boolean; unavailable:boolean; refresh:()=>Promise<void>; logout:()=>Promise<void>;
  updateProfile:(profile:Profile)=>Promise<Result>;
  changePassword:(current:string,password:string)=>Promise<Result>;
}
const AuthContext=createContext<Context|null>(null);

function profile(u:User,admin:boolean):AuthUser {
  const meta=u.user_metadata;
  return {id:u.id,role:admin?'ADMIN':'USER',email:u.email||'',
    name:typeof meta.name==='string' ? meta.name : u.email?.split('@')[0] || 'عضو كُومُر',
    phone:u.phone || (typeof meta.phone==='string'?meta.phone:''),
    dietaryNotes:typeof meta.dietaryNotes==='string'?meta.dietaryNotes:'',
    addresses:Array.isArray(meta.addresses)?meta.addresses.filter((s:unknown)=>typeof s==='string'):[]};
}

export function AuthProvider({children}:{children:React.ReactNode}) {
  const [user,setUser]=useState<AuthUser|null>(null);
  const [club,setClub]=useState<Club|null>(null);
  const [loading,setLoading]=useState(true);
  const [unavailable,setUnavailable]=useState(false);
  const sequence=useRef(0);
  const refresh=useCallback(async()=>{
    const id=++sequence.current;
    try {
      const client=await connect();
      const {data:{session},error}=await client.auth.getSession();
      if(error) throw error;
      const result=session ? await request<{admin:boolean;club:Club}>('/api/me') : null;
      if(id!==sequence.current) return;
      setUnavailable(false);
      setUser(session && result ? profile(session.user,result.admin) : null);
      setClub(result?.club ?? null);
    } catch {
      if(id===sequence.current) {setUser(null);setClub(null);setUnavailable(true);}
    } finally {if(id===sequence.current) setLoading(false);}
  },[]);
  useEffect(()=>{
    let dispose:(()=>void)|undefined;
    let active=true;
    connect().then(client=>{
      if(!active)return;
      const {data}=client.auth.onAuthStateChange(event=>{
        if(event==='SIGNED_OUT') {sequence.current++;setUser(null);setClub(null);setLoading(false);}
        else setTimeout(()=>{if(active) void refresh();},0);
      });
      dispose=()=>data.subscription.unsubscribe();
    }).catch(()=>{if(active){setUnavailable(true);setLoading(false);}});
    return ()=>{active=false;dispose?.();};
  },[refresh]);

  const logout=async()=>{
    const {error}=await authClient().auth.signOut({scope:'local'});
    if(error) alert('تعذّر تسجيل الخروج. تحقق من الاتصال وحاول مرة ثانية.');
  };
  const updateProfile=async({email,...data}:Profile)=>{
    if(data.name!==undefined && !data.name.trim())return {ok:false,error:'اكتب اسمك.'};
    const {error}=await authClient().auth.updateUser({...email && email!==user?.email ? {email}: {},data},
      {emailRedirectTo:location.origin+'/account'});
    if(!error) await refresh();
    return error ? {ok:false,error:'تعذّر تحديث البيانات، راجع البريد وحاول مرة ثانية.'}:{ok:true};
  };
  const changePassword=async(current:string,password:string)=>{
    if(!user?.email || password.length<8)return {ok:false,error:'استخدم بريد الحساب وكلمة سر من 8 خانات على الأقل.'};
    const {error}=await authClient().auth.signInWithPassword({email:user.email,password:current});
    if(error)return {ok:false,error:'تأكد من كلمة السر الحالية.'};
    const updated=await authClient().auth.updateUser({password});
    return updated.error?{ok:false,error:'تعذّر تغيير كلمة السر.'}:{ok:true};
  };
  return <AuthContext.Provider value={{user,club,loading,unavailable,refresh,logout,updateProfile,changePassword,
    isAdmin:user?.role==='ADMIN',isAuthenticated:!!user}}>{children}</AuthContext.Provider>;
}
export function useAuth(){
  const value=useContext(AuthContext);
  if(!value)throw new Error('Missing AuthProvider');
  return value;
}
