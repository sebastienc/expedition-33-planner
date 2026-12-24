import { useMemo } from 'react';
import { suggestParty, waitingToLearn, type Pick } from '../logic/suggest';
import { CHARACTERS, GOALS, type CharacterName, type Goal, type Inventory, type Member, type Picto } from '../logic/types';

function Picks({ picks }: { picks: Pick[] }) {
  return (
    <ul className="picks">
      {picks.map(({ picto, why, learning }) => (
        <li key={picto.id}>
          <strong>{picto.name}</strong>
          {learning && <span className="badge">learning</span>}
          <p>{picto.effect}</p>
          <p className="why">{why}</p>
        </li>
      ))}
    </ul>
  );
}

export function Builds({ pictos, inventory, party, favourLearning, onParty, onFavourLearning }: {
  pictos: Picto[];
  inventory: Inventory;
  party: Member[];
  favourLearning: boolean;
  onParty: (party: Member[]) => void;
  onFavourLearning: (on: boolean) => void;
}) {
  const plans = useMemo(
    () => suggestParty(pictos, inventory, party, favourLearning),
    [pictos, inventory, party, favourLearning],
  );
  const waiting = useMemo(() => waitingToLearn(pictos, inventory, plans), [pictos, inventory, plans]);
  const update = (name: CharacterName, change: Partial<Member>) =>
    onParty(party.map((m) => (m.name === name ? { ...m, ...change } : m)));
  const absent = CHARACTERS.filter((c) => !party.some((m) => m.name === c));
  const anyFound = pictos.some((p) => inventory[p.id]?.found);

  return (
    <section>
      <label className="toggle">
        <input type="checkbox" checked={favourLearning} onChange={(e) => onFavourLearning(e.target.checked)} />
        Favour Pictos I still have to learn
      </label>
      {!anyFound && <p className="empty">Mark the Pictos you have found, then come back here.</p>}
      {plans.map(({ member, wear, luminas, pointsUsed, stats }, index) => (
        <article key={member.name} aria-label={member.name}>
          <header>
            <h2>{member.name}</h2>
            {index > 0 && (
              <button onClick={() => {
                const next = [...party];
                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                onParty(next);
              }}>Pick earlier</button>
            )}
            <button onClick={() => onParty(party.filter((m) => m.name !== member.name))}>Remove</button>
          </header>
          <div className="controls">
            <label>
              Goal
              <select value={member.goal} onChange={(e) => update(member.name, { goal: e.target.value as Goal })}>
                {Object.entries(GOALS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label>
              Lumina points
              <input type="number" inputMode="numeric" min={0} max={999} value={member.points}
                onChange={(e) => update(member.name, { points: Math.min(999, Math.max(0, Math.floor(Number(e.target.value) || 0))) })} />
            </label>
          </div>
          <h3>Wear</h3>
          {wear.length ? <Picks picks={wear} /> : <p className="empty">No Picto left to wear.</p>}
          {wear.length > 0 && (
            <p className="stats">
              From these Pictos: Health +{stats[0]}, Defense +{stats[1]}, Speed +{stats[2]}, Critical rate +{stats[3]}%
            </p>
          )}
          <h3>Luminas <span className="cost">{pointsUsed} of {member.points} points</span></h3>
          {luminas.length ? <Picks picks={luminas} /> : <p className="empty">None yet. They appear once learned and affordable.</p>}
        </article>
      ))}
      {absent.length > 0 && (
        <div className="chips" role="group" aria-label="Add a character">
          {absent.map((name) => (
            <button key={name} onClick={() => onParty([...party, { name, points: 5, goal: 'balanced' }])}>+ {name}</button>
          ))}
        </div>
      )}
      {waiting.length > 0 && (
        <article aria-label="Still to learn">
          <h2>Still to learn</h2>
          <p>Found but not worn above: {waiting.map((p) => p.name).join(', ')}.</p>
        </article>
      )}
      <p className="hint">
        Suggestions are rules of thumb, not a damage calculation. The list order decides who gets first pick of a Picto.
      </p>
    </section>
  );
}
