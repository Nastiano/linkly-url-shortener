\set ON_ERROR_STOP on
\set alice '11111111-1111-1111-1111-111111111111'
\set bob   '22222222-2222-2222-2222-222222222222'

set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
insert into public.linkly_links (code, url) values ('docs', 'https://example.com/docs'), ('shop', 'http://example.com/shop?x=1#top');
do $$ begin
  assert (select count(*) from public.linkly_links) = 2, 'alice created two links';
  assert (select owner_id from public.linkly_links where code = 'docs') = '11111111-1111-1111-1111-111111111111', 'owner is the caller';
end $$;

-- The database refuses what the app also refuses.
do $$
declare bad text; code_bad text;
begin
  foreach bad in array array[
    'javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'ftp://example.com', 'example.com', '//example.com',
    'https://', 'https://user:pw@example.com', 'https://user@example.com/x', 'https://exa mple.com', E'https://example.com/a\nb', ''
  ] loop
    begin
      insert into public.linkly_links (code, url) values ('bad-' || md5(bad), bad);
      raise exception 'accepted %', bad;
    exception when check_violation then null; end;
  end loop;
  foreach code_bad in array array['ab', 'has space', 'a/b', '-start', 'UPPER', 'admin', 'api', 'ñandu', repeat('a', 33)] loop
    begin
      insert into public.linkly_links (code, url) values (code_bad, 'https://example.com');
      raise exception 'accepted alias %', code_bad;
    exception when check_violation then null; end;
  end loop;
  begin insert into public.linkly_links (code, url) values ('docs', 'https://example.com/other'); raise exception 'duplicate code accepted';
  exception when unique_violation then null; end;
end $$;

-- Clients cannot set the owner, rewrite the code, or write clicks.
do $$ begin
  begin insert into public.linkly_links (code, url, owner_id) values ('mine', 'https://example.com', '22222222-2222-2222-2222-222222222222'); raise exception 'owner_id insert accepted';
  exception when insufficient_privilege then null; end;
  begin update public.linkly_links set code = 'hijack'; raise exception 'code update accepted';
  exception when insufficient_privilege then null; end;
  begin insert into public.linkly_clicks (link_id, day, clicks) select id, current_date, 999 from public.linkly_links limit 1; raise exception 'click insert accepted';
  exception when insufficient_privilege then null; end;
  begin update public.linkly_clicks set clicks = 1; raise exception 'click update accepted';
  exception when insufficient_privilege then null; end;
  -- The owner can change the destination and switch a link off, but not to something unsafe.
  update public.linkly_links set url = 'https://example.com/new' where code = 'docs';
  begin update public.linkly_links set url = 'javascript:alert(1)' where code = 'docs'; raise exception 'unsafe update accepted';
  exception when check_violation then null; end;
end $$;

-- A signed-out visitor follows a link: the destination comes back and one click is counted.
reset role;
set role anon;
do $$
declare t text;
begin
  assert public.linkly_resolve('docs') = 'https://example.com/new', 'visitor gets the destination';
  assert public.linkly_resolve(' DOCS ') = 'https://example.com/new', 'codes are case-insensitive';
  assert public.linkly_resolve('nope') is null, 'unknown code gives null';
  assert public.linkly_resolve('') is null, 'empty code gives null';
  begin perform 1 from public.linkly_links; raise exception 'anon can read links';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.linkly_clicks; raise exception 'anon can read clicks';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert (select sum(clicks) from public.linkly_clicks) = 2, 'two clicks were counted, none for the unknown codes';
  assert (select count(*) from public.linkly_clicks) = 1, 'both on the same day: one row';
  assert (select day from public.linkly_clicks) = (now() at time zone 'utc')::date, 'counted for today (UTC)';
end $$;

-- A switched-off link counts nothing and gives nothing.
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
update public.linkly_links set active = false where code = 'docs';
reset role;
set role anon;
do $$ begin assert public.linkly_resolve('docs') is null, 'inactive link resolves to null'; end $$;
reset role;
do $$ begin assert (select sum(clicks) from public.linkly_clicks) = 2, 'inactive link counted nothing'; end $$;

-- Alice reads her own clicks; Bob sees nothing of hers and cannot change it.
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
do $$ begin assert (select sum(clicks) from public.linkly_clicks) = 2, 'alice reads her clicks'; end $$;
select set_config('request.jwt.claim.sub', :'bob', false);
do $$ begin
  assert (select count(*) from public.linkly_links) = 0, 'bob sees no links';
  assert (select count(*) from public.linkly_clicks) = 0, 'bob sees no clicks';
  update public.linkly_links set active = true, url = 'https://evil.example';
  delete from public.linkly_links;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.linkly_links) = 2, 'bob deleted nothing';
  assert (select count(*) from public.linkly_links where url like '%evil%') = 0, 'bob changed nothing';
  assert (select active from public.linkly_links where code = 'docs') = false, 'bob did not reactivate';
end $$;

-- Deleting a link deletes its counts; the code is free again.
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
delete from public.linkly_links where code = 'docs';
reset role;
do $$ begin assert (select count(*) from public.linkly_clicks) = 0, 'counts deleted with the link'; end $$;

-- The limit: 20 links per user.
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
do $$ declare i int; begin
  for i in 1..19 loop insert into public.linkly_links (code, url) values ('link-' || i, 'https://example.com/' || i); end loop;
  begin insert into public.linkly_links (code, url) values ('one-more', 'https://example.com/z'); raise exception 'limit not enforced';
  exception when others then if sqlstate <> '54000' then raise; end if; end;
end $$;
reset role;

set role anon;
do $$ begin
  begin insert into public.linkly_links (code, url) values ('anon-link', 'https://example.com'); raise exception 'anon can insert';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'linkly RLS tests passed' as result;
