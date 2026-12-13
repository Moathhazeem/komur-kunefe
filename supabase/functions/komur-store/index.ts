// Only Express can sign requests. The matching private key is never deployed here.
const key = await crypto.subtle.importKey('jwk', {
  kty: 'OKP', crv: 'Ed25519', x: 'uGNa9TLH90SPEvFi-TH-6Uo5pfG59OAEFCWSC1ZgGA8',
}, 'Ed25519', false, ['verify']);

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null,{status:405});
  const timestamp = request.headers.get('x-komur-time') ?? '';
  const signature = request.headers.get('x-komur-signature') ?? '';
  if (!/^\d{13}$/.test(timestamp) || Math.abs(Date.now()-Number(timestamp)) > 90000 ||
      !/^[A-Za-z0-9+/]{86}==$/.test(signature)) return new Response(null,{status:401});
  const body = await request.text();
  const verified = await crypto.subtle.verify('Ed25519', key,
    Uint8Array.from(atob(signature), c => c.charCodeAt(0)), new TextEncoder().encode(timestamp+'.'+body));
  if (!verified) return new Response(null,{status:401});
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const response = await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/komur_store',{
    method:'POST', headers:{apikey:secret, Authorization:'Bearer '+secret,'Content-Type':'application/json'},body,
  });
  return new Response(response.body,{status:response.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
});
