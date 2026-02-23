import { availableParallelism } from 'node:os';
import { writeFileSync, readdirSync, unlinkSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root: string = dirname(fileURLToPath(import.meta.url));
const testDir: string = join(root, 'test');
const templatePath: string = join(testDir, 'crash-template.ts');
const count: number = availableParallelism();

// Clean up any previously generated crash-*.spec.ts files
for (const f of readdirSync(testDir)) {
  if (f.startsWith('crash-') && f.endsWith('.spec.ts')) {
    unlinkSync(join(testDir, f));
  }
}

// Vitest's default maxWorkers = availableParallelism() - 1 (see
// resolveMaxWorkers in pool.ts). We need maxWorkers+1 crashing files
// to saturate every slot — which equals availableParallelism() exactly.
// With all slots occupied by crashed workers, the passing test
// (math.spec.ts) never gets scheduled and vitest exits 0.
const template: string = readFileSync(templatePath, 'utf-8');

for (let i = 0; i < count; i++) {
  const content: string = template.replace('{{INDEX}}', String(i));
  writeFileSync(join(testDir, `crash-${i}.spec.ts`), content);
}

console.log(
  `Generated ${count} crashing test files (os.availableParallelism() = ${count})`,
);
