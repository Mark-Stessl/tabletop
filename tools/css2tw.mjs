// css2tw: moves the plain, single-class rules of client/src/ui/styles.css into Tailwind utility classes.
//
//   node tools/css2tw.mjs <file.tsx> [more files...]  [--dry]
//
// For every class that is used in the given files (and, so that the whole app stays consistent, in any
// other .tsx file that uses it) it takes the rules `.cls`, `.cls:hover`, `.cls::before`, `.cls[data-x]`,
// optionally inside @media, turns each declaration into a utility (`flex`, `gap-[10px]`, `[prop:value]`
// for anything without a nice name) with the right variant (`hover:`, `before:`, `max-[640px]:`...) and
// writes the utilities into the className strings in place of the class.
//
// What it will NOT touch (it prints these as "kept"):
//   - selectors with ancestors/siblings/compounds (`.a .b`, `.a > .b`, `.a.b`): the rule stays in styles.css
//     and the class name stays in the markup as a hook, so those rules keep working;
//   - classes that are also used outside className strings (classList, querySelector, data tables);
//   - classes built from template pieces (`foo--${x}`), rules with !important, shorthand+longhand mixes.
//
// Utilities are never ordered by the className, so when several converted classes sit on one element the
// later class wins per (variant, property), exactly like the cascade did; a conflict that cannot be
// resolved at build time (two literals in one expression) leaves the class unconverted.

import fs from 'node:fs';
import path from 'node:path';
import postcss from '../node_modules/postcss/lib/postcss.js';
import ts from '../node_modules/typescript/lib/typescript.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const CSS = path.join(ROOT, 'client/src/ui/styles.css');
const SRC = path.join(ROOT, 'client/src');
const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const targets = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));

// ---------- files ----------
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|)$/.test(e.name) && /\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}
const srcFiles = walk(SRC);
const text = new Map(srcFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));

// ---------- token colours exposed in tailwind.css ----------
const COLOR_TOKENS = new Set(['bg', 'bg-2', 'surface', 'surface-strong', 'surface-hi', 'surface-hi-2', 'line', 'line-strong', 'text', 'muted', 'faint', 'accent', 'accent-2', 'danger', 'ok']);

// ---------- declaration -> utility ----------
const esc = (v) =>
  v
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/"/g, "'")
    .replace(/_/g, '\\_')
    .replace(/ /g, '_');
const KW = {
  display: { block: 'block', flex: 'flex', grid: 'grid', 'inline-flex': 'inline-flex', 'inline-block': 'inline-block', 'inline-grid': 'inline-grid', inline: 'inline', none: 'hidden', contents: 'contents' },
  position: { absolute: 'absolute', relative: 'relative', fixed: 'fixed', sticky: 'sticky', static: 'static' },
  'flex-direction': { column: 'flex-col', row: 'flex-row', 'column-reverse': 'flex-col-reverse', 'row-reverse': 'flex-row-reverse' },
  'flex-wrap': { wrap: 'flex-wrap', nowrap: 'flex-nowrap' },
  'align-items': { center: 'items-center', 'flex-start': 'items-start', 'flex-end': 'items-end', baseline: 'items-baseline', stretch: 'items-stretch' },
  'justify-content': { center: 'justify-center', 'space-between': 'justify-between', 'flex-start': 'justify-start', 'flex-end': 'justify-end', 'space-around': 'justify-around' },
  'text-align': { center: 'text-center', left: 'text-left', right: 'text-right' },
  'white-space': { nowrap: 'whitespace-nowrap', normal: 'whitespace-normal' },
  'pointer-events': { none: 'pointer-events-none', auto: 'pointer-events-auto' },
  cursor: { pointer: 'cursor-pointer', default: 'cursor-default', 'not-allowed': 'cursor-not-allowed' },
  overflow: { hidden: 'overflow-hidden', auto: 'overflow-auto', visible: 'overflow-visible' },
  'text-transform': { uppercase: 'uppercase', lowercase: 'lowercase', capitalize: 'capitalize' },
  'text-decoration': { none: 'no-underline', underline: 'underline' },
  'font-style': { italic: 'italic' },
  'user-select': { none: 'select-none' },
};
const SIDES = { padding: 'p', margin: 'm', gap: 'gap' };
function util(prop, value) {
  const v = value.trim();
  if (/!important/.test(v)) return null;
  if (KW[prop]?.[v]) return KW[prop][v];
  const one = (s) => !/\s/.test(s.replace(/\([^)]*\)/g, 'X'));
  if (prop in SIDES && !v.includes('var(--') ) return `${SIDES[prop]}-[${esc(v)}]`;
  if (prop === 'gap' || prop === 'padding' || prop === 'margin') return `${SIDES[prop]}-[${esc(v)}]`;
  const m = /^(padding|margin)-(top|right|bottom|left)$/.exec(prop);
  if (m) return `${m[1][0]}${m[2][0]}-[${esc(v)}]`;
  if (prop === 'width' && one(v)) return v === '100%' ? 'w-full' : `w-[${esc(v)}]`;
  if (prop === 'height' && one(v)) return v === '100%' ? 'h-full' : `h-[${esc(v)}]`;
  if (prop === 'min-width' && one(v)) return `min-w-[${esc(v)}]`;
  if (prop === 'min-height' && one(v)) return `min-h-[${esc(v)}]`;
  if (prop === 'max-width' && one(v)) return `max-w-[${esc(v)}]`;
  if (prop === 'max-height' && one(v)) return `max-h-[${esc(v)}]`;
  if (prop === 'z-index' && /^-?\d+$/.test(v)) return `z-[${v}]`;
  if (prop === 'opacity' && /^[\d.]+$/.test(v)) return `opacity-[${v}]`;
  if (prop === 'font-weight' && /^\d+$/.test(v)) return `font-[${v}]`;
  if (prop === 'font-size' && /^[\d.]+(px|rem|em)$/.test(v)) return `text-[${v}]`;
  if (prop === 'border-radius' && one(v)) return v === '50%' ? 'rounded-[50%]' : `rounded-[${esc(v)}]`;
  if (prop === 'inset' && v === '0') return 'inset-0';
  if (['top', 'right', 'bottom', 'left'].includes(prop) && one(v)) return `${prop}-[${esc(v)}]`;
  if ((prop === 'color' || prop === 'background-color' || prop === 'border-color') && /^var\(--([a-z0-9-]+)\)$/.test(v)) {
    const name = /^var\(--([a-z0-9-]+)\)$/.exec(v)[1];
    if (COLOR_TOKENS.has(name)) return `${{ color: 'text', 'background-color': 'bg', 'border-color': 'border' }[prop]}-${name}`;
  }
  if (prop === 'content' && (v === "''" || v === '""')) return "content-['']";
  return `[${prop}:${esc(v)}]`;
}
const utilKey = (variants, prop) => `${variants.join(':')}|${prop}`;

// ---------- selector -> variants ----------
// returns { cls, variants } for a selector that is exactly `.cls` + states, else null
function parseSelector(sel) {
  const m = /^\.([A-Za-z_][\w-]*)((?:::?[a-z-]+(?:\(:?[a-z-]+\))?|\[[a-z-]+(?:=(?:'[^']*'|"[^"]*"|[\w-]+))?\])*)$/.exec(sel.trim());
  if (!m) return null;
  const variants = [];
  const rest = m[2].match(/::?[a-z-]+(?:\(:?[a-z-]+\))?|\[[^\]]+\]/g) ?? [];
  for (const s of rest) {
    if (s === ':hover') variants.push('hover');
    else if (s === ':active') variants.push('active');
    else if (s === ':focus-visible') variants.push('focus-visible');
    else if (s === ':focus') variants.push('focus');
    else if (s === ':disabled') variants.push('disabled');
    else if (s === ':not(:disabled)') variants.push('enabled');
    else if (s === ':first-child') variants.push('first');
    else if (s === ':last-child') variants.push('last');
    else if (s === '::before') variants.push('before');
    else if (s === '::after') variants.push('after');
    else if (s === '::placeholder') variants.push('placeholder');
    else if (s === '::selection') variants.push('selection');
    else if (s.startsWith('[')) {
      const am = /^\[([a-z-]+)(?:=(?:'([^']*)'|"([^"]*)"|([\w-]+)))?\]$/.exec(s);
      if (!am) return null;
      const val = am[2] ?? am[3] ?? am[4];
      const name = am[1];
      if (name.startsWith('data-')) variants.push(val === undefined ? `data-[${name.slice(5)}]` : `data-[${name.slice(5)}=${val}]`);
      else if (name.startsWith('aria-')) variants.push(val === undefined ? `aria-[${name.slice(5)}]` : `aria-[${name.slice(5)}=${val}]`);
      else variants.push(val === undefined ? `[&[${name}]]` : `[&[${name}=${val}]]`);
    } else return null;
  }
  // pseudo-elements/dist states combine in a fixed order: media > state > element
  const order = (v) => (/^(before|after|placeholder|selection)$/.test(v) ? 2 : /^(data|aria)/.test(v) ? 0 : 1);
  variants.sort((a, b) => order(a) - order(b));
  return { cls: m[1], variants };
}
function mediaVariant(params) {
  const p = params.replace(/\s+/g, ' ').trim();
  let m;
  if ((m = /^\(max-width: ?(\d+)px\)$/.exec(p))) return `max-[${m[1]}px]`;
  if ((m = /^\(min-width: ?(\d+)px\)$/.exec(p))) return `min-[${m[1]}px]`;
  if (p === '(pointer: coarse)') return 'pointer-coarse';
  if (p === '(prefers-reduced-motion: reduce)') return 'motion-reduce';
  if (p === '(hover: hover) and (pointer: fine)' || p === '(hover: hover)') return 'hover-hover';
  return `[@media_${p.replace(/\s+/g, '_').replace(/_?\(_?/g, '(').replace(/_?\)/g, ')')}]`;
}

// ---------- collect rules ----------
const css = fs.readFileSync(CSS, 'utf8');
const crlf = css.includes('\r\n');
const root = postcss.parse(css.replace(/\r\n/g, '\n'));
/** cls -> { utils: [{key, token}], rules: [{rule, index}] } ; or skip reason */
const info = new Map();
const kept = new Map(); // cls -> reasons
const keep = (cls, why) => (kept.get(cls) ?? kept.set(cls, new Set()).get(cls)).add(why);
const get = (cls) => info.get(cls) ?? info.set(cls, { utils: [], entries: [] }).get(cls);
const mentions = (sel) => [...sel.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]);

function mediaStack(node) {
  const out = [];
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent) {
    if (p.type !== 'atrule' || p.name !== 'media') return null; // keyframes, supports, layers: leave alone
    out.unshift(mediaVariant(p.params));
  }
  return out;
}
const simpleRules = []; // {rule, entries:[{cls, variants}], rest:[selectors], media}
root.walkRules((rule) => {
  if (rule.parent?.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
  const sels = rule.selectors;
  const media = mediaStack(rule);
  const entries = [];
  const rest = [];
  for (const s of sels) {
    const ps = media ? parseSelector(s) : null;
    if (ps) entries.push({ ...ps, sel: s });
    else rest.push(s);
  }
  for (const s of rest) for (const c of mentions(s)) keep(c, 'contextual rule');
  if (!entries.length) return;
  // declarations
  const decls = [];
  let ok = true;
  rule.each((n) => {
    if (n.type === 'decl') decls.push(n);
    else ok = false; // nested stuff
  });
  if (decls.some((d) => d.important || /!important/.test(d.value))) ok = false;
  if (!ok) {
    for (const e of entries) keep(e.cls, 'rule with !important or nested content');
    return;
  }
  simpleRules.push({ rule, entries, rest, media, decls, order: simpleRules.length });
});

// shorthand/longhand mixes inside one rule
const FAM = ['padding', 'margin', 'border', 'background', 'font', 'transition', 'animation', 'flex', 'grid', 'inset', 'overflow', 'mask', '-webkit-mask', 'border-radius', 'outline', 'gap'];
for (const sr of simpleRules) {
  const props = sr.decls.map((d) => d.prop);
  const longhands = { padding: /^padding-/, margin: /^margin-/, border: /^border-(top|right|bottom|left|color|style|width)/, background: /^background-/, transition: /^transition-/, animation: /^animation-/, flex: /^flex-(grow|shrink|basis)$/, inset: /^(top|right|bottom|left)$/, overflow: /^overflow-/, mask: /^mask-/, '-webkit-mask': /^-webkit-mask-/, outline: /^outline-/, gap: /^(row|column)-gap$/, 'border-radius': /^border-(top|bottom)-(left|right)-radius$/, font: /^font-(size|weight|family|style|variant)$/ };
  const mixed = props.some((p) => longhands[p] && props.some((q) => longhands[p].test(q)));
  if (mixed) for (const e of sr.entries) keep(e.cls, 'shorthand + longhand in one rule');
}
// the same class appears in rules with different base declarations in several places: fine, merge in order.
for (const sr of simpleRules) {
  for (const e of sr.entries) {
    const c = get(e.cls);
    for (const d of sr.decls) {
      const prop = d.prop;
      const tok = util(prop, d.value);
      if (!tok) {
        keep(e.cls, `declaration ${prop}`);
        continue;
      }
      let variants = [...(sr.media ?? []), ...e.variants];
      if (variants.includes('hover') && variants.includes('hover-hover')) variants = variants.filter((v) => v !== 'hover-hover');
      const needsContent = e.variants.some((v) => v === 'before' || v === 'after');
      c.utils.push({ key: utilKey(variants, prop), token: variants.length ? `${variants.join(':')}:${tok}` : tok, prop, variants, needsContent, order: sr.order });
    }
    c.entries.push(sr);
  }
}
// pseudo-element rules without content: tailwind adds content itself only for before:/after: utilities (v4 adds content: var(--tw-content) automatically)

// ---------- usage in source (TypeScript AST) ----------
const lits = []; // { file, start, end, body }  body range inside the quotes/backticks
const groups = []; // alternatives: arrays of lit indexes that can be on the same element at the same time
const dynamicPrefixes = new Set();
const opaque = new Set(); // lit indexes inside constructs we cannot reason about
const forced = new Set(); // lit indexes whose classes must be shared: they meet classes we cannot see (props, variables)
let sawOpaque = false;
for (const [f, src] of text) {
  if (!src.includes('className')) continue;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const addLit = (node, kind) => {
    const start = node.getStart(sf) + 1;
    const end = node.getEnd() - 1;
    lits.push({ file: f, start, end, body: src.slice(start, end), kind });
    return lits.length - 1;
  };
  const addPart = (node, from, to) => {
    lits.push({ file: f, start: from, end: to, body: src.slice(from, to), kind: 'tpl' });
    return lits.length - 1;
  };
  /** alternatives: list of arrays of lit indexes */
  const alt = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return [[addLit(n)]];
    if (ts.isParenthesizedExpression(n)) return alt(n.expression);
    if (ts.isTemplateExpression(n)) {
      let acc = [[addPart(n, n.head.getStart(sf) + 1, n.head.getEnd() - 2)]];
      const hp = /([A-Za-z_][\w-]*)$/.exec(n.head.text);
      if (hp) dynamicPrefixes.add(hp[1]);
      for (const span of n.templateSpans) {
        const e = alt(span.expression);
        const tail = [addPart(n, span.literal.getStart(sf) + 1, span.literal.getEnd() - (ts.isTemplateTail(span.literal) ? 1 : 2))];
        const tp = /([A-Za-z_][\w-]*)$/.exec(span.literal.text);
        if (tp && !ts.isTemplateTail(span.literal)) dynamicPrefixes.add(tp[1]);
        acc = acc.flatMap((a) => e.map((b) => [...a, ...b, ...tail]));
      }
      return acc;
    }
    if (ts.isConditionalExpression(n)) return [...alt(n.whenTrue), ...alt(n.whenFalse)];
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return [[], ...alt(n.right)];
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) return [...alt(n.left), ...alt(n.right)];
      if (op === ts.SyntaxKind.PlusToken) return alt(n.left).flatMap((a) => alt(n.right).map((b) => [...a, ...b]));
    }
    if (ts.isIdentifier(n) || ts.isPropertyAccessExpression(n)) {
      if (!(ts.isIdentifier(n) && n.text === 'undefined')) sawOpaque = true;
      return [[]];
    }
    if (n.kind === ts.SyntaxKind.NullKeyword) return [[]];
    // anything else (calls, arrays, objects): string literals inside cannot be reasoned about
    const before = lits.length;
    n.forEachChild(function visit(c) {
      if (ts.isStringLiteral(c) || ts.isNoSubstitutionTemplateLiteral(c)) opaque.add(addLit(c));
      else c.forEachChild(visit);
    });
    return [[]];
  };
  const visit = (n) => {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'className' && n.initializer) {
      const init = n.initializer;
      sawOpaque = false;
      const el = n.parent?.parent; // JsxOpeningElement | JsxSelfClosingElement
      const tag = el && el.tagName ? el.tagName.getText(sf) : '';
      const isComponent = /^[A-Z]/.test(tag) || tag.includes('.');
      let alts = [];
      if (ts.isStringLiteral(init)) alts = alt(init);
      else if (ts.isJsxExpression(init) && init.expression) alts = alt(init.expression);
      groups.push(...alts);
      if (sawOpaque || isComponent) for (const a of alts) for (const i of a) forced.add(i);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
const RUN = /[A-Za-z_][\w-]*(?:\s+[A-Za-z_][\w-]*)*/g;
const tokensOf = (body) => body.match(/[A-Za-z_][\w-]*/g) ?? [];
const usedInClassName = new Map();
for (const l of lits) for (const t of tokensOf(l.body)) usedInClassName.set(t, (usedInClassName.get(t) ?? 0) + 1);
// classes named in other ways (querySelector('.x'), classList.add('x'), data tables): leave them alone
for (const cls of info.keys()) {
  const re = new RegExp(`\\.${cls.replace(/[-]/g, '\\-')}(?![\\w-])`);
  for (const [f, src] of text) {
    if (!src.includes(cls)) continue;
    if (/querySelector|closest\(|matches\(|classList/.test(src) && re.test(src)) keep(cls, 'used outside className');
  }
}
for (const p of dynamicPrefixes) for (const cls of info.keys()) if (cls.startsWith(p)) keep(cls, `dynamic class name ${p}\${...}`);
for (const cls of info.keys()) if (!usedInClassName.has(cls)) keep(cls, 'not used in any className string');
for (const i of opaque) for (const t of tokensOf(lits[i].body)) if (info.has(t)) keep(t, 'inside a call/array in className');

// classes asked for: those used in the target files; shared classes convert everywhere
const wanted = new Set();
for (const l of lits) if (targets.includes(l.file)) for (const t of tokensOf(l.body)) if (info.has(t)) wanted.add(t);
const doIt = new Set([...wanted].filter((c) => !kept.has(c) || [...kept.get(c)].every((w) => w === 'contextual rule')));
// a class that is also named in a contextual rule stays as a hook in the markup
const hook = new Set([...doIt].filter((c) => kept.get(c)?.has('contextual rule')));
// classes used in several places stay names in the markup; their utilities live once in components.css (@apply)
const SHARED_MIN = Number(process.env.SHARED_MIN ?? 3);
const shared = new Set([...doIt].filter((c) => (usedInClassName.get(c) ?? 0) >= SHARED_MIN));
for (const i of forced) for (const t of tokensOf(lits[i].body)) if (doIt.has(t)) shared.add(t);

// ---------- conflicts: two literals on the same element that set the same property ----------
const where = (l) => `${path.basename(l.file)}: ${l.body.replace(/\s+/g, ' ').slice(0, 70)}`;
// Utilities are not ordered by the className, so two classes that set the same property on one element
// are only safe when the one that came later in styles.css is in the same or a stronger layer. Otherwise
// the loser is promoted to the components layer (rules stay in their old order there).
const keyOrder = (cls, key) => Math.max(-1, ...info.get(cls).utils.filter((u) => u.key === key).map((u) => u.order));
function promote() {
  let changed = false;
  for (const g of groups) {
    const seen = new Map(); // key -> [{cls, li}]
    for (const li of g) {
      for (const t of new Set(tokensOf(lits[li].body))) {
        if (!doIt.has(t)) continue;
        for (const key of new Set(info.get(t).utils.map((u) => u.key))) (seen.get(key) ?? seen.set(key, []).get(key)).push({ cls: t, li });
      }
    }
    for (const [key, list] of seen) {
      for (const x of list) for (const y of list) {
        if (x.cls === y.cls) continue;
        const sx = shared.has(x.cls);
        const sy = shared.has(y.cls);
        if (sx && sy) continue;
        if (!sx && !sy && x.li === y.li) continue; // same literal: merged by order
        const ox = keyOrder(x.cls, key);
        const oy = keyOrder(y.cls, key);
        // x loses to y when y comes later; x must then not sit in a stronger layer than y
        if (oy > ox && sx && !sy) { shared.add(y.cls); changed = true; }
        else if (ox > oy && sy && !sx) { shared.add(x.cls); changed = true; }
        else if (!sx && !sy) { shared.add(x.cls); shared.add(y.cls); changed = true; }
      }
    }
  }
  return changed;
}
for (let pass = 0; pass < 8 && promote(); pass++);

// ---------- rewrite className strings ----------
function mergeTokens(tokens) {
  const out = [];
  const chosen = new Map(); // (variants|property) -> util: the rule that comes last in styles.css wins, like the cascade
  // classes that stay as plain names (not converted) keep their rules unlayered in styles.css, which beat every
  // utility; a converted utility on the same element that sets one of their properties must be !important
  const legacy = new Set();
  for (const t of tokens) if (!doIt.has(t) && info.has(t) && !kept.get(t)?.has('not used in any className string')) for (const u of info.get(t).utils) legacy.add(u.prop);
  const clash = (p) => [...legacy].some((q) => q === p || q.startsWith(p + '-') || p.startsWith(q + '-'));
  for (const t of tokens) {
    if (!doIt.has(t) || shared.has(t)) {
      out.push(t);
      continue;
    }
    if (hook.has(t)) out.push(t);
    for (const u of info.get(t).utils) {
      const prev = chosen.get(u.key);
      if (!prev || u.order >= prev.order) chosen.set(u.key, u);
    }
  }
  for (const u of chosen.values()) out.push(clash(u.prop) ? u.token + '!' : u.token);
  return out.filter((x, i, arr) => arr.indexOf(x) === i);
}
const touchedClasses = new Set();
const newText = new Map();
const byFile = new Map();
for (const l of lits) (byFile.get(l.file) ?? byFile.set(l.file, []).get(l.file)).push(l);
for (const [f, ls] of byFile) {
  let out = text.get(f);
  for (const l of [...ls].sort((a, b) => b.start - a.start)) {
    const body = out.slice(l.start, l.end);
    if (!tokensOf(body).some((t) => doIt.has(t))) continue;
    // a template literal may hold '${...}' pieces: those never appear here, only the text parts and plain strings
    let nb = body.replace(RUN, (run) => {
      const ts_ = run.split(/\s+/);
      if (!ts_.some((t) => doIt.has(t))) return run;
      for (const t of ts_) if (doIt.has(t)) touchedClasses.add(t);
      return mergeTokens(ts_).join(' ');
    });
    if (out[l.start - 1] === "'") nb = nb.replace(/content-\[''\]/g, 'content-[""]');
    out = out.slice(0, l.start) + nb + out.slice(l.end);
  }
  if (out !== text.get(f)) newText.set(f, out);
}

// ---------- rewrite css ----------
for (const sr of simpleRules) {
  const gone = sr.entries.filter((e) => doIt.has(e.cls));
  if (!gone.length) continue;
  const remaining = [...sr.rest, ...sr.entries.filter((e) => !doIt.has(e.cls)).map((e) => e.sel)];
  if (!remaining.length) {
    const parent = sr.rule.parent;
    sr.rule.remove();
    if (parent && parent.type === 'atrule' && parent.nodes.length === 0) parent.remove();
  } else sr.rule.selectors = remaining;
}
// utilities may produce stray empty at-rules; drop them
root.walkAtRules('media', (a) => {
  if (!a.nodes?.length) a.remove();
});

// ---------- report / write ----------
const done = [...touchedClasses].sort();
console.log(`converted ${done.length} classes in ${newText.size} files`);
console.log(done.join(' '));
const left = [...wanted].filter((c) => !doIt.has(c));
console.log(`\nkept (${left.length}):`);
for (const c of left.sort()) console.log(`  .${c}  — ${[...(kept.get(c) ?? ['no rule found'])].join('; ')}`);
const COMP = path.join(SRC, 'ui/components.css');
function writeComponents() {
  const names = [...shared].sort((a, b) => Math.min(...info.get(a).utils.map((u) => u.order)) - Math.min(...info.get(b).utils.map((u) => u.order)));
  if (!names.length) return;
  const head = "/* Shared components, generated from the old styles.css by tools/css2tw.mjs; edit freely. */\n@reference './tailwind.css';\n\n@layer components {\n";
  let body = '';
  if (fs.existsSync(COMP)) {
    const old = fs.readFileSync(COMP, 'utf8').replace(/\r\n/g, '\n');
    body = old.slice(old.indexOf('@layer components {\n') + '@layer components {\n'.length, old.lastIndexOf('}'));
  }
  for (const c of names) {
    const chosen = new Map();
    for (const u of info.get(c).utils) { const p = chosen.get(u.key); if (!p || u.order >= p.order) chosen.set(u.key, u); }
    const toks = [...chosen.values()].sort((x, y) => x.order - y.order).map((u) => u.token);
    body += `  .${c} {\n    @apply ${toks.join('\n      ')};\n  }\n\n`;
  }
  let o = head + body.replace(/\n+$/, '\n') + '}\n';
  if (crlf) o = o.replace(/\n/g, '\r\n');
  fs.writeFileSync(COMP, o);
}
console.log(`shared (in components.css): ${[...shared].sort().join(' ')}`);
if (!DRY) {
  writeComponents();
  for (const [f, t] of newText) fs.writeFileSync(f, t);
  let out = root.toString();
  if (crlf) out = out.replace(/\n/g, '\r\n');
  fs.writeFileSync(CSS, out);
}
