import type { ReactNode } from 'react';
import { useMeta } from '../data/loadCsv';

interface Props {
  title: string;
  /** Files this page reads, shown under the title (relative to public/data/). */
  files?: string[];
  children?: ReactNode;
}

export default function PageHeader({ title, files, children }: Props) {
  const meta = useMeta();
  const synthetic = meta.data?.synthetic === true;
  return (
    <header className="page-header">
      <div className="title-row">
        <h1>{title}</h1>
        {synthetic && (
          <span className="badge-synthetic" title={meta.data?.generated_at ? `Generated ${meta.data.generated_at}` : undefined}>
            SYNTHETIC DATA
          </span>
        )}
      </div>
      {children && <div className="caption">{children}</div>}
      {files && files.length > 0 && (
        <p className="files">
          Reads {files.map((f, i) => (
            <span key={f}>
              {i > 0 && ', '}
              <code>data/{f}</code>
            </span>
          ))}
        </p>
      )}
    </header>
  );
}
