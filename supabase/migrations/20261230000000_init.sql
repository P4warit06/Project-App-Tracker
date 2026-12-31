-- Partner status dashboard, phase 1.
-- Privacy rules are enforced here, not in the browser.

create table public.profiles (
	user_id uuid primary key references auth.users (id) on delete cascade,
	role text not null check (role in ('viewer', 'sender'))
);
-- Exactly one viewer and at most one sender.
create unique index profiles_one_per_role on public.profiles (role);

create table public.share_settings (
	sender_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
	source text not null check (source ~ '^[a-z0-9_]{1,32}$'),
	enabled boolean not null default false,
	primary key (sender_id, source)
);

create table public.events (
	id bigint generated always as identity primary key,
	sender_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
	source text not null check (source ~ '^[a-z0-9_]{1,32}$'),
	type text not null check (type ~ '^[a-z0-9_]{1,32}$'),
	note text check (char_length(note) <= 140),
	occurred_at timestamptz not null default now(),
	expires_at timestamptz not null default now() + interval '7 days',
	check (source <> 'manual' or type in ('busy', 'sleeping', 'gaming', 'free'))
);
create index events_timeline on public.events (sender_id, occurred_at desc, id desc);
create index events_expiry on public.events (expires_at);

-- Helpers live outside the exposed API schema. SECURITY DEFINER lets a policy
-- check another user's row without giving the caller read access to the table.
create schema private;

create function private.user_role() returns text
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where user_id = auth.uid() $$;

create function private.is_sharing(p_sender uuid, p_source text) returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (
		select 1 from public.share_settings
		where sender_id = p_sender and source = p_source and enabled
	)
$$;

revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function private.user_role(), private.is_sharing(uuid, text) to authenticated;

alter table public.profiles enable row level security;
alter table public.share_settings enable row level security;
alter table public.events enable row level security;

-- Column-level grants: clients cannot choose sender_id, timestamps or expiry.
revoke all on public.profiles, public.share_settings, public.events from anon, authenticated;
grant select on public.profiles, public.share_settings, public.events to authenticated;
grant insert (source, enabled), update (source, enabled) on public.share_settings to authenticated;
grant insert (source, type, note), delete on public.events to authenticated;

create policy "read own profile" on public.profiles
	for select to authenticated
	using (user_id = (select auth.uid()));

create policy "sender manages sharing" on public.share_settings
	for all to authenticated
	using (sender_id = (select auth.uid()) and (select private.user_role()) = 'sender')
	with check (sender_id = (select auth.uid()) and (select private.user_role()) = 'sender');

create policy "sender reads own events" on public.events
	for select to authenticated
	using (sender_id = (select auth.uid()) and (select private.user_role()) = 'sender');

create policy "viewer reads shared events" on public.events
	for select to authenticated
	using (
		(select private.user_role()) = 'viewer'
		and expires_at > now()
		and private.is_sharing(sender_id, source)
	);

create policy "sender adds events while sharing" on public.events
	for insert to authenticated
	with check (
		sender_id = (select auth.uid())
		and (select private.user_role()) = 'sender'
		and private.is_sharing(sender_id, source)
	);

create policy "sender deletes own events" on public.events
	for delete to authenticated
	using (sender_id = (select auth.uid()) and (select private.user_role()) = 'sender');

-- Turns everything off and erases history in one transaction.
create function public.stop_sharing() returns void
language sql security invoker set search_path = ''
as $$
	update public.share_settings set enabled = false where sender_id = auth.uid();
	delete from public.events where sender_id = auth.uid();
$$;
revoke all on function public.stop_sharing() from public, anon;
grant execute on function public.stop_sharing() to authenticated;

-- Hourly cleanup of expired rows. Skipped where pg_cron is not installed.
do $$
begin
	if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
		create extension if not exists pg_cron;
		perform cron.schedule(
			'delete-expired-events',
			'17 * * * *',
			'delete from public.events where expires_at <= now()'
		);
	end if;
end $$;

-- Live updates for the viewer. Realtime applies the SELECT policies to inserts.
do $$
begin
	if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
		alter publication supabase_realtime add table public.events;
	end if;
end $$;
