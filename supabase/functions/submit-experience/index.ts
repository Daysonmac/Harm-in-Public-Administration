// Save as supabase/functions/submit-experience/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (status: number, body: object) => Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  try {
    const body = await req.json();
    const { token, topics, service_area, narrative, desired_change, publish_consent, removal_code_hash } = body;

    const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({
        secret: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '',
        response: String(token ?? ''),
      }),
    });
    if (!(await check.json()).success) return reply(403, { error: 'captcha' });

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    // Only these fields can be written. Table constraints validate them.
    // publish_consent must be a real boolean; removal_code_hash a SHA-256 hex
    // digest — anything else is stored as the safe default.
    const { error } = await db.from('experiences').insert({
      topics,
      service_area: service_area ?? null,
      narrative,
      desired_change: desired_change ?? null,
      publish_consent: publish_consent === true,
      removal_code_hash:
        typeof removal_code_hash === 'string' && /^[0-9a-f]{64}$/.test(removal_code_hash)
          ? removal_code_hash
          : null,
      // Optional study-modeled fields; DB check constraints validate values.
      gov_level: body.gov_level ?? null,
      source_type: body.source_type ?? null,
      interaction_channel: body.interaction_channel ?? null,
      occurred_when: body.occurred_when ?? null,
      impact_areas: Array.isArray(body.impact_areas) ? body.impact_areas : null,
      severity: Number.isInteger(body.severity) ? body.severity : null,
      still_affecting: typeof body.still_affecting === 'boolean' ? body.still_affecting : null,
      own_word: typeof body.own_word === 'string' ? body.own_word.slice(0, 60) : null,
      responsibility: body.responsibility ?? null,
      appealed: body.appealed ?? null,
    });
    if (error) {
      return reply(error.message.includes('rate_limited') ? 429 : 400, { error: 'not_saved' });
    }
    return reply(200, { ok: true });
  } catch {
    return reply(400, { error: 'bad_request' });
  }
});
