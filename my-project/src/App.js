import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { MotionConfig } from 'framer-motion';
import { auth } from './components/firebase';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatInterface from './components/ChatInterface';
import HomePage, { AuthModal } from './pages/HomePage';
import Resume from './pages/Resume';
import QCM from './pages/QCM';
import AISearchAgent from './pages/AISearchAgent';

function Application() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const location = useLocation();

  useEffect(() => onAuthStateChanged(auth, currentUser => {
    setUser(currentUser);
    setAuthLoading(false);
  }), []);

  const handleOpenAuth = useCallback((mode) => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleCloseAuth = useCallback(() => setAuthModalOpen(false), []);

  const handleSwitchAuthMode = useCallback(() => {
    setAuthMode(mode => mode === 'signin' ? 'signup' : 'signin');
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Erreur lors de la déconnexion:', error);
    }
  }, []);

  const isChatRoute = location.pathname === '/chat';

  return (
    <MotionConfig reducedMotion="user">
    <div className="app-frame">
      <Navbar
        user={user}
        authLoading={authLoading}
        onSignOut={handleSignOut}
        onOpenAuth={handleOpenAuth}
      />
      <div className="app-main">
        <Routes>
          <Route path="/" element={<HomePage user={user} authLoading={authLoading} onOpenAuth={handleOpenAuth} />} />
          <Route path="/resume" element={<Resume onOpenAuth={handleOpenAuth} />} />
          <Route path="/qcm" element={<QCM />} />
          <Route path="/web-agent" element={<AISearchAgent />} />
          <Route
            path="/chat"
            element={(
              <main className="page-container py-10 sm:py-14">
                <div className="mx-auto mb-6 max-w-2xl">
                  <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-teal-700">Assistant PrepGenius</p>
                  <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Une question sur vos outils ?</h1>
                  <p className="mt-3 text-slate-600">Échangez avec l’assistant PrepGenius pour obtenir de l’aide sur la plateforme.</p>
                </div>
                <div className="mx-auto max-w-2xl">
                  <ChatInterface standalone />
                </div>
              </main>
            )}
          />
        </Routes>
      </div>
      <Footer />
      {!isChatRoute && <ChatInterface />}
      <AuthModal
        isOpen={authModalOpen}
        onClose={handleCloseAuth}
        mode={authMode}
        onSwitchMode={handleSwitchAuthMode}
      />
    </div>
    </MotionConfig>
  );
}

function App() {
  return (
    <Router>
      <Application />
    </Router>
  );
}

export default App;
