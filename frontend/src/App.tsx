import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import OptionA from './pages/OptionA';
import OptionB from './pages/OptionB';
import OptionC from './pages/OptionC';

const navItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/option-a', label: 'A · Fundamentals forecasting' },
  { to: '/option-b', label: 'B · Trading signals' },
  { to: '/option-c', label: 'C · Data platform' },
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
          <Route path="/option-a" element={<OptionA />} />
          <Route path="/option-b" element={<OptionB />} />
          <Route path="/option-c" element={<OptionC />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
