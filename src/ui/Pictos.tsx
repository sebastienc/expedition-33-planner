import { useState } from 'react';
import type { Inventory, Owned, Picto } from '../logic/types';

type Filter = 'all' | 'found' | 'learned' | 'missing';
const FILTERS: [Filter, string][] = [['all', 'All'], ['found', 'Found'], ['learned', 'Learned'], ['missing', 'Not found']];
const NONE: Owned = { found: false, learned: false, level: 1 };

/** Not found → found → learned → not found. The level is kept. */
export function nextState(o: Owned = NONE): Owned {
  if (!o.found) return { ...o, found: true, learned: false };
  if (!o.learned) return { ...o, learned: true };
  return { ...o, found: false, learned: false };
}

const fold = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();

export function Pictos({ pictos, inventory, onChange }: {
  pictos: Picto[];
  inventory: Inventory;
  onChange: (id: string, owned: Owned) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const is: Record<Filter, (o: Owned) => boolean> = {
    all: () => true,
    found: (o) => o.found,
    learned: (o) => o.learned,
    missing: (o) => !o.found,
  };
  const q = fold(query.trim());
  const shown = pictos.filter(
    (p) => is[filter](inventory[p.id] ?? NONE) && (!q || fold(p.name).includes(q) || fold(p.effect).includes(q)),
  );

  return (
    <section>
      <div className="sticky">
        <input type="search" aria-label="Search Pictos" placeholder="Search name or effect" value={query}
          onChange={(e) => setQuery(e.target.value)} />
        <div className="chips" role="group" aria-label="Show">
          {FILTERS.map(([key, label]) => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label} {pictos.filter((p) => is[key](inventory[p.id] ?? NONE)).length}
            </button>
          ))}
        </div>
        <p className="hint">Tap once when you find a Picto, again when its Lumina is learned.</p>
      </div>
      <ul className="list">
        {shown.map((p) => {
          const o = inventory[p.id] ?? NONE;
          const state = o.learned ? 'Learned' : o.found ? 'Found' : 'Not found';
          return (
            <li key={p.id} className={o.learned ? 'learned' : o.found ? 'found' : ''}>
              <div className="text">
                <strong>{p.name}</strong> <span className="cost">{p.cost} pts</span>
                <p>{p.effect}</p>
                {o.found && (
                  <label className="level">
                    Level
                    <select aria-label={`${p.name} level`} value={o.level}
                      onChange={(e) => onChange(p.id, { ...o, level: Number(e.target.value) })}>
                      {Array.from({ length: 33 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <button className="state" aria-label={`${p.name}: ${state}. Change`} onClick={() => onChange(p.id, nextState(o))}>
                {state}
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="empty">Nothing matches.</p>}
    </section>
  );
}
