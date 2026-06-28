import React, { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';
import SparteLogo from './components/SparteLogo';
import AquaBotAssistant from './components/AquaBotAssistant';
import TelemetryGauge from './components/TelemetryGauge';
import PumpController from './components/PumpController';
import SensorSimulator from './components/SensorSimulator';
import HistoryPanel from './components/HistoryPanel';
import CalibrationPanel from './components/CalibrationPanel';
import TelemetryChart from './components/TelemetryChart';
import SensorGraphs from './components/SensorGraphs';
import PoolGeometryConfirmation from './components/PoolGeometryConfirmation';
import { Activity, Droplets, Thermometer, Waves, Settings, Home, History, Calculator, Bot, LogOut, Loader2 } from 'lucide-react';
import { getOrCreateActiveConfig, updateActiveConfig, saveTelemetryReading, saveWaterAnalysis, getPoolHistory } from './services/poolDataService';
import { supabase } from './lib/supabase';
import AuthScreen from './components/AuthScreen';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isConnected, setIsConnected] = useState(false);
  const [connectionMode, setConnectionMode] = useState('DISCONNECTED');
  const [telemetry, setTelemetry] = useState({
    ph: 7.4,
    temperature: 24.5,
    turbidity: 0.3,
    tds: 820,
    niveau_eau: 'OK'
  });
  const [messages, setMessages] = useState([]);
  const [poolConfigValidated, setPoolConfigValidated] = useState(true);
  const [poolVolume, setPoolVolume] = useState(30);
  const [waterLevelM, setWaterLevelM] = useState(1.5);
  const [karlHistoryContext, setKarlHistoryContext] = useState('');
  const [systemLogs, setSystemLogs] = useState([]);
  
  // Pool geometry state
  const [poolType, setPoolType] = useState('rectangulaire');
  const [length, setLength] = useState(8);
  const [width, setWidth] = useState(4);
  const [depth, setDepth] = useState(1.5);
  const [directVolume, setDirectVolume] = useState(30000);
  const [volumeInputMode, setVolumeInputMode] = useState('dimensions');
  
  // Pump controller state
  const [pumpStates, setPumpStates] = useState({ phPlus: false, phMinus: false, filtration: false, algicide: false });
  
  // Calibration state
  const [calibParams, setCalibParams] = useState({
    phVoltAt7: 1.65,
    phSlope: -0.18,
    turbVoltClear: 3.0,
    turbVoltTurbid: 0.5
  });
  
  const [telemetryHistory, setTelemetryHistory] = useState([]);

  // Debug: log telemetry history size when it updates
  useEffect(() => {
    console.log('Telemetry history length:', telemetryHistory.length);
  }, [telemetryHistory]);
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const [session, setSession] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [showGraphs, setShowGraphs] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [poolConfigId, setPoolConfigId] = useState(null);
  const [analysesList, setAnalysesList] = useState([]);
  const [dosagesList, setDosagesList] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [mqttConnected, setMqttConnected] = useState(false);
  const mqttClientRef = useRef(null);

  const mqttHost = import.meta.env.VITE_MQTT_HOST || '';
  const mqttPort = import.meta.env.VITE_MQTT_PORT || '8884';
  const mqttUser = import.meta.env.VITE_MQTT_USER || '';
  const mqttPassword = import.meta.env.VITE_MQTT_PASSWORD || '';
  const mqttClientId = import.meta.env.VITE_MQTT_CLIENT_ID || 'mpopo_pool_dashboard';
  const mqttEnabled = Boolean(mqttHost && mqttPort && mqttUser && mqttPassword);
  const mqttStatusLabel = mqttEnabled
    ? mqttConnected ? 'MQTT connecté' : 'MQTT non connecté'
    : 'MQTT non configuré';
  
  // Add system log function
  const addSystemLog = useCallback((message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString('fr-FR');
    setSystemLogs(prev => [...prev, { time: timestamp, message, type }]);
  }, []);

  // Update telemetry value function
  const updateTelemetryValue = (key, value) => {
    setTelemetry(prev => ({ ...prev, [key]: value }));
  };

  // Calculate pool volume based on dimensions
  const calculatedVolume = poolType === 'circulaire'
    ? Math.PI * Math.pow(length / 2, 2) * depth
    : poolType === 'ovale' ? length * width * depth * 0.89 : length * width * depth;

  const refreshHistory = async (configIdToUse = poolConfigId) => {
    if (!configIdToUse) return;
    setHistoryLoading(true);
    try {
      const history = await getPoolHistory(configIdToUse);
      setAnalysesList(history.analyses);
      setDosagesList(history.dosages);
      // Only replace telemetry history if we have data from Supabase or we are not in simulator mode
      if (connectionMode !== 'SIMULATOR' || (history.telemetry && history.telemetry.length > 0)) {
        setTelemetryHistory(history.telemetry);
      }
      // Otherwise keep existing simulated history
      setSummaryData(history.summary);
      
      if (history.analyses && history.analyses.length > 0) {
        const lastFewAnalyses = history.analyses.slice(0, 3).map(a => 
          `- Date: ${a.time}, pH: ${a.ph}, Temp: ${a.temperature}°C, Turbidité: ${a.turbidity} NTU. Réponse Karl: ${a.ai_summary?.slice(0, 150)}...`
        ).join('\n');
        setKarlHistoryContext(lastFewAnalyses);
      }
    } catch (err) {
      console.error("Error refreshing pool history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (volumeInputMode === 'dimensions') {
      setPoolVolume(calculatedVolume);
    } else {
      const liters = Number(directVolume) || 0;
      setPoolVolume(liters > 0 ? liters / 1000 : 0);
    }
  }, [poolType, length, width, depth, directVolume, volumeInputMode, calculatedVolume]);

  useEffect(() => {
    const connected = connectionMode === 'SIMULATOR' || (connectionMode === 'MQTT' && mqttConnected);
    setIsConnected(connected);
    if (connectionMode === 'SIMULATOR') {
      addSystemLog('ESP32 connecté via simulateur local', 'info');
    } else if (connectionMode === 'MQTT' && mqttConnected) {
      addSystemLog('ESP32 connecté via MQTT', 'info');
    } else if (connectionMode === 'DISCONNECTED') {
      addSystemLog('ESP32 déconnecté (Hors ligne)', 'warn');
    }
  }, [connectionMode, mqttConnected, addSystemLog]);

  // Accumulate telemetry history locally when running in simulation mode
  useEffect(() => {
    if (connectionMode === 'DISCONNECTED' || !telemetry) return;

    const entry = {
      ph: telemetry.ph,
      temperature_c: telemetry.temperature,
      turbidity_ntu: telemetry.turbidity,
      recorded_at: new Date().toISOString()
    };

    setTelemetryHistory(prev => {
      if (prev.length > 0 && prev[0].recorded_at === entry.recorded_at) {
        return prev;
      }
      return [entry, ...prev].slice(0, 50);
    });
  }, [telemetry, connectionMode]);

  // Manage Supabase auth session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoadingSession(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Initialize pool config from Supabase when user logs in
  useEffect(() => {
    if (!session?.user?.id) {
      setPoolConfigId(null);
      setSupabaseConnected(false);
      return;
    }

    const initSupabaseData = async () => {
      try {
        const activeConfig = await getOrCreateActiveConfig({
          poolType,
          volumeInputMode,
          length,
          width,
          depth,
          poolVolume
        }, session.user.id);
        
        if (activeConfig) {
          setPoolConfigId(activeConfig.id);
          setSupabaseConnected(true);
          
          // Sync local React states with the configuration loaded from Supabase
          setPoolType(activeConfig.pool_type);
          setVolumeInputMode(activeConfig.volume_input_mode);
          setLength(parseFloat(activeConfig.length_m) || 8.0);
          if (activeConfig.width_m) setWidth(parseFloat(activeConfig.width_m) || 4.0);
          setDepth(parseFloat(activeConfig.depth_m) || 1.5);
          setPoolVolume(parseFloat(activeConfig.volume_m3) || 30.0);
          setDirectVolume((parseFloat(activeConfig.volume_m3) || 30.0) * 1000);
          
          addSystemLog("Connecté au Cloud Supabase. Profil bassin synchronisé.", "info");
          if (connectionMode !== 'SIMULATOR') {
            await refreshHistory(activeConfig.id);
          }
        }
      } catch (err) {
        console.error("Supabase load error:", err);
        addSystemLog("Erreur de synchronisation Supabase.", "warn");
      }
    };
    initSupabaseData();
  }, [session, connectionMode]);

  useEffect(() => {
    if (!mqttEnabled) return;
    if (connectionMode === 'DISCONNECTED') {
      setConnectionMode('MQTT');
    }
  }, [mqttEnabled]);

  useEffect(() => {
    if (!mqttEnabled || connectionMode !== 'MQTT') return;
    if (mqttClientRef.current) return;

    const url = `wss://${mqttHost}:${mqttPort}/mqtt`;
    const client = mqtt.connect(url, {
      username: mqttUser,
      password: mqttPassword,
      clientId: mqttClientId,
      protocol: 'wss',
      reconnectPeriod: 5000,
      connectTimeout: 10000,
      clean: true
    });

    mqttClientRef.current = client;

    client.on('connect', () => {
      setMqttConnected(true);
      addSystemLog('Connexion MQTT établie', 'info');
      client.subscribe(['esp32/sensors', 'esp32/temperature', 'esp32/ph', 'esp32/turbidity'], { qos: 0 }, (err) => {
        if (err) {
          addSystemLog(`Erreur abonnement MQTT: ${err.message}`, 'warn');
        } else {
          addSystemLog('Abonnement topics MQTT OK', 'info');
        }
      });
    });

    client.on('reconnect', () => {
      addSystemLog('Reconnextion MQTT...', 'info');
    });

    client.on('close', () => {
      setMqttConnected(false);
      addSystemLog('Connexion MQTT fermée', 'warn');
    });

    client.on('error', (err) => {
      setMqttConnected(false);
      addSystemLog(`Erreur MQTT: ${err.message || err}`, 'warn');
    });

    client.on('message', (topic, rawPayload) => {
      try {
        const payloadText = rawPayload.toString();
        const payload = JSON.parse(payloadText);
        setTelemetry(prev => {
          const updated = { ...prev };

          if (topic.endsWith('/sensors')) {
            updated.temperature = typeof payload.temperature === 'number' ? payload.temperature : (typeof payload.temp === 'number' ? payload.temp : updated.temperature);
            updated.ph = typeof payload.ph === 'number' ? payload.ph : updated.ph;
            updated.turbidity = typeof payload.turbidity === 'number' ? payload.turbidity : updated.turbidity;
            updated.tds = typeof payload.tds === 'number' ? payload.tds : updated.tds;
            updated.niveau_eau = payload.niveau_eau ?? payload.water_level ?? payload.level ?? updated.niveau_eau;
          } else if (topic.endsWith('/temperature')) {
            updated.temperature = typeof payload.temperature === 'number' ? payload.temperature : (typeof payload.temp === 'number' ? payload.temp : updated.temperature);
          } else if (topic.endsWith('/ph')) {
            updated.ph = typeof payload.ph === 'number' ? payload.ph : updated.ph;
          } else if (topic.endsWith('/turbidity')) {
            updated.turbidity = typeof payload.turbidity === 'number' ? payload.turbidity : updated.turbidity;
          }

          return updated;
        });
      } catch (err) {
        console.warn('MQTT message parse failed', err);
      }
    });

    return () => {
      client.end(true);
      mqttClientRef.current = null;
      setMqttConnected(false);
    };
  }, [connectionMode, mqttEnabled, mqttHost, mqttPort, mqttUser, mqttPassword, mqttClientId, addSystemLog]);

  // Periodic save of telemetry readings if simulation is active (every 15s)
  useEffect(() => {
    if (connectionMode === 'DISCONNECTED' || !supabaseConnected || !poolConfigId) return;
    
    const interval = setInterval(async () => {
      await saveTelemetryReading(poolConfigId, telemetry, connectionMode);
    }, 15000);
    
    return () => clearInterval(interval);
  }, [connectionMode, telemetry, supabaseConnected, poolConfigId]);

  const handleAnalysisRequested = async (trigger, response) => {
    addSystemLog(`Analyse demandée: ${trigger}`, 'action');
    if (supabaseConnected && poolConfigId) {
      await saveWaterAnalysis(poolConfigId, telemetry, poolVolume, depth, trigger, response);
      addSystemLog("Analyse enregistrée sur Supabase Cloud.", "info");
      await refreshHistory();
    }
  };

  const handlePoolGeometryConfirm = async () => {
    setPoolConfigValidated(true);
    setWaterLevelM(depth);
    addSystemLog(`Configuration piscine validée: ${poolVolume.toFixed(2)} m³`, 'action');
    
    if (supabaseConnected && poolConfigId) {
      await updateActiveConfig(poolConfigId, {
        poolType,
        volumeInputMode,
        length,
        width,
        depth,
        poolVolume
      });
      addSystemLog("Configuration synchronisée sur Supabase Cloud.", "info");
      await refreshHistory();
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="main-content">
            <div className="header-panel">
              <div className="header-title">
                <h1>Tableau de Bord</h1>
                <p>Surveillance et contrôle en temps réel de votre piscine</p>
              </div>
            </div>

            {!poolConfigValidated && (
              <PoolGeometryConfirmation
                poolType={poolType}
                setPoolType={setPoolType}
                length={length}
                setLength={setLength}
                width={width}
                setWidth={setWidth}
                depth={depth}
                setDepth={setDepth}
                directVolume={directVolume}
                setDirectVolume={setDirectVolume}
                volumeInputMode={volumeInputMode}
                setVolumeInputMode={setVolumeInputMode}
                poolVolume={poolVolume}
                onConfirm={handlePoolGeometryConfirm}
                addSystemLog={addSystemLog}
              />
            )}

            <TelemetryGauge
              telemetry={telemetry}
              isConnected={isConnected}
              poolVolume={poolVolume}
              waterLevelM={waterLevelM}
              poolConfigValidated={poolConfigValidated}
            />
            
            <div className="flex justify-start" style={{ marginTop: '1rem', marginBottom: '1rem' }}>
              <button 
                onClick={() => setShowGraphs(!showGraphs)}
                className="btn-secondary flex items-center gap-2 px-4 py-2 text-xs font-bold"
                style={{
                  background: showGraphs ? 'rgba(0, 242, 254, 0.1)' : 'rgba(255,255,255,0.03)',
                  borderColor: showGraphs ? 'var(--color-cyan)' : 'var(--border-light)',
                  color: showGraphs ? 'var(--color-cyan)' : 'var(--text-secondary)',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                {showGraphs ? '📈 Masquer les graphiques' : '📈 Afficher les graphiques'}
              </button>
            </div>

            {showGraphs && (
              <>
                <SensorGraphs history={telemetryHistory} />
                {import.meta.env.DEV && (
                  <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem', fontSize: '10px' }}>
                    Télémétrie en direct chargée : {telemetryHistory ? telemetryHistory.length : 0} points
                  </p>
                )}
              </>
            )}

            <div className="ops-grid">
              <PumpController
                isConnected={isConnected}
                telemetry={telemetry}
                pumpStates={pumpStates}
                setPumpStates={setPumpStates}
                addSystemLog={addSystemLog}
                volumeInputMode={volumeInputMode}
                setVolumeInputMode={setVolumeInputMode}
                directVolume={directVolume}
                setDirectVolume={setDirectVolume}
                length={length}
                setLength={setLength}
                width={width}
                setWidth={setWidth}
                depth={depth}
                setDepth={setDepth}
                poolType={poolType}
                setPoolType={setPoolType}
                poolVolume={poolVolume}
                poolConfigValidated={poolConfigValidated}
                onValidate={handlePoolGeometryConfirm}
                onInvalidate={() => setPoolConfigValidated(false)}
                onDosageCalculated={(doses) => {
                  addSystemLog('Dosage calculé', 'action');
                  refreshHistory();
                }}
                poolConfigId={poolConfigId}
                supabaseConnected={supabaseConnected}
              />
              <SensorSimulator
                connectionMode={connectionMode}
                setConnectionMode={setConnectionMode}
                telemetry={telemetry}
                updateTelemetryValue={updateTelemetryValue}
                poolConfigValidated={poolConfigValidated}
                mqttEnabled={mqttEnabled}
              />
            </div>
          </div>
        );

      case 'assistant':
        return (
          <div className="main-content">
            <div className="header-panel">
              <div className="header-title">
                <h1>Assistant IA Karl</h1>
                <p>Posez vos questions sur la chimie de l'eau et le traitement de votre bassin</p>
              </div>
            </div>
            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
              <AquaBotAssistant
                telemetry={telemetry}
                isConnected={isConnected}
                poolVolume={poolVolume}
                waterLevelM={waterLevelM}
                messages={messages}
                setMessages={setMessages}
                poolConfigValidated={poolConfigValidated}
                karlHistoryContext={karlHistoryContext}
                onAnalysisRequested={handleAnalysisRequested}
              />
            </div>
          </div>
        );

      case 'history':
        return (
          <div className="main-content">
            <div className="header-panel">
              <div className="header-title">
                <h1>Historique</h1>
                <p>Consultez l'évolution des paramètres de votre piscine</p>
              </div>
            </div>
            <HistoryPanel
              supabaseConnected={supabaseConnected}
              isLoading={historyLoading}
              onRefresh={() => refreshHistory(poolConfigId)}
              analyses={analysesList}
              dosages={dosagesList}
              telemetry={telemetryHistory}
              summary={summaryData}
            />
            <TelemetryChart
              history={telemetryHistory}
              isConnected={isConnected}
              poolConfigValidated={poolConfigValidated}
            />
          </div>
        );

      case 'calibration':
        return (
          <div className="main-content">
            <div className="header-panel">
              <div className="header-title">
                <h1>Calibration</h1>
                <p>Calibrez les capteurs et configurez le système</p>
              </div>
            </div>
            <CalibrationPanel
              calibParams={calibParams}
              setCalibParams={setCalibParams}
              telemetry={telemetry}
              isConnected={isConnected}
              addSystemLog={addSystemLog}
            />
          </div>
        );

      case 'calculator':
        return (
          <div className="main-content">
            <div className="header-panel">
              <div className="header-title">
                <h1>Calculateur de Dosage</h1>
                <p>Calculez les quantités de produits nécessaires</p>
              </div>
            </div>
            {!poolConfigValidated && (
              <PoolGeometryConfirmation
                poolType={poolType}
                setPoolType={setPoolType}
                length={length}
                setLength={setLength}
                width={width}
                setWidth={setWidth}
                depth={depth}
                setDepth={setDepth}
                directVolume={directVolume}
                setDirectVolume={setDirectVolume}
                volumeInputMode={volumeInputMode}
                setVolumeInputMode={setVolumeInputMode}
                poolVolume={poolVolume}
                onConfirm={handlePoolGeometryConfirm}
                addSystemLog={addSystemLog}
              />
            )}
            {poolConfigValidated && (
              <PumpController
                isConnected={isConnected}
                telemetry={telemetry}
                pumpStates={pumpStates}
                setPumpStates={setPumpStates}
                addSystemLog={addSystemLog}
                volumeInputMode={volumeInputMode}
                setVolumeInputMode={setVolumeInputMode}
                directVolume={directVolume}
                setDirectVolume={setDirectVolume}
                length={length}
                setLength={setLength}
                width={width}
                setWidth={setWidth}
                depth={depth}
                setDepth={setDepth}
                poolType={poolType}
                setPoolType={setPoolType}
                poolVolume={poolVolume}
                poolConfigValidated={poolConfigValidated}
                onValidate={handlePoolGeometryConfirm}
                onInvalidate={() => setPoolConfigValidated(false)}
                onDosageCalculated={(doses) => {
                  addSystemLog('Dosage calculé', 'action');
                  refreshHistory();
                }}
                poolConfigId={poolConfigId}
                supabaseConnected={supabaseConnected}
              />
            )}
          </div>
        );

      // Budget and Timeline tabs removed

      default:
        return null;
    }
  };

  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-radial-gradient">
        <div className="text-white text-sm font-semibold flex items-center gap-2">
          <Loader2 className="animate-spin text-cyan-400" size={24} />
          Chargement de la session...
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  return (
    <div className="app-container">
      <input type="checkbox" id="theme-checkbox" style={{ display: 'none' }} />
      
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo-container">
            <SparteLogo className="sparte-logo" />
          </div>
        </div>

        <nav style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          <ul className="nav-menu" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <li className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
              <Home size={20} />
              Tableau de Bord
            </li>
            <li className={`nav-item ${activeTab === 'assistant' ? 'active' : ''}`} onClick={() => setActiveTab('assistant')}>
              <Bot size={20} />
              Assistant IA Karl
            </li>
            <li className={`nav-item ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
              <History size={20} />
              Historique
            </li>
            <li className={`nav-item ${activeTab === 'calibration' ? 'active' : ''}`} onClick={() => setActiveTab('calibration')}>
              <Settings size={20} />
              Calibration
            </li>
            <li className={`nav-item ${activeTab === 'calculator' ? 'active' : ''}`} onClick={() => setActiveTab('calculator')}>
              <Calculator size={20} />
              Calculateur de Dosage
            </li>
            <li className="nav-item text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 mt-auto cursor-pointer" onClick={() => supabase.auth.signOut()}>
              <LogOut size={20} />
              Déconnexion
            </li>
          </ul>
        </nav>

        <div className="sidebar-footer" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '12px' }}>
          <div className="pb-3 mb-3 text-left" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Utilisateur</p>
            <p className="text-xs font-semibold text-white truncate">{session?.user?.user_metadata?.full_name || 'Utilisateur'}</p>
            <p className="text-[10px] text-slate-400 truncate">{session?.user?.email}</p>
          </div>
          <div className="status-badge-connection">
            <div className={`status-dot ${isConnected ? 'online' : 'offline'}`}></div>
            <span>{isConnected ? 'ESP32 Connecté' : 'ESP32 Déconnecté'}</span>
          </div>
          <div className="status-badge-connection" style={{ marginTop: '0.5rem' }}>
            <div className={`status-dot ${mqttConnected ? 'online' : 'offline'}`}></div>
            <span>{mqttStatusLabel}</span>
          </div>
        </div>
      </aside>

      {renderContent()}
    </div>
  );
}

export default App;