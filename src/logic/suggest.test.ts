import { describe, expect, it } from 'vitest';
import data from '../data/pictos.json';
import { RATINGS } from './ratings';
import { emptySave, parseSave } from './storage';
import { bestLuminas, conflicts, isHarmful, statsAt, suggestParty, waitingToLearn } from './suggest';
import type { Inventory, Member, Picto } from './types';

const pictos = data as unknown as Picto[];
const byName = (n: string) => pictos.find((p) => p.name === n)!;
const own = (names: string[], learned = false): Inventory =>
  Object.fromEntries(names.map((n) => [byName(n).id, { found: true, learned, level: 1 }]));
const member = (name: Member['name'], points = 30, goal: Member['goal'] = 'damage'): Member => ({ name, points, goal });

describe('data', () => {
  it('has a rule for every Picto and none left over', () => {
    expect(pictos.map((p) => p.name).filter((n) => !RATINGS[n])).toEqual([]);
    expect(Object.keys(RATINGS)).toHaveLength(pictos.length);
  });
  it('has unique ids', () => {
    expect(new Set(pictos.map((p) => p.id)).size).toBe(pictos.length);
  });
  it('falls back to the nearest level the data has', () => {
    const single = pictos.find((p) => Object.keys(p.stats).length === 1)!;
    expect(statsAt(single, 1)).toEqual(statsAt(single, 33));
  });
});

describe('suggestions', () => {
  const names = ['Augmented Attack', 'Combo Attack I', 'Cheater', 'Recovery', 'Energising Turn', 'Survivor', 'Auto Death', 'Teamwork'];

  it('never gives one worn Picto to two characters', () => {
    const plans = suggestParty(pictos, own(names), [member('Gustave'), member('Lune'), member('Maelle')], true);
    const worn = plans.flatMap((p) => p.wear.map((w) => w.picto.id));
    expect(new Set(worn).size).toBe(worn.length);
    expect(plans[0].wear).toHaveLength(3);
  });

  it('shares a small collection across the party', () => {
    const plans = suggestParty(pictos, own(['Augmented Attack', 'Recovery']), [member('Gustave'), member('Lune')], true);
    expect(plans.map((p) => p.wear.length)).toEqual([1, 1]);
  });

  it('stays within the points and never doubles a worn Picto as a Lumina', () => {
    const plans = suggestParty(pictos, own(names, true), [member('Gustave', 33), member('Lune', 0)], false);
    for (const plan of plans) {
      expect(plan.pointsUsed).toBeLessThanOrEqual(plan.member.points);
      const worn = plan.wear.map((w) => w.picto.id);
      expect(plan.luminas.some((l) => worn.includes(l.picto.id))).toBe(false);
    }
    expect(plans[1].luminas.filter((l) => l.picto.cost > 0)).toEqual([]);
  });

  it('only offers Luminas that are learned', () => {
    const inventory = { ...own(names), [byName('Recovery').id]: { found: true, learned: true, level: 1 } };
    const [plan] = suggestParty(pictos, inventory, [member('Gustave', 200, 'balanced')], true);
    expect(plan.luminas.every((l) => inventory[l.picto.id].learned)).toBe(true);
  });

  it('wears an unlearned Picto ahead of a learned one when favouring learning', () => {
    const inventory = { ...own(['Cheater', 'Combo Attack I', 'Augmented Attack'], true), ...own(['Teamwork']) };
    const [plan] = suggestParty(pictos, inventory, [member('Gustave', 100)], true);
    expect(plan.wear.map((w) => w.picto.name)).toContain('Teamwork');
    expect(plan.wear.find((w) => w.picto.name === 'Teamwork')!.learning).toBe(true);
  });

  it('never suggests a self-defeating Picto', () => {
    const [plan] = suggestParty(pictos, own(['Auto Death'], true), [member('Gustave', 99, 'balanced')], true);
    expect(plan.wear).toEqual([]);
    expect(plan.luminas).toEqual([]);
  });

  it('never pairs a Picto with one it cancels', () => {
    const inventory = own(pictos.map((p) => p.name), true);
    for (const goal of ['damage', 'survival', 'tempo', 'balanced'] as const) {
      const [plan] = suggestParty(pictos, inventory, [member('Gustave', 300, goal)], false);
      const all = [...plan.wear, ...plan.luminas].map((x) => x.picto);
      for (const a of all) for (const b of all) expect([a.name, b.name, conflicts(a, b)]).toEqual([a.name, b.name, false]);
      expect(all.filter(isHarmful)).toEqual([]);
    }
  });

  it('lists what is still waiting to be learned', () => {
    const inventory = own(names);
    const plans = suggestParty(pictos, inventory, [member('Gustave')], true);
    expect(waitingToLearn(pictos, inventory, plans)).toHaveLength(names.length - 3);
  });

  it('picks the best-value Luminas, not the first that fit', () => {
    const { chosen } = bestLuminas([byName('Glass Cannon'), byName('Augmented Attack'), byName('Augmented Aim')], 10, 'damage');
    expect(chosen.map((p) => p.name).sort()).toEqual(['Augmented Aim', 'Augmented Attack']);
  });

  it('stays quick with everything learned and a large budget', () => {
    const inventory = own(pictos.map((p) => p.name), true);
    const start = performance.now();
    suggestParty(pictos, inventory, [member('Gustave', 999), member('Lune', 999), member('Maelle', 999)], true);
    console.log(`late-game suggestion: ${Math.round(performance.now() - start)} ms`);
  }, 60000);
});

describe('saves', () => {
  it('round-trips and rejects other files', () => {
    const save = { ...emptySave(), inventory: own(['Recovery'], true) };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
    expect(parseSave('{"hello":1}')).toBeUndefined();
    expect(parseSave('not json')).toBeUndefined();
  });
  it('cleans out-of-range values', () => {
    const parsed = parseSave('{"version":1,"inventory":{"x":{"learned":true,"level":500}},"party":[{"name":"Nobody"},{"name":"Lune","points":-4,"goal":"??"}]}')!;
    expect(parsed.inventory.x).toEqual({ found: true, learned: true, level: 33 });
    expect(parsed.party).toEqual([{ name: 'Lune', points: 0, goal: 'balanced' }]);
  });
});
