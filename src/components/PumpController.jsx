import React, { useState, useEffect } from 'react';
import { Scale, Check, Beaker, Ruler, Droplets, Sparkles, Loader2, AlertCircle, ShieldAlert, Cpu } from 'lucide-react';
import { saveDosageCalculation, savePumpActivity } from '../services/poolDataService';

const PRODUCT_CATALOG = {
  desinfection: {
    label: "Désinfection",
    products: [
      { id: "chlore_lent", label: "Galets de chlore lent", desc: "Éliminent les bactéries, virus, algues et autres micro-organismes (traitement continu)." },
      { id: "chlore_choc", label: "Chlore choc", desc: "Pour une désinfection rapide (traitement curatif)." },
      { id: "chlore_liquide", label: "Chlore liquide", desc: "Pour une désinfection rapide et immédiate." },
      { id: "brome", label: "Brome", desc: "Alternative au chlore. Plus stable à haute température et pH élevé." },
      { id: "oxygene_actif", label: "Oxygène actif", desc: "Traitement doux sans chlore, souvent pour petites piscines." }
    ]
  },
  correction_ph: {
    label: "Correction du pH",
    products: [
      { id: "ph_plus", label: "pH Plus", desc: "Augmente le pH (idéal compris entre 7,2 et 7,6)." },
      { id: "ph_moins", label: "pH Moins", desc: "Diminue le pH (idéal compris entre 7,2 et 7,6)." }
    ]
  },
  correction_tac: {
    label: "Correction de l'alcalinité (TAC)",
    products: [
      { id: "tac_plus", label: "TAC Plus", desc: "Stabilise le pH en augmentant l'alcalinité de l'eau." }
    ]
  },
  correction_th: {
    label: "Correction de la dureté (TH)",
    products: [
      { id: "correcteur_durete", label: "Correcteur de dureté", desc: "Augmente la dureté si l'eau est trop douce." },
      { id: "sequestrant_calcaire", label: "Séquestrant calcaire", desc: "Réduit et prévient les dépôts de calcaire." }
    ]
  },
  anti_algues: {
    label: "Contre les algues",
    products: [
      { id: "anti_algues", label: "Anti-algues", desc: "Préventif ou curatif contre la prolifération d'algues." }
    ]
  },
  clarification: {
    label: "Clarification",
    products: [
      { id: "floculant", label: "Floculant", desc: "Regroupe les petites particules pour faciliter la filtration." },
      { id: "clarifiant", label: "Clarifiant", desc: "Améliore la limpidité et la transparence de l'eau." }
    ]
  },
  traitement_choc: {
    label: "Traitement choc",
    products: [
      { id: "chlore_choc_t", label: "Chlore choc (choc)", desc: "Utilisé lorsque l'eau devient verte ou trouble." },
      { id: "brome_choc", label: "Brome choc (choc)", desc: "Désinfection choc sans chlore (bromé)." },
      { id: "oxygene_choc", label: "Oxygène actif choc (choc)", desc: "Traitement choc écologique sans chlore." }
    ]
  },
  specifique: {
    label: "Produits spécifiques",
    products: [
      { id: "anti_calcaire", label: "Anti-calcaire", desc: "Prévient l'entartrage des parois et filtres." },
      { id: "anti_metaux", label: "Anti-métaux", desc: "Élimine les ions métalliques dissous dans l'eau." },
      { id: "anti_mousse", label: "Anti-mousse", desc: "Évite la formation de mousse en surface." },
      { id: "hivernage", label: "Hivernage", desc: "Protège l'eau et le bassin durant la saison froide." },
      { id: "nettoyant_filtre", label: "Nettoyant filtre", desc: "Élimine les impuretés grasses accumulées dans le filtre." },
      { id: "detartrant_filtre", label: "Détartrant filtre", desc: "Élimine le calcaire incrusté dans le sable ou la cartouche." }
    ]
  }
};

export default function PumpController({ 
  isConnected,
  telemetry, 
  pumpStates, 
  setPumpStates, 
  addSystemLog,
  volumeInputMode,
  setVolumeInputMode,
  directVolume,
  setDirectVolume,
  length,
  setLength,
  width,
  setWidth,
  depth,
  setDepth,
  poolType,
  setPoolType,
  poolVolume,
  poolConfigValidated,
  onValidate,
  onInvalidate,
  onDosageCalculated,
  poolConfigId,
  supabaseConnected
}) {

  const [pumpTimers, setPumpTimers] = useState({ phPlus: 0, phMinus: 0, filtration: 0, algicide: 0 });
  const [selectedCategory, setSelectedCategory] = useState("desinfection");
  const [selectedProduct, setSelectedProduct] = useState("chlore_lent");
  const [targetNotes, setTargetNotes] = useState("");
  const [aiResult, setAiResult] = useState("");
  const [isCalculating, setIsCalculating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const waterLevelIsLow = telemetry.niveau_eau === 'BAS';

  const getPumpLabel = (key) => {
    switch (key) {
      case 'phPlus': return 'Pompe pH+';
      case 'phMinus': return 'Pompe pH-';
      case 'filtration': return 'Filtration + Floculant';
      case 'algicide': return 'Pompe Algicide';
      default: return key;
    }
  };

  const getApiKeys = () => {
    const key = import.meta.env.GEMINI_API_KEY;
    const bkp = import.meta.env.GEMINI_API_KEY_BKP || import.meta.env.GEMINI_API_KEY_BACKUP;
    const clean = (k) => k ? k.replace(/['"]/g, '').trim() : '';
    const keys = [];
    if (clean(key)) keys.push(clean(key));
    if (clean(bkp) && clean(bkp) !== clean(key)) keys.push(clean(bkp));
    return keys;
  };

  const handleFieldChange = (setter) => (value) => {
    onInvalidate();
    setAiResult("");
    setter(value);
  };

  const switchVolumeMode = (mode) => {
    onInvalidate();
    setAiResult("");
    setVolumeInputMode(mode);
  };

  useEffect(() => {
    if (waterLevelIsLow && isConnected) {
      const activePumps = Object.keys(pumpStates).filter(k => pumpStates[k]);
      if (activePumps.length > 0) {
        setPumpStates({ phPlus: false, phMinus: false, filtration: false, algicide: false });
        setPumpTimers({ phPlus: 0, phMinus: 0, filtration: 0, algicide: 0 });
        addSystemLog("SÉCURITÉ : Profondeur d'eau BASSE détectée. Arrêt immédiat de toutes les pompes !", "error");
      }
    }
  }, [waterLevelIsLow, pumpStates, isConnected, addSystemLog, setPumpStates]);

  useEffect(() => {
    const interval = setInterval(() => {
      setPumpTimers(prev => {
        const next = { ...prev };
        let changed = false;
        Object.keys(next).forEach(pumpKey => {
          if (next[pumpKey] > 0) {
            next[pumpKey] -= 1;
            changed = true;
            if (next[pumpKey] === 0) {
              setPumpStates(p => ({ ...p, [pumpKey]: false }));
              addSystemLog(`SÉCURITÉ : Limite de 60s atteinte pour la pompe ${getPumpLabel(pumpKey)}.`, "warn");
            }
          }
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [pumpStates, addSystemLog, setPumpStates]);

  const handleCalculateDosageAI = async () => {
    if (!poolConfigValidated) {
      alert("Veuillez d'abord valider les paramètres du bassin.");
      return;
    }

    setIsCalculating(true);
    setErrorMessage("");
    setAiResult("");

    try {
      const keys = getApiKeys();
      if (keys.length === 0) {
        throw new Error("Clé API Gemini non configurée. Veuillez ajouter GEMINI_API_KEY dans votre fichier .env.");
      }

      const category = PRODUCT_CATALOG[selectedCategory];
      const product = category.products.find(p => p.id === selectedProduct);

      const promptText = `Calcule le dosage de produit chimique pour le traitement d'une piscine.
Produit sélectionné : ${product.label}
Catégorie : ${category.label} (Description: ${product.desc})

Informations de la piscine :
- Volume d'eau : ${poolVolume.toFixed(1)} m³
- Type de piscine : ${poolType}
- Dimensions : ${volumeInputMode === 'dimensions' ? `Longueur/Diamètre: ${length}m, Largeur: ${width}m, Profondeur: ${depth}m` : 'Spécifié directement'}

Valeurs actuelles des capteurs (ESP32) :
${isConnected ? `
- pH : ${telemetry.ph?.toFixed(2) || 'N/A'} (valeur cible idéale: 7.2 - 7.6)
- Température : ${telemetry.temperature?.toFixed(1) || 'N/A'} °C
- Turbidité : ${telemetry.turbidity?.toFixed(2) || 'N/A'} NTU (idéal < 0.5 NTU)
- Niveau d'eau : ${telemetry.niveau_eau || 'N/A'}
` : `
- Capteurs HORS LIGNE / Déconnectés. (Calcule le dosage théorique standard pour ce volume d'eau en supposant des conditions normales et donne les conseils associés).
`}

Notes additionnelles / Contexte de l'utilisateur : ${targetNotes || "Aucune note spécifique."}

Directives de réponse :
1. Donne la quantité précise de produit recommandée en grammes, litres ou nombre de galets.
2. Fournis un plan d'action étape par étape succinct et clair en français.
3. Ajoute les précautions de sécurité essentielles (ex: temps de filtration requis, dilution, évitement de baignade immédiate).
4. Reste extrêmement synthétique, utilise des puces et du texte en gras pour une lecture rapide.`;

      const chatHistory = [
        {
          role: 'user',
          parts: [{ text: promptText }]
        }
      ];

      const candidates = [
        { version: 'v1beta', model: 'gemini-2.5-flash' },
        { version: 'v1beta', model: 'gemini-2.0-flash' },
        { version: 'v1beta', model: 'gemini-2.5-pro' }
      ];

      let responseText = "";
      let success = false;
      let firstError = null;

      for (const key of keys) {
        for (const candidate of candidates) {
          try {
            const bodyPayload = {
              contents: chatHistory,
              systemInstruction: {
                parts: [{ text: "Tu es Karl, un assistant expert en dosage chimique de l'eau de piscine. Tu calcules des dosages précis et donnes des directives courtes et sécuritaires." }]
              }
            };

            const res = await fetch(
              `https://generativelanguage.googleapis.com/${candidate.version}/models/${candidate.model}:generateContent?key=${key}`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(bodyPayload)
              }
            );

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData?.error?.message || `HTTP ${res.status}`);
            }

            const data = await res.json();
            const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (textOut) {
              responseText = textOut;
              success = true;
              break;
            } else {
              throw new Error("Format de réponse invalide.");
            }
          } catch (err) {
            console.warn(`Modèle ${candidate.model} a échoué:`, err.message);
            if (!firstError) firstError = err;
          }
        }
        if (success) break;
      }

      if (success) {
        setAiResult(responseText);
        addSystemLog(`Calcul de dosage IA effectué pour ${product.label}`, 'action');
        // Save to Supabase
        if (supabaseConnected && poolConfigId) {
          const doses = { chlore: 0, phPlus: 0, phMinus: 0, floculant: 0, algicide: 0 };
          if (selectedProduct === 'chlore_lent' || selectedProduct === 'chlore_choc' || selectedProduct === 'chlore_choc_choc' || selectedProduct === 'chlore_liquide') {
            doses.chlore = poolVolume * 10;
          } else if (selectedProduct === 'ph_plus') {
            doses.phPlus = telemetry.ph ? Math.max(0, (7.4 - telemetry.ph) * 150 * poolVolume) : poolVolume * 10;
          } else if (selectedProduct === 'ph_moins') {
            doses.phMinus = telemetry.ph ? Math.max(0, (telemetry.ph - 7.4) * 150 * poolVolume) : poolVolume * 10;
          } else if (selectedProduct === 'floculant' || selectedProduct === 'clarifiant') {
            doses.floculant = (poolVolume / 100) * 0.5;
          } else if (selectedProduct === 'anti_algues') {
            doses.algicide = (poolVolume / 100) * 0.5;
          }
          await saveDosageCalculation(
            poolConfigId,
            poolVolume,
            depth,
            telemetry,
            doses,
            `Produit: ${product.label}. Conseils IA: ${responseText}`
          );
        }

        onDosageCalculated?.({ product: product.label, volume: poolVolume });
      } else {
        throw firstError || new Error("Erreur de communication avec l'assistant IA.");
      }
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message);
    } finally {
      setIsCalculating(false);
    }
  };

  const handleTogglePump = async (pumpKey) => {
    if (!isConnected) return;
    const isCurrentlyActive = pumpStates[pumpKey];
    if (isCurrentlyActive) {
      const elapsed = 60 - pumpTimers[pumpKey];
      setPumpStates(prev => ({ ...prev, [pumpKey]: false }));
      setPumpTimers(prev => ({ ...prev, [pumpKey]: 0 }));
      addSystemLog(`Commande : Arrêt manuel de ${getPumpLabel(pumpKey)}`, 'action');
      if (supabaseConnected && poolConfigId) {
        await savePumpActivity(poolConfigId, pumpKey, 'OFF', 'manual', elapsed, telemetry);
      }
    } else {
      if (waterLevelIsLow && pumpKey !== 'filtration') {
        alert("Action impossible : Niveau d'eau bas détecté !");
        return;
      }
      setPumpStates(prev => ({ ...prev, [pumpKey]: true }));
      setPumpTimers(prev => ({ ...prev, [pumpKey]: 60 }));
      addSystemLog(`Commande : Activation 60s de ${getPumpLabel(pumpKey)}`, 'action');
      if (supabaseConnected && poolConfigId) {
        await savePumpActivity(poolConfigId, pumpKey, 'ON', 'manual', 60, telemetry);
      }
    }
  };

  // Helper to render formatted markdown-like text
  const renderFormattedText = (text) => {
    if (!text) return null;
    return text.split('\n').map((line, idx) => {
      let element = line;
      const boldRegex = /\*\*(.*?)\*\*/g;
      if (boldRegex.test(line)) {
        const parts = line.split(boldRegex);
        element = parts.map((part, pIdx) => {
          if (pIdx % 2 === 1) {
            return <strong key={pIdx} style={{ color: 'var(--color-cyan)', fontWeight: 600 }}>{part}</strong>;
          }
          return part;
        });
      }
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const clean = line.replace(/^[-*]\s+/, '');
        return (
          <div key={idx} style={{ display: 'flex', gap: '8px', paddingLeft: '12px', margin: '4px 0', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--color-cyan)' }}>•</span>
            <div>
              {boldRegex.test(clean) ? clean.split(boldRegex).map((part, pIdx) => pIdx % 2 === 1 ? <strong key={pIdx} style={{ color: 'var(--color-cyan)', fontWeight: 600 }}>{part}</strong> : part) : clean}
            </div>
          </div>
        );
      }
      return <p key={idx} style={{ margin: '4px 0', fontSize: '13px', lineHeight: '1.4', color: 'var(--text-secondary)' }}>{element}</p>;
    });
  };

  const calculatedVolume = poolType === 'circulaire'
    ? Math.PI * Math.pow(length / 2, 2) * depth
    : poolType === 'ovale' ? length * width * depth * 0.89 : length * width * depth;

  const currentProducts = PRODUCT_CATALOG[selectedCategory]?.products || [];
  const selectedProductObj = currentProducts.find(p => p.id === selectedProduct) || currentProducts[0];

  const handleCategoryChange = (e) => {
    const cat = e.target.value;
    setSelectedCategory(cat);
    const firstProductOfCat = PRODUCT_CATALOG[cat].products[0].id;
    setSelectedProduct(firstProductOfCat);
    setAiResult("");
  };

  const inputCls = "form-input !py-1.5 !px-2.5 !text-sm font-mono";

  return (
    <div className="glass-card !p-4" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header section */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/[0.06]">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Scale size={15} className="text-cyan-400" />
          Calculateur de Dosage & Actionneurs
          {poolConfigValidated && <Check size={12} className="text-emerald-400" />}
        </h3>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={poolType}
            onChange={(e) => { onInvalidate(); setAiResult(""); setPoolType(e.target.value); }}
            className="text-xs font-semibold bg-white/[0.05] border border-white/[0.08] rounded-md px-2 py-1 text-slate-200 outline-none cursor-pointer"
          >
            <option value="rectangulaire">Rectangulaire</option>
            <option value="circulaire">Circulaire</option>
            <option value="ovale">Ovale</option>
          </select>
          <div className="flex rounded-md overflow-hidden border border-white/[0.08] text-[10px] font-bold">
            <button type="button" onClick={() => switchVolumeMode('dimensions')}
              className={`px-2 py-1 flex items-center gap-1 ${volumeInputMode === 'dimensions' ? 'bg-violet-500/20 text-violet-300' : 'text-slate-500 hover:bg-white/[0.04]'}`}>
              <Ruler size={10} /> Dimensions
            </button>
            <button type="button" onClick={() => switchVolumeMode('direct')}
              className={`px-2 py-1 flex items-center gap-1 ${volumeInputMode === 'direct' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-500 hover:bg-white/[0.04]'}`}>
              <Droplets size={10} /> Volume connu (L)
            </button>
          </div>
        </div>
      </div>

      {/* Geometry inputs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 mb-2">
        <div>
          <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Profondeur (m)</label>
          <input type="number" step="0.1" min="0.1" value={depth}
            onChange={(e) => handleFieldChange(setDepth)(parseFloat(e.target.value) || 0)}
            className={inputCls} />
        </div>

        {volumeInputMode === 'direct' ? (
          <div className="col-span-2">
            <label className="text-[10px] text-cyan-400 font-semibold uppercase tracking-wide">Quantité d'eau (litres)</label>
            <input type="number" step="100" min="100" placeholder="30000" value={directVolume || ''}
              onChange={(e) => handleFieldChange(setDirectVolume)(parseFloat(e.target.value) || 0)}
              className={`${inputCls} !border-cyan-500/30`} />
            <p className="text-[10px] text-slate-500 mt-1">Le système convertit automatiquement les litres en m³ pour les calculs.</p>
          </div>
        ) : poolType === 'circulaire' ? (
          <div>
            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Diamètre (m)</label>
            <input type="number" step="0.1" min="0.1" value={length}
              onChange={(e) => handleFieldChange(setLength)(parseFloat(e.target.value) || 0)}
              className={inputCls} />
          </div>
        ) : (
          <>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Long. (m)</label>
              <input type="number" step="0.1" min="0.1" value={length}
                onChange={(e) => handleFieldChange(setLength)(parseFloat(e.target.value) || 0)}
                className={inputCls} />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Larg. (m)</label>
              <input type="number" step="0.1" min="0.1" value={width}
                onChange={(e) => handleFieldChange(setWidth)(parseFloat(e.target.value) || 0)}
                className={inputCls} />
            </div>
          </>
        )}

        {volumeInputMode === 'dimensions' && (
          <div>
            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Volume (m³)</label>
            <input type="text" readOnly value={poolVolume.toFixed(1)}
              className={`${inputCls} opacity-70 cursor-default`} />
          </div>
        )}
      </div>

      {volumeInputMode === 'dimensions' && (
        <p className="text-[10px] text-slate-500 font-mono mb-2">
          = <span className="text-cyan-400">{calculatedVolume.toFixed(2)} m³</span>
        </p>
      )}

      {/* Product selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 mb-3">
        <div>
          <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>1. Catégorie de Traitement</label>
          <select
            value={selectedCategory}
            onChange={handleCategoryChange}
            className="form-input"
            style={{ fontSize: '13px', background: 'rgba(0,0,0,0.2)' }}
          >
            {Object.keys(PRODUCT_CATALOG).map(key => (
              <option key={key} value={key}>{PRODUCT_CATALOG[key].label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>2. Produit de dosage</label>
          <select
            value={selectedProduct}
            onChange={(e) => { setSelectedProduct(e.target.value); setAiResult(""); }}
            className="form-input"
            style={{ fontSize: '13px', background: 'rgba(0,0,0,0.2)' }}
          >
            {currentProducts.map(p => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedProductObj && (
        <div style={{
          padding: '8px 12px',
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid var(--border-light)',
          borderRadius: '6px',
          fontSize: '11.5px',
          color: 'var(--text-secondary)',
          marginBottom: '10px'
        }}>
          <strong>Description :</strong> {selectedProductObj.desc}
        </div>
      )}

      {/* Target/Notes input */}
      <div style={{ marginBottom: '12px' }}>
        <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>Notes additionnelles (ex: eau verte, pH cible 7.3...)</label>
        <input
          type="text"
          value={targetNotes}
          onChange={(e) => setTargetNotes(e.target.value)}
          placeholder="Ex: L'eau est trouble / je veux augmenter le TAC..."
          className="form-input"
          style={{ fontSize: '12.5px', background: 'rgba(255,255,255,0.02)' }}
        />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={onValidate}
          className="btn-primary !py-1.5 !px-3 !text-xs flex items-center gap-1.5">
          <Check size={13} /> Valider paramètres
        </button>
        
        <button 
          onClick={handleCalculateDosageAI} 
          disabled={!poolConfigValidated || isCalculating}
          className="btn-primary !py-1.5 !px-3 !text-xs flex items-center gap-1.5 disabled:opacity-40"
          style={{ background: 'var(--color-cyan)', color: '#000' }}
        >
          {isCalculating ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              Calcul IA...
            </>
          ) : (
            <>
              <Sparkles size={13} />
              Calculer Dosage via Karl (IA)
            </>
          )}
        </button>
      </div>

      {/* Results / AI output panel */}
      {errorMessage && (
        <div className="flex items-start gap-2 p-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.04] text-xs text-rose-400 mb-4">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Erreur de calcul</p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {aiResult && (
        <div style={{
          padding: '16px',
          background: 'rgba(0, 242, 254, 0.03)',
          border: '1px solid rgba(0, 242, 254, 0.15)',
          borderRadius: '8px',
          marginBottom: '16px',
          maxHeight: '220px',
          overflowY: 'auto',
          flexGrow: 1
        }}>
          <h4 style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-cyan)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Beaker size={14} />
            Dosage Recommandé par l'IA Karl
          </h4>
          <div style={{ fontSize: '12px' }}>{renderFormattedText(aiResult)}</div>
        </div>
      )}

      {/* Manual pump control panel (integrated nicely) */}
      <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--border-light)' }}>
        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
          <Cpu size={12} className="text-cyan-400" />
          Contrôle Manuel des Actionneurs (Pompes)
        </h4>

        {!isConnected ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-white/[0.01] p-2.5 rounded-lg border border-white/[0.02]">
            <AlertCircle size={14} />
            <span>Connectez le simulateur ESP32 pour activer le pilotage manuel.</span>
          </div>
        ) : (
          <div className="pumps-grid" style={{ marginTop: '6px' }}>
            {Object.keys(pumpStates).map(pumpKey => {
              const isActive = pumpStates[pumpKey];
              const timer = pumpTimers[pumpKey];
              return (
                <div key={pumpKey} className={`pump-card ${isActive ? 'active' : ''}`} style={{ padding: '10px 14px', gap: '8px' }}>
                  <div className="pump-info">
                    <span className="pump-name" style={{ fontSize: '12px' }}>{getPumpLabel(pumpKey)}</span>
                    <span className="pump-state"></span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-[10px] text-slate-400 font-mono">
                      {isActive ? `Actif (${timer}s)` : 'Inactif'}
                    </span>
                    <button
                      onClick={() => handleTogglePump(pumpKey)}
                      className={`btn-manual-override ${isActive ? 'active' : ''}`}
                      style={{ fontSize: '10px', padding: '4px 8px', width: 'auto' }}
                    >
                      {isActive ? 'Arrêter' : 'Activer 60s'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
