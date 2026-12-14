-- 0040_add_blog_articles.sql
-- Store approved, published blog articles from HeyCatch for public display on varnito.com.
-- This is a local/schema migration for future use; it is not applied in production without approval.

begin;

create table if not exists public.blog_articles (
  id text primary key,
  source_id text,
  slug text not null unique,
  title text not null,
  excerpt text default '',
  content_html text not null,
  cover_image_url text,
  author_name text,
  published_at timestamptz,
  updated_at timestamptz,
  canonical_url text,
  is_published boolean not null default false,
  read_time_minutes integer,
  language text not null default 'en',
  json_ld jsonb not null default '{}'::jsonb,
  source_url text,
  created_at timestamptz not null default now(),

  constraint blog_articles_slug_not_empty check (btrim(slug) <> ''),
  constraint blog_articles_title_not_empty check (btrim(title) <> ''),
  constraint blog_articles_content_html_not_empty check (btrim(content_html) <> ''),
  constraint blog_articles_language_check check (language in ('en', 'de', 'fr', 'es', 'it'))
);

create index if not exists blog_articles_published_idx
  on public.blog_articles (is_published, published_at desc);

create index if not exists blog_articles_updated_idx
  on public.blog_articles (updated_at desc);

create trigger set_blog_articles_updated_at
  before update on public.blog_articles
  for each row execute function public.set_updated_at();

-- Articles are stored permanently (HeyCatch confirmed on 2026-12-14 that stored articles may be
-- published after the subscription ends). The table is only reachable server-side via service_role;
-- the public blog reads it through the Next.js server, never directly from the browser.
alter table public.blog_articles enable row level security;
alter table public.blog_articles force row level security;

revoke all on public.blog_articles from public;
revoke all on public.blog_articles from anon;
revoke all on public.blog_articles from authenticated;

grant select, insert, update on public.blog_articles to service_role;

drop policy if exists blog_articles_service_role_all on public.blog_articles;
create policy blog_articles_service_role_all
  on public.blog_articles
  for all
  to service_role
  using (true)
  with check (true);

commit;
