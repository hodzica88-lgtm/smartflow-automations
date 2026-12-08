-- 0038_add_mobile_push_tokens.sql
-- Store authenticated mobile Expo push tokens per company and user.

begin;

create table if not exists public.mobile_push_tokens (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  user_id uuid not null,
  token text not null,
  platform text not null check (platform in ('ios', 'android')),
  device_name text,
  user_agent text,
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint mobile_push_tokens_company_id_fkey
    foreign key (company_id)
    references public.companies (id)
    on delete cascade,
  constraint mobile_push_tokens_user_id_fkey
    foreign key (user_id)
    references public.users (id)
    on delete cascade,
  constraint mobile_push_tokens_token_not_empty check (btrim(token) <> ''),
  constraint mobile_push_tokens_token_length_check check (char_length(token) <= 512),
  constraint mobile_push_tokens_device_name_length_check check (
    device_name is null or char_length(device_name) <= 120
  ),
  constraint mobile_push_tokens_user_agent_length_check check (
    user_agent is null or char_length(user_agent) <= 1024
  )
);

create unique index if not exists mobile_push_tokens_token_unique_idx
  on public.mobile_push_tokens (token);

create index if not exists mobile_push_tokens_company_active_idx
  on public.mobile_push_tokens (company_id, is_active, last_seen_at desc);

create index if not exists mobile_push_tokens_user_active_idx
  on public.mobile_push_tokens (user_id, is_active, last_seen_at desc);

create trigger set_mobile_push_tokens_updated_at
  before update on public.mobile_push_tokens
  for each row execute function public.set_updated_at();

alter table public.mobile_push_tokens enable row level security;

create policy mobile_push_tokens_select_company_access on public.mobile_push_tokens
  for select
  using (public.app_user_has_company_access(company_id) and user_id = auth.uid());

create policy mobile_push_tokens_insert_company_access on public.mobile_push_tokens
  for insert
  with check (public.app_user_has_company_access(company_id) and user_id = auth.uid());

create policy mobile_push_tokens_update_company_access on public.mobile_push_tokens
  for update
  using (public.app_user_has_company_access(company_id) and user_id = auth.uid())
  with check (public.app_user_has_company_access(company_id) and user_id = auth.uid());

create policy mobile_push_tokens_delete_company_access on public.mobile_push_tokens
  for delete
  using (public.app_user_has_company_access(company_id) and user_id = auth.uid());

grant select, insert, update, delete on public.mobile_push_tokens to service_role;

commit;
