// Preloaded into every test file's process (`node --test --import`): the file gets one
// temporary folder of its own, and it is removed when the process ends, also when a test
// fails. Every `mkdtemp(join(tmpdir(), …))` in a test lands inside it, so no file needs
// its own cleanup. `os.tmpdir()` reads TMPDIR on each call.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'grover-test-'));
process.env.TMPDIR = root;
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
