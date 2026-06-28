import React, { useState } from 'react';
import { Activity, Thermometer, Droplets, Gauge, Waves, Info } from 'lucide-react';

export default function TelemetryChart({ history, isConnected, poolConfigValidated }) {
  const [activeMetric, setActiveMetric] = useState('ph');

  const metricsConfig = {
    ph: {
      label: 'pH (Potentiel Hydrogène)',
      unit: 'pH',
      color: 'var(--color-purple)',
      icon: <Activity size={16} />,
      gradId: 'grad-ph',
      minVal: 6.0,
      maxVal: 8.5
    },
    temperature: {
      label: "Température de l'Eau",
      unit: '°C',
      color: 'var(--color-rose)',
      icon: <Thermometer size={16} />,
      gradId: 'grad-temp',
      minVal: 15.0,
      maxVal: 35.0
    },
    turbidity: {
      label: 'Turbidité (Clarté)',
      unit: 'NTU',
      color: 'var(--color-cyan)',
      icon: <Droplets size={16} />,
      gradId: 'grad-turb',
      minVal: 0.0,
      maxVal: 3.0
    },
    volume: {
      label: "Niveau d'Eau",
      unit: 'm³',
      color: 'var(--color-emerald)',
      icon: <Waves size={16} />,
      gradId: 'grad-vol',
      minVal: 0,
      maxVal: 150
    }
  };

  const config = metricsConfig[activeMetric];

  if (!poolConfigValidated) {
    return (
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '220px', textAlign: 'center', color: 'var(--text-muted)', gridColumn: 'span 2' }}>
        <Info size={36} style={{ marginBottom: '12px', color: 'var(--color-amber)' }} />
        <p style={{ fontSize: '14px', fontWeight: 600 }}>Graphiques de télémétrie verrouillés</p>
        <p style={{ fontSize: '12px', marginTop: '4px' }}>Validez la configuration du bassin pour afficher l'historique des capteurs.</p>
      </div>
    );
  }

  if (!isConnected || history.length === 0) {
    return (
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '220px', textAlign: 'center', color: 'var(--text-muted)', gridColumn: 'span 2' }}>
        <Info size={36} style={{ marginBottom: '12px', color: 'var(--text-muted)' }} />
        <p style={{ fontSize: '14px', fontWeight: 600 }}>Aucune donnée historique disponible</p>
        <p style={{ fontSize: '12px', marginTop: '4px' }}>Activez le simulateur ou connectez l'appareil MQTT pour visualiser les courbes de télémétrie.</p>
      </div>
    );
  }

  // Extract values
  const values = history.map(point => point[activeMetric] ?? 0);
  const curVal = values[values.length - 1];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const avgVal = values.reduce((sum, v) => sum + v, 0) / values.length;

  // Chart coordinates calculation
  const svgWidth = 600;
  const svgHeight = 160;
  const paddingLeft = 50;
  const paddingRight = 20;
  const paddingTop = 15;
  const paddingBottom = 25;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  // Let's determine dynamic Y limits for the active metric based on data bounds, with padding
  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  const dataRange = dataMax - dataMin;
  const yMin = dataRange === 0 ? dataMin - 1 : dataMin - (dataRange * 0.15);
  const yMax = dataRange === 0 ? dataMax + 1 : dataMax + (dataRange * 0.15);

  const getX = (index) => {
    if (history.length <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + (index / (history.length - 1)) * chartWidth;
  };

  const getY = (val) => {
    if (yMax === yMin) return paddingTop + chartHeight / 2;
    const ratio = (val - yMin) / (yMax - yMin);
    return paddingTop + chartHeight - ratio * chartHeight;
  };

  // Generate SVG path definitions
  let pathD = '';
  let areaD = '';

  if (history.length > 0) {
    history.forEach((point, idx) => {
      const val = point[activeMetric] ?? 0;
      const x = getX(idx);
      const y = getY(val);
      
      if (idx === 0) {
        pathD = `M ${x} ${y}`;
        areaD = `M ${x} ${paddingTop + chartHeight} L ${x} ${y}`;
      } else {
        pathD += ` L ${x} ${y}`;
        areaD += ` L ${x} ${y}`;
      }
      
      if (idx === history.length - 1) {
        areaD += ` L ${x} ${paddingTop + chartHeight} Z`;
      }
    });
  }

  // Determine grid levels
  const gridLevels = [];
  const steps = 3;
  for (let i = 0; i <= steps; i++) {
    const val = yMin + (i / steps) * (yMax - yMin);
    gridLevels.push({
      val: val,
      y: getY(val)
    });
  }

  return (
    <div className="glass-card" style={{ gridColumn: 'span 2' }}>
      <div className="glass-card-header" style={{ flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '12px' }}>
        <h3 className="glass-card-title">
          <Activity size={18} className="logo-icon" />
          Graphique de Télémétrie & Flux
        </h3>
        
        {/* Metric Selector Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {Object.entries(metricsConfig).map(([key, item]) => (
            <button
              key={key}
              onClick={() => setActiveMetric(key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 600,
                borderRadius: '6px',
                border: '1px solid ' + (activeMetric === key ? item.color : 'var(--border-light)'),
                background: activeMetric === key ? `${item.color}15` : 'rgba(255,255,255,0.01)',
                color: activeMetric === key ? item.color : 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {item.icon}
              {key === 'ph' ? 'pH' : key === 'temperature' ? 'Température' : key === 'turbidity' ? 'Turbidité' : key === 'tds' ? 'TDS' : "Niveau d'eau"}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-grid-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: '20px' }}>
        
        {/* SVG Chart area */}
        <div style={{ position: 'relative', width: '100%', minHeight: '160px' }}>
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
            <defs>
              <linearGradient id={config.gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={config.color} stopOpacity="0.35" />
                <stop offset="100%" stopColor={config.color} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Y axis line */}
            <line
              x1={paddingLeft}
              y1={paddingTop}
              x2={paddingLeft}
              y2={paddingTop + chartHeight}
              stroke="rgba(255, 255, 255, 0.18)"
              strokeWidth="1"
            />
            <text
              x={paddingLeft - 18}
              y={paddingTop - 6}
              fill="var(--text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
              textAnchor="end"
            >
              Valeur ({config.unit})
            </text>

            {/* Horizontal Grid lines */}
            {gridLevels.map((lvl, idx) => (
              <g key={idx}>
                <line 
                  x1={paddingLeft} 
                  y1={lvl.y} 
                  x2={svgWidth - paddingRight} 
                  y2={lvl.y} 
                  stroke="rgba(255, 255, 255, 0.05)" 
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text 
                  x={paddingLeft - 8} 
                  y={lvl.y + 4} 
                  fill="var(--text-muted)" 
                  fontSize="10" 
                  fontFamily="var(--font-mono)"
                  textAnchor="end"
                >
                  {lvl.val.toFixed(activeMetric === 'tds' ? 0 : activeMetric === 'ph' || activeMetric === 'turbidity' ? 2 : 1)}
                </text>
              </g>
            ))}

            {/* Vertical timeline tick indicators */}
            {history.map((pt, idx) => {
              // Only draw X ticks for first, middle, last to avoid crowding
              const showTick = idx === 0 || idx === Math.floor(history.length / 2) || idx === history.length - 1;
              if (!showTick) return null;
              const x = getX(idx);
              return (
                <g key={idx}>
                  <line
                    x1={x}
                    y1={paddingTop}
                    x2={x}
                    y2={paddingTop + chartHeight}
                    stroke="rgba(255, 255, 255, 0.02)"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={paddingTop + chartHeight + 14}
                    fill="var(--text-muted)"
                    fontSize="9"
                    fontFamily="var(--font-mono)"
                    textAnchor="middle"
                  >
                    {pt.time}
                  </text>
                </g>
              );
            })}

            {/* X axis label */}
            <line
              x1={paddingLeft}
              y1={paddingTop + chartHeight}
              x2={svgWidth - paddingRight}
              y2={paddingTop + chartHeight}
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth="1"
            />
            <text
              x={(paddingLeft + svgWidth - paddingRight) / 2}
              y={paddingTop + chartHeight + 28}
              fill="var(--text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
              textAnchor="middle"
            >
              Temps
            </text>

            {/* Area Fill */}
            {history.length > 1 && (
              <path d={areaD} fill={`url(#${config.gradId})`} />
            )}

            {/* Line Path */}
            {history.length > 0 && (
              <path 
                d={pathD} 
                fill="none" 
                stroke={config.color} 
                strokeWidth="2.5" 
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Glowing Points */}
            {history.map((pt, idx) => {
              const val = pt[activeMetric] ?? 0;
              const x = getX(idx);
              const y = getY(val);
              const isLast = idx === history.length - 1;

              return (
                <g key={idx}>
                  <circle 
                    cx={x} 
                    cy={y} 
                    r={isLast ? 5 : 3} 
                    fill={config.color} 
                    stroke="var(--bg-card-solid)" 
                    strokeWidth={isLast ? 2 : 1}
                  />
                  {isLast && (
                    <circle 
                      cx={x} 
                      cy={y} 
                      r={10} 
                      fill="none" 
                      stroke={config.color} 
                      strokeWidth="1.5"
                      opacity="0.5"
                      style={{ transformOrigin: `${x}px ${y}px`, animation: 'pulse-green 2s infinite' }}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Metric Summary Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '12px', borderLeft: '1px solid var(--border-light)', paddingLeft: '20px' }}>
          <div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Valeur Actuelle</span>
            <div style={{ fontSize: '24px', fontWeight: 700, color: config.color, display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '2px' }}>
              <span>{curVal.toFixed(activeMetric === 'tds' ? 0 : 2)}</span>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{config.unit}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '10px', borderTop: '1px dashed rgba(255,255,255,0.05)' }}>
            <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Min :</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{minVal.toFixed(activeMetric === 'tds' ? 0 : 2)} {config.unit}</strong>
            </div>
            
            <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Max :</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{maxVal.toFixed(activeMetric === 'tds' ? 0 : 2)} {config.unit}</strong>
            </div>

            <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Moyenne :</span>
              <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{avgVal.toFixed(activeMetric === 'tds' ? 0 : 2)} {config.unit}</strong>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
