-- Automated sources: iOS Shortcuts on the sender's phone, and a LINE bot in a shared group.
-- Every path still requires the sender to have that source switched on.

-- Which events exist. Adding a source later is an insert here.
create table public.source_types (
	source text not null,
	type text not null,
	via_shortcut boolean not null default false,
	primary key (source, type)
);
insert into public.source_types (source, type, via_shortcut) values
	('manual', 'free', false),
	('manual', 'busy', false),
	('manual', 'gaming', false),
	('manual', 'sleeping', false),
	('line', 'message', false),
	('place', 'arrived', true),
	('place', 'left', true),
	('tiktok', 'opened', true),
	('tiktok', 'closed', true),
	('roblox', 'playing', true),
	('roblox', 'stopped', true);

alter table public.events
	add column external_id text unique,
	add foreign key (source, type) references public.source_types (source, type);
create index events_latest_by_source on public.events (sender_id, source, occurred_at desc, id desc);

-- One Shortcut token per sender. Only its SHA-256 hash is stored. It stops working after
-- 30 days unless the sender renews it, so a forgotten Shortcut does not report forever.
create table public.ingest_tokens (
	sender_id uuid primary key references public.profiles (user_id) on delete cascade,
	token_hash bytea not null unique,
	created_at timestamptz not null default now(),
	expires_at timestamptz not null default now() + interval '30 days'
);

-- The sender's LINE account and the one group the bot may record from.
create table public.line_links (
	sender_id uuid primary key references public.profiles (user_id) on delete cascade,
	code_hash bytea,
	code_expires_at timestamptz,
	line_user_id text unique,
	group_id text,
	linked_at timestamptz
);

alter table public.source_types enable row level security;
alter table public.ingest_tokens enable row level security;
alter table public.line_links enable row level security;

revoke all on public.source_types, public.ingest_tokens, public.line_links from anon, authenticated;
grant select (sender_id, created_at, expires_at), delete on public.ingest_tokens to authenticated;
grant select (sender_id, linked_at, code_expires_at), delete on public.line_links to authenticated;

create policy "sender sees and revokes own token" on public.ingest_tokens
	for all to authenticated
	using (sender_id = (select auth.uid()) and (select private.user_role()) = 'sender');

create policy "sender sees and removes own LINE link" on public.line_links
	for all to authenticated
	using (sender_id = (select auth.uid()) and (select private.user_role()) = 'sender');

create function private.hash(value text) returns bytea
language sql immutable set search_path = ''
as $$ select sha256(convert_to(value, 'UTF8')) $$;

create function private.require_sender() returns uuid
language plpgsql stable set search_path = ''
as $$
begin
	if private.user_role() is distinct from 'sender' then
		raise insufficient_privilege using message = 'only the sender can do this';
	end if;
	return auth.uid();
end $$;

-- Returns the new token once. Creating another one revokes the old one.
create function public.create_ingest_token() returns text
language plpgsql security definer set search_path = ''
as $$
declare
	sender uuid := private.require_sender();
	token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
	insert into public.ingest_tokens (sender_id, token_hash)
	values (sender, private.hash(token))
	on conflict (sender_id) do update set
		token_hash = excluded.token_hash,
		created_at = excluded.created_at,
		expires_at = excluded.expires_at;
	return token;
end $$;

-- Keeps the same token working for another 30 days.
create function public.renew_ingest_token() returns void
language plpgsql security definer set search_path = ''
as $$
begin
	update public.ingest_tokens set expires_at = now() + interval '30 days'
	where sender_id = private.require_sender();
end $$;

-- A short-lived code the sender types in the LINE group, proving the account is theirs.
create function public.create_line_code() returns text
language plpgsql security definer set search_path = ''
as $$
declare
	sender uuid := private.require_sender();
	code text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
	insert into public.line_links (sender_id, code_hash, code_expires_at)
	values (sender, private.hash(code), now() + interval '10 minutes')
	on conflict (sender_id) do update
		set code_hash = excluded.code_hash, code_expires_at = excluded.code_expires_at;
	return code;
end $$;

-- The three functions below are for the server functions only (service_role).

create function public.ingest_event(p_token text, p_source text, p_type text, p_note text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
	sender uuid;
begin
	-- The row lock makes concurrent requests queue, so the rate limit holds.
	select sender_id into sender from public.ingest_tokens
	where token_hash = private.hash(p_token) and expires_at > now() for update;
	if sender is null then return 'bad_token'; end if;

	if not exists (
		select 1 from public.source_types
		where source = p_source and type = p_type and via_shortcut
	) then return 'bad_type'; end if;

	if not private.is_sharing(sender, p_source) then return 'not_sharing'; end if;

	if (
		select count(*) from public.events
		where sender_id = sender and source in ('place', 'tiktok', 'roblox')
			and occurred_at > now() - interval '10 minutes'
	) >= 30 then return 'rate_limited'; end if;

	insert into public.events (sender_id, source, type, note)
	values (sender, p_source, p_type, nullif(left(btrim(p_note), 140), ''));
	return 'stored';
end $$;

create function public.link_line(p_code text, p_line_user_id text, p_group_id text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
	update public.line_links
	set line_user_id = p_line_user_id, group_id = p_group_id, linked_at = now(),
		code_hash = null, code_expires_at = null
	where code_hash = private.hash(lower(p_code)) and code_expires_at > now();
	return found;
end $$;

create function public.ingest_line_message(
	p_line_user_id text, p_group_id text, p_message_id text, p_note text, p_sent_at timestamptz
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
	sender uuid;
begin
	select sender_id into sender from public.line_links
	where line_user_id = p_line_user_id and group_id = p_group_id;
	-- Anyone else's messages, and anything sent while switched off, are never stored.
	if sender is null or not private.is_sharing(sender, 'line') then return false; end if;

	insert into public.events (sender_id, source, type, note, occurred_at, expires_at, external_id)
	values (
		sender, 'line', 'message', nullif(left(btrim(p_note), 140), ''),
		least(p_sent_at, now()), least(p_sent_at, now()) + interval '7 days', 'line:' || p_message_id
	)
	on conflict (external_id) do nothing;
	return found;
end $$;

-- LINE asks bots to honour "unsend".
create function public.unsend_line_message(p_message_id text) returns void
language sql security definer set search_path = ''
as $$ delete from public.events where external_id = 'line:' || p_message_id $$;

create or replace function public.stop_sharing() returns void
language sql security invoker set search_path = ''
as $$
	update public.share_settings set enabled = false where sender_id = auth.uid();
	delete from public.events where sender_id = auth.uid();
	delete from public.ingest_tokens where sender_id = auth.uid();
	delete from public.line_links where sender_id = auth.uid();
$$;

revoke all on function
	public.create_ingest_token(),
	public.renew_ingest_token(),
	public.create_line_code(),
	public.ingest_event(text, text, text, text),
	public.link_line(text, text, text),
	public.ingest_line_message(text, text, text, text, timestamptz),
	public.unsend_line_message(text)
from public, anon, authenticated;
revoke all on function private.hash(text), private.require_sender() from public;

grant execute on function
	public.create_ingest_token(),
	public.renew_ingest_token(),
	public.create_line_code()
to authenticated;
grant execute on function
	public.ingest_event(text, text, text, text),
	public.link_line(text, text, text),
	public.ingest_line_message(text, text, text, text, timestamptz),
	public.unsend_line_message(text)
to service_role;
