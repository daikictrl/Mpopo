import React, { useState } from 'react';
import { Settings, Info, CheckCircle2 } from 'lucide-react';

export default function CalibrationPanel({ 
  calibParams, 
  setCalibParams, 
  telemetry, 
  isConnected,
  addSystemLog 
}) {
  const [phVolt7, setPhVolt7] = useState(calibParams.phVoltAt7);
  const [phSlopeVal, setPhSlopeVal] = useState(calibParams.phSlope);
  const [turbClear, setTurbClear] = useState(calibParams.turbVoltClear);
  const [turbTurbid, setTurbTurbid] = useState(calibParams.turbVoltTurbid);
  const [showSavedToast, setShowSavedToast] = useState(false);

  const handleSaveCalibration = (e) => {
    e.preventDefault();
    setCalibParams({
      phVoltAt7: parseFloat(phVolt7),
      phSlope: parseFloat(phSlopeVal),
      turbVoltClear: parseFloat(turbClear),
      turbVoltTurbid: parseFloat(turbTurbid)
    });
    addSystemLog("CALIBRATION : Nouveaux coefficients de capteurs appliqués avec succès.", "action");
    setShowSavedToast(true);
    setTimeout(() => setShowSavedToast(false), 3000);
  };

  // Compute current simulated sensor voltage if connected
  // pH = 7 + (Volt - phVoltAt7) / phSlope
  // Volt = phVoltAt7 + (pH - 7) * phSlope
  const getPhVoltage = () => {
    if (!isConnected || telemetry.ph === null) return 1.65;
    return calibParams.phVoltAt7 + (telemetry.ph - 7) * calibParams.phSlope;
  };

  // NTU voltage clear (3V) and turbid (0.5V)
  // Let's assume NTU is linear between 3.0V (0 NTU) and 0.5V (100 NTU)
  // turbidity = 100 * (1 - (Volt - turbVoltTurbid) / (turbVoltClear - turbVoltTurbid))
  // Volt = turbVoltClear - (turbidity/100) * (turbVoltClear - turbVoltTurbid)
  const getTurbidityVoltage = () => {
    if (!isConnected || telemetry.turbidity === null) return 3.0;
    // Map turbidity 0-3 NTU (sensoring range for SEN0189)
    // 0 NTU = Clear Volt, 3 NTU = some voltage drop
    const scale = (telemetry.turbidity / 3); // 0 to 1
    const voltRange = calibParams.turbVoltClear - calibParams.turbVoltTurbid;
    return calibParams.turbVoltClear - scale * (voltRange * 0.4); // scaled drop
  };

  const currentPhVolt = getPhVoltage();
  const currentTurbVolt = getTurbidityVoltage();

  // SVG coordinate calculations for pH graph
  // X: pH (range 3 to 11) -> 30px to 270px
  // Y: Voltage (range 0.5V to 3.0V) -> 170px to 30px
  const getSvgX = (phVal) => {
    return 30 + ((phVal - 3) / (11 - 3)) * 240;
  };

  const getSvgY = (voltVal) => {
    // invert Y for SVG coordinates
    return 170 - ((voltVal - 0.5) / (3.0 - 0.5)) * 140;
  };

  // Points for calibration line
  const p1X = getSvgX(3);
  const p1Y = getSvgY(calibParams.phVoltAt7 + (3 - 7) * calibParams.phSlope);
  const p2X = getSvgX(11);
  const p2Y = getSvgY(calibParams.phVoltAt7 + (11 - 7) * calibParams.phSlope);

  // Current active dot coordinates
  const activeDotX = isConnected ? getSvgX(telemetry.ph || 7) : getSvgX(7);
  const activeDotY = isConnected ? getSvgY(currentPhVolt) : getSvgY(calibParams.phVoltAt7);

  return (
    <div className="glass-card" style={{ maxWidth: '900px', margin: '0 auto' }}>
      <div className="glass-card-header">
        <h3 className="glass-card-title">
          <Settings size={18} className="logo-icon" />
          Calibration des Capteurs Physico-Chimiques
        </h3>
        {showSavedToast && (
          <span style={{ 
            fontSize: '12px', 
            color: 'var(--color-emerald)', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px',
            background: 'rgba(16,185,129,0.1)',
            padding: '4px 8px',
            borderRadius: '4px'
          }}>
            <CheckCircle2 size={12} /> Étalonnage Sauvegardé
          </span>
        )}
      </div>

      <div className="calibration-grid">
        {/* Settings form */}
        <form onSubmit={handleSaveCalibration} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h4 style={{ fontSize: '13px', color: 'var(--color-purple)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Gravity Analog pH Sensor V2
            </h4>
            
            <div className="form-group">
              <label className="form-label">Tension à pH 7 (PH_VOLT_AT_7) en Volts</label>
              <input 
                type="number" 
                step="0.01" 
                min="1.0" 
                max="2.5"
                value={phVolt7} 
                onChange={(e) => setPhVolt7(e.target.value)} 
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Pente du capteur (PH_SLOPE) en V/pH</label>
              <input 
                type="number" 
                step="0.01" 
                max="-0.01" 
                min="-1.0"
                value={phSlopeVal} 
                onChange={(e) => setPhSlopeVal(e.target.value)} 
                className="form-input"
              />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '16px' }}>
            <h4 style={{ fontSize: '13px', color: 'var(--color-cyan)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Capteur de Turbidité SEN0189
            </h4>

            <div className="form-group">
              <label className="form-label">Tension Eau Claire (0 NTU - NTU_VOLT_CLEAR)</label>
              <input 
                type="number" 
                step="0.1" 
                min="2.0" 
                max="5.0"
                value={turbClear} 
                onChange={(e) => setTurbClear(e.target.value)} 
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Tension Eau Très Trouble (100 NTU - NTU_VOLT_TURBID)</label>
              <input 
                type="number" 
                step="0.1" 
                min="0.0" 
                max="1.5"
                value={turbTurbid} 
                onChange={(e) => setTurbTurbid(e.target.value)} 
                className="form-input"
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ marginTop: '8px', alignSelf: 'flex-start' }}>
            Appliquer les Paramètres
          </button>
        </form>

        {/* Real-time slope plot visualizer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
              Courbe d'étalonnage pH : Tension vs Valeur
            </h4>
            <div className="calibration-graph-container">
              <svg className="calibration-line-svg">
                {/* Background grid */}
                <line x1="30" y1="30" x2="270" y2="30" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                <line x1="30" y1="100" x2="270" y2="100" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                <line x1="30" y1="170" x2="270" y2="170" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                
                <line x1="30" y1="170" x2="30" y2="30" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                <line x1="150" y1="170" x2="150" y2="30" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                <line x1="270" y1="170" x2="270" y2="30" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />

                {/* Graph axis labels */}
                <text x="24" y="34" fill="var(--text-muted)" fontSize="9" textAnchor="end">3.0V</text>
                <text x="24" y="104" fill="var(--text-muted)" fontSize="9" textAnchor="end">1.75V</text>
                <text x="24" y="174" fill="var(--text-muted)" fontSize="9" textAnchor="end">0.5V</text>
                
                <text x="30" y="184" fill="var(--text-muted)" fontSize="9" textAnchor="middle">pH 3</text>
                <text x="150" y="184" fill="var(--text-muted)" fontSize="9" textAnchor="middle">pH 7</text>
                <text x="270" y="184" fill="var(--text-muted)" fontSize="9" textAnchor="middle">pH 11</text>

                {/* Regression Line */}
                <line 
                  x1={p1X} 
                  y1={p1Y} 
                  x2={p2X} 
                  y2={p2Y} 
                  stroke="var(--color-purple)" 
                  strokeWidth="2" 
                  strokeDasharray={isConnected ? 'none' : '4 4'}
                />

                {/* Active reading indicator */}
                {isConnected && (
                  <>
                    <circle cx={activeDotX} cy={activeDotY} r="6" fill="var(--color-cyan)" />
                    <circle cx={activeDotX} cy={activeDotY} r="12" fill="none" stroke="var(--color-cyan)" strokeWidth="1" opacity="0.5">
                      <animate attributeName="r" values="6;14;6" dur="2s" repeatCount="indefinite" />
                    </circle>
                  </>
                )}
              </svg>

              <div style={{ width: '100%', fontSize: '11px', display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Eq. pH: <code style={{ fontSize: '10px' }}>pH = 7 + (V - {calibParams.phVoltAt7.toFixed(2)}) / ({calibParams.phSlope.toFixed(2)})</code></span>
              </div>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <h5 style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <Info size={14} style={{ color: 'var(--color-purple)' }} /> Note sur la calibration
            </h5>
            <p style={{ lineHeight: '1.4' }}>
              L'étalonnage du capteur pH se fait idéalement avec une solution tampon neutre à pH 7. Ajustez le paramètre 
              <strong> PH_VOLT_AT_7</strong> jusqu'à ce que la valeur lue soit exactement 7.00. La pente 
              <strong> PH_SLOPE</strong> est généralement de -0.18 Volts par unité de pH.
            </p>
            {isConnected && (
              <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed rgba(255,255,255,0.05)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>pH Tension:</span>{' '}
                  <span className="slider-val" style={{ color: 'var(--color-purple)' }}>{currentPhVolt.toFixed(3)} V</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Turbidité Tension:</span>{' '}
                  <span className="slider-val" style={{ color: 'var(--color-cyan)' }}>{currentTurbVolt.toFixed(3)} V</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
