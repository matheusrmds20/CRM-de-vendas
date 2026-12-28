import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Building2, LayoutDashboard, Settings, Users } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { cn } from '../ui/cn';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Contagem opcional exibida como badge à direita. */
  count?: number;
}

const primaryNavigation: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/empresas', label: 'Empresas', icon: Building2 },
  { to: '/leads', label: 'Leads', icon: Users },
];

const secondaryNavigation: NavItem[] = [
  { to: '/config', label: 'Configurações', icon: Settings },
];

const NavRow: React.FC<NavItem> = ({ to, label, icon: Icon, count }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      cn(
        'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors',
        isActive
          ? 'bg-sage-fill font-semibold text-sage-deep'
          : 'text-ink-2 hover:bg-surface-hover hover:text-ink',
      )
    }
  >
    {({ isActive }) => (
      <>
        <Icon
          className={cn('size-[17px] shrink-0', isActive ? 'text-sage-deep' : 'text-ink-3')}
          aria-hidden
        />
        <span className="truncate">{label}</span>
        {typeof count === 'number' ? (
          <span
            className={cn(
              'tabular ml-auto rounded px-1.5 text-[12px] leading-4 font-medium',
              isActive ? 'bg-surface/70 text-sage-deep' : 'bg-surface-muted text-ink-3',
            )}
          >
            {count}
          </span>
        ) : null}
      </>
    )}
  </NavLink>
);

export interface SidebarProps {
  /** Totais opcionais por rota (ex.: { '/leads': 142 }). */
  counts?: Record<string, number>;
}

export const Sidebar: React.FC<SidebarProps> = ({ counts }) => (
  <aside
    className="flex w-sidebar shrink-0 select-none flex-col justify-between border-r border-line bg-surface-sunken px-3 py-4"
    aria-label="Navegação principal"
  >
    <div>
      <Link
        to="/dashboard"
        className="mb-5 flex items-center rounded-md px-2 py-0.5 focus-visible:outline-2"
      >
        <BrandMark />
      </Link>

      <nav className="flex flex-col gap-0.5">
        {primaryNavigation.map((item) => (
          <NavRow key={item.to} {...item} count={counts?.[item.to]} />
        ))}
      </nav>

      <div className="my-3 h-px bg-line" role="presentation" />

      <nav className="flex flex-col gap-0.5" aria-label="Conta">
        {secondaryNavigation.map((item) => (
          <NavRow key={item.to} {...item} count={counts?.[item.to]} />
        ))}
      </nav>
    </div>

    <div className="border-t border-line px-2.5 pt-3 text-[13px] text-ink-3">
      © 2026 Clientel CRM
    </div>
  </aside>
);

