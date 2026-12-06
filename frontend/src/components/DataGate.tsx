import type { ReactNode } from 'react';
import type { LoadState } from '../data/loadCsv';

interface Props {
  states: LoadState<unknown>[];
  /** Rendered only once every file has loaded, so children can assume data is present. */
  children: () => ReactNode;
}

/** Shows a loading line, or a visible error naming each file that failed, instead of a blank chart. */
export default function DataGate({ states, children }: Props) {
  const failed = states.filter((s) => s.error);
  if (failed.length) {
    return (
      <div className="data-error" role="alert">
        <strong>Could not load data</strong>
        <ul>
          {failed.map((s) => (
            <li key={s.file}>{s.error}</li>
          ))}
        </ul>
        <p>
          Generate placeholder files with <code>npm run dummy-data</code> in <code>frontend/</code>, or run the pipeline to
          write <code>frontend/public/data/</code>.
        </p>
      </div>
    );
  }
  if (states.some((s) => s.loading)) return <p className="loading">Loading…</p>;
  return <>{children()}</>;
}
