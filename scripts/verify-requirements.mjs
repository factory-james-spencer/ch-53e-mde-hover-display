// Execute the engineer-owned assertions without TODO suppression, without editing the originals.
import { mkdtempSync, cpSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const dir = mkdtempSync(join(tmpdir(), 'hover-verification-'));
try {
  cpSync(new URL('../src', import.meta.url), join(dir, 'src'), { recursive: true });
  cpSync(new URL('../verification', import.meta.url), join(dir, 'verification'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  const files = readdirSync(join(dir, 'verification')).filter(f => f.endsWith('.test.js')).map(f => join(dir, 'verification', f));
  for (const path of files) writeFileSync(path, readFileSync(path, 'utf8').replaceAll(", { todo: 'pending implementation' }", ''));
  // Pass files, not a directory: Node 24 resolves a directory argument as a module.
  const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
} finally { rmSync(dir, { recursive: true, force: true }); }
