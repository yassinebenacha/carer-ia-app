import React, { useState, useEffect, useRef } from 'react';
import { HashLink as Link } from 'react-router-hash-link';
import { motion } from 'framer-motion';

import { UserPlus, LogIn, Eye, EyeOff, FileText, Brain, Search, ArrowRight } from 'lucide-react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../components/firebase';


export const AuthModal = ({ isOpen, onClose, mode, onSwitchMode }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);

  // Validation email
  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Validation mot de passe
  const isValidPassword = (password) => {
    return password.length >= 6;
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    setError('');

    // Validations
    if (!email || !password) {
      setError('Veuillez remplir tous les champs requis');
      return;
    }

    if (!isValidEmail(email)) {
      setError('Veuillez entrer une adresse email valide');
      return;
    }

    if (!isValidPassword(password)) {
      setError('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('Veuillez entrer votre nom d\'affichage');
        return;
      }
      if (!confirmPassword) {
        setError('Veuillez confirmer votre mot de passe');
        return;
      }
      if (password !== confirmPassword) {
        setError('Les mots de passe ne correspondent pas');
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'signup') {
        // Créer un nouveau compte
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        // Mettre à jour le profil avec le nom d'affichage
        await updateProfile(userCredential.user, {
          displayName: displayName
        });
      } else {
        // Se connecter
        await signInWithEmailAndPassword(auth, email, password);
      }
      
      // Réinitialiser le formulaire
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setDisplayName('');
      setError('');
      onClose();
    } catch (err) {
      // Gestion des erreurs Firebase
      switch (err.code) {
        case 'auth/email-already-in-use':
          setError('Cette adresse email est déjà utilisée');
          break;
        case 'auth/weak-password':
          setError('Le mot de passe est trop faible');
          break;
        case 'auth/user-not-found':
          setError('Aucun compte trouvé avec cette adresse email');
          break;
        case 'auth/wrong-password':
          setError('Mot de passe incorrect');
          break;
        case 'auth/invalid-email':
          setError('Adresse email invalide');
          break;
        case 'auth/network-request-failed':
          setError('Erreur de réseau. Vérifiez votre connexion internet');
          break;
        case 'auth/too-many-requests':
          setError('Trop de tentatives. Veuillez réessayer plus tard');
          break;
        case 'auth/invalid-credential':
          setError('Identifiants invalides. Vérifiez votre email et mot de passe');
          break;
        default:
          setError('Une erreur inattendue s\'est produite : ' + err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Fermer la modal en cliquant à l'extérieur
  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Réinitialiser les champs quand on change de mode
  const handleSwitchMode = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setDisplayName('');
    setError('');
    onSwitchMode();
  };

  useEffect(() => {
    if (!isOpen) {
      previousFocusRef.current?.focus?.();
      return undefined;
    }

    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusableElements = () => Array.from(
      dialogRef.current?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || []
    ).filter(element => element.getAttribute('aria-hidden') !== 'true');

    focusableElements()[0]?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'Tab') {
        const elements = focusableElements();
        if (elements.length === 0) return;
        const firstElement = elements[0];
        const lastElement = elements[elements.length - 1];

        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={handleBackdropClick}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ duration: 0.2 }}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative max-h-[calc(100vh-32px)] w-full max-w-md overflow-y-auto rounded-modal bg-white p-6 shadow-floating sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-teal-100 rounded-full mb-4">
            {mode === 'signin' ? (
              <LogIn className="w-8 h-8 text-teal-600" />
            ) : (
              <UserPlus className="w-8 h-8 text-teal-600" />
            )}
          </div>
          <h2 id="auth-modal-title" className="text-2xl font-bold text-slate-950">
            {mode === 'signin' ? 'Se connecter' : 'Créer un compte'}
          </h2>
          <p className="text-gray-600 mt-2">
            {mode === 'signin'
              ? 'Connectez-vous à votre compte PrepGenius'
              : 'Rejoignez PrepGenius et boostez votre carrière'}
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-display-name" className="mb-1 block text-sm font-medium text-slate-800">
                Nom d'affichage <span aria-hidden="true" className="text-red-700">*</span><span className="sr-only">Requis</span>
              </label>
              <input
                id="auth-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="pg-field w-full px-3 py-2 transition-colors focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                placeholder="Votre nom"
                autoComplete="name"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-sm font-medium text-slate-800">
              Adresse email <span aria-hidden="true" className="text-red-700">*</span><span className="sr-only">Requis</span>
            </label>
            <div className="relative">
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`pg-field w-full px-3 py-2 pr-10 transition-colors focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 ${
                  error && error.includes('email')
                    ? 'border-red-500 focus:ring-red-200'
                    : 'border-slate-300'
                }`}
                placeholder="votre@email.com"
                autoComplete="email"
              />
              {email && isValidEmail(email) && (
                <div className="absolute right-3 top-2.5 text-green-500">✓</div>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-sm font-medium text-slate-800">
              Mot de passe <span aria-hidden="true" className="text-red-700">*</span><span className="sr-only">Requis</span>
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`pg-field w-full px-3 py-2 pr-10 transition-colors focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 ${
                  error && error.includes('mot de passe')
                    ? 'border-red-500 focus:ring-red-200'
                    : 'border-slate-300'
                }`}
                placeholder="••••••••"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {mode === 'signup' && password && (
              <div className="mt-1 text-xs">
                <div className={`${isValidPassword(password) ? 'text-green-600' : 'text-red-600'}`}>
                  {isValidPassword(password) ? '✓' : '✗'} Au moins 6 caractères
                </div>
              </div>
            )}
          </div>

          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-confirm-password" className="mb-1 block text-sm font-medium text-slate-800">
                Confirmer le mot de passe <span aria-hidden="true" className="text-red-700">*</span><span className="sr-only">Requis</span>
              </label>
              <div className="relative">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`pg-field w-full px-3 py-2 pr-10 transition-colors focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 ${
                    confirmPassword && password !== confirmPassword
                      ? 'border-red-500 focus:ring-red-200'
                      : 'border-slate-300'
                  }`}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  aria-label={showConfirmPassword ? 'Masquer la confirmation du mot de passe' : 'Afficher la confirmation du mot de passe'}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && (
                <div className="mt-1 text-xs">
                  <div className={`${password === confirmPassword ? 'text-green-600' : 'text-red-600'}`}>
                    {password === confirmPassword ? '✓ Les mots de passe correspondent' : '✗ Les mots de passe ne correspondent pas'}
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              aria-live="assertive"
              className="flex items-center space-x-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <span className="font-semibold">Erreur :</span>
              <span>{error}</span>
            </motion.div>
          )}

          <button
            type="submit"
            disabled={loading || !email || !password || (mode === 'signup' && (!confirmPassword || !displayName.trim()))}
            className="pg-button-primary w-full"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                <span>Chargement...</span>
              </>
            ) : (
              <span>{mode === 'signin' ? 'Se connecter' : 'Créer mon compte'}</span>
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-gray-600">
            {mode === 'signin' ? 'Pas encore de compte ?' : 'Déjà un compte ?'}
            <button
              type="button"
              onClick={handleSwitchMode}
              className="text-teal-600 hover:text-teal-700 font-medium ml-1 underline"
            >
              {mode === 'signin' ? 'S\'inscrire gratuitement' : 'Se connecter'}
            </button>
          </p>
          
          {mode === 'signin' && (
            <p className="mt-3 text-sm text-slate-500">
              La récupération du mot de passe n’est pas encore disponible.
            </p>
          )}
        </div>

        {/* Bouton fermer */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          aria-label="Fermer"
        >
          <svg className="w-5 h-5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" stroke="currentColor">
            <path d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>

        <p className="mt-4 text-center text-xs text-slate-500">Appuyez sur Échap ou cliquez à l’extérieur pour fermer.</p>
      </motion.div>
    </div>
  );
};



const HomePage = ({ user, authLoading, onOpenAuth }) => {
  if (authLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600" role="status" aria-live="polite">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" aria-hidden="true"></span>
          <span>Chargement du compte…</span>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-surface-page">
      <section className="page-container grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="max-w-2xl"
        >
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.12em] text-teal-800">PrepGenius · préparation professionnelle</p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl">
            Préparez votre prochaine opportunité avec <span className="text-teal-700">plus de méthode.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
            Créez un résumé professionnel, entraînez-vous avec des QCM ciblés et trouvez les ressources utiles au même endroit.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {user ? (
              <Link to="#tools" className="pg-button-primary">
                Accéder aux outils <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : (
              <button type="button" onClick={() => onOpenAuth('signup')} className="pg-button-primary">
                Créer mon compte <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
            <Link to="#tools" className="pg-button-secondary">Voir les outils</Link>
          </div>
          {user && <p className="mt-5 text-sm text-slate-600">Bienvenue, {user.displayName || user.email}.</p>}
        </motion.header>

        <aside className="pg-panel p-5 sm:p-7" aria-label="Les étapes de préparation">
          <p className="text-sm font-semibold text-slate-500">Un espace, trois outils</p>
          <ol className="mt-4 divide-y divide-slate-100">
            <li className="flex items-start gap-4 py-4 first:pt-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><FileText size={20} aria-hidden="true" /></span>
              <div><h2 className="font-semibold text-slate-950">Préparer un résumé</h2><p className="mt-1 text-sm text-slate-600">À partir d’un PDF ou de votre texte, puis retrouvez-le dans votre espace.</p></div>
            </li>
            <li className="flex items-start gap-4 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt-700"><Brain size={20} aria-hidden="true" /></span>
              <div><h2 className="font-semibold text-slate-950">S’entraîner avec un QCM</h2><p className="mt-1 text-sm text-slate-600">Importez un PDF, choisissez le format et révisez les réponses.</p></div>
            </li>
            <li className="flex items-start gap-4 py-4 last:pb-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Search size={20} aria-hidden="true" /></span>
              <div><h2 className="font-semibold text-slate-950">Explorer des ressources</h2><p className="mt-1 text-sm text-slate-600">Recherchez des cours, examens, QCM et résumés.</p></div>
            </li>
          </ol>
        </aside>
      </section>

      <section id="tools" className="scroll-mt-24 border-t border-slate-200 bg-white py-14 sm:py-16">
        <div className="page-container">
          <div className="mb-8 max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Votre espace de préparation</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Des outils pour avancer</h2>
            <p className="mt-2 text-slate-600">Choisissez une tâche pour commencer. Vos résumés sont enregistrés dans votre compte.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              { to: '/resume', title: 'Résumé professionnel', description: 'Générez un résumé à partir d’un PDF ou de texte, puis retrouvez vos documents enregistrés.', Icon: FileText, tone: 'bg-teal-50 text-teal-800', action: 'Ouvrir le générateur' },
              { to: '/qcm', title: 'QCM', description: 'Importez un PDF de cours, choisissez votre format et consultez vos réponses et explications.', Icon: Brain, tone: 'bg-cobalt-50 text-cobalt-700', action: 'Préparer un QCM' },
              { to: '/web-agent', title: 'Recherche de ressources', description: 'Recherchez des cours, examens, QCM ou résumés et enregistrez les ressources utiles.', Icon: Search, tone: 'bg-teal-50 text-teal-800', action: 'Rechercher' },
            ].map(({ to, title, description, Icon, tone, action }) => (
              <article key={to} className="flex min-h-64 flex-col rounded-panel border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 sm:p-6">
                <span className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon size={20} aria-hidden="true" /></span>
                <h3 className="text-lg font-semibold text-slate-950">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{description}</p>
                {user ? (
                  <Link to={to} className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-teal-800 hover:text-teal-950">
                    {action}<ArrowRight size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  <button type="button" onClick={() => onOpenAuth('signin')} className="pg-button-secondary mt-5 w-full">
                    Se connecter pour utiliser
                  </button>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

export default HomePage;