// MEHRA / Ektfaa free cloud AI service (Cloudflare Worker + Workers AI).
// No AI key is needed: the AI runs inside Cloudflare through the "AI" binding.
// Settings (in the Worker's Settings page):
//   Binding   AI            -> Workers AI            (required)
//   Variable  ACCESS_CODES  -> customer codes, separated by commas, e.g.  abc-trading-4821,gulf-cars-7730   (required)
//   Variable  MODEL         -> optional, default @cf/qwen/qwen3-30b-a3b-fp8
//   Variable  DAILY_LIMIT   -> optional, questions per customer code per day (default 30). Only works if a KV binding named USAGE is added.
//   Binding   USAGE         -> optional KV namespace, used for the per-customer daily limit

const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return new Response('MEHRA AI service is running', { status: 200 });
    let b; try { b = await req.json(); } catch (e) { return J({ err: 'Bad request' }, 400); }

    const codes = String(env.ACCESS_CODES || '').split(',').map(s => s.trim()).filter(Boolean);
    const code = String(b.code || '').trim();
    if (!codes.length || !codes.includes(code)) return J({ err: 'This customer code is not valid. Please contact your software supplier.' }, 401);

    const user = String(b.user || '').slice(0, 40000);
    const system = String(b.system || '').slice(0, 8000);
    if (!user) return J({ err: 'Empty question' }, 400);

    // optional fair-use limit per customer per day
    if (env.USAGE) {
      const limit = +env.DAILY_LIMIT || 30, day = new Date().toISOString().slice(0, 10), k = code + ':' + day;
      const n = +(await env.USAGE.get(k)) || 0;
      if (n >= limit) return J({ err: 'Your daily AI limit (' + limit + ' questions) is used up. It resets at 04:00 Dubai time.' }, 429);
      await env.USAGE.put(k, String(n + 1), { expirationTtl: 172800 });
    }

    const model = env.MODEL || '@cf/qwen/qwen3-30b-a3b-fp8';
    try {
      const out = await env.AI.run(model, {
        messages: [
          { role: 'system', content: system + (b.json ? '\nReturn only valid JSON, no other text.' : '') + ' /no_think' },
          { role: 'user', content: user }
        ],
        max_tokens: 1500
      });
      let text = (out && (out.response !== undefined ? out.response : (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content))) || '';
      if (typeof text !== 'string') text = JSON.stringify(text);
      text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      return J({ answer: text });
    } catch (e) {
      const m = String((e && e.message) || e);
      if (/3036|daily free allocation|10,000 neurons/i.test(m)) return J({ err: 'The free daily AI limit has been used up. It resets at 04:00 Dubai time. Please try again later.' }, 429);
      return J({ err: 'AI service error: ' + m.slice(0, 200) }, 502);
    }
  }
};
