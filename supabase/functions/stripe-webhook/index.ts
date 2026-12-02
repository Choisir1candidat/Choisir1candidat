// Fonction « stripe-webhook » : Stripe l'appelle quand un paiement est terminé.
// La signature de Stripe est vérifiée (secret STRIPE_WEBHOOK_SECRET) : personne d'autre ne peut activer un compte premium.
import { admin } from '../_shared/util.ts';

const enc = new TextEncoder();
async function validSignature(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(',').map((x) => x.split('=') as [string, string]));
  const t = parts['t'];
  const sigs = header.split(',').filter((x) => x.startsWith('v1=')).map((x) => x.slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // refuse les messages de plus de 5 minutes (rejeu)
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${payload}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  // comparaison en temps constant
  return sigs.some((s) => s.length === hex.length && [...s].reduce((acc, c, i) => acc | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('méthode', { status: 405 });
  const payload = await req.text();
  const ok = await validSignature(payload, req.headers.get('stripe-signature') ?? '', Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '');
  if (!ok) return new Response('signature invalide', { status: 400 });

  const ev = JSON.parse(payload);
  if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
    const s = ev.data.object;
    const userId = s.metadata?.user_id ?? s.client_reference_id;
    if (userId && s.payment_status === 'paid') {
      const { error } = await admin().from('premium_accounts').upsert({ user_id: userId, stripe_session: s.id, amount_cents: s.amount_total, currency: s.currency });
      if (error) return new Response('erreur base', { status: 500 }); // Stripe réessaiera
    }
  }
  return new Response('ok', { status: 200 });
});
