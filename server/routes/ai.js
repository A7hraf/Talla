// The assistant API. Works for console users, cashier staff and the platform owner; who you are comes
// from the session cookie only, and that decides the shop and the tools.
import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { readSession } from '../auth.js';
import { ah, parse } from '../lib/util.js';
import { actorFromSession, access, chat, decideAction, conversations, conversation, suggestions } from '../lib/ai/agent.js';
import { toolsFor } from '../lib/ai/tools.js';

const r = Router();
r.use(rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
r.use(ah(async (req, res, next) => {
  const s = readSession(req);
  if (!s || !['user', 'staff', 'admin'].includes(s.kind)) return res.status(401).json({ error: 'unauthorized' });
  req.ctx = await actorFromSession(s);
  if (req.ctx) req.ctx.lang = req.lang || 'ar';
  next();
}));

r.get('/status', ah(async (req, res) => {
  const a = await access(req.ctx);
  res.json({ ...a, who: req.ctx.kind === 'admin' ? 'admin' : req.ctx.kind === 'staff' ? 'staff' : req.ctx.role, name: req.ctx.name, tools: a.ok ? toolsFor(req.ctx) : [], suggestions: a.ok ? suggestions(req.ctx) : [] });
}));
r.get('/conversations', ah(async (req, res) => res.json({ conversations: await conversations(req.ctx) })));
r.get('/conversations/:id', ah(async (req, res) => res.json({ conversation: await conversation(req.ctx, req.params.id) })));
r.post('/chat', ah(async (req, res) => {
  const b = parse(z.object({ text: z.string().trim().min(1).max(1500), conversationId: z.string().max(40).optional().nullable() }), req.body);
  res.json(await chat(req.ctx, b));
}));
r.post('/actions/:id', ah(async (req, res) => {
  const b = parse(z.object({ confirm: z.boolean() }), req.body);
  res.json(await decideAction(req.ctx, req.params.id, b.confirm));
}));

export default r;
