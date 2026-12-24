import { CHARACTERS, GOALS, type Inventory, type Member } from './types';

export interface Save {
  version: 1;
  inventory: Inventory;
  party: Member[];
  favourLearning: boolean;
}

export const STORAGE_KEY = 'e33-planner.v1';

export const emptySave = (): Save => ({
  version: 1,
  inventory: {},
  party: [
    { name: 'Gustave', points: 5, goal: 'balanced' },
    { name: 'Lune', points: 5, goal: 'balanced' },
  ],
  favourLearning: true,
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : min;

/** Read a saved file or stored value. Returns undefined if it is not a save. */
export function parseSave(text: string): Save | undefined {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isObject(raw) || raw.version !== 1 || !isObject(raw.inventory) || !Array.isArray(raw.party)) return undefined;

  const inventory: Inventory = {};
  for (const [id, v] of Object.entries(raw.inventory)) {
    if (!isObject(v)) continue;
    const learned = v.learned === true;
    inventory[id] = { found: learned || v.found === true, learned, level: whole(v.level, 1, 33) };
  }
  const party: Member[] = [];
  for (const m of raw.party) {
    if (!isObject(m)) continue;
    const name = CHARACTERS.find((c) => c === m.name);
    if (!name || party.some((p) => p.name === name)) continue;
    const goal = typeof m.goal === 'string' && m.goal in GOALS ? (m.goal as Member['goal']) : 'balanced';
    party.push({ name, goal, points: whole(m.points, 0, 999) });
  }
  return { version: 1, inventory, party, favourLearning: raw.favourLearning !== false };
}

export function load(): Save {
  const text = localStorage.getItem(STORAGE_KEY);
  return (text && parseSave(text)) || emptySave();
}

export function store(save: Save): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
}
