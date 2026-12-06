import React, { useState, useEffect, useCallback } from 'react';

import { apiUrl } from '../services/api';

import { 
  Search, Book, FileText, CheckSquare, FileQuestion, 
  Loader, AlertCircle, Star, ExternalLink,
  Settings, Filter, Bookmark, Clock,
  TrendingUp, Award, RefreshCw
} from 'lucide-react';

const AISearchAgent = () => {
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState('courses');
  const [maxResults, setMaxResults] = useState(5);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchHistory, setSearchHistory] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [savedResults, setSavedResults] = useState([]);
  const [searchStats, setSearchStats] = useState(null);
  
  // URL de l'API FastAPI
  const API_URL = apiUrl('/api/search');
  const HEALTH_URL = apiUrl('/api/search/health');
  
  const searchCategories = [
    { 
      id: 'courses', 
      label: 'Cours', 
      icon: <Book size={18} />, 
      tone: 'bg-cobalt-50 text-cobalt-700 border-cobalt-100',
      activeTone: 'bg-cobalt-50 text-cobalt-700 border-cobalt-600',
      description: 'Supports pédagogiques et cours complets'
    },
    { 
      id: 'exams', 
      label: 'Examens', 
      icon: <FileText size={18} />, 
      tone: 'bg-red-50 text-red-800 border-red-100',
      activeTone: 'bg-red-50 text-red-900 border-red-600',
      description: 'Sujets d\'examen et corrigés'
    },
    { 
      id: 'qcm', 
      label: 'QCM',
      icon: <CheckSquare size={18} />, 
      tone: 'bg-teal-50 text-teal-800 border-teal-100',
      activeTone: 'bg-teal-50 text-teal-900 border-teal-700',
      description: 'Questionnaires à choix multiples'
    },
    { 
      id: 'summaries', 
      label: 'Résumés', 
      icon: <FileQuestion size={18} />, 
      tone: 'bg-violet-50 text-violet-800 border-violet-100',
      activeTone: 'bg-violet-50 text-violet-900 border-violet-600',
      description: 'Fiches de révision et synthèses'
    }
  ];

  const maxResultsOptions = [3, 5, 10, 15, 20];
  const sortOptions = [
    { value: 'relevance', label: 'Pertinence', icon: <TrendingUp size={16} /> },
    { value: 'title', label: 'Titre (A-Z)', icon: <Book size={16} /> },
    { value: 'source', label: 'Source', icon: <ExternalLink size={16} /> }
  ];

  const checkAPIHealth = useCallback(async () => {
    try {
      const response = await fetch(HEALTH_URL);
      if (!response.ok) {
        setError('Le service de recherche est momentanément indisponible. Réessayez dans quelques instants.');
      } else {
        setError(null);
      }
    } catch (err) {
      setError('Impossible de joindre le service de recherche. Vérifiez votre connexion puis réessayez.');
    }
  }, [HEALTH_URL]);

  // Vérifier la santé de l'API au démarrage
  useEffect(() => {
    checkAPIHealth();
    loadSearchHistory();
    loadSavedResults();
  }, [checkAPIHealth]);

  const loadSearchHistory = () => {
    const history = localStorage.getItem('searchHistory');
    if (history) {
      setSearchHistory(JSON.parse(history));
    }
  };

  const loadSavedResults = () => {
    const saved = localStorage.getItem('savedResults');
    if (saved) {
      setSavedResults(JSON.parse(saved));
    }
  };

  const saveSearchToHistory = (searchQuery, searchType, resultsCount) => {
    const historyItem = {
      query: searchQuery,
      searchType,
      resultsCount,
      timestamp: new Date().toISOString()
    };
    
    const newHistory = [historyItem, ...searchHistory.slice(0, 9)]; // Garder les 10 dernières
    setSearchHistory(newHistory);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));
  };

  const performSearch = async () => {
    if (!query.trim()) return;
    
    setIsLoading(true);
    setError(null);
    setResults([]);
    setSearchStats(null);
    
    const startTime = Date.now();
    
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query,
          search_type: searchType,
          max_results: maxResults
        })
      });
      
      if (!response.ok) {
        throw new Error(`Erreur API: ${response.status}`);
      }
      
      const data = await response.json();
      const searchTime = Date.now() - startTime;
      
      setResults(data.results || []);
      setSearchStats({
        totalFound: data.total_found,
        searchTime: searchTime,
        summary: data.analysis_summary
      });
      
      // Sauvegarder dans l'historique
      saveSearchToHistory(query, searchType, data.results?.length || 0);
      
    } catch (err) {
      setError("Une erreur s'est produite lors de la recherche. Vérifiez que le serveur FastAPI est bien démarré.");
      console.error("Erreur de recherche:", err);
    } finally {
      setIsLoading(false);
    }
  };


  const saveResult = (result) => {
    const saved = {
      ...result,
      savedAt: new Date().toISOString(),
      searchQuery: query
    };
    
    const newSaved = [saved, ...savedResults.filter(r => r.url !== result.url)];
    setSavedResults(newSaved);
    localStorage.setItem('savedResults', JSON.stringify(newSaved));
  };

  const isResultSaved = (url) => {
    return savedResults.some(r => r.url === url);
  };

  const sortResults = (results) => {
    switch (sortBy) {
      case 'title':
        return [...results].sort((a, b) => a.title.localeCompare(b.title));
      case 'source':
        return [...results].sort((a, b) => a.source.localeCompare(b.source));
      case 'relevance':
      default:
        return [...results].sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));
    }
  };

  const clearHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem('searchHistory');
  };

  const getCategoryColor = (categoryId) => {
    const category = searchCategories.find(c => c.id === categoryId);
    return category?.tone.split(' ')[1] || 'text-cobalt-700';
  };


  return (
    <main className="page-container space-y-5 py-8 sm:py-10">
        
        {/* Header amélioré */}
        <section className="pg-panel p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Recherche</p>
              <h1 className="mt-1 flex items-center gap-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                <Search className="text-teal-800" size={24} aria-hidden="true" />
                Trouver des ressources
              </h1>
              <p className="mt-2 text-slate-600">
                Recherchez des cours, examens, QCM et résumés, puis enregistrez les ressources utiles.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              aria-label={showSettings ? 'Masquer les paramètres de recherche' : 'Afficher les paramètres de recherche'}
              aria-expanded={showSettings}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Settings size={20} />
            </button>
          </div>

          {/* Panneau de paramètres */}
          {showSettings && (
            <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <Settings size={18} />
                Paramètres de recherche
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="search-max-results" className="mb-2 block text-sm font-medium text-slate-800">
                    Nombre de résultats
                  </label>
                  <select
                    value={maxResults}
                    onChange={(e) => setMaxResults(parseInt(e.target.value))}
                    id="search-max-results"
                    className="pg-field w-full px-3 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  >
                    {maxResultsOptions.map(num => (
                      <option key={num} value={num}>{num} résultats</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="search-sort" className="mb-2 block text-sm font-medium text-slate-800">
                    Trier par
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    id="search-sort"
                    className="pg-field w-full px-3 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  >
                    {sortOptions.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={checkAPIHealth}
                    className="pg-button-secondary"
                  >
                    <RefreshCw size={16} />
                    Tester API
                  </button>
                </div>
              </div>
            </div>
          )}
          
          <form className="mt-5" onSubmit={(event) => { event.preventDefault(); performSearch(); }}>
            <label htmlFor="resource-search" className="mb-2 block text-sm font-medium text-slate-800">Que souhaitez-vous trouver ?</label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <input
                  id="resource-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ex. cours de biologie cellulaire"
                  className="pg-field w-full px-4 pl-11 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                />
                <Search className="absolute left-3.5 top-3.5 text-slate-500" size={18} aria-hidden="true" />
              </div>
              <button type="submit" disabled={isLoading || !query.trim()} className="pg-button-primary sm:min-w-36">
                {isLoading ? <><Loader className="animate-spin" size={18} aria-hidden="true" /> Recherche…</> : <><Search size={18} aria-hidden="true" /> Rechercher</>}
              </button>
            </div>
          </form>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          
          {/* Sidebar gauche */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Catégories de recherche */}
            <div className="pg-panel p-4 sm:p-5">
              <h2 className="mb-4 flex items-center gap-2 font-semibold text-slate-950">
                <Filter size={18} />
                Catégories
              </h2>
              <div className="space-y-2">
                {searchCategories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setSearchType(category.id)}
                    aria-pressed={searchType === category.id}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${
                      searchType === category.id ? category.activeTone : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {category.icon}
                    <div>
                      <div className="font-medium">{category.label}</div>
                      <div className="text-xs text-slate-600">{category.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Historique de recherche */}
            {searchHistory.length > 0 && (
              <div className="pg-panel p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-semibold text-slate-950">
                    <Clock size={18} aria-hidden="true" />
                    Historique
                  </h2>
                  <button
                    onClick={clearHistory}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Effacer
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {searchHistory.slice(0, 5).map((item, index) => (
                    <button
                      key={index}
                      onClick={() => {
                        setQuery(item.query);
                        setSearchType(item.searchType);
                      }}
                      className="w-full text-left p-2 rounded-lg hover:bg-gray-50 text-sm"
                    >
                      <div className="font-medium text-gray-800 truncate">
                        {item.query}
                      </div>
                      <div className="text-gray-500 text-xs flex items-center justify-between">
                        <span className={getCategoryColor(item.searchType)}>
                          {searchCategories.find(c => c.id === item.searchType)?.label}
                        </span>
                        <span>{item.resultsCount} résultats</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Contenu principal */}
          <div className="min-w-0 space-y-5">
            
            {/* Message d'information */}
            <div className="rounded-panel border border-cobalt-100 bg-cobalt-50 p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <Award className="mt-0.5 shrink-0 text-cobalt-700" size={20} aria-hidden="true" />
                <div>
                  <p className="font-semibold text-cobalt-700">Recherche et classement des ressources</p>
                  <p className="mt-1 text-sm leading-6 text-slate-700">
                    Choisissez une catégorie pour parcourir les ressources disponibles, puis ouvrez ou enregistrez les résultats utiles.
                  </p>
                </div>
              </div>
            </div>

            {/* Statistiques de recherche */}
            {searchStats && !isLoading && (
              <div className="pg-panel p-4 sm:p-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-cobalt-700">{results.length}</div>
                    <div className="text-sm text-gray-600">Résultats affichés</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-teal-800">{searchStats.totalFound}</div>
                    <div className="text-sm text-gray-600">Total trouvés</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-slate-800">{searchStats.searchTime}ms</div>
                    <div className="text-sm text-gray-600">Temps de recherche</div>
                  </div>
                </div>
                {searchStats.summary && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Résumé de la recherche :</span> {searchStats.summary}
                    </p>
                  </div>
                )}
              </div>
            )}
            
            {/* Messages d'erreur */}
            {error && (
              <div role="alert" aria-live="assertive" className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-800">
                <div className="flex">
                  <AlertCircle className="mr-3 mt-0.5 flex-shrink-0" size={20} />
                  <div>
                    <p className="font-medium">Une erreur est survenue</p>
                    <p className="mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}
            
            {/* État de chargement */}
            {isLoading && (
              <div className="pg-panel p-8 sm:p-12" role="status" aria-live="polite">
                <div className="flex flex-col items-center justify-center text-center">
                  <div className="relative">
                    <Loader className="mb-4 animate-spin text-teal-700" size={40} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-gray-800 mb-2">
                      Recherche en cours…
                    </p>
                    <p className="text-gray-600">
                      Nous recherchons les ressources correspondant à votre demande.
                    </p>

                  </div>
                </div>
              </div>
            )}
            
            {!isLoading && !query && !error && results.length === 0 && (
              <div className="pg-panel p-8 text-center sm:p-10">
                <Search size={36} className="mx-auto mb-3 text-teal-800" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-slate-950">Commencez une recherche</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">Saisissez un sujet et choisissez une catégorie pour explorer les ressources disponibles.</p>
              </div>
            )}

            {/* Résultats de recherche */}
            {!isLoading && results.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-slate-950">Résultats ({results.length})</h2>
                </div>
                
                <div className="space-y-4">
                  {sortResults(results).map((result, index) => (
                    <article key={index} className="pg-panel overflow-hidden transition-colors hover:border-slate-300">
                      <div className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex-grow">
                            <h3 className="mb-2 text-lg font-semibold text-cobalt-700 hover:text-cobalt-700">
                              <a href={result.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                                {result.title}
                                <ExternalLink size={16} />
                              </a>
                            </h3>
                            
                            <div className="flex flex-wrap items-center gap-3 mb-3 text-sm text-gray-500">
                              <span className="flex items-center gap-1">
                                <ExternalLink size={14} />
                                {result.source}
                              </span>
                              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full font-medium">
                                {result.fileType}
                              </span>
                              {result.relevanceScore && (
                                <span className="flex items-center gap-1 bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full">
                                  <Star size={14} />
                                  {(result.relevanceScore * 100).toFixed(0)}% pertinent
                                </span>
                              )}
                            </div>
                            
                            <p className="text-gray-700 mb-3 leading-relaxed">{result.description}</p>
                            
                            {result.analysis && (
                              <div className="bg-green-50 border-l-4 border-green-400 p-3 rounded">
                                <p className="text-sm text-green-800">
                                  <span className="font-medium">À retenir :</span> {result.analysis}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex flex-wrap gap-2">
                          <a 
                            href={result.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="pg-button-primary"
                          >
                            <ExternalLink size={16} aria-hidden="true" />
                            Ouvrir la ressource
                          </a>
                          
                          <button
                            type="button"
                            onClick={() => saveResult(result)}
                            disabled={isResultSaved(result.url)}
                            className={`pg-button-secondary ${
                              isResultSaved(result.url)
                                ? 'border-teal-200 bg-teal-50 text-teal-800'
                                : 'border-slate-300'
                            }`}
                          >
                            <Bookmark size={16} />
                            {isResultSaved(result.url) ? 'Sauvegardé' : 'Sauvegarder'}
                          </button>
                          

                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
            
            {/* Aucun résultat */}
            {!isLoading && searchStats && query && results.length === 0 && !error && (
              <div className="pg-panel p-8 text-center sm:p-12">
                <FileQuestion size={64} className="mx-auto mb-4 text-gray-400" />
                <p className="text-xl font-semibold text-gray-800 mb-2">Aucun résultat trouvé</p>
                <p className="text-gray-600 mb-6">
                  Essayez d'autres termes de recherche, changez de catégorie ou augmentez le nombre de résultats.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {searchCategories.filter(c => c.id !== searchType).map(category => (
                    <button
                      key={category.id}
                      onClick={() => setSearchType(category.id)}
                      type="button"
                      className={`pg-button-secondary ${category.tone}`}
                    >
                      {category.icon}
                      Essayer {category.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
    </main>
  );
};

export default AISearchAgent;