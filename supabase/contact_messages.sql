-- Choisir 1 candidat : messages du formulaire Contact.
-- À coller une seule fois dans Supabase › SQL Editor › New query, puis cliquer sur « Run ».
-- Les visiteurs peuvent seulement ENVOYER un message ; personne ne peut les lire depuis le site.
-- Vous les lisez dans Supabase › Table Editor › contact_messages.

create table if not exists public.contact_messages (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text not null default 'autre' check (char_length(kind) <= 30),
  name       text check (char_length(name) <= 60),
  email      text check (char_length(email) <= 120),
  about      text check (char_length(about) <= 120),
  message    text not null check (char_length(message) between 1 and 4000),
  user_id    uuid default auth.uid()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Envoyer un message" on public.contact_messages;
create policy "Envoyer un message" on public.contact_messages
  for insert to anon, authenticated with check (true);
-- Aucune règle de lecture : les messages ne sont visibles que dans votre tableau de bord Supabase.
