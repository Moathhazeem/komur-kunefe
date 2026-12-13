-- Express is the sole business API. No client role has access to the ledger.
create table public.komur_members (
  id uuid primary key references auth.users(id) on delete restrict,
  code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
  name text not null, email text not null, balance int not null default 0,
  earned int not null default 0 check (earned >= 0), joined timestamptz not null default now()
);
create table public.komur_rules (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default true,
  rate int not null default 1 check(rate between 1 and 100),
  block int not null default 100 check(block between 1 and 100000),
  value int not null default 5 check(value between 1 and 1000),
  changed_by uuid, updated timestamptz not null default now()
);
insert into public.komur_rules default values;
create table public.komur_orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1000000) unique,
  member uuid references public.komur_members(id),
  payload jsonb not null, status text not null default 'new'
    check(status in ('new','preparing','ready','completed','cancelled')),
  spent int not null check(spent>=0), reward numeric not null check(reward>=0),
  accrual int not null check(accrual>=0), created timestamptz not null default now(),
  request_key uuid unique, updated_by uuid
);
create index komur_orders_member on public.komur_orders(member,created desc);
create index komur_orders_created on public.komur_orders(created desc);
create table public.komur_ledger (
  id bigint generated always as identity primary key,
  member uuid not null references public.komur_members(id),
  order_id uuid references public.komur_orders(id),
  kind text not null check(kind in ('earn','redeem','refund','reverse','adjust')),
  delta int not null check(delta<>0), actor uuid, reason text,
  created timestamptz not null default now(), unique(order_id,kind),
  check ((kind='adjust') = (order_id is null))
);
create index komur_ledger_member on public.komur_ledger(member,created desc);
alter table public.komur_members enable row level security;
alter table public.komur_rules enable row level security;
alter table public.komur_orders enable row level security;
alter table public.komur_ledger enable row level security;

revoke all on public.komur_members, public.komur_rules, public.komur_orders, public.komur_ledger from public,anon,authenticated;
grant select,insert,update on public.komur_members, public.komur_orders, public.komur_rules to service_role;
grant select,insert on public.komur_ledger to service_role;

create function public.komur_order_json(o public.komur_orders)
returns jsonb language sql stable security invoker set search_path='' as $$
 select o.payload || jsonb_build_object('id',o.id,'orderNumber','KM-'||o.number,'createdAt',o.created,
   'status',o.status,'memberId',o.member,'embersSpent',o.spent,'rewardDiscount',o.reward,'embersDue',o.accrual)
$$;

create function public.komur_store(cmd text, args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 uid uuid := (args->>'uid')::uuid;
 operator_id uuid := (args->>'actor')::uuid;
 rules public.komur_rules;
 m public.komur_members;
 o public.komur_orders;
 target text := args->>'status';
 receipt jsonb := args->'order';
 points int := coalesce((args->>'points')::int,0);
 discount numeric := 0;
 goods numeric;
 due int := 0;
 result jsonb;
begin
 select * into strict rules from public.komur_rules;
 if cmd='rules' then
   update public.komur_rules set enabled=(args->>'enabled')::boolean,rate=(args->>'rate')::int,
     block=(args->>'block')::int,value=(args->>'value')::int,changed_by=operator_id,updated=now()
   returning * into rules;
   return to_jsonb(rules);
 elsif cmd='admin' then
   return jsonb_build_object('rules',to_jsonb(rules),
     'count',(select count(*) from public.komur_members),
     'outstanding',(select coalesce(sum(balance),0) from public.komur_members),
     'redeemed',(select coalesce(sum(reward),0) from public.komur_orders where status='completed'),
     'members',(select coalesce(jsonb_agg(t),'[]') from (select * from public.komur_members
       where coalesce(args->>'search','')='' or position(lower(args->>'search') in lower(code||' '||name||' '||email))>0
       order by joined desc limit 50) t));
 elsif cmd='adjust' then
   if points=0 or abs(points)>100000 or length(trim(coalesce(args->>'reason',''))) not between 3 and 180
      or operator_id is null then raise exception 'invalid adjustment'; end if;
   update public.komur_members set balance=balance+points where id=uid and balance+points>=0 returning * into m;
   if not found then raise exception 'insufficient'; end if;
   insert into public.komur_ledger(member,kind,delta,actor,reason) values(uid,'adjust',points,operator_id,args->>'reason');
   return to_jsonb(m);
 elsif cmd='member' then
   if args ? 'name' then
     insert into public.komur_members(id,name,email) values(uid,args->>'name',args->>'email')
     on conflict(id) do update set name=excluded.name,email=excluded.email
       where (komur_members.name,komur_members.email) is distinct from (excluded.name,excluded.email);
   end if;
   select * into strict m from public.komur_members where id=uid;
   return jsonb_build_object('member',to_jsonb(m),'rules',to_jsonb(rules)-'changed_by',
     'events',(select coalesce(jsonb_agg(t),'[]') from (
       select l.id,l.kind,l.delta,l.reason,l.created,'KM-'||ord.number as number
       from public.komur_ledger l left join public.komur_orders ord on ord.id=l.order_id
       where l.member=uid order by l.id desc limit 40) t));
 elsif cmd='orders' then
   select coalesce(jsonb_agg(public.komur_order_json(a) order by a.created desc),'[]') into result
     from public.komur_orders a where uid is null or a.member=uid;
   return result;
 elsif cmd='find' then
   select * into o from public.komur_orders where id::text=args->>'id' or 'KM-'||number=upper(args->>'id');
   if not found then return null; end if;
 elsif cmd='create' then
   if args->>'code' is not null then
     select id into strict uid from public.komur_members where code=upper(args->>'code');
   end if;
   if uid is not null then
     select * into strict m from public.komur_members where id=uid for update;
     if args->>'requestKey' is not null then
       select * into o from public.komur_orders where request_key=(args->>'requestKey')::uuid and member=uid;
       if found then return public.komur_order_json(o); end if;
     end if;
   end if;
   goods := (receipt->>'subtotal')::numeric - coalesce((receipt->>'discountAmount')::numeric,0);
   if points<0 or (points>0 and (uid is null or not rules.enabled or points>m.balance or points%rules.block<>0)) then
     raise exception 'insufficient';
   end if;
   discount := (points/rules.block)*rules.value;
   if discount>goods or discount<>coalesce((args->>'expected')::numeric,0) then raise exception 'stale'; end if;
   if uid is not null and rules.enabled then due:=floor((goods-discount)*rules.rate); end if;
   receipt := receipt || jsonb_build_object('total',(receipt->>'total')::numeric-discount,
     'discountAmount',coalesce((receipt->>'discountAmount')::numeric,0)+discount);
   insert into public.komur_orders(member,payload,spent,reward,accrual,request_key)
   values(uid,receipt,points,discount,due,(args->>'requestKey')::uuid) returning * into o;
   if points>0 then
     update public.komur_members set balance=balance-points where id=uid;
     insert into public.komur_ledger(member,order_id,kind,delta) values(uid,o.id,'redeem',-points);
   end if;
 elsif cmd='status' then
   select * into strict o from public.komur_orders where id=(args->>'id')::uuid for update;
   if o.status=target then return public.komur_order_json(o); end if;
   if o.status='cancelled' or (o.status='completed' and target<>'cancelled') then raise exception 'terminal'; end if;
   if o.member is not null then
     perform 1 from public.komur_members where id=o.member for update;
     if target='completed' and o.accrual>0 then
       update public.komur_members set balance=balance+o.accrual,earned=earned+o.accrual where id=o.member;
       insert into public.komur_ledger(member,order_id,kind,delta,actor) values(o.member,o.id,'earn',o.accrual,operator_id);
     elsif target='cancelled' then
       if o.spent>0 then
         update public.komur_members set balance=balance+o.spent where id=o.member;
         insert into public.komur_ledger(member,order_id,kind,delta,actor) values(o.member,o.id,'refund',o.spent,operator_id);
       end if;
       if o.status='completed' and o.accrual>0 then
         update public.komur_members set balance=balance-o.accrual,earned=earned-o.accrual where id=o.member;
         insert into public.komur_ledger(member,order_id,kind,delta,actor) values(o.member,o.id,'reverse',-o.accrual,operator_id);
       end if;
     end if;
   end if;
   update public.komur_orders set status=target,updated_by=operator_id where id=o.id returning * into o;
 else raise exception 'unknown command';
 end if;
 return public.komur_order_json(o);
end $$;
revoke all on function public.komur_store(text,jsonb), public.komur_order_json(public.komur_orders) from public,anon,authenticated;
grant execute on function public.komur_store(text,jsonb), public.komur_order_json(public.komur_orders) to service_role;
