import React, { useState } from 'react';
import { Activity, Database, RefreshCw, Beaker, Waves, CloudOff } from 'lucide-react';

function MetricBox({ label, value }) {
  return (
    <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.04] flex flex-col gap-1">
      <span className="text-[10px] text-slate-500 font-bold uppercase">{label}</span>
      <div className="text-base font-bold text-white">{value}</div>
    </div>
  );
}

export default function HistoryPanel({
  supabaseConnected,
  isLoading,
  onRefresh,
  analyses = [],
  dosages = [],
  telemetry = [],
  summary = null
}) {
  const [activeSection, setActiveSection] = useState('analyses');

  const safeAnalyses = Array.isArray(analyses) ? analyses : [];
  const safeDosages = Array.isArray(dosages) ? dosages : [];
  const safeTelemetry = Array.isArray(telemetry) ? telemetry : [];
  const safeSummary = summary ?? null;

  if (!supabaseConnected) {
    return (
      <div className="glass-card flex flex-col items-center justify-center gap-3 p-10 text-center">
        <CloudOff size={36} className="text-slate-500" />
        <p className="text-sm text-slate-400">Base de données Neon non configurée. Ajoutez VITE_NEON_DATABASE_URL dans le fichier .env</p>
      </div>
    );
  }

  return (
    <div className="glass-card flex flex-col gap-6">
      <div className="flex justify-between items-start gap-4 flex-wrap pb-4 border-b border-white/[0.04]">
        <div>
          <h3 className="glass-card-title text-base font-semibold text-white flex items-center gap-2">
            <Database size={16} className="text-cyan-400" />
            Historique & Suivi Piscine (Neon)
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Données sauvegardées en cloud pour le suivi par Karl et l'évolution de votre bassin.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {safeSummary && (
            <div className="text-right text-slate-300">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Analyses cloud</span>
              <div className="text-2xl font-extrabold text-cyan-400">{safeSummary.total_analyses ?? safeAnalyses.length}</div>
            </div>
          )}
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="btn-secondary flex items-center gap-2 px-3 py-2 text-xs"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            Actualiser
          </button>
        </div>
      </div>

      {safeSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MetricBox label="Volume actif" value={`${safeSummary.volume_m3?.toFixed?.(1) ?? '--'} m³`} />
          <MetricBox label="Niveau eau" value={`${safeSummary.water_level_m?.toFixed?.(1) ?? '--'} m`} />
          <MetricBox label="Dernier pH" value={safeSummary.last_ph?.toFixed?.(2) ?? '--'} />
          <MetricBox label="Dosages enregistrés" value={safeSummary.total_dosages ?? safeDosages.length} />
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        {[
          { id: 'analyses', label: 'Analyses', count: safeAnalyses.length },
          { id: 'dosages', label: 'Dosages', count: safeDosages.length },
          { id: 'telemetry', label: 'Capteurs', count: safeTelemetry.length }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-all ${
              activeSection === tab.id
                ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'
                : 'text-slate-400 border-white/[0.06] hover:bg-white/[0.04]'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-slate-400 text-sm">Chargement depuis Neon...</div>
      ) : activeSection === 'analyses' ? (
        safeAnalyses.length === 0 ? (
          <div className="p-6 bg-white/[0.02] border border-white/[0.04] rounded-xl text-center">
            <p className="text-sm text-slate-400">Aucune analyse sauvegardée. Lancez une analyse via l'Assistant IA Karl.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {safeAnalyses.map(record => (
              <div key={record.id} className="flex flex-col gap-4 p-5 bg-[#131926]/40 border border-white/[0.06] rounded-xl">
                <div className="flex justify-between gap-3 items-center flex-wrap">
                  <strong className="text-sm text-slate-200 flex items-center gap-2">
                    <Activity size={14} className="text-cyan-400" />
                    {record.reason}
                  </strong>
                  <span className="text-xs text-slate-500">{record.time}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                  <MetricBox label="pH" value={record.ph?.toFixed(2) ?? '--'} />
                  <MetricBox label="Température" value={`${record.temperature?.toFixed(1) ?? '--'} °C`} />
                  <MetricBox label="Turbidité" value={`${record.turbidity?.toFixed(2) ?? '--'} NTU`} />
                  <MetricBox label="Volume" value={`${record.volume?.toFixed(1) ?? '--'} m³`} />
                  <MetricBox label="Niveau eau" value={`${record.water_level_m?.toFixed(1) ?? '--'} m`} />
                  <MetricBox label="Statut capteur" value={record.niveau_eau || 'INCONNU'} />
                </div>
                {record.ai_summary && (
                  <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.04] text-xs text-slate-300 leading-relaxed">
                    <span className="text-cyan-400 font-semibold">Réponse Karl : </span>
                    {record.ai_summary.slice(0, 400)}{record.ai_summary.length > 400 ? '…' : ''}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : activeSection === 'dosages' ? (
        safeDosages.length === 0 ? (
          <div className="p-6 bg-white/[0.02] border border-white/[0.04] rounded-xl text-center">
            <p className="text-sm text-slate-400">Aucun dosage enregistré pour l'instant.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {safeDosages.map(d => (
              <div key={d.id} className="p-4 rounded-xl bg-[#131926]/40 border border-white/[0.06]">
                <div className="flex justify-between mb-3">
                  <span className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                    <Beaker size={14} className="text-purple-400" />
                    Dosage — {d.pool_volume_m3} m³
                  </span>
                  <span className="text-xs text-slate-500">
                    {new Date(d.calculated_at).toLocaleString('fr-FR')}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <MetricBox label="Chlore" value={`${d.chlore_g} g`} />
                  <MetricBox label="pH+" value={`${d.ph_plus_g} g`} />
                  <MetricBox label="pH-" value={`${d.ph_minus_g} g`} />
                  <MetricBox label="Floculant" value={`${d.floculant_l} L`} />
                  <MetricBox label="Algicide" value={`${d.algicide_l} L`} />
                </div>
              </div>
            ))}
          </div>
        )
      ) : safeTelemetry.length === 0 ? (
        <div className="p-6 bg-white/[0.02] border border-white/[0.04] rounded-xl text-center">
          <p className="text-sm text-slate-400">Aucun relevé capteur sauvegardé. Connectez les capteurs après validation du bassin.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {safeTelemetry.map(t => (
            <div key={t.id} className="flex justify-between items-center p-3 rounded-lg bg-white/[0.02] border border-white/[0.04] text-sm">
              <span className="text-slate-300 flex items-center gap-2">
                <Waves size={14} className="text-cyan-400" />
                pH {t.ph?.toFixed(2) ?? '--'} · {t.temperature_c?.toFixed(1) ?? '--'} °C · {t.turbidity_ntu?.toFixed(2) ?? '--'} NTU
              </span>
              <span className="text-xs text-slate-500">{new Date(t.recorded_at).toLocaleString('fr-FR')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
