import React, { useState, useEffect } from 'react';
import { Scale, Check, Beaker, Ruler, Droplets, Sparkles, Loader2, AlertCircle, ShieldAlert, Cpu, Activity, Thermometer, X, Save } from 'lucide-react';
import { saveDosageCalculation, savePumpActivity } from '../services/poolDataService';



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
  const [calculatedResults, setCalculatedResults] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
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



  const handleCalculateDosage = () => {
    if (!poolConfigValidated) {
      alert("Veuillez d'abord valider les paramètres du bassin.");
      return;
    }

    setErrorMessage("");
    setCalculatedResults(null);
    
    // V = Volume in m3
    const V = (directVolume || 0) / 1000;
    if (V <= 0) {
      setErrorMessage("Veuillez saisir un volume de bassin valide supérieur à 0.");
      return;
    }

    // Formulas:
    // Chlorine: V * 10
    // pH+ (online): max(0, (7.4 - pH) * 150 * V), (offline): V * 10
    // pH- (online): max(0, (pH - 7.4) * 150 * V), (offline): V * 10
    // Flocculant: (V / 100) * 0.5
    // Algicide: (V / 100) * 0.5

    const chlore = V * 10;
    const phPlus = isConnected && telemetry.ph !== undefined
      ? Math.max(0, (7.4 - telemetry.ph) * 150 * V)
      : V * 10;
    const phMinus = isConnected && telemetry.ph !== undefined
      ? Math.max(0, (telemetry.ph - 7.4) * 150 * V)
      : V * 10;
    const floculant = (V / 100) * 0.5;
    const algicide = (V / 100) * 0.5;

    setCalculatedResults({
      sensorData: {
        isConnected,
        ph: isConnected ? telemetry.ph : null,
        temperature: isConnected ? telemetry.temperature : null,
        turbidity: isConnected ? telemetry.turbidity : null,
        waterLevel: isConnected ? telemetry.niveau_eau : null,
      },
      dosageData: {
        volume_m3: V,
        chlore_g: chlore,
        ph_plus_g: phPlus,
        ph_minus_g: phMinus,
        floculant_l: floculant,
        algicide_l: algicide,
      }
    });

    addSystemLog(`Calcul automatique effectué (Volume: ${V.toFixed(2)} m³)`, 'action');
  };

  const handleSaveDosage = async () => {
    if (!supabaseConnected || !poolConfigId || !calculatedResults) return;

    setIsSaving(true);
    try {
      const { sensorData, dosageData } = calculatedResults;
      const doses = {
        chlore: dosageData.chlore_g,
        phPlus: dosageData.ph_plus_g,
        phMinus: dosageData.ph_minus_g,
        floculant: dosageData.floculant_l,
        algicide: dosageData.algicide_l
      };

      const telemetryToSave = {
        ph: sensorData.ph,
        turbidity: sensorData.turbidity,
        temperature: sensorData.temperature,
        niveau_eau: sensorData.waterLevel
      };

      await saveDosageCalculation(
        poolConfigId,
        dosageData.volume_m3,
        depth,
        telemetryToSave,
        doses,
        "Calcul par formule automatique standard"
      );

      addSystemLog("Calcul de dosage enregistré sur Supabase.", "info");
      onDosageCalculated?.({ volume: poolVolume });
      setCalculatedResults(null);
      alert("Dosage enregistré avec succès !");
    } catch (err) {
      console.error(err);
      setErrorMessage("Erreur lors de la sauvegarde : " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelDosage = () => {
    setCalculatedResults(null);
    setErrorMessage("");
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
      </div>

      {/* Geometry inputs */}
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <label className="text-[10px] text-cyan-400 font-semibold uppercase tracking-wide">Litre (L)</label>
          <input type="number" step="100" min="0" placeholder="30000" value={directVolume || ''}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              onInvalidate();
              setCalculatedResults(null);
              setDirectVolume(val);
              setVolumeInputMode('direct');
            }}
            className={`${inputCls} !border-cyan-500/30`} />
        </div>

        <div>
          <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Volume (m³)</label>
          <input type="text" readOnly value={(directVolume / 1000).toFixed(2)}
            className={`${inputCls} opacity-70 cursor-default`} />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={onValidate}
          className="btn-primary !py-1.5 !px-3 !text-xs flex items-center gap-1.5 cursor-pointer">
          <Check size={13} /> Valider paramètres
        </button>
        
        <button 
          onClick={handleCalculateDosage} 
          disabled={!poolConfigValidated}
          className="btn-primary !py-1.5 !px-3 !text-xs flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          style={{ background: 'var(--color-cyan)', color: '#000' }}
        >
          <Sparkles size={13} />
          Calculer le Dosage
        </button>
      </div>

      {/* Results / output panel */}
      {errorMessage && (
        <div className="flex items-start gap-2 p-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.04] text-xs text-rose-400 mb-4">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Erreur de calcul</p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {calculatedResults && (
        <div style={{
          padding: '14px',
          background: 'rgba(0, 242, 254, 0.03)',
          border: '1px solid rgba(0, 242, 254, 0.15)',
          borderRadius: '8px',
          marginBottom: '14px',
          fontSize: '12px'
        }}>
          <h4 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-cyan)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Beaker size={14} />
            Résultats du Calcul de Dosage
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            {/* Sensor data column */}
            <div style={{ borderRight: '1px solid rgba(255, 255, 255, 0.06)', paddingRight: '8px' }}>
              <h5 style={{ fontWeight: 600, color: '#fff', marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Données des Capteurs
              </h5>
              <div className="flex flex-col gap-1.5 text-slate-300">
                <div className="flex justify-between">
                  <span>Statut :</span>
                  <span className={calculatedResults.sensorData.isConnected ? 'text-emerald-400' : 'text-amber-400'}>
                    {calculatedResults.sensorData.isConnected ? 'En ligne' : 'Hors ligne (Mode théorique)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>pH :</span>
                  <span className="font-semibold text-white">
                    {calculatedResults.sensorData.ph !== null ? calculatedResults.sensorData.ph.toFixed(2) : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Température :</span>
                  <span className="font-semibold text-white">
                    {calculatedResults.sensorData.temperature !== null ? `${calculatedResults.sensorData.temperature.toFixed(1)} °C` : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Turbidité :</span>
                  <span className="font-semibold text-white">
                    {calculatedResults.sensorData.turbidity !== null ? `${calculatedResults.sensorData.turbidity.toFixed(2)} NTU` : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Niveau d'eau :</span>
                  <span className="font-semibold text-white">
                    {calculatedResults.sensorData.waterLevel || 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            {/* Dosage data column */}
            <div>
              <h5 style={{ fontWeight: 600, color: '#fff', marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Dosage Recommandé
              </h5>
              <div className="flex flex-col gap-1.5 text-slate-300">
                <div className="flex justify-between">
                  <span>Chlore :</span>
                  <span className="font-semibold text-cyan-400">{calculatedResults.dosageData.chlore_g.toFixed(0)} g</span>
                </div>
                <div className="flex justify-between">
                  <span>pH Plus :</span>
                  <span className="font-semibold text-emerald-400">{calculatedResults.dosageData.ph_plus_g.toFixed(0)} g</span>
                </div>
                <div className="flex justify-between">
                  <span>pH Moins :</span>
                  <span className="font-semibold text-rose-400">{calculatedResults.dosageData.ph_minus_g.toFixed(0)} g</span>
                </div>
                <div className="flex justify-between">
                  <span>Floculant :</span>
                  <span className="font-semibold text-violet-400">{calculatedResults.dosageData.floculant_l.toFixed(2)} L</span>
                </div>
                <div className="flex justify-between">
                  <span>Algicide :</span>
                  <span className="font-semibold text-teal-400">{calculatedResults.dosageData.algicide_l.toFixed(2)} L</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons inside the results block */}
          <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
            <button
              onClick={handleCancelDosage}
              className="btn-secondary !py-1 !px-2.5 !text-xs flex items-center gap-1.5 cursor-pointer text-slate-300 hover:text-white"
            >
              <X size={12} /> Annuler
            </button>
            <button
              onClick={handleSaveDosage}
              disabled={isSaving}
              className="btn-primary !py-1 !px-3 !text-xs flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              style={{ background: 'var(--color-cyan)', color: '#000' }}
            >
              {isSaving ? (
                <>
                  <Loader2 size={12} className="animate-spin" /> Enregistrement...
                </>
              ) : (
                <>
                  <Save size={12} /> Enregistrer
                </>
              )}
            </button>
          </div>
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
