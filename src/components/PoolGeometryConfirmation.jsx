import React, { useState } from 'react';
import { AlertCircle, Check, Settings2, Info } from 'lucide-react';

export default function PoolGeometryConfirmation({
  poolType,
  setPoolType,
  length,
  setLength,
  width,
  setWidth,
  depth,
  setDepth,
  directVolume,
  setDirectVolume,
  volumeInputMode,
  setVolumeInputMode,
  poolVolume,
  onConfirm,
  addSystemLog
}) {
  const [showModal, setShowModal] = useState(true);

  const handleConfirm = () => {
    if (volumeInputMode === 'direct') {
      if (!directVolume || parseFloat(directVolume) <= 0) {
        alert('Veuillez entrer une quantité d\'eau valide (> 0 litres)');
        return;
      }
    } else {
      if (!length || !width || !depth || parseFloat(length) <= 0 || parseFloat(width) <= 0 || parseFloat(depth) <= 0) {
        alert('Veuillez entrer des dimensions valides (> 0)');
        return;
      }
    }

    addSystemLog(`✓ Géométrie de piscine confirmée : ${poolType.toUpperCase()} - Volume: ${poolVolume.toFixed(2)} m³`, 'action');
    onConfirm();
    setShowModal(false);
  };

  const getPoolTypeLabel = (type) => {
    const labels = {
      rectangulaire: 'Rectangulaire',
      circulaire: 'Circulaire',
      ovale: 'Ovale'
    };
    return labels[type] || type;
  };

  if (!showModal) return null;

  return (
    <div className="geometry-modal-overlay">
      <div className="geometry-modal">
        <div className="modal-header">
          <Settings2 size={24} />
          <h2>Configuration de la Piscine</h2>
          <AlertCircle size={20} style={{ color: 'var(--color-amber)', marginLeft: 'auto' }} />
        </div>

        <div className="modal-body">
          <p className="modal-instruction">
            Avant de pouvoir analyser votre bassin, je dois d'abord confirmer sa géométrie et son volume. 
            Ces paramètres sont essentiels pour calculer les dosages appropriés.
          </p>

          <div className="geometry-section">
            <label className="form-label">Type de Piscine</label>
            <div className="pool-type-grid">
              {['rectangulaire', 'circulaire', 'ovale'].map(type => (
                <button
                  key={type}
                  onClick={() => setPoolType(type)}
                  className={`pool-type-btn ${poolType === type ? 'active' : ''}`}
                  style={{
                    borderColor: poolType === type ? 'var(--color-sky)' : 'var(--border-light)',
                    background: poolType === type ? 'rgba(14,165,233,0.1)' : 'transparent',
                    color: poolType === type ? 'var(--color-sky)' : 'var(--text-secondary)'
                  }}
                >
                  {getPoolTypeLabel(type)}
                </button>
              ))}
            </div>
          </div>

          <div className="geometry-section">
            <label className="form-label">Mode de Volume</label>
            <div className="volume-mode-grid">
              <button
                onClick={() => setVolumeInputMode('direct')}
                className={`volume-mode-btn ${volumeInputMode === 'direct' ? 'active' : ''}`}
                style={{
                  borderColor: volumeInputMode === 'direct' ? 'var(--color-emerald)' : 'var(--border-light)',
                  background: volumeInputMode === 'direct' ? 'rgba(16,185,129,0.1)' : 'transparent',
                  color: volumeInputMode === 'direct' ? 'var(--color-emerald)' : 'var(--text-secondary)'
                }}
              >
                Volume connu (L)
              </button>
              <button
                onClick={() => setVolumeInputMode('dimensions')}
                className={`volume-mode-btn ${volumeInputMode === 'dimensions' ? 'active' : ''}`}
                style={{
                  borderColor: volumeInputMode === 'dimensions' ? 'var(--color-violet)' : 'var(--border-light)',
                  background: volumeInputMode === 'dimensions' ? 'rgba(139,92,246,0.1)' : 'transparent',
                  color: volumeInputMode === 'dimensions' ? 'var(--color-violet)' : 'var(--text-secondary)'
                }}
              >
                Dimensions
              </button>
            </div>
          </div>

          <div className="geometry-section">
            {volumeInputMode === 'direct' ? (
              <div>
                <label htmlFor="direct-volume" className="form-label">Quantité d'eau (litres)</label>
                <input
                  id="direct-volume"
                  type="number"
                  min="0"
                  step="100"
                  value={directVolume}
                  onChange={(e) => setDirectVolume(e.target.value)}
                  className="form-input"
                  placeholder="Ex: 30000"
                />
              </div>
            ) : (
              <div>
                <div className="dimension-inputs">
                  <div>
                    <label htmlFor="length" className="form-label">
                      {poolType === 'circulaire' ? 'Diamètre (m)' : 'Longueur (m)'}
                    </label>
                    <input
                      id="length"
                      type="number"
                      min="0"
                      step="0.1"
                      value={length}
                      onChange={(e) => setLength(parseFloat(e.target.value))}
                      className="form-input"
                    />
                  </div>
                  {poolType !== 'circulaire' && (
                    <div>
                      <label htmlFor="width" className="form-label">Largeur (m)</label>
                      <input
                        id="width"
                        type="number"
                        min="0"
                        step="0.1"
                        value={width}
                        onChange={(e) => setWidth(parseFloat(e.target.value))}
                        className="form-input"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="depth" className="form-label">Profondeur d'eau (m)</label>
                    <input
                      id="depth"
                      type="number"
                      min="0"
                      step="0.1"
                      value={depth}
                      onChange={(e) => setDepth(parseFloat(e.target.value))}
                      className="form-input"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="geometry-summary">
            <div className="summary-box">
              <span className="summary-label">Type:</span>
              <span className="summary-value">{getPoolTypeLabel(poolType)}</span>
            </div>
            <div className="summary-box">
              <span className="summary-label">Volume utilisé:</span>
              <span className="summary-value">{poolVolume.toFixed(2)} m³</span>
            </div>
          </div>

          <p className="geometry-note flex items-start gap-1.5 text-xs text-slate-400 bg-white/[0.02] p-3 rounded-lg border border-white/[0.04]">
            <Info size={16} className="text-cyan-400 shrink-0 mt-0.5" />
            <span>
              <strong>Note importante:</strong> Si vous utilisez le mode volume connu, saisissez la quantité d'eau en litres. Le système convertit automatiquement en m³ pour les calculs de dosage.
            </span>
          </p>
        </div>

        <div className="modal-footer">
          <button
            onClick={handleConfirm}
            className="btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              justifyContent: 'center'
            }}
          >
            <Check size={18} />
            Confirmer la Géométrie
          </button>
        </div>
      </div>
    </div>
  );
}
