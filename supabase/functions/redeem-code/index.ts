// Fonction « redeem-code » : un compte connecté saisit son code d'activation (reçu après un soutien Tipeee de 5 €).
// Le code est vérifié côté serveur, marqué comme utilisé (une seule fois), et le compte devient premium.
// Anti-essais en rafale : 10 tentatives par heure et par compte.
import { admin, cors, isPremium, json, userOf } from '../_shared/util.ts';

const MAX_PER_HOUR = 10;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'méthode' }, 405);
  const user = await userOf(req);
  if (!user) return json({ error: 'compte' }, 401);
  if (await isPremium(user.id)) return json({ premium: true, already: true });

  let body: { code?: string } = {};
  try { body = await req.json(); } catch { return json({ error: 'requête' }, 400); }
  // Format attendu : XXXX-XXXX-XXXX (lettres A-F et chiffres) ; espaces et minuscules tolérés
  const raw = String(body.code ?? '').toUpperCase().replace(/[^0-9A-F]/g, '');
  if (raw.length !== 12) return json({ error: 'format' }, 400);
  const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;

  const db = admin();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from('code_attempts').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id).gte('at', since);
  if ((count ?? 0) >= MAX_PER_HOUR) return json({ error: 'trop' }, 429);
  await db.from('code_attempts').insert({ user_id: user.id });

  // Marque le code comme utilisé seulement s'il existe et n'a jamais servi (opération atomique)
  const { data: used, error } = await db.from('premium_codes')
    .update({ used_by: user.id, used_at: new Date().toISOString() })
    .eq('code', code).is('used_by', null).select('code, note').maybeSingle();
  if (error) return json({ error: 'serveur' }, 500);
  if (!used) return json({ error: 'invalide' }, 400); // inconnu ou déjà utilisé : même réponse, pour ne rien révéler

  const { error: e2 } = await db.from('premium_accounts').upsert({ user_id: user.id, code, note: used.note });
  if (e2) return json({ error: 'serveur' }, 500);
  return json({ premium: true });
});
