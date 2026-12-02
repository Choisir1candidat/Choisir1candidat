-- Choisir 1 candidat : accès premium (paiement unique Stripe de 5 €) et contenus réservés.
-- À coller une seule fois dans Supabase › SQL Editor › New query, puis « Run ».
--
-- Principe du verrou (impossible à contourner depuis le navigateur) :
--   * le contenu réservé (texte des fiches, Institutions, fiches du glossaire réservées, sondage, questionnaire candidat)
--     est stocké dans la table premium_content, que PERSONNE ne peut lire directement depuis le site (RLS sans règle de lecture) ;
--   * seule la fonction serveur « content » (Edge Function, clé secrète) le lit, après avoir vérifié le droit d'accès :
--     compte premium = tout ; sinon fiches seulement, dans la limite de 5 fiches nouvelles par semaine (par compte, ou par appareil
--     identifié par son adresse IP chiffrée si pas de compte) ;
--   * le statut premium n'est écrit que par la fonction « stripe-webhook », après confirmation signée de Stripe.

-- 1) Comptes premium (une ligne par compte qui a payé)
create table if not exists public.premium_accounts (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  paid_at        timestamptz not null default now(),
  stripe_session text unique,
  amount_cents   integer,
  currency       text
);
alter table public.premium_accounts enable row level security;
-- Chacun peut seulement savoir s'il est premium lui-même (pour afficher « Premium » dans Mon compte).
drop policy if exists "lire son statut premium" on public.premium_accounts;
create policy "lire son statut premium" on public.premium_accounts for select to authenticated using (auth.uid() = user_id);
-- Aucune règle d'écriture : seul le serveur (clé secrète) peut ajouter un compte premium.

-- 2) Contenus réservés : kind = 'lesson' | 'gloss' | 'person' | 'institutions' | 'poll' | 'match' ; key = identifiant
create table if not exists public.premium_content (
  kind       text not null,
  key        text not null,
  data       jsonb not null,
  quota      boolean not null default false,  -- true : accessible sans premium dans la limite du quota hebdomadaire (fiches)
  updated_at timestamptz not null default now(),
  primary key (kind, key)
);
alter table public.premium_content enable row level security;
-- Aucune règle : illisible depuis le site, même connecté. Seule la fonction « content » y accède.

-- 3) Fiches ouvertes par les non-premium (pour compter le quota de 5 fiches par semaine)
create table if not exists public.free_unlocks (
  who        text not null,          -- 'u:<id du compte>' ou 'ip:<empreinte chiffrée de l'adresse IP>'
  lesson     text not null,
  week       text not null,          -- semaine ISO, ex. 2026-W49
  created_at timestamptz not null default now(),
  primary key (who, lesson)
);
alter table public.free_unlocks enable row level security;
-- Aucune règle : seul le serveur lit et écrit. Une fiche déjà ouverte reste ouverte, sans compter à nouveau.
create index if not exists free_unlocks_week on public.free_unlocks (who, week);
