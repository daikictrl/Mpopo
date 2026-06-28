import React, { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  TimeScale,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import 'chartjs-adapter-date-fns';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  TimeScale
);

const metricConfigs = {
  ph: { label: "pH (Potentiel Hydrogène)", unit: "pH", color: "rgba(166, 121, 255, 1)", key: "ph" },
  temperature: { label: "Température de l'Eau", unit: "°C", color: "rgba(255, 99, 132, 1)", key: "temperature_c" },
  turbidity: { label: "Turbidité (Clarté)", unit: "NTU", color: "rgba(54, 162, 235, 1)", key: "turbidity_ntu" }
};

export default function SensorGraphs({ history }) {
  const [activeMetric, setActiveMetric] = useState('ph');

  if (!history || history.length === 0) {
    return (
      <div className="glass-card" style={{ padding: "2rem", textAlign: "center", border: "1px solid rgba(255,255,255,0.06)" }}>
        <p className="text-slate-400 text-sm">Aucune donnée historique en direct disponible. Démarrez le simulateur pour faire défiler les valeurs en temps réel.</p>
      </div>
    );
  }

  // Sort chronologically (oldest to newest) to make the graph progress in real-time
  const formattedHistory = [...history]
    .map((h) => ({
      ...h,
      recorded_at: new Date(h.recorded_at)
    }))
    .sort((a, b) => a.recorded_at - b.recorded_at);

  const activeConfig = metricConfigs[activeMetric];

  const data = {
    labels: formattedHistory.map((h) => h.recorded_at),
    datasets: [
      {
        label: activeConfig.label,
        data: formattedHistory.map((h) => h[activeConfig.key] ?? 0),
        borderColor: activeConfig.color,
        backgroundColor: activeConfig.color.replace('1)', '0.1)'),
        tension: 0.3,
        pointRadius: 3,
        pointHoverRadius: 6,
        fill: true,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: false },
    },
    scales: {
      x: {
        type: "time",
        time: { 
          unit: "second",
          displayFormats: {
            second: 'HH:mm:ss'
          }
        },
        title: { display: true, text: "Temps", color: "rgba(255,255,255,0.6)" },
        grid: { display: false },
        ticks: { color: "rgba(255,255,255,0.5)", font: { size: 10 } }
      },
      y: {
        title: { display: true, text: activeConfig.unit, color: "rgba(255,255,255,0.6)" },
        grid: { color: "rgba(255,255,255,0.06)" },
        ticks: { color: "rgba(255,255,255,0.5)", font: { size: 10 } }
      },
    },
  };

  return (
    <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "1rem", border: "1px solid rgba(255,255,255,0.08)" }}>
      {/* Metric Selector Buttons */}
      <div className="flex gap-2 flex-wrap pb-2 border-b border-white/[0.06]">
        {Object.entries(metricConfigs).map(([key, cfg]) => {
          const isActive = activeMetric === key;
          return (
            <button
              key={key}
              onClick={() => setActiveMetric(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                isActive
                  ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'
                  : 'text-slate-400 border-white/[0.06] hover:bg-white/[0.04]'
              }`}
            >
              {cfg.label.split(" (")[0]}
            </button>
          );
        })}
      </div>

      {/* Selected Chart Rendering */}
      <div className="sensor-graph-container" style={{ height: "280px", background: "rgba(0,0,0,0.15)", borderRadius: "0.5rem", padding: "1rem", border: "1px solid rgba(255,255,255,0.02)" }}>
        <Line data={data} options={options} />
      </div>
    </div>
  );
}
