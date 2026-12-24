import { RATINGS } from './ratings';
import type { Goal, Inventory, Member, Picto, Stats } from './types';

export interface Pick {
  picto: Picto;
  why: string;
  /** Worn Picto whose Lumina is not learned yet */
  learning: boolean;
}

export interface Plan {
  member: Member;
  /** Up to 3 Pictos to wear (each Picto can be worn by one character only) */
  wear: Pick[];
  /** Learned Luminas to switch on with points */
  luminas: Pick[];
  pointsUsed: number;
  /** Stats added by the worn Pictos at their levels */
  stats: Stats;
}

const SHORTLIST = 30;
/** Extra value for wearing a Picto whose Lumina you still have to learn. */
export const LEARN_BONUS = 25;
export const MAX_POINTS = 999;

/** Pairs that waste each other: a Picto that blocks something, and Pictos that rely on it. */
const CONFLICTS: { blocks: (p: Picto) => boolean; needs: (p: Picto) => boolean }[] = [
  {
    blocks: (p) => /be Healed/i.test(p.effect),
    needs: (p) => !/be Healed/i.test(p.effect) && /\bHeals?\b|Healing Tint|Recovers?\b.*Health|Regen/.test(p.effect),
  },
  {
    blocks: (p) => /can.t (Parry or )?Dodge/i.test(p.effect),
    needs: (p) => !/can.t (Parry or )?Dodge/i.test(p.effect) && /Dodge/.test(p.effect),
  },
  {
    blocks: (p) => /can.t Parry/i.test(p.effect),
    needs: (p) => !/can.t Parry/i.test(p.effect) && /Parry|Counter/.test(p.effect),
  },
  {
    blocks: (p) => /No longer gain AP on Parry/i.test(p.effect),
    needs: (p) => p.name === 'Energising Parry' || p.name === 'Perilous Parry',
  },
  // Two Pictos with the same guaranteed critical: one is enough.
  { blocks: (p) => p.name === 'Critical Stun (2)', needs: (p) => p.name === 'Critical Stun' },
];

// Which rules each Picto blocks or relies on, as bit masks (read very often).
const masks = new WeakMap<Picto, { blocks: number; needs: number }>();
function mask(p: Picto) {
  let m = masks.get(p);
  if (!m) {
    m = { blocks: 0, needs: 0 };
    for (const [i, c] of CONFLICTS.entries()) {
      if (c.blocks(p)) m.blocks |= 1 << i;
      if (c.needs(p)) m.needs |= 1 << i;
    }
    masks.set(p, m);
  }
  return m;
}

export function conflicts(a: Picto, b: Picto): boolean {
  return (mask(a).blocks & mask(b).needs) !== 0 || (mask(b).blocks & mask(a).needs) !== 0;
}

/** Pictos that cripple the wearer are never suggested, whatever their stats. */
export function isHarmful(picto: Picto): boolean {
  const rating = RATINGS[picto.name];
  return !!rating && Math.min(rating[0], rating[1], rating[2]) <= -50;
}

/** How much an effect helps a goal. Zero or less means "leave it out". */
export function effectScore(picto: Picto, goal: Goal): number {
  const rating = RATINGS[picto.name];
  if (!rating) return 0;
  const [d, s, t] = rating;
  if (goal === 'balanced') return (d + s + t) * 0.5;
  const main = goal === 'damage' ? d : goal === 'survival' ? s : t;
  const others = goal === 'damage' ? [s, t] : goal === 'survival' ? [d, t] : [d, s];
  // Side benefits count a little, drawbacks count more.
  return others.reduce((sum, v) => sum + v * (v < 0 ? 0.35 : 0.1), main);
}

/** Stats at the chosen level, or the nearest level the data has at or below it. */
export function statsAt(picto: Picto, level: number): Stats {
  const levels = Object.keys(picto.stats).map(Number).sort((a, b) => a - b);
  if (levels.length === 0) return [0, 0, 0, 0];
  const best = levels.filter((l) => l <= level).pop() ?? levels[0];
  const [h = 0, d = 0, s = 0, c = 0] = picto.stats[String(best)];
  return [h, d, s, c];
}

// Largest value of each stat in the data, to put them on one scale.
const STAT_SCALE: Stats = [7530, 4722, 1452, 114];
const STAT_WEIGHTS: Record<Goal, Stats> = {
  damage: [0, 0, 15, 45],
  survival: [60, 45, 0, 0],
  tempo: [0, 0, 70, 0],
  balanced: [20, 15, 20, 20],
};

export function statScore(picto: Picto, level: number, goal: Goal): number {
  return statsAt(picto, level).reduce((sum, v, i) => sum + (v / STAT_SCALE[i]) * STAT_WEIGHTS[goal][i], 0);
}

type LuminaSet = { chosen: Picto[]; value: number };

/**
 * Best set of Luminas that fits in the points, with nothing that wastes a worn
 * Picto or another Lumina in the set.
 */
export function bestLuminas(candidates: Picto[], points: number, goal: Goal, worn: Picto[] = []): LuminaSet {
  const usable = candidates.filter((p) => !isHarmful(p) && !worn.some((w) => conflicts(w, p)));
  return solve(usable, points, goal);
}

/**
 * When the best set contains a clash, try it twice more: without everything that
 * blocks, and without everything that relies on it. Each branch settles one rule,
 * so there are at most 2^(number of rules) knapsacks.
 */
function solve(candidates: Picto[], points: number, goal: Goal): LuminaSet {
  const best = knapsack(candidates, points, goal);
  const clash = CONFLICTS.find((c) => best.chosen.some(c.blocks) && best.chosen.some(c.needs));
  if (!clash) return best;
  const first = solve(candidates.filter((p) => !clash.blocks(p)), points, goal);
  const second = solve(candidates.filter((p) => !clash.needs(p)), points, goal);
  return first.value >= second.value ? first : second;
}

/** A 0/1 knapsack over effect scores and Lumina costs. */
function knapsack(candidates: Picto[], points: number, goal: Goal): LuminaSet {
  const items = candidates.filter((p) => effectScore(p, goal) > 0);
  const budget = budgetFor(items, points);
  const value = new Float64Array(budget + 1);
  const taken = items.map(() => new Uint8Array(budget + 1));
  items.forEach((item, i) => {
    const score = effectScore(item, goal);
    for (let w = budget; w >= item.cost; w--) {
      const withItem = value[w - item.cost] + score;
      if (withItem > value[w]) {
        value[w] = withItem;
        taken[i][w] = 1;
      }
    }
  });
  const chosen: Picto[] = [];
  for (let i = items.length - 1, w = budget; i >= 0; i--) {
    if (taken[i][w]) {
      chosen.push(items[i]);
      w -= items[i].cost;
    }
  }
  return { chosen, value: value[budget] };
}

/** No use counting points beyond what every candidate together would cost. */
function budgetFor(items: Picto[], points: number): number {
  const total = items.reduce((sum, p) => sum + p.cost, 0);
  return Math.max(0, Math.min(MAX_POINTS, total, Math.floor(points)));
}

/** The knapsack's value alone, ignoring clashes between Luminas: used to compare slots quickly. */
function roughValue(candidates: Picto[], points: number, goal: Goal, worn: Picto[]): number {
  const items = candidates.filter(
    (p) => !worn.includes(p) && effectScore(p, goal) > 0 && !isHarmful(p) && !worn.some((w) => conflicts(w, p)),
  );
  const budget = budgetFor(items, points);
  const value = new Float64Array(budget + 1);
  for (const item of items) {
    const score = effectScore(item, goal);
    for (let w = budget; w >= item.cost; w--) {
      const withItem = value[w - item.cost] + score;
      if (withItem > value[w]) value[w] = withItem;
    }
  }
  return value[budget];
}

function reason(picto: Picto): string {
  return RATINGS[picto.name]?.[3] ?? '';
}

/**
 * Suggest a loadout for each party member. Members take turns picking one Picto
 * at a time, in party order, so a small collection is shared out. Each pick is
 * the Picto that most improves "worn effects + worn stats + best Luminas".
 */
export function suggestParty(
  pictos: Picto[],
  inventory: Inventory,
  party: Member[],
  favourLearning: boolean,
): Plan[] {
  const worn = new Set<string>();
  const found = pictos.filter((p) => inventory[p.id]?.found);
  const learned = pictos.filter((p) => inventory[p.id]?.learned);

  const slotWorth = (p: Picto, goal: Goal) =>
    effectScore(p, goal) +
    statScore(p, inventory[p.id].level, goal) +
    (favourLearning && !inventory[p.id].learned ? LEARN_BONUS : 0);

  function nextPick(slots: Picto[], { goal, points }: Member): Picto | undefined {
    // Weigh only the strongest candidates, plus the dearest learned ones (wearing saves points).
    const free = found.filter((p) => !worn.has(p.id) && !isHarmful(p) && !slots.some((x) => conflicts(x, p)));
    const strongest = [...free].sort((a, b) => slotWorth(b, goal) - slotWorth(a, goal)).slice(0, SHORTLIST);
    const dearest = free
      .filter((p) => inventory[p.id].learned && effectScore(p, goal) > 0)
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 10);

    let best: { picto: Picto; total: number } | undefined;
    for (const p of new Set([...strongest, ...dearest])) {
      const next = [...slots, p];
      const total = next.reduce((sum, x) => sum + slotWorth(x, goal), 0) + roughValue(learned, points, goal, next);
      if (!best || total > best.total) best = { picto: p, total };
    }
    return best && slotWorth(best.picto, goal) > 0 ? best.picto : undefined;
  }

  const allSlots: Picto[][] = party.map(() => []);
  for (let round = 0; round < 3; round++) {
    party.forEach((member, i) => {
      const pick = nextPick(allSlots[i], member);
      if (!pick) return;
      allSlots[i].push(pick);
      worn.add(pick.id);
    });
  }

  return party.map((member, i) => {
    const { goal, points } = member;
    const slots = allSlots[i];
    const { chosen } = bestLuminas(learned.filter((l) => !slots.includes(l)), points, goal, slots);
    const luminas = chosen.sort((a, b) => effectScore(b, goal) - effectScore(a, goal));
    const stats = slots.reduce<Stats>(
      (sum, p) => statsAt(p, inventory[p.id].level).map((v, j) => v + sum[j]) as Stats,
      [0, 0, 0, 0],
    );
    return {
      member,
      wear: slots.map((p) => ({ picto: p, why: reason(p), learning: !inventory[p.id].learned })),
      luminas: luminas.map((p) => ({ picto: p, why: reason(p), learning: false })),
      pointsUsed: luminas.reduce((sum, p) => sum + p.cost, 0),
      stats,
    };
  });
}

/** Found Pictos still to learn that no one is wearing in these plans. */
export function waitingToLearn(pictos: Picto[], inventory: Inventory, plans: Plan[]): Picto[] {
  const worn = new Set(plans.flatMap((p) => p.wear.map((w) => w.picto.id)));
  return pictos.filter((p) => inventory[p.id]?.found && !inventory[p.id].learned && !worn.has(p.id));
}
