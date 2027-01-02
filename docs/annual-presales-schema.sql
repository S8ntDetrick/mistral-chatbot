-- Additive, server-only ledger for the revised $90 presale.
create table public.annual_presale_launch (
  livemode boolean primary key,
  launch_at timestamptz not null,
  first_renewal_at timestamptz not null check (first_renewal_at > launch_at)
);
create table public.annual_presales (
  stripe_payment_intent_id text primary key,
  stripe_checkout_session_id text not null unique,
  stripe_customer_id text not null unique,
  stripe_payment_method_id text,
  stripe_subscription_id text unique,
  email text not null check (email = lower(trim(email))),
  owner_user_id uuid references auth.users(id) on delete set null,
  livemode boolean not null,
  tier text not null default 'pro' check (tier = 'pro'),
  amount_cents integer not null check (amount_cents = 9000),
  renewal_amount_cents integer not null default 9000 check (renewal_amount_cents = 9000),
  currency text not null check (currency = 'usd'),
  billing_interval text not null default 'year' check (billing_interval = 'year'),
  paid_at timestamptz not null,
  terms_version text not null check (terms_version = 'annual_from_launch_v2'),
  renewal_cancelled_at timestamptz,
  renewal_status text not null default 'awaiting_launch',
  stripe_price_id text,
  created_at timestamptz not null default now()
);
create index annual_presales_email_mode_idx on public.annual_presales(email, livemode);
create index annual_presales_owner_mode_idx on public.annual_presales(owner_user_id, livemode);
create table public.annual_presale_renewals (
  stripe_invoice_id text primary key,
  presale_id text not null references public.annual_presales(stripe_payment_intent_id),
  stripe_payment_intent_id text not null unique,
  amount_cents integer not null check (amount_cents = 9000),
  currency text not null check (currency = 'usd'),
  period_start timestamptz not null,
  period_end timestamptz not null check (period_end > period_start),
  paid_at timestamptz not null
);
create index annual_presale_renewals_presale_idx on public.annual_presale_renewals(presale_id, period_end);
create table public.annual_presale_payment_holds (
  stripe_payment_intent_id text primary key,
  reason text not null check (reason in ('refund','dispute','fraud_warning')),
  created_at timestamptz not null default now()
);
alter table public.annual_presale_launch enable row level security;
alter table public.annual_presales enable row level security;
alter table public.annual_presale_renewals enable row level security;
alter table public.annual_presale_payment_holds enable row level security;
revoke all on public.annual_presale_launch, public.annual_presales, public.annual_presale_renewals, public.annual_presale_payment_holds from public, anon, authenticated;
grant select, insert, update on public.annual_presale_launch, public.annual_presales, public.annual_presale_renewals, public.annual_presale_payment_holds to service_role;

-- Called only by the server after Supabase Auth verifies the email.
-- Once claimed, an email change does not transfer the purchase to a new account.
create function public.claim_annual_presales(p_user_id uuid, p_email text, p_livemode boolean)
returns table (presale_id text, stripe_subscription_id text, stripe_customer_id text,
  paid_at timestamptz, launch_at timestamptz, first_renewal_at timestamptz, paid_through timestamptz,
  renewal_cancelled_at timestamptz, renewal_status text, payment_held boolean)
language plpgsql security invoker set search_path = '' as $$
begin
  update public.annual_presales p set owner_user_id=p_user_id
    where p.owner_user_id is null and p.email=lower(trim(p_email)) and p.livemode=p_livemode;
  return query select p.stripe_payment_intent_id,p.stripe_subscription_id,p.stripe_customer_id,p.paid_at,
    l.launch_at,l.first_renewal_at,
    case when h.stripe_payment_intent_id is not null then null
    else greatest(l.first_renewal_at, (select max(r.period_end)
      from public.annual_presale_renewals r
      where r.presale_id=p.stripe_payment_intent_id
      and not exists (select 1 from public.annual_presale_payment_holds rh where rh.stripe_payment_intent_id=r.stripe_payment_intent_id))) end,
    p.renewal_cancelled_at,p.renewal_status,h.stripe_payment_intent_id is not null
    from public.annual_presales p
    left join public.annual_presale_launch l on l.livemode=p.livemode
    left join public.annual_presale_payment_holds h on h.stripe_payment_intent_id=p.stripe_payment_intent_id
    where p.owner_user_id=p_user_id and p.livemode=p_livemode
    order by p.paid_at desc;
end $$;
revoke all on function public.claim_annual_presales(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.claim_annual_presales(uuid,text,boolean) to service_role;
