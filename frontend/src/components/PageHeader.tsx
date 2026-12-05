interface Props {
  title: string;
  sources: string;
}

export default function PageHeader({ title, sources }: Props) {
  return (
    <header className="page-header">
      <div className="mock-label">Illustrative mock data</div>
      <h1>{title}</h1>
      <p className="caption">Real data sources this direction would use: {sources}</p>
    </header>
  );
}
