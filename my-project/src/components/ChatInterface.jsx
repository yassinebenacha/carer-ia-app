import React, { useState, useRef, useEffect } from 'react';
import { Send, X, MessageCircle, Minimize2, RotateCcw, Copy, Check } from 'lucide-react';
import { apiUrl } from '../services/api';

const ChatInterface = ({ standalone = false }) => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [open, setOpen] = useState(standalone);
  const [minimized, setMinimized] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const messagesEndRef = useRef(null);
  const sendingRef = useRef(false);
  const requestControllerRef = useRef(null);
  const messageSequenceRef = useRef(0);

  // Questions rapides adaptées à PrepGenius
  const basicQuestions = [
    "Qu'est-ce que PrepGenius ?",
    "Quels sont les outils disponibles ?",
    "Comment fonctionne le générateur de résumé ?",
    "Comment marchent les QCM ?"
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: loading ? 'auto' : 'smooth' });
  }, [messages, open, loading]);

  useEffect(() => () => requestControllerRef.current?.abort(), []);

  const copyToClipboard = async (text, messageId) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const clearConversation = () => {
    if (loading) return;
    if (sessionId) {
      fetch(apiUrl(`/api/chat/history/${sessionId}`), { method: 'DELETE' })
        .catch((error) => console.error('Error clearing conversation:', error));
    }
    setMessages([]);
    setSessionId(null);
  };

  const sendMessage = async (messageText = inputMessage) => {
    const trimmedMessage = messageText.trim();
    if (!trimmedMessage || sendingRef.current) return;

    sendingRef.current = true;
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 65000);
    const userMessageId = ++messageSequenceRef.current;
    const botMessageId = ++messageSequenceRef.current;
    let streamedText = '';
    let responseCompleted = false;
    let responseReader = null;
    let localizedErrorMessage = '';

    setMessages((previous) => [
      ...previous,
      { id: userMessageId, text: trimmedMessage, sender: 'user', timestamp: new Date() },
      { id: botMessageId, text: '', sender: 'bot', timestamp: new Date(), streaming: true },
    ]);
    setInputMessage('');
    setLoading(true);

    const updateBotMessage = (updates) => {
      setMessages((previous) => previous.map((message) => (
        message.id === botMessageId ? { ...message, ...updates } : message
      )));
    };

    try {
      const response = await fetch(apiUrl('/api/chat/stream'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ message: trimmedMessage, session_id: sessionId }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Chat request failed with status ${response.status}`);
      }
      if (!response.body?.getReader) {
        throw new Error('Streaming responses are not supported by this browser.');
      }

      const reader = response.body.getReader();
      responseReader = reader;
      const decoder = new TextDecoder();
      let buffer = '';
      const processFrame = (frame) => {
        let eventName = 'message';
        const dataLines = [];
        frame.split('\n').forEach((line) => {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
        });
        if (!dataLines.length) return;

        const payload = JSON.parse(dataLines.join('\n'));
        if (eventName === 'session' && payload.session_id) {
          setSessionId(payload.session_id);
        } else if (eventName === 'token') {
          streamedText += payload.token || '';
          updateBotMessage({ text: streamedText, streaming: true });
        } else if (eventName === 'done') {
          responseCompleted = true;
          setSessionId(payload.session_id || sessionId);
          updateBotMessage({
            text: streamedText,
            timestamp: payload.timestamp ? new Date(payload.timestamp) : new Date(),
            streaming: false,
          });
        } else if (eventName === 'error') {
          localizedErrorMessage = payload.message || '';
          throw new Error(localizedErrorMessage || 'The chat request failed.');
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        buffer = buffer.replace(/\r\n/g, '\n');
        let frameBoundary = buffer.indexOf('\n\n');
        while (frameBoundary !== -1) {
          processFrame(buffer.slice(0, frameBoundary));
          buffer = buffer.slice(frameBoundary + 2);
          frameBoundary = buffer.indexOf('\n\n');
        }
        if (done) break;
      }
      if (buffer.trim()) processFrame(buffer);
      if (!responseCompleted) throw new Error('The chat stream ended before completion.');
    } catch (error) {
      if (typeof responseReader?.cancel === 'function') {
        try {
          await responseReader.cancel();
        } catch (cancelError) {
          console.debug('Chat stream closed after request failure.', cancelError);
        }
      }
      console.error('Error sending message:', error);
      updateBotMessage({
        text: error.name === 'AbortError'
          ? 'La réponse prend trop de temps. Vérifiez votre connexion et réessayez.'
          : localizedErrorMessage || 'Désolé, le service de chat est momentanément indisponible. Veuillez réessayer.',
        error: true,
        streaming: false,
        timestamp: new Date(),
      });
    } finally {
      window.clearTimeout(timeoutId);
      requestControllerRef.current = null;
      sendingRef.current = false;
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      {/* Chat Bubble Icon */}
      {!open && (
        <div className="fixed bottom-6 right-6 z-50">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Ouvrir l’assistant PrepGenius"
            className="group relative flex h-[52px] w-[52px] items-center justify-center rounded-full bg-teal-800 text-white shadow-floating transition-colors hover:bg-teal-950"
          >
            <MessageCircle className="h-6 w-6" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-lg bg-slate-950 px-3 py-2 text-sm text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              Ouvrir l’assistant
            </span>
          </button>
        </div>
      )}

      {/* Chat Window */}
      {open && (
        <section
          aria-label="Assistant PrepGenius"
          className={`${standalone
            ? `mx-auto flex ${minimized ? 'h-16' : 'h-[min(680px,70vh)]'} w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-panel`
            : `fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4 z-50 flex w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-floating transition-all duration-200 ${minimized ? 'h-16' : 'h-[min(600px,80vh)]'}`
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white p-4 text-slate-950">
            <div className="flex items-center space-x-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-semibold">PrepGenius Bot</h3>
                <p className="text-xs text-slate-500">À votre écoute</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {messages.length > 0 && (
                <button
                  onClick={clearConversation}
                  type="button"
                  disabled={loading}
                  aria-label="Effacer la conversation"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100"
                  title="Effacer la conversation"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setMinimized(!minimized)}
                type="button"
                aria-label={minimized ? 'Agrandir le chat' : 'Réduire le chat'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100"
                title={minimized ? "Agrandir" : "Réduire"}
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              {!standalone && (
                <button
                  onClick={() => setOpen(false)}
                  type="button"
                  aria-label="Fermer le chat"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100"
                  title="Fermer le chat"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {!minimized && (
            <>
              {/* Quick Questions */}
              <div className="border-b border-slate-100 p-4">
                <p className="text-xs text-gray-500 mb-2">Questions rapides :</p>
                <div className="grid grid-cols-1 gap-2">
                  {basicQuestions.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(q)}
                      disabled={loading}
                      className="min-h-10 rounded-lg border border-slate-200 bg-white p-2 text-left text-xs text-slate-700 transition-colors hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                      title={q}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50 p-4" role="log" aria-live="polite" aria-relevant="additions text">
                {messages.length === 0 && (
                  <div className="text-center py-8">
                    <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-slate-700">Bonjour, je suis l’assistant PrepGenius.</p>
                    <p className="mt-1 text-sm text-slate-500">Posez-moi vos questions sur la plateforme.</p>
                  </div>
                )}
                
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[80%] ${message.sender === 'user' ? 'order-2' : ''}`}>
                      <div
                        className={`relative group px-4 py-3 rounded-2xl ${
                          message.sender === 'user'
                            ? 'bg-teal-800 text-white'
                            : message.error
                            ? 'border border-red-200 bg-red-50 text-red-800'
                            : 'border border-slate-200 bg-white text-slate-800 shadow-sm'
                        } ${
                          message.sender === 'user' ? 'rounded-br-md' : 'rounded-bl-md'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.text || (message.streaming ? ' ' : '')}</p>
                        
                        {/* Copy button */}
                        <button
                          type="button"
                          onClick={() => copyToClipboard(message.text, message.id)}
                          aria-label={copiedMessageId === message.id ? 'Message copié' : 'Copier le message'}
                          className={`absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1 rounded ${
                            message.sender === 'user' ? 'hover:bg-white/20' : 'hover:bg-gray-100'
                          }`}
                          title="Copier le message"
                        >
                          {copiedMessageId === message.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      
                      {/* Timestamp */}
                      <p className={`text-xs mt-1 ${
                        message.sender === 'user' ? 'text-right text-gray-400' : 'text-gray-400'
                      }`}>
                        {message.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    
                    {/* Avatar */}
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold ${
                      message.sender === 'user'
                        ? 'order-1 ml-3 bg-cobalt-700 text-white'
                        : 'mr-3 bg-teal-100 text-teal-900'
                    }`} aria-hidden="true">
                      {message.sender === 'user' ? 'Vous' : 'PG'}
                    </div>
                  </div>
                ))}
                
                {/* Loading indicator */}
                {loading && (
                  <div className="flex justify-start">
                    <div className="mr-3 flex h-8 w-8 items-center justify-center rounded-full bg-teal-100 text-[10px] font-semibold text-teal-900" aria-hidden="true">
                      PG
                    </div>
                    <div className="bg-white rounded-2xl rounded-bl-md px-4 py-3 shadow-sm border border-gray-200">
                      <div className="flex items-center gap-2 text-sm text-slate-600" role="status" aria-live="polite">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" aria-hidden="true"></span>
                        Génération de votre réponse…
                      </div>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="border-t border-slate-200 bg-white p-4">
                <div className="flex space-x-3">
                  <div className="flex-1 relative">
                    <textarea
                      rows={1}
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onKeyDown={handleKeyPress}
                      aria-label="Votre message à l’assistant"
                      placeholder="Posez votre question sur PrepGenius…"
                      disabled={loading}
                      className="pg-field w-full resize-none px-4 py-3 pr-12 text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 disabled:cursor-not-allowed disabled:bg-slate-100"
                      style={{ minHeight: '48px', maxHeight: '120px' }}
                      maxLength={1000}
                    />
                    <div className="absolute right-3 bottom-3 text-xs text-gray-400">
                      {inputMessage.length}/1000
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    disabled={loading || !inputMessage.trim()}
                    aria-label="Envoyer le message"
                    className="pg-button-primary px-4 disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Envoyer</span>
                  </button>
                </div>
                <div className="mt-2 text-xs text-gray-400 text-center">
                  Propulsé par PrepGenius Bot - Assistant IA de PrepGenius
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
};

export default ChatInterface;