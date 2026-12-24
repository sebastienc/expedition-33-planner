import { useEffect, useState } from 'react';
import data from '../data/pictos.json';
import { load, store, type Save } from '../logic/storage';
import type { Picto } from '../logic/types';
import { About } from './About';
import { Builds } from './Builds';
import { Pictos } from './Pictos';

const PICTOS = data as unknown as Picto[];
type Tab = 'pictos' | 'builds' | 'more';

export function App() {
  const [save, setSave] = useState<Save>(load);
  const [tab, setTab] = useState<Tab>('pictos');
  useEffect(() => store(save), [save]);

  return (
    <>
      <main>
        {tab === 'pictos' && (
          <Pictos pictos={PICTOS} inventory={save.inventory}
            onChange={(id, owned) => setSave((s) => ({ ...s, inventory: { ...s.inventory, [id]: owned } }))} />
        )}
        {tab === 'builds' && (
          <Builds pictos={PICTOS} inventory={save.inventory} party={save.party} favourLearning={save.favourLearning}
            onParty={(party) => setSave((s) => ({ ...s, party }))}
            onFavourLearning={(favourLearning) => setSave((s) => ({ ...s, favourLearning }))} />
        )}
        {tab === 'more' && <About save={save} onRestore={setSave} />}
      </main>
      <nav aria-label="Sections">
        {([['pictos', 'Pictos'], ['builds', 'Builds'], ['more', 'More']] as const).map(([key, label]) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined}
            onClick={() => { setTab(key); window.scrollTo?.(0, 0); }}>
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}
