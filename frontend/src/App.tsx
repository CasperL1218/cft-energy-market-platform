import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Backtest from './pages/Backtest';
import Explore from './pages/Explore';
import Features from './pages/Features';
import Home from './pages/Home';
import Model from './pages/Model';
import Stocks from './pages/Stocks';

const navItems = [
  { to: '/', label: 'Overview', end: true },
  { to: '/stocks', label: 'Stocks' },
  { to: '/features', label: 'Features' },
  { to: '/model', label: 'Model' },
  { to: '/backtest', label: 'Backtest' },
  { to: '/explore', label: 'Explore' },
];

export default function App() {
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">CFT Oil Market Project</div>
        <nav>
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="nav-link">
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/stocks" element={<Stocks />} />
          <Route path="/features" element={<Features />} />
          <Route path="/model" element={<Model />} />
          <Route path="/backtest" element={<Backtest />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
