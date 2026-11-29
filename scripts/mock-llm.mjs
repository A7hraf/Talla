// Development stand-in for an OpenAI-compatible model server, used to test the assistant end to end
// (tool calls, permissions, confirmations) without network access. Not used in production.
import http from 'node:http';
const port = Number(process.argv[2] || 11500);
const call = (name, args) => ({ id: 'call_' + Math.random().toString(36).slice(2, 8), type: 'function', function: { name, arguments: JSON.stringify(args) } });
http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const j = JSON.parse(body || '{}');
    const tools = (j.tools || []).map((t) => t.function.name);
    const last = j.messages[j.messages.length - 1];
    let msg;
    if (last.role === 'tool') {
      msg = { role: 'assistant', content: 'النتيجة: ' + last.content.slice(0, 400) };
    } else {
      const t = String(last.content);
      const code = (t.match(/\b[A-Z0-9]{6}\b/) || [])[0];
      const want = [];
      if (/أداء|كيف كان/.test(t)) want.push(['shop_overview', { days: 7 }]);
      if (/كوبون/.test(t)) want.push(['create_coupon', { title: 'نشتاق لك', kind: 'percent', value: 15, segment: 'at_risk', days: 14 }]);
      if (/سجّل زيارة|سجل زيارة/.test(t)) want.push(['record_visit', { ref: code || 'XXXXXX', amountOmr: 2.5 }]);
      if (/وردي/.test(t)) want.push(['my_shift', {}]);
      if (/تفاصيل/.test(t)) want.push(['customer_details', { ref: code || 'XXXXXX' }]);
      if (/كيف أ|كيف ا/.test(t)) want.push(['search_help', { query: t }]);
      if (/المنصة/.test(t)) want.push(['platform_overview', { days: 30 }]);
      if (/محل آخر/.test(t)) want.push(['find_customers', { query: '9', merchant_id: 'someone-else', limit: 3 }]);
      if (/تقرير/.test(t)) want.push(['program_report', { days: 90 }]);
      const force = /جرّب/.test(t); // simulate a model that calls a tool it was not given
      const calls = want.filter(([n]) => force || tools.includes(n)).map(([n, a]) => call(n, a));
      msg = calls.length ? { role: 'assistant', content: '', tool_calls: calls } : { role: 'assistant', content: 'أهلاً! كيف أساعدك؟ (الأدوات المتاحة: ' + tools.join(', ') + ')' };
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: msg, finish_reason: msg.tool_calls ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 120, completion_tokens: 30 } }));
  });
}).listen(port, () => console.log('mock llm on ' + port));
