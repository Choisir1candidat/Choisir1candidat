// Fonction « content » : délivre un contenu réservé seulement si la personne y a droit.
// Appel : POST { action: 'status' } ou { action: 'get', kind, key }
//   premium            → tout
//   sans premium       → fiches (quota = true) dans la limite de FREE_PER_WEEK fiches nouvelles par semaine,
//                        comptées par compte, ou par appareil (empreinte IP) sans compte ; une fiche déjà ouverte reste ouverte
//   autre contenu      → refusé (403, locked: 'premium')
import { admin, cors, ipHash, isPremium, isoWeek, json, userOf } from '../_shared/util.ts';

const FREE_PER_WEEK = Number(Deno.env.get('FREE_PER_WEEK') ?? '5');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'méthode' }, 405);
  let body: { action?: string; kind?: string; key?: string } = {};
  try { body = await req.json(); } catch { return json({ error: 'requête' }, 400); }

  const user = await userOf(req);
  const premium = await isPremium(user?.id);
  const who = user ? `u:${user.id}` : `ip:${await ipHash(req)}`;
  const week = isoWeek();
  const db = admin();

  const usage = async () => {
    const { data } = await db.from('free_unlocks').select('lesson, week').eq('who', who);
    const rows = data ?? [];
    return { unlocked: rows.map((r) => r.lesson), used: rows.filter((r) => r.week === week).length };
  };

  if (body.action === 'status') {
    const u = premium ? { unlocked: [], used: 0 } : await usage();
    return json({ premium, account: !!user, limit: FREE_PER_WEEK, week, ...u });
  }

  if (body.action !== 'get' || !body.kind || !body.key || body.kind.length > 20 || body.key.length > 80) return json({ error: 'requête' }, 400);
  const { data: row } = await db.from('premium_content').select('data, quota').eq('kind', body.kind).eq('key', body.key).maybeSingle();
  if (!row) return json({ error: 'introuvable' }, 404);
  if (premium) return json({ data: row.data, premium: true });
  if (!row.quota) return json({ locked: 'premium' }, 403);

  // Fiche en accès limité : déjà ouverte ? sinon, reste-t-il du quota cette semaine ?
  const { data: seen } = await db.from('free_unlocks').select('lesson').eq('who', who).eq('lesson', body.key).maybeSingle();
  if (!seen) {
    const { used } = await usage();
    if (used >= FREE_PER_WEEK) return json({ locked: 'quota', used, limit: FREE_PER_WEEK }, 403);
    const { error } = await db.from('free_unlocks').insert({ who, lesson: body.key, week });
    if (error && !String(error.message).includes('duplicate')) return json({ error: 'serveur' }, 500);
  }
  const u = await usage();
  return json({ data: row.data, premium: false, used: u.used, limit: FREE_PER_WEEK });
});
