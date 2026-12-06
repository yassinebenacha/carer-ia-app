import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogIn, LogOut, Menu, User, UserPlus, X } from 'lucide-react';
import logo from '../assets/logo3.png';

const navigationItems = [
  { to: '/resume', label: 'Résumé' },
  { to: '/qcm', label: 'QCM' },
  { to: '/web-agent', label: 'Recherche' },
];

const Navbar = ({ user, authLoading, onSignOut, onOpenAuth }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  const renderNavigation = (mobile = false) => navigationItems.map(({ to, label }) => {
    const active = location.pathname === to;
    return (
      <Link
        key={to}
        to={to}
        onClick={() => setMenuOpen(false)}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
          active
            ? 'bg-teal-50 text-teal-800'
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
        } ${mobile ? 'w-full' : ''}`}
      >
        {label}
      </Link>
    );
  });

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="PrepGenius, accueil">
          <img src={logo} alt="" className="h-8 w-8 object-contain sm:h-9 sm:w-9" />
          <span className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">Prep<span className="text-teal-700">Genius</span></span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          {renderNavigation()}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {authLoading ? (
            <span className="text-sm text-slate-500" aria-live="polite">Chargement du compte…</span>
          ) : user ? (
            <>
              <span className="hidden max-w-44 items-center gap-2 truncate text-sm text-slate-600 lg:flex" title={user.displayName || user.email}>
                <User size={16} aria-hidden="true" />
                {user.displayName || user.email}
              </span>
              <button type="button" onClick={onSignOut} className="pg-button-secondary text-sm">
                <LogOut size={16} aria-hidden="true" />
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => onOpenAuth('signin')} className="pg-button-secondary text-sm">
                <LogIn size={16} aria-hidden="true" />
                Connexion
              </button>
              <button type="button" onClick={() => onOpenAuth('signup')} className="pg-button-primary text-sm">
                <UserPlus size={16} aria-hidden="true" />
                Créer un compte
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen(open => !open)}
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {menuOpen && (
        <div id="mobile-navigation" className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden">
          <nav aria-label="Navigation mobile" className="grid gap-1">
            {renderNavigation(true)}
          </nav>
          <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3">
            {authLoading ? (
              <span className="px-3 py-2 text-sm text-slate-500" aria-live="polite">Chargement du compte…</span>
            ) : user ? (
              <>
                <span className="truncate px-3 py-2 text-sm text-slate-600">{user.displayName || user.email}</span>
                <button type="button" onClick={() => { setMenuOpen(false); onSignOut(); }} className="pg-button-secondary w-full">
                  <LogOut size={16} aria-hidden="true" />
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { setMenuOpen(false); onOpenAuth('signin'); }} className="pg-button-secondary w-full">
                  <LogIn size={16} aria-hidden="true" />
                  Connexion
                </button>
                <button type="button" onClick={() => { setMenuOpen(false); onOpenAuth('signup'); }} className="pg-button-primary w-full">
                  <UserPlus size={16} aria-hidden="true" />
                  Créer un compte
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
