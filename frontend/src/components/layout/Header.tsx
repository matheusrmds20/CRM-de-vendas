import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/useAuth';

function getInitials(username?: string): string {
  if (!username) return 'U';
  const parts = username.split(/[.\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return username.slice(0, 2).toUpperCase();
}

function getDisplayName(username?: string): string {
  if (!username) return 'Usuário';
  return username
    .split(/[.\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = getDisplayName(user?.username);

  return (
    <header className="flex h-topbar shrink-0 items-center justify-between border-b border-line bg-surface px-5">
      <p className="truncate text-[15px] font-semibold text-ink">Boas-vindas, {displayName}</p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={logout}
          title="Sair do sistema"
          aria-label="Sair do sistema"
          className="flex size-9 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink"
        >
          <LogOut className="size-[18px]" aria-hidden />
        </button>

        <button
          type="button"
          onClick={() => navigate('/config')}
          title="Abrir configurações"
          aria-label="Abrir configurações"
          className="grid size-9 place-items-center rounded-md bg-sage text-[13px] font-semibold text-white transition-colors hover:bg-sage-deep"
        >
          {getInitials(user?.username)}
        </button>
      </div>
    </header>
  );
};

