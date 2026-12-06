import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { HiOutlineUpload, HiOutlineMenuAlt2, HiX, HiTrash } from 'react-icons/hi';
import ReactMarkdown from 'react-markdown';
import jsPDF from 'jspdf';
import { Link } from 'react-router-dom';
import { addResume, getResumes, deleteResume } from '../services/resumeService';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../components/firebase';

import { apiUrl } from '../services/api';


const Resume = ({ onOpenAuth }) => {
  const [fileName, setFileName] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState([]);
  const [selectedSummary, setSelectedSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Écouter l'état d'authentification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      console.log('Auth state changed:', currentUser ? currentUser.uid : 'No user');
      setUser(currentUser);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  const loadHistory = useCallback(async () => {
    if (!user) {
      console.log('No user available for loading history');
      return;
    }

    try {
      setLoadingHistory(true);
      console.log('Fetching resumes for user:', user.uid);
      const resumes = await getResumes(user.uid);
      console.log('Fetched resumes:', resumes.length);
      setHistory(resumes);

      if (resumes.length > 0) {
        setSelectedSummary(currentSummary => currentSummary || resumes[0]);
      }
    } catch (error) {
      console.error('Erreur lors du chargement de l\'historique:', error);
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [user]);

  // Charger l'historique quand l'utilisateur change
  useEffect(() => {
    if (!authLoading && user) {
      console.log('Loading history for user:', user.uid);
      loadHistory();
    } else if (!authLoading && !user) {
      setHistory([]);
      setSelectedSummary(null);
      setLoadingHistory(false);
    }
  }, [user, authLoading, loadHistory]);

  // Fonction pour rafraîchir l'historique
  const refreshHistory = async () => {
    if (user) {
      await loadHistory();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setFileName(file ? file.name : null);
  };

  const handleGenerate = async () => {
    if (!user) {
      alert('Vous devez être connecté pour utiliser cette fonctionnalité.');
      return;
    }

    try {
      setLoading(true);
      let result = "";

      if (fileName) {
        const formData = new FormData();
        formData.append('file', document.getElementById('pdf-upload').files[0]);

        const response = await axios.post(apiUrl('/api/summarize/pdf'), formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        result = response.data.summary;
      } else {
        const response = await axios.post(apiUrl('/api/summarize/generate'), { text: prompt });
        result = response.data.summary;
      }

      // Préparer les données du résumé avec l'ID utilisateur
      const resumeData = {
        title: `Résumé ${new Date().toLocaleString('fr-FR')}`,
        content: result,
        source: fileName ? 'pdf' : 'text',
        originalFileName: fileName,
        originalPrompt: fileName ? null : prompt,
        userEmail: user.email // Optionnel : stocker l'email pour debug
      };

      console.log('Saving resume for user:', user.uid);
      // Sauvegarder dans Firebase avec l'userId
      const savedResume = await addResume(resumeData, user.uid);
      console.log('Resume saved:', savedResume.id);
      
      // Mettre à jour l'état local en ajoutant le nouveau résumé au début
      setHistory(prevHistory => [savedResume, ...prevHistory]);
      setSelectedSummary(savedResume);
      
      // Réinitialiser le formulaire
      setFileName(null);
      setPrompt('');
      const fileInput = document.getElementById('pdf-upload');
      if (fileInput) fileInput.value = '';
      
    } catch (err) {
      console.error('Erreur de résumé :', err);
      alert('Erreur lors de la génération du résumé. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteResume = async (resumeId, event) => {
    event.stopPropagation();
    
    if (!user) {
      alert('Vous devez être connecté pour supprimer un résumé.');
      return;
    }
    
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce résumé ?')) {
      try {
        console.log('Deleting resume:', resumeId);
        await deleteResume(resumeId, user.uid); // Passer l'userId pour la vérification
        
        // Mettre à jour l'état local
        setHistory(prevHistory => prevHistory.filter(item => item.id !== resumeId));
        
        // Si le résumé supprimé était sélectionné, sélectionner le premier de la liste ou null
        if (selectedSummary && selectedSummary.id === resumeId) {
          const remainingResumes = history.filter(item => item.id !== resumeId);
          setSelectedSummary(remainingResumes.length > 0 ? remainingResumes[0] : null);
        }
        
        console.log('Resume deleted successfully');
      } catch (error) {
        console.error('Erreur lors de la suppression:', error);
        alert('Erreur lors de la suppression du résumé: ' + error.message);
      }
    }
  };

  const exportPdf = () => {
    if (!selectedSummary) return;
    
    try {
      const doc = new jsPDF();
      
      // Configuration pour le texte français
      const lines = doc.splitTextToSize(selectedSummary.content, 180);
      doc.text(lines, 10, 10);
      doc.save(`${selectedSummary.title}.pdf`);
    } catch (error) {
      console.error('Erreur lors de l\'export PDF:', error);
      alert('Erreur lors de l\'export PDF.');
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      const firebaseDate = date.toDate ? date.toDate() : new Date(date);
      return firebaseDate.toLocaleString('fr-FR');
    } catch (error) {
      console.error('Erreur de formatage de date:', error);
      return '';
    }
  };

  // Affichage de chargement pendant la vérification de l'authentification
  if (authLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600" role="status" aria-live="polite">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" aria-hidden="true"></span>
          <span>Vérification de la connexion…</span>
        </div>
      </main>
    );
  }

  // Affichage si l'utilisateur n'est pas connecté
  if (!user) {
    return (
      <main className="page-container flex min-h-[60vh] flex-col items-center justify-center py-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="pg-panel w-full max-w-md p-6 text-center sm:p-8"
          >
            <div className="mb-6">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50">
                <HiOutlineUpload className="h-6 w-6 text-teal-800" />
              </div>
              <h1 className="mb-2 text-2xl font-bold text-slate-950">Connectez-vous pour créer votre résumé</h1>
              <p className="text-slate-600">
                Connectez-vous pour générer un résumé et retrouver vos documents enregistrés dans votre espace.
              </p>
            </div>
            
            <div className="space-y-3">
              <button type="button" onClick={() => onOpenAuth('signin')} className="pg-button-primary w-full">
                Se connecter
              </button>
              <Link to="/" className="pg-button-secondary w-full">
                Retour à l’accueil
              </Link>
            </div>
          </motion.div>
      </main>
    );
  }

  return (
      <div className="flex min-h-[calc(100vh-136px)] flex-col bg-surface-page">
        {/* Sidebar */}
        <motion.div
          initial={{ x: -300 }}
          animate={{ x: sidebarOpen ? 0 : -300 }}
          transition={{ duration: 0.3 }}
          className="fixed left-0 top-16 z-30 flex h-[calc(100dvh-64px)] w-72 flex-col border-r border-slate-200 bg-white p-4 shadow-floating sm:top-[72px] sm:h-[calc(100vh-72px)]"
          id="resume-history"
          aria-label="Historique des résumés"
          aria-hidden={!sidebarOpen}
          inert={!sidebarOpen}
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-950">Historique</h2>
              <p className="text-xs text-slate-600">{user.displayName || user.email}</p>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={refreshHistory}
                aria-label="Actualiser l’historique"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                title="Actualiser"
              >
                ↻
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Fermer l’historique"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <HiX size={20} aria-hidden="true" />
              </button>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-2">
            {loadingHistory ? (
              <div className="flex items-center justify-center gap-2 py-4 text-sm text-slate-600" role="status" aria-live="polite">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" aria-hidden="true"></span>
                Chargement de l’historique…
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-8">
                <p className="mb-2 text-sm text-slate-600">Aucun résumé enregistré.</p>
                <p className="text-xs text-slate-500">Créez votre premier résumé pour le retrouver ici.</p>
              </div>
            ) : (
              history.map((item) => (
                <motion.div
                  key={item.id}
                  className={`relative rounded-lg border p-2 transition-colors ${
                    selectedSummary?.id === item.id
                      ? 'border-teal-600 bg-teal-50'
                      : 'border-transparent bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSummary(item)}
                    aria-pressed={selectedSummary?.id === item.id}
                    className="w-full rounded-md py-1 pl-1 pr-10 text-left focus-visible:outline-offset-2"
                  >
                    <span className="block break-words text-sm font-medium text-slate-900">{item.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">{formatDate(item.createdAt)}</span>
                    <span className="mt-1 block text-xs text-cobalt-700">
                      {item.source === 'pdf' ? `PDF · ${item.originalFileName}` : 'Texte'}
                    </span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={(e) => handleDeleteResume(item.id, e)}
                    aria-label={`Supprimer ${item.title}`}
                    className="absolute right-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-700 transition-colors hover:bg-red-50"
                  >
                    <HiTrash size={16} />
                  </button>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>


        {/* Contenu principal */}
        <div className="page-container flex w-full flex-1 flex-col gap-5 py-8 lg:flex-row lg:items-start">
          {/* Formulaire */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="pg-panel flex-1 space-y-5 p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Votre espace</p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Générateur de résumé</h1>
                <p className="mt-2 text-sm text-slate-600">Connecté en tant que <span className="font-medium text-slate-800">{user.displayName || user.email}</span></p>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(open => !open)}
                aria-expanded={sidebarOpen}
                aria-controls="resume-history"
                className="pg-button-secondary shrink-0 px-3 text-sm"
              >
                <HiOutlineMenuAlt2 size={18} aria-hidden="true" />
                <span className="hidden sm:inline">Historique</span>
              </button>
            </div>

            {/* Upload PDF */}
            <div>
              <label htmlFor="pdf-upload" className="mb-2 block text-sm font-medium text-slate-800">Importer un PDF (facultatif)</label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                id="pdf-upload"
                onChange={handleFileChange}
                className="block min-h-12 w-full rounded-control border border-slate-300 bg-white text-sm text-slate-700 file:mr-4 file:min-h-12 file:border-0 file:bg-teal-50 file:px-4 file:font-semibold file:text-teal-800 hover:file:bg-teal-100"
              />
              {fileName && <p className="mt-2 break-all text-sm text-slate-600">Fichier sélectionné : {fileName}</p>}
            </div>

            <div>
              <label htmlFor="resume-prompt" className="mb-2 block text-sm font-medium text-slate-800">Ou collez le texte à résumer</label>
              <textarea
                id="resume-prompt"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                rows={6}
                placeholder="Collez ici le texte que vous souhaitez synthétiser…"
                className="pg-field w-full resize-y p-3 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
              />
              <p className="mt-2 text-sm text-slate-500">Choisissez un PDF ou saisissez du texte.</p>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || (!fileName && !prompt.trim())}
              className="pg-button-primary w-full"
            >
              {loading ? 'Génération en cours…' : 'Générer le résumé'}
            </button>

            {loading && (
              <div className="flex items-center justify-center gap-3 text-sm text-slate-600" role="status" aria-live="polite">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" aria-hidden="true"></span>
                Création de votre résumé…
              </div>
            )}
          </motion.div>

          {/* Résumé */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="pg-panel min-w-0 flex-1 space-y-4 p-5 sm:p-6"
          >
            {selectedSummary ? (
              <motion.div
                key={selectedSummary.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-950">{selectedSummary.title}</h2>
                    <p className="text-sm text-gray-500">{formatDate(selectedSummary.createdAt)}</p>
                  </div>
                </div>

                <div className="max-h-[500px] overflow-y-auto pr-2 scroll-smooth rounded-xl border border-gray-200 p-4 bg-white shadow-inner mt-4">
                  <ReactMarkdown
                    components={{
                      h1: ({ node, children, ...props }) => <h1 className="mb-4 mt-6 text-3xl font-bold text-slate-950" {...props}>{children}</h1>,
                      h2: ({ node, children, ...props }) => <h2 className="mb-2 mt-4 text-2xl font-semibold text-slate-900" {...props}>{children}</h2>,
                      h3: ({ node, children, ...props }) => <h3 className="mb-1 mt-3 text-xl font-medium text-slate-800" {...props}>{children}</h3>,
                      p: ({ node, ...props }) => <p className="text-gray-700 text-justify mb-4 leading-relaxed" {...props} />,
                      li: ({ node, ...props }) => <li className="list-disc ml-6 mb-2 text-gray-700" {...props} />,
                      strong: ({ node, ...props }) => <strong className="text-gray-900 font-semibold" {...props} />,
                    }}
                  >
                    {selectedSummary.content}
                  </ReactMarkdown>
                </div>

                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    onClick={exportPdf}
                    className="pg-button-primary"
                  >
                    Exporter en PDF
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="text-center py-12">
                <p className="mb-2 text-lg font-semibold text-slate-950">Aucun résumé sélectionné</p>
                <p className="text-sm text-slate-600">Générez un nouveau résumé ou ouvrez un document depuis votre historique.</p>
              </div>
            )}
          </motion.div>
        </div>
      </div>
  );
};

export default Resume;