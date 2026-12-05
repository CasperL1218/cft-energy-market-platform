import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string;
  detail?: ReactNode;
}

export default function Stat({ label, value, detail }: Props) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {detail && <div className="stat-detail">{detail}</div>}
    </div>
  );
}
