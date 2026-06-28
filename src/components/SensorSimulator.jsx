import React from 'react';
import { Cpu, Play, Pause, RefreshCw, AlertCircle } from 'lucide-react';

export default function SensorSimulator({ 
  connectionMode, 
  setConnectionMode, 
  telemetry, 
  updateTelemetryValue,
  poolConfigValidated = false,
  mqttEnabled = false
}) {
  const isSimulating = connectionMode === 'SIMULATOR';

  const handleToggleSimulation = () => {
    if (!poolConfigValidated) return;
    if (isSimulating) {
      setConnectionMode(mqttEnabled ? 'MQTT' : 'DISCONNECTED');
    } else {
      setConnectionMode('SIMULATOR');
    }
  };

  const setOptimal = () => {
    updateTelemetryValue('ph', 7.42);
    updateTelemetryValue('temperature', 26.4);
    updateTelemetryValue('turbidity', 0.24);
    updateTelemetryValue('tds', 820);
    updateTelemetryValue('niveau_eau', 'OK');
  };

  const triggerWaterLeak = () => {
    updateTelemetryValue('niveau_eau', 'BAS');
  };

  const triggerTurbidityFault = () => {
    updateTelemetryValue('turbidity', 2.85);
  };

  const triggerPhDrift = () => {
    updateTelemetryValue('ph', 8.45);
  };

  return (
    <div className="glass-card !p-4">
      <div className="flex justify-between items-center gap-2 mb-3 pb-2 border-b border-white/[0.06]">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Cpu size={15} className="text-cyan-400" />
          Simulateur ESP32
        </h3>
        <button 
          onClick={handleToggleSimulation}
          disabled={!poolConfigValidated}
          className={`btn-primary ${isSimulating ? 'active' : ''}`}
          style={{ 
            background: isSimulating ? 'var(--grad-amber)' : 'var(--grad-cyan-blue)',
            color: isSimulating ? 'white' : '#000',
            fontSize: '11px',
            padding: '6px 10px',
            opacity: poolConfigValidated ? 1 : 0.5,
            cursor: poolConfigValidated ? 'pointer' : 'not-allowed'
          }}
        >
          {isSimulating ? <Pause size={14} /> : <Play size={14} />}
          {isSimulating ? 'Arrêter Simulateur' : 'Lancer Simulateur'}
        </button>
      </div>

      {!poolConfigValidated ? (
        <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--color-amber)', background: 'rgba(245,158,11,0.06)', borderRadius: '8px', border: '1px solid rgba(245,158,11,0.2)' }}>
          <AlertCircle size={28} style={{ marginBottom: '10px' }} />
          <p style={{ fontSize: '13px', fontWeight: 600 }}>Simulateur verrouillé</p>
          <p style={{ fontSize: '12px', marginTop: '6px', color: 'var(--text-muted)' }}>
            Validez d'abord la configuration du bassin dans le calculateur de dosage.
          </p>
        </div>
      ) : !isSimulating ? (
        <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-secondary)' }}>
          <AlertCircle size={32} style={{ color: 'var(--text-muted)', marginBottom: '12px' }} />
          <p style={{ fontSize: '14px', marginBottom: '8px' }}>Le simulateur local est actuellement éteint.</p>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Activez-le pour envoyer des flux de données virtuels aux indicateurs de télémétrie.
          </p>
        </div>
      ) : (
        <div className="simulator-controls">
          <div className="slider-group">
            <div className="slider-header">
              <span className="slider-label">Simuler pH</span>
              <span className="slider-val">{telemetry.ph.toFixed(2)} pH</span>
            </div>
            <input 
              type="range" 
              min="3" 
              max="11" 
              step="0.05"
              value={telemetry.ph}
              onChange={(e) => updateTelemetryValue('ph', parseFloat(e.target.value))}
              className="slider-input"
            />
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <span className="slider-label">Simuler Température</span>
              <span className="slider-val">{telemetry.temperature.toFixed(1)} °C</span>
            </div>
            <input 
              type="range" 
              min="15" 
              max="38" 
              step="0.2"
              value={telemetry.temperature}
              onChange={(e) => updateTelemetryValue('temperature', parseFloat(e.target.value))}
              className="slider-input"
            />
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <span className="slider-label">Simuler Turbidité</span>
              <span className="slider-val">{telemetry.turbidity.toFixed(2)} NTU</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max="3" 
              step="0.05"
              value={telemetry.turbidity}
              onChange={(e) => updateTelemetryValue('turbidity', parseFloat(e.target.value))}
              className="slider-input"
            />
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <span className="slider-label">Simuler Conductivité/TDS</span>
              <span className="slider-val">{telemetry.tds} ppm</span>
            </div>
            <input 
              type="range" 
              min="200" 
              max="2200" 
              step="10"
              value={telemetry.tds}
              onChange={(e) => updateTelemetryValue('tds', parseInt(e.target.value))}
              className="slider-input"
            />
          </div>

          <div className="slider-group">
            <div className="slider-header" style={{ marginBottom: 0 }}>
              <span className="slider-label">Simuler Capteur de Profondeur</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  onClick={() => updateTelemetryValue('niveau_eau', 'OK')}
                  className={`btn-secondary ${telemetry.niveau_eau === 'OK' ? 'active' : ''}`}
                  style={{ 
                    padding: '4px 10px', 
                    fontSize: '11px', 
                    borderRadius: '4px',
                    borderColor: telemetry.niveau_eau === 'OK' ? 'var(--color-emerald)' : 'var(--border-light)',
                    background: telemetry.niveau_eau === 'OK' ? 'rgba(16,185,129,0.1)' : 'transparent',
                    color: telemetry.niveau_eau === 'OK' ? 'var(--color-emerald)' : 'var(--text-secondary)'
                  }}
                >
                  Profondeur OK
                </button>
                <button 
                  onClick={() => updateTelemetryValue('niveau_eau', 'BAS')}
                  className={`btn-secondary ${telemetry.niveau_eau === 'BAS' ? 'active' : ''}`}
                  style={{ 
                    padding: '4px 10px', 
                    fontSize: '11px', 
                    borderRadius: '4px',
                    borderColor: telemetry.niveau_eau === 'BAS' ? 'var(--color-rose)' : 'var(--border-light)',
                    background: telemetry.niveau_eau === 'BAS' ? 'rgba(239,68,68,0.1)' : 'transparent',
                    color: telemetry.niveau_eau === 'BAS' ? 'var(--color-rose)' : 'var(--text-secondary)'
                  }}
                >
                  Profondeur BASSE
                </button>
              </div>
            </div>
          </div>

          {/* Quick anomalies presets */}
          <div style={{ marginTop: '8px' }}>
            <span className="form-label" style={{ fontSize: '11px' }}>Simulations d'Incidents Prédéfinies</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button 
                onClick={triggerWaterLeak}
                className="btn-secondary"
                style={{ padding: '6px 10px', fontSize: '11px', flexGrow: 1, borderColor: 'rgba(239,68,68,0.2)' }}
              >
                Fuite / Manque d'Eau
              </button>
              <button 
                onClick={triggerTurbidityFault}
                className="btn-secondary"
                style={{ padding: '6px 10px', fontSize: '11px', flexGrow: 1, borderColor: 'rgba(0,242,254,0.2)' }}
              >
                Eau Trouble (Algue/Filtre)
              </button>
              <button 
                onClick={triggerPhDrift}
                className="btn-secondary"
                style={{ padding: '6px 10px', fontSize: '11px', flexGrow: 1, borderColor: 'rgba(139,92,246,0.2)' }}
              >
                Dérive pH Basique
              </button>
              <button 
                onClick={setOptimal}
                className="btn-secondary"
                style={{ 
                  padding: '6px 10px', 
                  fontSize: '11px', 
                  flexGrow: 1, 
                  borderColor: 'rgba(16,185,129,0.3)',
                  background: 'rgba(16,185,129,0.05)',
                  color: 'var(--color-emerald)'
                }}
              >
                <RefreshCw size={10} style={{ marginRight: '4px' }} />
                Rétablir Eau Saine
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
