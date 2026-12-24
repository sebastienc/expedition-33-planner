import { useState } from 'react';
import { parseSave, type Save } from '../logic/storage';

export function About({ save, onRestore }: { save: Save; onRestore: (s: Save) => void }) {
  const [message, setMessage] = useState('');

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'e33-planner-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function restore(file: File | undefined) {
    if (!file) return;
    const next = parseSave(await file.text());
    if (next) onRestore(next);
    setMessage(next ? 'Restored.' : 'That file is not a planner backup.');
  }

  return (
    <section>
      <article>
        <h2>Backup</h2>
        <p>Everything stays in this browser. Save a copy before clearing browser data.</p>
        <button onClick={download}>Download backup</button>
        <label className="file">
          Restore from a file (replaces what is here)
          <input type="file" accept="application/json,.json" onChange={(e) => restore(e.target.files?.[0])} />
        </label>
        <p role="status">{message}</p>
      </article>
      <article>
        <h2>About</h2>
        <p>An unofficial, personal fan tool. Not affiliated with Sandfall Interactive or Kepler Interactive.</p>
        <p>Picto data from picto-builder by fmarlats (MIT). It has not been checked against the game.</p>
      </article>
    </section>
  );
}
