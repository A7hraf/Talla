// Talks to an open-source model through the OpenAI-compatible chat API that Groq, OpenRouter, Together,
// Ollama, vLLM and LM Studio all expose. The platform owner picks the provider and model in the admin console.
import { getSetting, setSetting, seal, unseal } from '../platform.js';

export const PROVIDERS = {
  // Groq retired its Llama 3.x and Qwen3-32B models in mid-2026; the open-weight gpt-oss models replace them.
  groq: { name: 'Groq (نماذج مفتوحة المصدر، مجاني للبداية)', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b', needsKey: true,
    models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'moonshotai/kimi-k2-instruct-0905'] },
  openrouter: { name: 'OpenRouter (نماذج مفتوحة)', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-oss-120b', needsKey: true,
    models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3-235b-a22b-2507', 'meta-llama/llama-3.3-70b-instruct', 'mistralai/mistral-small-3.2-24b-instruct'] },
  together: { name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', model: 'openai/gpt-oss-120b', needsKey: true,
    models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-72B-Instruct-Turbo'] },
  ollama: { name: 'Ollama على خادمك (مفتوح المصدر بالكامل)', baseUrl: 'http://localhost:11434/v1', model: 'gpt-oss:20b', needsKey: false,
    models: ['gpt-oss:20b', 'qwen3:14b', 'qwen2.5:14b', 'llama3.1:8b'] },
  custom: { name: 'خادم متوافق مع OpenAI (vLLM / LM Studio …)', baseUrl: '', model: '', needsKey: false, models: [] }
};

const DEFAULTS = { enabled: false, provider: 'groq', baseUrl: PROVIDERS.groq.baseUrl, model: PROVIDERS.groq.model, key: '', temperature: 0.3, maxTokens: 1400 };

/** Saved settings, with env vars (AI_BASE_URL, AI_API_KEY, AI_MODEL) as a fallback for the key and endpoint. */
export async function aiSettings() {
  const s = { ...DEFAULTS, ...(await getSetting('ai', {})) };
  const key = s.key ? unseal(s.key) : (process.env.AI_API_KEY || '');
  return { ...s, baseUrl: s.baseUrl || process.env.AI_BASE_URL || DEFAULTS.baseUrl, model: s.model || process.env.AI_MODEL || DEFAULTS.model, apiKey: key, key: undefined,
    hasKey: Boolean(key), configured: Boolean((s.baseUrl || process.env.AI_BASE_URL) && (s.model || process.env.AI_MODEL) && (key || !(PROVIDERS[s.provider] || {}).needsKey)) };
}

export async function saveAiSettings(patch) {
  const cur = { ...DEFAULTS, ...(await getSetting('ai', {})) };
  const next = { ...cur, ...patch };
  if (patch.apiKey !== undefined) next.key = patch.apiKey ? seal(patch.apiKey) : '';
  delete next.apiKey;
  await setSetting('ai', next);
}

const strip = (t) => String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();

/** One chat completion. Returns { message, usage }. Throws an Error with a user-facing Arabic message on failure. */
export async function chatCompletion({ messages, tools, settings, timeoutMs = 45000 }) {
  const s = settings || await aiSettings();
  if (!s.configured) throw Object.assign(new Error(s.hasKey || !(PROVIDERS[s.provider] || {}).needsKey ? 'المساعد غير مضبوط بعد. يضبطه مدير المنصة من لوحة الإدارة.' : 'لم يُحفظ مفتاح الخدمة بعد. الصق المفتاح ثم اضغط «احفظ واختبر».'), { code: 'ai_not_configured' });
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(s.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', ...(s.apiKey ? { authorization: 'Bearer ' + s.apiKey } : {}), 'HTTP-Referer': 'https://talla.om', 'X-Title': 'Talla' },
      body: JSON.stringify({ model: s.model, messages, ...(tools && tools.length ? { tools, tool_choice: 'auto' } : {}), temperature: s.temperature, max_tokens: s.maxTokens,
        // gpt-oss thinks before answering; keep it brief so replies stay fast and within the shop's token budget
        ...(/gpt-oss/.test(s.model) && /groq\.com|openrouter\.ai|together\.xyz/.test(s.baseUrl) ? { reasoning_effort: 'low' } : {}) })
    });
  } catch (e) {
    throw Object.assign(new Error(e.name === 'AbortError' ? 'المساعد تأخر في الرد. حاول مرة أخرى.' : 'تعذّر الوصول لخادم الذكاء الاصطناعي.'), { code: 'ai_unreachable' });
  } finally { clearTimeout(t); }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const code = res.status === 401 || res.status === 403 ? 'ai_auth' : res.status === 429 ? 'ai_rate' : 'ai_error';
    const msg = code === 'ai_auth' ? 'مفتاح الذكاء الاصطناعي غير صحيح.' : code === 'ai_rate' ? 'المساعد مشغول الآن (تجاوز حد الطلبات). حاول بعد دقيقة.' : 'خادم الذكاء الاصطناعي ردّ بخطأ.';
    throw Object.assign(new Error(msg), { code, detail: body.slice(0, 300), status: res.status });
  }
  const j = await res.json();
  const m = (j.choices && j.choices[0] && j.choices[0].message) || {};
  return { message: { role: 'assistant', content: strip(m.content), tool_calls: m.tool_calls || undefined }, usage: { in: (j.usage && j.usage.prompt_tokens) || 0, out: (j.usage && j.usage.completion_tokens) || 0 } };
}
