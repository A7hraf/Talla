// Build-time translation: every Arabic string in the app becomes a call to t(key, values).
// The key is the Arabic text itself, with {0}, {1}… where numbers or names are inserted, so word order can change in English.
//   'باقي ' + n + ' أختام'      -> t('باقي {0} أختام', [n])
//   `أُقفل ${mins} دقيقة`        -> t('أُقفل {0} دقيقة', [mins])
//   <p>لديك {n} مكافأة</p>       -> <p>{t('لديك {0} مكافأة', [n])}</p>
// A file that starts with /* i18n: off */ is left alone (card faces keep the shop's own language).
// The same plugin, given opts.collect, only lists the keys (scripts/i18n-extract.mjs).
const AR = /[\u0600-\u06FF]/;
const SKIP_ATTR = new Set(['className', 'key', 'id', 'htmlFor', 'name', 'type', 'role', 'href', 'src', 'to', 'value', 'defaultValue', 'pattern', 'inputMode', 'autoComplete', 'dir', 'lang']);

module.exports = function i18nPlugin({ types: t }, opts) {
  const collect = opts && opts.collect;
  const runtime = opts && opts.runtime;

  const isT = (p) => p.isCallExpression() && p.get('callee').isIdentifier({ name: '__t' });
  function skip(path) {
    for (let p = path.parentPath, child = path; p; child = p, p = p.parentPath) {
      if (isT(p)) return true;
      if (p.isImportDeclaration() || p.isExportAllDeclaration() || p.isExportNamedDeclaration() && child.key === 'source') return true;
      if ((p.isObjectProperty() || p.isObjectMethod() || p.isClassProperty()) && child.key === 'key' && !p.node.computed) return true;
      if (p.isMemberExpression() && child.key === 'property' && p.node.computed) return false;
      if (p.isBinaryExpression() && ['===', '!==', '==', '!=', 'in', 'instanceof'].includes(p.node.operator)) return true;
      if (p.isSwitchCase() && child.key === 'test') return true;
      if (p.isJSXAttribute()) { const n = p.node.name && p.node.name.name; if (SKIP_ATTR.has(n) || /^data-/.test(n)) return true; }
      if (p.isNewExpression() && t.isIdentifier(p.node.callee, { name: 'RegExp' })) return true;
      if (p.isCallExpression()) {
        const c = p.node.callee;
        const name = t.isMemberExpression(c) && t.isIdentifier(c.property) ? c.property.name : null;
        if (name && ['includes', 'startsWith', 'endsWith', 'indexOf', 'split', 'replace', 'replaceAll', 'match', 'test', 'localeCompare'].includes(name)) return true;
      }
      const lead = (p.node && p.node.leadingComments) || [];
      if (lead.some((c) => /no-i18n/.test(c.value))) return true;
      if (p.isStatement() || p.isProgram()) break;
    }
    return false;
  }
  const strOf = (n) => (t.isStringLiteral(n) ? n.value : null);
  function call(key, values) {
    if (collect) collect.add(key);
    const args = [t.stringLiteral(key)];
    if (values.length) args.push(t.arrayExpression(values));
    return t.callExpression(t.identifier('__t'), args);
  }
  // 'a' + x + 'b' -> parts, keeping any numeric sum before the first string together
  function flatten(node, out) {
    if (t.isBinaryExpression(node, { operator: '+' }) && !(node.extra && node.extra.parenthesized && out.length)) { flatten(node.left, out); flatten(node.right, out); } else out.push(node);
    return out;
  }
  function fromParts(parts) {
    let key = '';
    const vals = [];
    for (const p of parts) {
      if (t.isStringLiteral(p)) key += p.value.replace(/[{}]/g, '');
      else if (t.isTemplateLiteral(p) && !p.expressions.length) key += p.quasis[0].value.cooked;
      else { key += '{' + vals.length + '}'; vals.push(p); }
    }
    return { key, vals };
  }

  return {
    name: 'talla-i18n',
    visitor: {
      Program: {
        enter(path, state) {
          const src = path.hub && path.hub.file && path.hub.file.code;
          state.off = src ? /^\s*\/\*\s*i18n:\s*off\s*\*\//.test(src) : false;
          state.used = false;
        },
        exit(path, state) {
          if (!state.used || collect || state.off) return;
          path.unshiftContainer('body', t.importDeclaration([t.importSpecifier(t.identifier('__t'), t.identifier('t'))], t.stringLiteral(runtime)));
        }
      },
      JSXElement(path, state) { jsxChildren(path, state); },
      JSXFragment(path, state) { jsxChildren(path, state); },
      BinaryExpression(path, state) {
        if (state.off || path.node.operator !== '+') return;
        if (t.isBinaryExpression(path.parent, { operator: '+' })) return; // handle the whole chain once, at its top
        const parts = flatten(path.node, []);
        if (!parts.some((p) => AR.test(strOf(p) || ''))) return;
        if (skip(path)) return;
        const k = parts.findIndex((p) => t.isStringLiteral(p) || t.isTemplateLiteral(p));
        let list = parts;
        if (k > 1) list = [parts.slice(0, k).reduce((a, b) => t.binaryExpression('+', a, b)), ...parts.slice(k)];
        const { key, vals } = fromParts(list);
        state.used = true;
        path.replaceWith(call(key, vals)); // values are still visited, so Arabic inside them is translated too
      },
      TemplateLiteral(path, state) {
        if (state.off || path.parentPath.isTaggedTemplateExpression()) return;
        if (!path.node.quasis.some((q) => AR.test(q.value.cooked))) return;
        if (skip(path)) return;
        let key = '';
        path.node.quasis.forEach((q, i) => { key += q.value.cooked.replace(/[{}]/g, ''); if (i < path.node.expressions.length) key += '{' + i + '}'; });
        state.used = true;
        path.replaceWith(call(key, path.node.expressions));
      },
      StringLiteral(path, state) {
        if (state.off || !AR.test(path.node.value) || skip(path)) return;
        if (path.parentPath.isBinaryExpression({ operator: '+' })) return; // part of a chain
        state.used = true;
        const c = call(path.node.value, []);
        if (path.parentPath.isJSXAttribute()) path.replaceWith(t.jsxExpressionContainer(c)); else path.replaceWith(c);
        path.skip();
      }
    }
  };

  // Text and {values} that sit together inside one element become one sentence to translate.
  function jsxChildren(path, state) {
    if (state.off) return;
    const kids = path.node.children;
    if (!kids.some((k) => t.isJSXText(k) && AR.test(k.value))) return;
    if (skip(path)) return;
    const cleaned = [];
    for (const k of kids) {
      if (t.isJSXText(k)) {
        // React's own whitespace rule: lines are trimmed and joined with single spaces
        const lines = k.value.split(/\r\n|\n|\r/);
        let last = 0; lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i; });
        let s = '';
        lines.forEach((line, i) => {
          let l = line.replace(/\t/g, ' ');
          if (i !== 0) l = l.replace(/^[ ]+/, '');
          if (i !== lines.length - 1) l = l.replace(/[ ]+$/, '');
          if (l) { if (i !== last) l += ' '; s += l; }
        });
        if (s) cleaned.push({ text: s });
      } else if (t.isJSXExpressionContainer(k)) {
        if (t.isJSXEmptyExpression(k.expression)) continue;
        const e = k.expression;
        const simple = !t.isJSXElement(e) && !t.isJSXFragment(e) && !t.isLogicalExpression(e, { operator: '&&' }) && !t.isArrowFunctionExpression(e)
          && !(t.isCallExpression(e) && t.isMemberExpression(e.callee) && t.isIdentifier(e.callee.property, { name: 'map' }));
        cleaned.push(simple ? { expr: e } : { node: k });
      } else cleaned.push({ node: k });
    }
    const out = [];
    let run = [];
    const flush = () => {
      if (!run.length) return;
      if (!run.some((r) => r.text && AR.test(r.text))) { for (const r of run) out.push(r.text != null ? t.jsxText(r.text) : t.jsxExpressionContainer(r.expr)); run = []; return; }
      // keep leading/trailing spaces outside the key, so the dictionary has clean sentences
      let key = '', vals = [];
      for (const r of run) { if (r.text != null) key += r.text.replace(/[{}]/g, ''); else { key += '{' + vals.length + '}'; vals.push(r.expr); } }
      const lead = key.match(/^\s*/)[0], trail = key.match(/\s*$/)[0];
      key = key.trim();
      if (lead) out.push(t.jsxExpressionContainer(t.stringLiteral(lead)));
      state.used = true;
      out.push(t.jsxExpressionContainer(call(key, vals)));
      if (trail) out.push(t.jsxExpressionContainer(t.stringLiteral(trail)));
      run = [];
    };
    for (const c of cleaned) { if (c.node) { flush(); out.push(c.node); } else run.push(c); }
    flush();
    path.node.children = out;
  }
};
