import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcDir = path.join(root, 'assets', 'sculta');
const outDir = path.join(root, 'public', 'models');
const previewDir = path.join(srcDir, 'previews');

mkdirSync(outDir, { recursive: true });
mkdirSync(previewDir, { recursive: true });

const models = [
  'solar-panel',
  'solar-pump',
  'submersible-pump',
  'water-heater',
  'street-light',
  'rooftop-system'
];

const shouldRender = process.argv.includes('--render');

for (const name of models) {
  const input = path.join(srcDir, `${name}.sculta`);
  const glb = path.join(outDir, `${name}.glb`);
  const png = path.join(previewDir, `${name}.png`);

  console.log(`\n▶ Building ${name}...`);
  const args = ['-y', 'sculta-3d', 'eval', '--scene', '--out', glb];
  if (shouldRender) {
    args.push('--render', png, '--view', 'quad', '--size', '768');
  }
  args.push(input);

  execFileSync('npx', args, { stdio: 'inherit' });
}

console.log('\n✅ All GLB models built into public/models/');
