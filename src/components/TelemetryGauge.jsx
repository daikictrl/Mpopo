import React from 'react';
import { Thermometer, Droplets, Activity, Waves, Gauge, AlertTriangle, CheckCircle } from 'lucide-react';

export default function TelemetryGauge({ telemetry, isConnected, poolVolume, waterLevelM, poolConfigValidated }) {

  // Helpers to check status
  const getPhStatus = (val) => {
    if (!isConnected || val === null || val === 0) return { label: 'Inconnu', className: 'muted' };
    if (val >= 7.2 && val <= 7.6) return { label: 'Optimal', className: 'optimal' };
    if ((val >= 6.8 && val < 7.2) || (val > 7.6 && val <= 8.0)) return { label: 'Attention', className: 'warning' };
    return { label: 'Critique', className: 'critical' };
  };

  const getTempStatus = (val) => {
    if (!isConnected || val === null || val === 0) return { label: 'Inconnu', className: 'muted' };
    if (val >= 24 && val <= 28) return { label: 'Optimal', className: 'optimal' };
    if ((val >= 20 && val < 24) || (val > 28 && val <= 32)) return { label: 'Attention', className: 'warning' };
    return { label: 'Critique', className: 'critical' };
  };

  const getTurbidityStatus = (val) => {
    if (!isConnected || val === null || val === 0) return { label: 'Inconnu', className: 'muted' };
    if (val <= 0.5) return { label: 'Optimal', className: 'optimal' };
    if (val > 0.5 && val <= 1.5) return { label: 'Trouble', className: 'warning' };
    return { label: 'Critique', className: 'critical' };
  };

  const getWaterLevelStatus = (val) => {
    if (!isConnected || val === null) return { label: 'Inconnu', className: 'muted' };
    return val === 'OK' ? { label: 'Niveau OK', className: 'optimal' } : { label: 'Niveau BAS', className: 'critical' };
  };

  const formatVal = (val, dec = 1) => {
    if (!isConnected || val === null || (val === 0 && typeof val !== 'string')) return '--';
    return typeof val === 'number' ? val.toFixed(dec) : val;
  };

  if (!poolConfigValidated) {
    return (
      <div className="glass-card !py-3 !px-4 flex items-center gap-3 border-amber-500/20 bg-amber-500/[0.04]">
        <AlertTriangle size={20} className="text-amber-400 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-slate-200">Capteurs — en attente de configuration</p>
          <p className="text-xs text-slate-400 mt-0.5">Validez les paramètres du bassin ci-dessous pour afficher les données en temps réel.</p>
        </div>
      </div>
    );
  }

  const phStatus = getPhStatus(telemetry.ph);
  const tempStatus = getTempStatus(telemetry.temperature);
  const turbidityStatus = getTurbidityStatus(telemetry.turbidity);
  const levelStatus = getWaterLevelStatus(telemetry.niveau_eau);

  return (
    <div className="telemetry-grid">
      {/* pH Card */}
      <div className={`metric-card purple ${phStatus.className === 'critical' ? 'alert-active' : ''}`}>
        <div className="metric-header">
          <span className="metric-name">Potentiel Hydrogène (pH)</span>
          <Activity size={18} className="metric-icon" />
        </div>
        <div className="metric-body">
          <span className="metric-value">{formatVal(telemetry.ph, 2)}</span>
          <span className="metric-unit">pH</span>
        </div>
        <div className="metric-footer">
          <span className="metric-range">Idéal: 7.2 - 7.6</span>
          <span className={`metric-status ${phStatus.className}`}>{phStatus.label}</span>
        </div>
      </div>

      {/* Temperature Card */}
      <div className={`metric-card rose ${tempStatus.className === 'critical' ? 'alert-active' : ''}`}>
        <div className="metric-header">
          <span className="metric-name">Température de l'Eau</span>
          <Thermometer size={18} className="metric-icon" />
        </div>
        <div className="metric-body">
          <span className="metric-value">{formatVal(telemetry.temperature, 1)}</span>
          <span className="metric-unit">°C</span>
        </div>
        <div className="metric-footer">
          <span className="metric-range">Idéal: 24°C - 28°C</span>
          <span className={`metric-status ${tempStatus.className}`}>{tempStatus.label}</span>
        </div>
      </div>

      {/* Turbidity Card */}
      <div className={`metric-card cyan ${turbidityStatus.className === 'critical' ? 'alert-active' : ''}`}>
        <div className="metric-header">
          <span className="metric-name">Turbidité (Clarté)</span>
          <Droplets size={18} className="metric-icon" />
        </div>
        <div className="metric-body">
          <span className="metric-value">{formatVal(telemetry.turbidity, 2)}</span>
          <span className="metric-unit">NTU</span>
        </div>
        <div className="metric-footer">
          <span className="metric-range">Idéal: &lt; 0.5 NTU</span>
          <span className={`metric-status ${turbidityStatus.className}`}>{turbidityStatus.label}</span>
        </div>
      </div>

      {/* Water Depth Card */}
      <div className={`metric-card emerald ${levelStatus.className === 'critical' ? 'alert-active' : ''}`}>
        <div className="metric-header">
          <span className="metric-name">Profondeur d'Eau</span>
          <Waves size={18} className="metric-icon" />
        </div>
        <div className="metric-body">
          <span className="metric-value">{formatVal(waterLevelM, 1)}</span>
          <span className="metric-unit">m</span>
        </div>
        <div className="metric-footer">
          <span className="metric-range">Capteur de profondeur</span>
          <span className={`metric-status ${levelStatus.className}`}>{levelStatus.label}</span>
        </div>
      </div>

      {/* Volume d'Eau Card */}
      <div className="metric-card cyan">
        <div className="metric-header">
          <span className="metric-name">Volume d'Eau</span>
          <Waves size={18} className="metric-icon" style={{ color: 'var(--color-cyan)' }} />
        </div>
        <div className="metric-body">
          <span className="metric-value">{poolVolume.toFixed(1)}</span>
          <span className="metric-unit">m³</span>
        </div>
        <div className="metric-footer">
          <span className="metric-range">Capacité totale d'eau</span>
          <span className="metric-status optimal" style={{ background: 'rgba(0, 242, 254, 0.08)', color: 'var(--color-cyan)' }}>Actif</span>
        </div>
      </div>
    </div>
  );
}
