import { NavLink } from 'react-router-dom';

interface NavItem {
  to: string;
  label: string;
  labelEn: string;
  icon: string;
}

/**
 * Bottom navigation — prototype design system: **Home · Markets · Schemes · My Farm**.
 * Large 48px+ targets, visible labels, active state. Weather is on Home + contextual;
 * Calendar/Diary are reached under My Farm; voice is the hero.
 */
const ITEMS: NavItem[] = [
  { to: '/', label: 'होम', labelEn: 'Home', icon: '🏠' },
  { to: '/mandi', label: 'मंडी', labelEn: 'Markets', icon: '🏪' },
  { to: '/schemes', label: 'योजनाएँ', labelEn: 'Schemes', icon: '🏛️' },
  { to: '/farm', label: 'मेरा खेत', labelEn: 'My Farm', icon: '🌾' },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="मुख्य नेविगेशन">
      {ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
        >
          <span className="nav-icon" aria-hidden="true">
            {item.icon}
          </span>
          <span className="nav-label">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
