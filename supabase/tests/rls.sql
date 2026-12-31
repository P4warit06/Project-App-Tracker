\set ON_ERROR_STOP on
\set viewer '00000000-0000-0000-0000-000000000001'
\set sender '00000000-0000-0000-0000-000000000002'
\set outsider '00000000-0000-0000-0000-000000000003'

insert into auth.users values (:'viewer'), (:'sender'), (:'outsider');
insert into public.profiles values (:'viewer', 'viewer'), (:'sender', 'sender');

-- expect_rows: a query returns this many rows. expect_fail: a statement is refused.
create function public.expect_rows(query text, wanted int, label text) returns void language plpgsql as $$
declare got int;
begin
	execute format('with q as (%s) select count(*) from q', query) into got;
	if got <> wanted then raise exception 'FAIL %: expected %, got %', label, wanted, got; end if;
	raise notice 'ok - %', label;
end $$;

create function public.expect_fail(statement text, label text) returns void language plpgsql as $$
begin
	begin
		execute statement;
	exception when insufficient_privilege or check_violation then
		raise notice 'ok - %', label;
		return;
	end;
	raise exception 'FAIL %: statement was allowed', label;
end $$;

set role authenticated;

-- Sharing is off until the sender turns it on.
set request.jwt.claim.sub = :'sender';
select expect_fail($$insert into events (source, type) values ('manual', 'busy')$$, 'no events while sharing is off');
insert into share_settings (source, enabled) values ('manual', true);
insert into events (source, type, note) values ('manual', 'busy', 'in class');
select expect_rows('select * from events', 1, 'sender sees own event');
select expect_fail($$insert into events (source, type, occurred_at) values ('manual', 'free', now() - interval '1 day')$$, 'sender cannot backdate');
select expect_fail($$insert into events (source, type) values ('manual', 'spying')$$, 'unknown status is rejected');
select expect_fail($$insert into events (source, type) values ('roblox', 'gaming')$$, 'source that is not enabled is rejected');
select expect_fail($$update events set note = 'edited'$$, 'events cannot be edited');
select expect_fail($$insert into profiles values ('00000000-0000-0000-0000-000000000003', 'viewer')$$, 'clients cannot create profiles');

-- The viewer reads, and nothing else.
set request.jwt.claim.sub = :'viewer';
select expect_rows('select * from events', 1, 'viewer sees shared event');
select expect_rows('select * from share_settings', 0, 'viewer cannot see settings');
select expect_fail($$insert into events (source, type) values ('manual', 'free')$$, 'viewer cannot add events');
select expect_fail($$insert into share_settings (source, enabled) values ('manual', true)$$, 'viewer cannot add settings');
select expect_rows('delete from events returning 1', 0, 'viewer cannot delete events');
select expect_rows('update share_settings set enabled = true returning 1', 0, 'viewer cannot change settings');

-- A signed-in outsider gets nothing.
set request.jwt.claim.sub = :'outsider';
select expect_rows('select * from events', 0, 'outsider reads no events');
select expect_rows('select * from profiles', 0, 'outsider reads no profiles');
select expect_fail($$insert into events (source, type) values ('manual', 'free')$$, 'outsider cannot add events');

-- Signed-out visitors have no table access at all.
set role anon;
select expect_fail('select * from events', 'anonymous cannot read events');
select expect_fail('select stop_sharing()', 'anonymous cannot call stop_sharing');
set role authenticated;

-- Pause hides everything from the viewer; the sender keeps the history.
set request.jwt.claim.sub = :'sender';
update share_settings set enabled = false;
select expect_rows('select * from events', 1, 'sender keeps history while paused');
set request.jwt.claim.sub = :'viewer';
select expect_rows('select * from events', 0, 'viewer sees nothing while paused');

-- Expired events disappear from the viewer.
reset role;
update share_settings set enabled = true;
update events set expires_at = now() - interval '1 second';
set role authenticated;
set request.jwt.claim.sub = :'viewer';
select expect_rows('select * from events', 0, 'viewer cannot see expired events');

-- Stop sharing turns off and erases.
set request.jwt.claim.sub = :'sender';
insert into events (source, type) values ('manual', 'free');
select stop_sharing();
select expect_rows('select * from events', 0, 'stop_sharing erases history');
select expect_rows('select * from share_settings where enabled', 0, 'stop_sharing turns sharing off');

-- Shortcut tokens and the LINE bot.
set role authenticated;
set request.jwt.claim.sub = :'viewer';
select expect_fail('select create_ingest_token()', 'viewer cannot create a token');
select expect_fail('select renew_ingest_token()', 'viewer cannot renew a token');
select expect_fail('select create_line_code()', 'viewer cannot create a LINE code');
select expect_fail($$select ingest_event('x', 'tiktok', 'opened')$$, 'signed-in users cannot call ingest_event');
select expect_fail($$select ingest_line_message('u', 'g', '1', 'hi', now())$$, 'signed-in users cannot forge LINE messages');
select expect_fail($$select link_line('c', 'u', 'g')$$, 'signed-in users cannot call link_line');
select expect_fail('select token_hash from ingest_tokens', 'token hashes are not readable');
select expect_fail($$update ingest_tokens set expires_at = 'infinity'$$, 'token expiry cannot be edited');

set request.jwt.claim.sub = :'sender';
select create_ingest_token() as old_token \gset
select create_ingest_token() as token \gset
select create_line_code() as code \gset
select expect_rows('select sender_id from ingest_tokens', 1, 'sender sees that a token exists');

set request.jwt.claim.sub = :'viewer';
select expect_rows('select sender_id from ingest_tokens', 0, 'viewer cannot see the token');
select expect_rows('delete from line_links returning 1', 0, 'viewer cannot remove the LINE link');

set role service_role;
select expect_rows(format($$select 1 where ingest_event(%L, 'tiktok', 'opened') = 'bad_token'$$, :'old_token'), 1, 'a replaced token stops working');
select expect_rows(format($$select 1 where ingest_event(%L, 'tiktok', 'opened') = 'not_sharing'$$, :'token'), 1, 'switched-off source stores nothing');
select expect_rows(format($$select 1 where ingest_event(%L, 'line', 'message', 'fake') = 'bad_type'$$, :'token'), 1, 'a token cannot write LINE messages');
select expect_rows(format($$select 1 where link_line(%L, 'Upartner', 'Cgroup')$$, 'wrongcode'), 0, 'wrong LINE code does not link');
select expect_rows(format($$select 1 where link_line(%L, 'Upartner', 'Cgroup')$$, :'code'), 1, 'right LINE code links');
select expect_rows(format($$select 1 where link_line(%L, 'Uother', 'Cgroup')$$, :'code'), 0, 'a LINE code works once');
select expect_rows($$select 1 where ingest_line_message('Upartner', 'Cgroup', 'm1', 'hello', now())$$, 0, 'LINE is ignored until switched on');

set role authenticated;
set request.jwt.claim.sub = :'sender';
insert into share_settings (source, enabled) values ('tiktok', true), ('line', true);

set role service_role;
select expect_rows(format($$select 1 where ingest_event(%L, 'tiktok', 'opened') = 'stored'$$, :'token'), 1, 'enabled Shortcut source is stored');
select expect_rows($$select 1 where ingest_line_message('Upartner', 'Cgroup', 'm1', 'hello', now())$$, 1, 'partner message is stored');
select expect_rows($$select 1 where ingest_line_message('Upartner', 'Cgroup', 'm1', 'hello', now())$$, 0, 'redelivery is not stored twice');
select expect_rows($$select 1 where ingest_line_message('Uviewer', 'Cgroup', 'm2', 'hi', now())$$, 0, 'other people are never stored');
select expect_rows($$select 1 where ingest_line_message('Upartner', 'Cother', 'm3', 'hi', now())$$, 0, 'other groups are never stored');

set role authenticated;
set request.jwt.claim.sub = :'viewer';
select expect_rows($$select * from events where source in ('line', 'tiktok')$$, 2, 'viewer sees both new sources');

set role service_role;
select unsend_line_message('m1');
select count(ingest_event(:'token', 'tiktok', 'closed')) from generate_series(1, 40) \g /dev/null
reset role;
select expect_rows($$select * from events where source = 'line'$$, 0, 'unsend deletes the message');
select expect_rows($$select * from events where source = 'tiktok'$$, 30, 'Shortcut events are rate limited');

delete from events where source = 'tiktok';
update ingest_tokens set expires_at = now();
set role service_role;
select expect_rows(format($$select 1 where ingest_event(%L, 'tiktok', 'opened') = 'bad_token'$$, :'token'), 1, 'expired token is rejected');
set role authenticated;
set request.jwt.claim.sub = :'sender';
select renew_ingest_token();
set role service_role;
select expect_rows(format($$select 1 where ingest_event(%L, 'tiktok', 'opened') = 'stored'$$, :'token'), 1, 'renewed token works again');

set role authenticated;
set request.jwt.claim.sub = :'sender';
select stop_sharing();
select expect_rows('select sender_id from ingest_tokens', 0, 'stop_sharing revokes the token');
select expect_rows('select sender_id from line_links', 0, 'stop_sharing removes the LINE link');
set role service_role;
select expect_rows(format($$select 1 where ingest_event(%L, 'tiktok', 'opened') = 'bad_token'$$, :'token'), 1, 'revoked token is rejected');
