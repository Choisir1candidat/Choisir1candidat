-- Choisir 1 candidat : mesure d'audience anonyme, sans cookie (15/12/2026).
-- À coller une seule fois dans Supabase › SQL Editor › New query, puis « Run ».
-- On n'enregistre ni adresse IP, ni identifiant, ni cookie : seulement le jour, la page vue, le site d'où l'on vient
-- (nom de domaine seul), le type d'appareil et si c'est la première page de la visite. Les lignes de plus de 13 mois sont effacées.
-- Les visiteurs peuvent seulement AJOUTER une ligne datée du jour ; seul le compte de l'éditeur lit les totaux (fonction stats_summary).

create table if not exists public.page_views (
  id     bigint generated always as identity primary key,
  day    date not null default (now() at time zone 'Europe/Paris')::date,
  path   text not null check (char_length(path) between 1 and 120),
  ref    text check (char_length(ref) <= 80),
  device text check (device in ('mobile', 'ordinateur')),
  entree boolean not null default false
);
create index if not exists page_views_day on public.page_views (day);
alter table public.page_views enable row level security;

drop policy if exists "Compter une page vue" on public.page_views;
create policy "Compter une page vue" on public.page_views
  for insert to anon, authenticated with check (day = (now() at time zone 'Europe/Paris')::date);
-- Aucune règle de lecture : personne ne lit la table depuis le site.

-- Totaux pour le compte de l'éditeur (reconnu par l'empreinte SHA-256 de son adresse, la même que dans app.js › OWNER_HASHES).
create or replace function public.stats_summary(nb_days int default 30)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  h text := encode(extensions.digest(lower(trim(coalesce(auth.jwt() ->> 'email', ''))), 'sha256'), 'hex');
  d0 date := (now() at time zone 'Europe/Paris')::date - greatest(1, least(nb_days, 400)) + 1;
begin
  if h <> 'bd6f2cf818aa155418fbe63ebe8cf196d51827005f2534db613545c98e69b77f' then raise exception 'Accès réservé au compte éditeur'; end if;
  delete from public.page_views where day < (now() at time zone 'Europe/Paris')::date - 400;
  return json_build_object(
    'jours',     (select coalesce(json_agg(x order by x.day), '[]') from (select day, count(*) as vues, count(*) filter (where entree) as visites from public.page_views where day >= d0 group by day) x),
    'pages',     (select coalesce(json_agg(x), '[]') from (select path, count(*) as vues from public.page_views where day >= d0 group by path order by 2 desc limit 15) x),
    'sources',   (select coalesce(json_agg(x), '[]') from (select ref, count(*) as visites from public.page_views where day >= d0 and entree and ref is not null group by ref order by 2 desc limit 10) x),
    'appareils', (select coalesce(json_agg(x), '[]') from (select device, count(*) as visites from public.page_views where day >= d0 and entree group by device order by 2 desc) x)
  );
end $$;
revoke all on function public.stats_summary(int) from public, anon;
grant execute on function public.stats_summary(int) to authenticated;
