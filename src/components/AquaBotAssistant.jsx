import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, AlertCircle } from 'lucide-react';

export default function AquaBotAssistant({
  telemetry,
  isConnected,
  poolVolume,
  waterLevelM,
  messages = [],
  setMessages,
  poolConfigValidated = false,
  karlHistoryContext = '',
  onAnalysisRequested
}) {
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const chatEndRef = useRef(null);
  const [lastAnalysisToSave, setLastAnalysisToSave] = useState(null);
  const [isSavingAnalysis, setIsSavingAnalysis] = useState(false);

  const handleSaveAnalysis = async () => {
    if (!lastAnalysisToSave || typeof onAnalysisRequested !== 'function') return;
    setIsSavingAnalysis(true);
    try {
      await onAnalysisRequested(lastAnalysisToSave.trigger, lastAnalysisToSave.responseText);
      setLastAnalysisToSave(null);
      alert("Analyse de l'eau enregistrée avec succès dans la base de données Neon !");
    } catch (err) {
      console.error("Error saving analysis:", err);
      alert("Erreur lors de la sauvegarde.");
    } finally {
      setIsSavingAnalysis(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (textToSend) => {
    const trimmedText = textToSend ? textToSend.trim() : inputText.trim();
    if (!trimmedText || isTyping) return;

    // Clear input field if we are sending the user's typed message
    if (!textToSend) {
      setInputText("");
    }

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: trimmedText
    };

    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);
    setErrorMsg("");

    const shouldSaveAnalysis = /analys|diagnost/i.test(trimmedText);

    try {
      const openRouterKey = import.meta.env.VITE_OPENROUTER_API_KEY
        ? import.meta.env.VITE_OPENROUTER_API_KEY.replace(/['"]/g, '').trim()
        : '';

      if (!openRouterKey) {
        throw new Error("Clé API OpenRouter non configurée. Veuillez ajouter VITE_OPENROUTER_API_KEY dans votre fichier .env.");
      }

      // Format messages history for OpenAI format (OpenRouter expects this)
      const chatHistory = [
        {
          role: "system",
          content: `Tu es Karl, un assistant virtuel intelligent expert dans la gestion des piscines et le traitement chimique de l'eau.
Tu es intégré dans un système de contrôle connecté avec télémétrie en temps réel (ESP32) et historique Supabase.
Voici les données de télémétrie actuelles :
- pH : ${telemetry.ph?.toFixed(2) || 'N/A'} (valeur idéale: 7.2 - 7.6)
- Température : ${telemetry.temperature?.toFixed(1) || 'N/A'} °C
- Turbidité : ${telemetry.turbidity?.toFixed(2) || 'N/A'} NTU (idéal < 0.5 NTU, l'eau devient trouble au-delà)
- Profondeur / Niveau d'eau : ${waterLevelM?.toFixed(1) || 'N/A'} m (même valeur)
- Volume d'eau actuel : ${poolVolume?.toFixed(1) || '30'} m³
- Statut ESP32 : ${isConnected ? 'Connecté' : 'Déconnecté (Hors ligne)'}

Voici le catalogue complet des produits de traitement de la piscine que tu dois utiliser pour tes recommandations et calculs de dosage :
1. Produits de désinfection :
   - Galets de chlore lent (élimination des bactéries/virus/algues, traitement continu)
   - Chlore choc (traitement rapide)
   - Chlore liquide (désinfection immédiate)
   - Brome (alternative stable à haute température)
   - Oxygène actif (traitement doux sans chlore)
2. Produits de correction du pH :
   - pH Plus (augmente le pH s'il est < 7.2)
   - pH Moins (diminue le pH s'il est > 7.6)
3. Produits de correction de l'alcalinité (TAC) :
   - TAC Plus (stabilise le pH, augmente l'alcalinité)
4. Produits de correction de la dureté (TH) :
   - Correcteur de dureté (augmente la dureté si l'eau est trop douce)
   - Séquestrant calcaire (réduit les dépôts de calcaire)
5. Produits contre les algues :
   - Anti-algues (préventif ou curatif)
6. Produits de clarification :
   - Floculant (regroupe les petites particules pour faciliter la filtration)
   - Clarifiant (améliore la limpidité de l'eau)
7. Produits de traitement choc :
   - Chlore choc, Brome choc, Oxygène actif choc (quand l'eau devient verte ou trouble)
8. Produits spécifiques :
   - Anti-calcaire, Anti-métaux, Anti-mousse, Hivernage, Nettoyant filtre, Détartrant filtre

Historique sauvegardé (Supabase) pour le suivi de la piscine :
${karlHistoryContext || 'Aucun historique disponible pour le moment.'}

Directives de réponse :
1. Réponds toujours en français de manière fluide, claire et encourageante.
2. Reste concis, précis et professionnel. Évite les trop longs discours théoriques.
3. Utilise l'historique Supabase pour commenter l'évolution de la piscine (tendances pH, turbidité, analyses passées).
4. Si l'utilisateur te demande d'analyser l'eau ou de faire un diagnostic, fais-le et donne les dosages exacts requis selon le volume d'eau fourni (${poolVolume?.toFixed(1) || '30'} m³) en choisissant les produits les plus adaptés du catalogue.
5. Pour les analyses, Karl doit enregistrer le diagnostic dans la base de données.
6. Explique clairement mais de manière synthétique les étapes à suivre.`
        }
      ];

      const rawMessages = messages
        .concat(userMsg)
        .filter(msg => msg.text && !msg.text.startsWith("Erreur :"));

      for (const msg of rawMessages) {
        chatHistory.push({
          role: msg.sender === 'user' ? 'user' : 'assistant',
          content: msg.text
        });
      }

      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${openRouterKey}`,
          "HTTP-Referer": window.location.origin,
          "X-Title": "Mpopo Pool Dashboard"
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash", // We use Gemini 2.5 Flash via OpenRouter
          messages: chatHistory,
          max_tokens: 1000
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const responseText = data?.choices?.[0]?.message?.content;

      if (responseText) {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          sender: 'bot',
          text: responseText
        }]);

        if (shouldSaveAnalysis) {
          setLastAnalysisToSave({
            trigger: textToSend ? 'Analyse demandée via le bouton' : 'Analyse demandée depuis le chat',
            responseText: responseText
          });
        }
      } else {
        throw new Error("Format de réponse OpenRouter invalide.");
      }

    } catch (error) {
      console.error("OpenRouter API Error:", error);
      setErrorMsg(error.message);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        sender: 'bot',
        text: `Erreur : ${error.message || "Impossible de contacter l'assistant IA. Veuillez vérifier votre clé API dans le fichier .env."}`
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  // Process text for basic Markdown support (bold text, bullets)
  const renderFormattedText = (text) => {
    if (!text) return null;
    
    return text.split('\n').map((line, lineIndex) => {
      let element = line;
      
      // Parse bold tags **text**
      const boldRegex = /\*\*(.*?)\*\*/g;
      if (boldRegex.test(line)) {
        const parts = line.split(boldRegex);
        element = parts.map((part, partIndex) => {
          if (partIndex % 2 === 1) {
            return <strong key={partIndex} style={{ color: 'var(--color-cyan)', fontWeight: 600 }}>{part}</strong>;
          }
          return part;
        });
      }

      // Parse bullet points
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const cleanLine = line.replace(/^[-*]\s+/, '');
        let bulletElement = cleanLine;
        if (boldRegex.test(cleanLine)) {
          const parts = cleanLine.split(boldRegex);
          bulletElement = parts.map((part, partIndex) => {
            if (partIndex % 2 === 1) {
              return <strong key={partIndex} style={{ color: 'var(--color-cyan)', fontWeight: 600 }}>{part}</strong>;
            }
            return part;
          });
        }
        return (
          <div key={lineIndex} style={{ display: 'flex', gap: '8px', paddingLeft: '12px', margin: '6px 0', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--color-cyan)', fontSize: '14px', lineHeight: '18px' }}>•</span>
            <div style={{ flexGrow: 1 }}>{bulletElement}</div>
          </div>
        );
      }
      
      return (
        <div key={lineIndex} style={{ minHeight: '1.2em', margin: '4px 0' }}>
          {element}
        </div>
      );
    });
  };

  const hasOpenRouterKey = !!(import.meta.env.VITE_OPENROUTER_API_KEY ? import.meta.env.VITE_OPENROUTER_API_KEY.trim() : '');

  return (
    <div className="glass-card" style={{ maxWidth: '750px', margin: '0 auto' }}>
      <div className="glass-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 className="glass-card-title">
          <Bot size={18} className="logo-icon" />
          Assistant IA Karl — OpenRouter
        </h3>
        <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: hasOpenRouterKey ? 'var(--color-emerald)' : 'var(--color-rose)' }}></span>
          {hasOpenRouterKey ? 'OpenRouter Activé' : 'API Non Configurée'}
        </span>
      </div>

      <div className="chat-container" style={{ display: 'flex', flexDirection: 'column', height: '450px' }}>
        {/* Chat History */}
        <div className="chat-messages" style={{ flexGrow: 1, padding: '16px', overflowY: 'auto' }}>
          {messages.map(msg => (
            <div key={msg.id} className={`chat-bubble ${msg.sender}`} style={{ marginBottom: '12px' }}>
              <div style={{ whiteSpace: 'pre-line' }}>{renderFormattedText(msg.text)}</div>
            </div>
          ))}
          
          {isTyping && (
            <div className="chat-bubble bot" style={{ display: 'flex', gap: '4px', padding: '12px', width: 'fit-content' }}>
              <span className="dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-secondary)', animation: 'pulse 1s infinite' }}></span>
              <span className="dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-secondary)', animation: 'pulse 1s infinite 0.2s' }}></span>
              <span className="dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-secondary)', animation: 'pulse 1s infinite 0.4s' }}></span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick actions & error alerts */}
        {errorMsg && (
          <div style={{ padding: '8px 16px', background: 'rgba(239, 68, 68, 0.1)', borderTop: '1px solid rgba(239, 68, 68, 0.2)', color: 'var(--color-rose)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} />
            <span style={{ wordBreak: 'break-word' }}>{errorMsg}</span>
          </div>
        )}

        <div style={{ padding: '8px 12px', display: 'flex', justifyContent: 'center', background: 'rgba(0, 0, 0, 0.15)', borderTop: '1px solid var(--border-light)' }}>
          {!poolConfigValidated ? (
            <div style={{ 
              width: '100%', 
              padding: '10px 16px', 
              background: 'rgba(245, 158, 11, 0.1)', 
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '6px',
              color: 'var(--color-amber)',
              fontSize: '12px',
              textAlign: 'center',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={14} />
              <span>Valider la configuration du bassin dans le calculateur de dosage d'abord</span>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                onClick={() => {
                  handleSendMessage("Karl, lance une analyse complète de la télémétrie de l'eau s'il te plaît.");
                }} 
                disabled={isTyping}
                className="chat-btn-analyze"
                style={{ width: 'auto', padding: '6px 16px', fontSize: '12px' }}
              >
                <Sparkles size={14} />
                Analyser la Télémétrie en Direct
              </button>

              {lastAnalysisToSave && (
                <button 
                  onClick={handleSaveAnalysis}
                  disabled={isSavingAnalysis || isTyping}
                  className="chat-btn-analyze"
                  style={{ 
                    width: 'auto', 
                    padding: '6px 16px', 
                    fontSize: '12px', 
                    background: 'rgba(16, 185, 129, 0.2)', 
                    borderColor: 'var(--color-emerald)', 
                    color: 'var(--color-emerald)'
                  }}
                >
                  {isSavingAnalysis ? 'Enregistrement...' : 'Enregistrer le diagnostic'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="chat-input-bar" style={{ display: 'flex', padding: '12px', background: 'rgba(0, 0, 0, 0.3)', borderTop: '1px solid var(--border-light)', gap: '8px' }}>
          <input 
            type="text"
            className="form-input"
            style={{ flexGrow: 1, background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-light)', borderRadius: '6px', color: 'var(--text-primary)', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
            placeholder="Posez une question à Karl..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyPress}
            disabled={isTyping}
          />
          <button 
            onClick={() => handleSendMessage()} 
            disabled={isTyping || !inputText.trim()}
            style={{ 
              background: 'var(--color-cyan)', 
              color: '#000', 
              border: 'none', 
              borderRadius: '6px', 
              width: '40px', 
              height: '40px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              cursor: 'pointer',
              opacity: (isTyping || !inputText.trim()) ? 0.5 : 1,
              transition: 'opacity 0.2s'
            }}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
