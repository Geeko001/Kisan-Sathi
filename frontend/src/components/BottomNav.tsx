import type { ComponentType, SVGProps } from 'react';
import { Home, Landmark, Store, Wheat } from 'lucide-react';
import { NavLink } from 'react-router-dom';

import { useT } from '../i18n/Language';
import type { StringKey } from '../i18n/strings';

interface NavItem {
  to: string;
  key: StringKey;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/**
 * Bottom navigation — prototype design system: **Home · Markets · Schemes · My Farm**.
 * Large 48px+ targets, visible bilingual label (active language), active state. Vector (Lucide) icons.
 */
const ITEMS: NavItem[] = [
  { to: '/', key: 'nav.home', Icon: Home },
  { to: '/mandi', key: 'nav.markets', Icon: Store },
  { to: '/schemes', key: 'nav.schemes', Icon: Landmark },
  { to: '/farm', key: 'nav.farm', Icon: Wheat },
];

export function BottomNav() {
  const t = useT();
  return (
    <nav className="bottom-nav" aria-label={t('nav.aria')}>
      {ITEMS.map(({ to, key, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
        >
          <span className="nav-icon">
            <Icon aria-hidden="true" />
          </span>
          <span className="nav-label">{t(key)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
