import { it } from 'vitest';
import data from '../data/pictos.json';
import { suggestParty } from './suggest';
import type { Picto } from './types';
const pictos = data as unknown as Picto[];
it('sample', () => {
  const id = (n: string) => pictos.find((p) => p.name === n)!.id;
  const early = ['Critical Burn','Recovery','Dodger','Augmented Attack','Energising Start I','Cleansing Tint','Augmented Counter I','Burn Affinity'];
  const inv = Object.fromEntries(early.map((n, i) => [id(n), { found: true, learned: i % 2 === 0, level: 2 }]));
  const all = Object.fromEntries(pictos.map((p) => [p.id, { found: true, learned: true, level: 33 }]));
  for (const [label, inventory, points] of [['early', inv, 12], ['late', all, 200]] as const)
    for (const goal of ['damage', 'survival', 'tempo', 'balanced'] as const) {
      const start = performance.now();
      const [a] = suggestParty(pictos, inventory, [{ name: 'Gustave', points, goal }], true);
      process.stdout.write(`${label} ${goal} ${Math.round(performance.now() - start)}ms: wear ${a.wear.map((w) => w.picto.name).join(', ')} | lum(${a.pointsUsed}) ${a.luminas.map((w) => w.picto.name).join(', ')}\n`);
    }
}, 120000);
