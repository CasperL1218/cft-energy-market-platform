import { Link } from 'react-router-dom';

const options = [
  {
    to: '/option-a',
    title: 'Option A · Fundamentals forecasting',
    text: 'Forecast weekly US crude inventories from supply and demand drivers, and compare against a seasonal baseline.',
  },
  {
    to: '/option-b',
    title: 'Option B · Trading signals',
    text: 'Turn fundamentals and market data into candidate signals and test them against oil prices and energy equities.',
  },
  {
    to: '/option-c',
    title: 'Option C · Data platform / dashboard',
    text: 'Collect and refresh core energy market data, and present curves, spreads, positioning and alerts in one place.',
  },
];

export default function Home() {
  return (
    <div>
      <header className="page-header">
        <div className="mock-label">Illustrative mock data</div>
        <h1>Candidate project directions</h1>
        <p className="caption">
          A static mock-up of what each direction could look like. Scope is still being decided; every number and chart
          in this app is synthetic.
        </p>
      </header>
      <div className="option-list">
        {options.map((o) => (
          <Link key={o.to} to={o.to} className="option-card">
            <h2>{o.title}</h2>
            <p>{o.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
