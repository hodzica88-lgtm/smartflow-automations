-- Create a protected domain registry to prevent repeat free-trial access for the same company domain.
-- The registry remains even if a company is soft-deleted or deactivated, so recurring domain reuse cannot reset a used trial entitlement.

create table public.company_domain_registry (
  id uuid primary key default gen_random_uuid(),
  company_id uuid,
  domain_key text not null,
  market text not null default 'de',
  status text not null default 'active',
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint company_domain_registry_company_id_fkey
    foreign key (company_id)
    references public.companies (id)
    on delete set null,
  constraint company_domain_registry_domain_key_not_empty check (btrim(domain_key) <> ''),
  constraint company_domain_registry_market_check check (market in ('de', 'us')),
  constraint company_domain_registry_status_check check (status in ('active', 'revoked', 'archived')),
  constraint company_domain_registry_domain_key_unique unique (domain_key)
);

create index company_domain_registry_status_idx on public.company_domain_registry (status);
create index company_domain_registry_market_idx on public.company_domain_registry (market);
create index company_domain_registry_company_id_idx on public.company_domain_registry (company_id);

create trigger set_company_domain_registry_updated_at
  before update on public.company_domain_registry
  for each row execute function public.set_updated_at();

-- Backfill existing company websites into the registry to prevent repeat trial usage on already-registered domains.
insert into public.company_domain_registry (company_id, domain_key, market, status, granted_at, created_at, updated_at)
select
  c.id,
  lower(trim(regexp_replace(regexp_replace(regexp_replace(
    regexp_replace(lower(c.website_url), '^https?://', ''),
    '^www\\.', ''),
    '/.*$', ''),
    '\\?.*$', ''
  ))) as domain_key,
  'de' as market,
  'active' as status,
  now() as granted_at,
  now() as created_at,
  now() as updated_at
from public.companies c
where c.website_url is not null
  and btrim(c.website_url) <> ''
  and lower(trim(regexp_replace(regexp_replace(regexp_replace(
    regexp_replace(lower(c.website_url), '^https?://', ''),
    '^www\\.', ''),
    '/.*$', ''),
    '\\?.*$', ''
  ))) not like ''
  and not exists (
    select 1
    from public.company_domain_registry r
    where r.domain_key = lower(trim(regexp_replace(regexp_replace(regexp_replace(
      regexp_replace(lower(c.website_url), '^https?://', ''),
      '^www\\.', ''),
      '/.*$', ''),
      '\\?.*$', ''
    )))
  );

-- Keep the registry protected from direct edits and ensure that the free-trial domain block remains authoritative.
grant select, insert, update on public.company_domain_registry to service_role;
