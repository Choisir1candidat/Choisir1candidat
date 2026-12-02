// Outils communs aux fonctions serveur (Supabase Edge Functions, Deno).
import { createClient } from 'jsr:@supabase/supabase-js@2';

export const SITE = Deno.env.get('SITE_URL') ?? 'https://choisir1candidat.fr';
export const cors = {
  'Access-Control-Allow-Origin': SITE,
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// Client « administrateur » (clé secrète, fournie automatiquement par Supabase aux fonctions) : contourne la RLS, côté serveur seulement.
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

/** Compte connecté d'après le jeton envoyé par le site (ou null si visiteur sans compte / jeton invalide). */
export async function userOf(req: Request) {
  const tok = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!tok || tok.startsWith('sb_')) return null; // clé publique seule = pas de compte
  const { data, error } = await admin().auth.getUser(tok);
  return error ? null : data.user;
}

export async function isPremium(userId: string | undefined | null) {
  if (!userId) return false;
  const { data } = await admin().from('premium_accounts').select('user_id').eq('user_id', userId).maybeSingle();
  return !!data;
}

/** Empreinte de l'adresse IP (jamais stockée en clair), salée par un secret propre au projet. */
export async function ipHash(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'inconnue';
  const salt = Deno.env.get('IP_SALT') ?? '';
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + ip));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

/** Semaine ISO (ex. 2026-W49), heure de Paris approximée par UTC. */
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t.getTime() - y0.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
