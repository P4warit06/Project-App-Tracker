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
