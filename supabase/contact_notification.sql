-- Choisir 1 candidat : recevoir un e-mail (via Brevo) à chaque nouveau message du formulaire Contact.
-- À coller dans Supabase › SQL Editor › New query, APRÈS avoir remplacé les deux valeurs ci-dessous, puis « Run ».
--   1) COLLEZ_ICI_VOTRE_CLE_API_BREVO  → votre clé API Brevo (Brevo › SMTP & API › Clés API)
--   2) VOTRE_ADRESSE_EMAIL             → votre adresse e-mail (vérifiée comme expéditeur dans Brevo)
-- Ne communiquez jamais votre clé API à personne : elle reste chiffrée dans Supabase (Vault).

create extension if not exists pg_net;

-- La clé Brevo est rangée dans le coffre-fort chiffré de Supabase (Vault).
select vault.create_secret('COLLEZ_ICI_VOTRE_CLE_API_BREVO', 'brevo_api_key');

create or replace function public.notify_contact_message()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  dest  constant text := 'VOTRE_ADRESSE_EMAIL';
  k     text;
  label text := case new.kind
    when 'question' then 'Question' when 'erreur' then 'Erreur signalée' when 'reclamation' then 'Réclamation'
    when 'remarque' then 'Remarque' when 'merci' then 'Remerciement' else 'Autre' end;
  body  jsonb;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  if k is null then return new; end if;
  body := jsonb_build_object(
    'sender', jsonb_build_object('name', 'Choisir 1 candidat', 'email', dest),
    'to', jsonb_build_array(jsonb_build_object('email', dest)),
    'subject', '[Choisir 1 candidat] ' || label || coalesce(' · ' || new.about, ''),
    'textContent', new.message
      || E'\n\n—\nType : ' || label
      || coalesce(E'\nPrénom : ' || new.name, '')
      || coalesce(E'\nE-mail : ' || new.email, '')
      || coalesce(E'\nPage concernée : ' || new.about, '')
      || E'\nReçu le ' || to_char(new.created_at at time zone 'Europe/Paris', 'DD/MM/YYYY à HH24:MI')
  );
  -- « Répondre » répond directement à la personne, si elle a laissé une adresse valide.
  if new.email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    body := body || jsonb_build_object('replyTo', jsonb_build_object('email', new.email));
  end if;
  perform net.http_post(
    url     := 'https://api.brevo.com/v3/smtp/email',
    body    := body,
    headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json', 'accept', 'application/json')
  );
  return new;
end;
$$;

drop trigger if exists contact_messages_notify on public.contact_messages;
create trigger contact_messages_notify
  after insert on public.contact_messages
  for each row execute function public.notify_contact_message();
