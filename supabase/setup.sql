-- =====================================================================
-- Portfolio of Trevor Adam Bulayima: Supabase database
-- Already applied to the Supabase project "portfolio" (dzdrulrretiqgidmtqtr).
-- Kept here as a record, and to rebuild the database if ever needed.
-- =====================================================================

-- Messages sent from the portfolio contact form
create table if not exists public.messages (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 2 and 100),
  contact     text not null check (char_length(contact) between 5 and 150),
  subject     text check (char_length(subject) <= 120),
  message     text not null check (char_length(message) between 10 and 3000),
  lang        text not null default 'en' check (lang in ('en','fr')),
  is_read     boolean not null default false,
  notified    boolean not null default false
);

-- Security: visitors can only SEND a message. Nobody can read messages from the website.
alter table public.messages enable row level security;

drop policy if exists "Visitors can send a message" on public.messages;
create policy "Visitors can send a message"
  on public.messages for insert
  to anon, authenticated
  with check (is_read = false and notified = false);

revoke all on public.messages from anon, authenticated;
grant insert (name, contact, subject, message, lang) on public.messages to anon, authenticated;

-- Instant alerts: after each new message, call the notify-message Edge Function
create extension if not exists pg_net with schema extensions;

create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://dzdrulrretiqgidmtqtr.supabase.co/functions/v1/notify-message',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return new;
end;
$$;

revoke all on function public.notify_new_message() from public, anon, authenticated;

drop trigger if exists on_new_message on public.messages;
create trigger on_new_message
  after insert on public.messages
  for each row execute function public.notify_new_message();

-- Mark a message as read (change the id):
-- update public.messages set is_read = true where id = 1;

-- Public bucket for the profile photo. Anyone can view it; only the
-- upload-photo Edge Function (protected by ADMIN_PASSWORD) can change it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];
