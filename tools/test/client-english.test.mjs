// F-104-T07: every user-facing word of the client comes from apps/client/src/app/i18n.ts. A word written straight into
// a template (text or a static label attribute) or a route's page title is English left behind, and fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const app = join(root, 'apps/client/src/app');

// Words that are the same in both languages: the product, units, technical terms the style guide keeps.
const KEEP = new Set(['Grover', 'mL', 'pH', 'EC']);
// Attributes a person reads or hears; Bricks parts take their words through `…Label` and `emptyText` inputs.
const READ_ATTR = /^(aria-label|aria-description|title|placeholder|alt|label|emptyText|[a-z]+Label)$/;

/** The template with comments, bindings, control flow and `<code>`/`<pre>` blocks taken out. */
function strip(t) {
  let s = t
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(code|pre)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/\{\{[\s\S]*?\}\}/g, ' ');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const head = /^@(let\b[^;]*;|[a-z]+(\s+if)?\s*)/.exec(s.slice(i));
    if (!head) {
      out += s[i];
      continue;
    }
    let j = i + head[0].length;
    if (s[j] === '(')
      for (let depth = 0; j < s.length; j++) {
        if (s[j] === '(') depth++;
        else if (s[j] === ')' && --depth === 0) break;
      }
    out += ' ';
    i = j;
  }
  return out;
}

/** Words written straight into a template: `["text: Save", "title: Close"]`. */
function literals(template) {
  const found = [];
  const words = (text) =>
    text
      .split(/\s+/)
      .map((w) => w.replace(/^[(«"']+|[)».,:;!?"']+$/g, ''))
      .filter((w) => /^[A-Za-zÀ-ÿ’']{2,}$/.test(w) && !KEEP.has(w));
  const s = strip(template);
  // Attribute names and unquoted values never hold quotes, `=` or `/`, so each tag parses one way only (no backtracking).
  const tag = /<\/?[a-zA-Z][^\s>/]*((?:\s+[^\s"'=<>/]+(?:=(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
  for (const m of s.matchAll(tag))
    for (const a of m[1].matchAll(/\s+([^\s"'=<>/]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g))
      if (READ_ATTR.test(a[1])) for (const w of words(a[2] ?? a[3] ?? '')) found.push(`${a[1]}: ${w}`);
  for (const w of words(s.replace(tag, ' ').replace(/[{}]/g, ' '))) found.push(`text: ${w}`);
  return found;
}

function templates() {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== 'testing') walk(p);
      } else if (e.name.endsWith('.html')) out.push([p, readFileSync(p, 'utf8')]);
      else if (e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts'))
        for (const m of readFileSync(p, 'utf8').matchAll(/template:\s*`([\s\S]*?)`/g)) out.push([p, m[1]]);
    }
  };
  walk(app);
  return out;
}

test('no client template writes a user-facing word itself', () => {
  const all = templates();
  assert.ok(all.length >= 20, 'the templates were found');
  const left = all.flatMap(([file, t]) => literals(t).map((l) => `${relative(root, file)}: ${l}`));
  assert.deepEqual(left, []);
});

test('the check finds a word in text and in a label attribute, not in bindings, control flow or code', () => {
  assert.deepEqual(literals('<button type="button" (click)="save()">Save</button>'), ['text: Save']);
  assert.deepEqual(literals('<bx-table tableLabel="Readings" [rows]="rows()" />'), ['tableLabel: Readings']);
  assert.deepEqual(literals('<input placeholder="pi-1" [attr.aria-label]="lang.t(\'x\')" />'), []);
  assert.deepEqual(
    literals(
      "@if (a() > 0 && b) {\n  <p>{{ lang.t('k', { n: 1 }) }} 5 mL</p>\n} @else if (c) { · } @for (x of xs(); track x.id) {}",
    ),
    [],
  );
  assert.deepEqual(literals('<p><code>npm run hub -- token</code> Grover</p>'), []);
});

test('every route names its page title by a message key', () => {
  const routes = readFileSync(join(app, 'app.routes.ts'), 'utf8');
  const i18n = readFileSync(join(app, 'i18n.ts'), 'utf8');
  const titles = [...routes.matchAll(/title:\s*'([^']*)'/g)].map((m) => m[1]);
  assert.ok(titles.length >= 8, 'the routes were found');
  for (const t of titles) assert.ok(i18n.includes(`'${t}':`), `route title "${t}" is not a message key`);
});
