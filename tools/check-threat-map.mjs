// F-024-T01: validates the threat map (docs/security/agentic-threats.md), run from the repository root.
// A map row starts with an id (ASI01, LLM02, MCP03) and ends with an evidence cell; a map with no row fails. Each row needs evidence: a cited test
// file in backticks (must exist) or a gap record (F-nnn / B-nnn, must be an open record). A gap whose record is archived,
// missing or has every step closed fails: a closed record is no longer a gap (N6 of the NERV practices report).
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MAP = 'docs/security/agentic-threats.md';
const ID = /^(?:ASI|LLM|MCP)\d+$/;
// A first cell that looks like a risk id (letters then digits, maybe bold or with a dash) must be a real one.
const ID_LIKE = /^[A-Z]{2,5}-?\d+$/;

/** Problems in the map text; `exists(path)` tells whether a file exists, `isOpen(id)` whether a record is open. */
function mapProblems(text, exists, isOpen) {
  const problems = [];
  let rows = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
    const id = (cells[0] ?? '').replace(/\*/g, '').trim();
    if (!ID.test(id)) {
      if (ID_LIKE.test(id)) problems.push(`${id}: a risk id is ASI, LLM or MCP and its number, as in ASI01`);
      continue;
    }
    rows++;
    const evidence = cells[cells.length - 1] ?? '';
    const tests = [...evidence.matchAll(/`([^`\s:]+\.(?:ts|mjs|js))(?::\d+)?`/g)].map((m) => m[1]);
    // A record of another repository (nerv:F-123) is not one of this repository's gaps.
    const gaps = [...evidence.matchAll(/(?<![\w:-])([FB]-\d+)\b/g)].map((m) => m[1]);
    if (!tests.length && !gaps.length) problems.push(`${id}: no cited test and no gap record`);
    for (const t of tests) if (!exists(t)) problems.push(`${id}: cited test file ${t} does not exist`);
    for (const g of gaps) if (!isOpen(g)) problems.push(`${id}: gap record ${g} is closed or missing`);
  }
  if (!rows) problems.push('no risk rows (| ASI01 | … | evidence |): the map checks nothing');
  return problems;
}

function main() {
  if (!existsSync(MAP)) {
    console.log(`No threat map at ${MAP} yet (F-024-T02): nothing to check.`);
    return 0;
  }
  const tasks = existsSync('docs/work/tasks')
    ? readdirSync('docs/work/tasks')
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(readFileSync(`docs/work/tasks/${f}`, 'utf8')))
    : [];
  const isOpen = (id) => {
    if (!existsSync(`docs/work/records/${id}.json`)) return false;
    const steps = tasks.filter((t) => t.parent === id);
    return !steps.length || steps.some((t) => t.status !== 'closed');
  };
  const problems = mapProblems(readFileSync(MAP, 'utf8'), existsSync, isOpen);
  if (problems.length) {
    console.error(`Threat map (${MAP}):\n- ${problems.join('\n- ')}`);
    return 1;
  }
  console.log('Threat map: every row cites an existing test or an open gap record.');
  return 0;
}

const direct = (() => {
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1] ?? '');
  } catch {
    return false;
  }
})();
if (direct) process.exitCode = main();
