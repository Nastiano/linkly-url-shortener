-- Linkly schema: short links and their daily click counts, owned per user, protected by Row Level Security.
-- Clicks are stored only as a count per link and day: no IP address, no user agent, no referrer.
-- Anyone (including signed-out visitors) can resolve a code through linkly_resolve(); nobody can read the table without owning the link.

create table public.linkly_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  code text not null check (
    char_length(code) between 3 and 32
    and code ~ '^[a-z0-9][a-z0-9_-]*$'
    and code <> all (array['admin', 'api', 'r', 'new', 'links', 'login', 'logout', 'help', 'about', 'stats', 'static', 'assets', 'index'])
  ),
  -- Defence in depth: the app validates too. Only absolute http(s) addresses, no embedded credentials, no whitespace.
  url text not null check (
    char_length(url) <= 2048
    and url ~* '^https?://[^/?#@\s]+([/?#]|$)'
    and url !~ '[[:space:][:cntrl:]]'
  ),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index linkly_links_code_idx on public.linkly_links (code);
create index linkly_links_owner_idx on public.linkly_links (owner_id, created_at desc);

create table public.linkly_clicks (
  link_id uuid not null references public.linkly_links (id) on delete cascade,
  day date not null,
  clicks integer not null check (clicks > 0),
  primary key (link_id, day)
);

-- At most 20 links per user.
create or replace function public.linkly_limit_links() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.linkly_links where owner_id = new.owner_id) >= 20 then
    raise exception 'Link limit reached (20)' using errcode = '54000';
  end if;
  return new;
end $$;
create trigger linkly_links_limit before insert on public.linkly_links for each row execute function public.linkly_limit_links();

alter table public.linkly_links enable row level security;
alter table public.linkly_clicks enable row level security;

create policy "own links" on public.linkly_links for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own clicks read" on public.linkly_clicks for select to authenticated
  using (exists (select 1 from public.linkly_links l where l.id = link_id and l.owner_id = (select auth.uid())));

revoke all on public.linkly_links, public.linkly_clicks from anon, authenticated;
grant select, delete on public.linkly_links to authenticated;
grant insert (code, url) on public.linkly_links to authenticated;
grant update (url, active) on public.linkly_links to authenticated;
-- Click counts are written only by linkly_resolve(); owners can read them.
grant select on public.linkly_clicks to authenticated;

-- Returns the destination of an active code and counts one click for today (UTC), in one statement.
-- Returns null for unknown or switched-off codes and counts nothing for them.
create or replace function public.linkly_resolve(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  target text;
  link uuid;
begin
  select l.id, l.url into link, target
  from public.linkly_links l
  where l.code = lower(btrim(p_code)) and l.active;
  if link is null then
    return null;
  end if;
  insert into public.linkly_clicks (link_id, day, clicks)
  values (link, (now() at time zone 'utc')::date, 1)
  on conflict (link_id, day) do update set clicks = public.linkly_clicks.clicks + 1;
  return target;
end $$;

revoke all on function public.linkly_resolve(text) from public;
revoke all on function public.linkly_limit_links() from public, anon, authenticated;
grant execute on function public.linkly_resolve(text) to anon, authenticated;
