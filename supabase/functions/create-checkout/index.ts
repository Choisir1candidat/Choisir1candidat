// Fonction « create-checkout » : crée une page de paiement Stripe (paiement unique de 5 €) pour le compte connecté.
// Le compte est obligatoire : c'est lui qui recevra l'accès premium une fois le paiement confirmé par Stripe.
import { cors, isPremium, json, SITE, userOf } from '../_shared/util.ts';

const PRICE_CENTS = Number(Deno.env.get('PREMIUM_PRICE_CENTS') ?? '500');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'méthode' }, 405);
  const user = await userOf(req);
  if (!user) return json({ error: 'compte' }, 401);
  if (await isPremium(user.id)) return json({ already: true });

  const p = new URLSearchParams({
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(PRICE_CENTS),
    'line_items[0][price_data][product_data][name]': 'Choisir 1 candidat · accès premium',
    'line_items[0][price_data][product_data][description]': 'Accès à tout le site, sans limite, jusqu\'à l\'élection présidentielle 2027 (paiement unique).',
    client_reference_id: user.id,
    'metadata[user_id]': user.id,
    'payment_intent_data[metadata][user_id]': user.id,
    success_url: `${SITE}/#/account?premium=ok`,
    cancel_url: `${SITE}/#/account?premium=annule`,
    locale: 'fr',
  });
  if (user.email) p.set('customer_email', user.email);

  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: p,
  });
  const s = await r.json();
  if (!r.ok || !s.url) return json({ error: 'stripe', detail: s?.error?.message ?? '' }, 502);
  return json({ url: s.url });
});
