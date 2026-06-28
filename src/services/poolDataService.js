// src/services/poolDataService.js
// -------------------------------------------------------------------
// NeonDB wrapper (query helper) – all DB interactions go through this file.
// -------------------------------------------------------------------
import { db, query } from '../lib/neon';

// -------------------------------------------------------------------
// Helper: get (or create) the single pool configuration record.
// -------------------------------------------------------------------
export async function getOrCreateActiveConfig(defaultConfig = {}) {
  if (!db) return null;
  try {
    // Try to fetch the existing active configuration (there should be at most one).
    const existingRows = await query(
      `SELECT * FROM pool_configuration WHERE is_active = true ORDER BY validated_at DESC LIMIT 1`
    );
    if (existingRows.length > 0) return existingRows[0];

    // No config yet – create a default one.
    const newConfig = {
      pool_type: defaultConfig.poolType || 'rectangulaire',
      volume_input_mode: defaultConfig.volumeInputMode || 'dimensions',
      length_m: defaultConfig.length || 8.0,
      width_m: defaultConfig.poolType === 'circulaire' ? null : (defaultConfig.width || 4.0),
      depth_m: defaultConfig.depth || 1.5,
      volume_m3: defaultConfig.poolVolume || 30.0,
      is_active: true,
      validated_at: new Date().toISOString()
    };
    const inserted = await query(
      `INSERT INTO pool_configuration (pool_type, volume_input_mode, length_m, width_m, depth_m, volume_m3, is_active, validated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        newConfig.pool_type,
        newConfig.volume_input_mode,
        newConfig.length_m,
        newConfig.width_m,
        newConfig.depth_m,
        newConfig.volume_m3,
        newConfig.is_active,
        newConfig.validated_at
      ]
    );
    return inserted[0];
  } catch (err) {
    console.error('Error in getOrCreateActiveConfig:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Update the (single) active configuration.
// -------------------------------------------------------------------
export async function updateActiveConfig(configId, configDetails) {
  if (!db || !configId) return null;
  try {
    const updated = await query(
      `UPDATE pool_configuration SET
         pool_type = $1,
         volume_input_mode = $2,
         length_m = $3,
         width_m = $4,
         depth_m = $5,
         volume_m3 = $6,
         validated_at = $7
       WHERE id = $8
       RETURNING *`,
      [
        configDetails.poolType,
        configDetails.volumeInputMode,
        configDetails.length,
        configDetails.poolType === 'circulaire' ? null : configDetails.width,
        configDetails.depth,
        configDetails.poolVolume,
        new Date().toISOString(),
        configId
      ]
    );
    return updated[0];
  } catch (err) {
    console.error('Error in updateActiveConfig:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Save a telemetry reading.
// -------------------------------------------------------------------
export async function saveTelemetryReading(configId, telemetry, connectionMode) {
  if (!db || !configId) return null;
  try {
    const reading = {
      pool_config_id: configId,
      recorded_at: new Date().toISOString(),
      temperature_c: telemetry.temperature,
      ph: telemetry.ph,
      turbidity_ntu: telemetry.turbidity,
      tds_ppm: telemetry.tds || 820,
      water_level_status: telemetry.niveau_eau || 'OK',
      connection_mode: connectionMode || 'DISCONNECTED'
    };
    const inserted = await query(
      `INSERT INTO telemetry_readings (pool_config_id, recorded_at, temperature_c, ph, turbidity_ntu, tds_ppm, water_level_status, connection_mode)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        reading.pool_config_id,
        reading.recorded_at,
        reading.temperature_c,
        reading.ph,
        reading.turbidity_ntu,
        reading.tds_ppm,
        reading.water_level_status,
        reading.connection_mode
      ]
    );
    return inserted[0];
  } catch (err) {
    console.error('Error in saveTelemetryReading:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Save a water analysis snapshot (Gemini response).
// -------------------------------------------------------------------
export async function saveWaterAnalysis(configId, telemetry, poolVolume, depth, reason, aiSummary) {
  if (!db || !configId) return null;
  try {
    const analysis = {
      pool_config_id: configId,
      analyzed_at: new Date().toISOString(),
      reason: reason || 'Analyse automatique',
      ph: telemetry.ph,
      temperature_c: telemetry.temperature,
      turbidity_ntu: telemetry.turbidity,
      tds_ppm: telemetry.tds || 820,
      water_level_m: depth,
      water_level_status: telemetry.niveau_eau || 'OK',
      volume_m3: poolVolume,
      ai_summary: aiSummary
    };
    const inserted = await query(
      `INSERT INTO water_analyses (pool_config_id, analyzed_at, reason, ph, temperature_c, turbidity_ntu, tds_ppm, water_level_m, water_level_status, volume_m3, ai_summary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        analysis.pool_config_id,
        analysis.analyzed_at,
        analysis.reason,
        analysis.ph,
        analysis.temperature_c,
        analysis.turbidity_ntu,
        analysis.tds_ppm,
        analysis.water_level_m,
        analysis.water_level_status,
        analysis.volume_m3,
        analysis.ai_summary
      ]
    );
    return inserted[0];
  } catch (err) {
    console.error('Error in saveWaterAnalysis:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Save a dosage calculation.
// -------------------------------------------------------------------
export async function saveDosageCalculation(configId, poolVolume, depth, telemetry, doses, notes = '') {
  if (!db || !configId) return null;
  try {
    const dosage = {
      pool_config_id: configId,
      calculated_at: new Date().toISOString(),
      pool_volume_m3: poolVolume,
      water_level_m: depth,
      telemetry_ph: telemetry.ph,
      telemetry_turbidity: telemetry.turbidity,
      telemetry_temperature_c: telemetry.temperature,
      chlore_g: doses.chlore || 0,
      ph_plus_g: doses.phPlus || 0,
      ph_minus_g: doses.phMinus || 0,
      floculant_l: doses.floculant || 0,
      algicide_l: doses.algicide || 0,
      notes: notes || ''
    };
    const inserted = await query(
      `INSERT INTO dosage_calculations (pool_config_id, calculated_at, pool_volume_m3, water_level_m, telemetry_ph, telemetry_turbidity, telemetry_temperature_c, chlore_g, ph_plus_g, ph_minus_g, floculant_l, algicide_l, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        dosage.pool_config_id,
        dosage.calculated_at,
        dosage.pool_volume_m3,
        dosage.water_level_m,
        dosage.telemetry_ph,
        dosage.telemetry_turbidity,
        dosage.telemetry_temperature_c,
        dosage.chlore_g,
        dosage.ph_plus_g,
        dosage.ph_minus_g,
        dosage.floculant_l,
        dosage.algicide_l,
        dosage.notes
      ]
    );
    return inserted[0];
  } catch (err) {
    console.error('Error in saveDosageCalculation:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Save a system event log.
// -------------------------------------------------------------------
export async function saveSystemEvent(configId, eventType, message, metadata = {}) {
  if (!db) return null;
  try {
    const event = {
      pool_config_id: configId || null,
      event_at: new Date().toISOString(),
      event_type: eventType || 'info',
      message: message || '',
      metadata: JSON.stringify(metadata || {})
    };
    const inserted = await query(
      `INSERT INTO system_events (pool_config_id, event_at, event_type, message, metadata)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [event.pool_config_id, event.event_at, event.event_type, event.message, event.metadata]
    );
    return inserted[0];
  } catch (err) {
    console.error('Error in saveSystemEvent:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Save a pump activity log.
// -------------------------------------------------------------------
export async function savePumpActivity(configId, pumpName, action, triggerMode, durationSec, telemetry) {
  if (!db || !configId) return null;
  try {
    const log = {
      pool_config_id: configId,
      pump_name: pumpName,
      action: action,
      trigger_mode: triggerMode || 'manual',
      duration_sec: durationSec || null,
      telemetry_ph: telemetry.ph,
      telemetry_turbidity: telemetry.turbidity,
      water_level_status: telemetry.niveau_eau || 'OK',
      logged_at: new Date().toISOString()
    };
    const inserted = await query(
      `INSERT INTO pump_activity_log (pool_config_id, pump_name, action, trigger_mode, duration_sec, telemetry_ph, telemetry_turbidity, water_level_status, logged_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        log.pool_config_id,
        log.pump_name,
        log.action,
        log.trigger_mode,
        log.duration_sec,
        log.telemetry_ph,
        log.telemetry_turbidity,
        log.water_level_status,
        log.logged_at
      ]
    );
    return inserted[0];
  } catch (err) {
    console.error('Error in savePumpActivity:', err.message);
    return null;
  }
}

// -------------------------------------------------------------------
// Fetch complete pool history (analyses, dosages, telemetry, summary).
// -------------------------------------------------------------------
export async function getPoolHistory(configId) {
  if (!db || !configId) {
    return { analyses: [], dosages: [], telemetry: [], summary: null };
  }
  try {
    // Analyses
    const analyses = await query(
      `SELECT * FROM water_analyses WHERE pool_config_id = $1 ORDER BY analyzed_at DESC LIMIT 30`,
      [configId]
    );
    // Dosages
    const dosages = await query(
      `SELECT * FROM dosage_calculations WHERE pool_config_id = $1 ORDER BY calculated_at DESC LIMIT 30`,
      [configId]
    );
    // Telemetry
    const telemetry = await query(
      `SELECT * FROM telemetry_readings WHERE pool_config_id = $1 ORDER BY recorded_at DESC LIMIT 50`,
      [configId]
    );
    // Summary (single row)
    const summaryRows = await query(
      `SELECT * FROM pool_monitoring_summary WHERE pool_config_id = $1 LIMIT 1`,
      [configId]
    );
    const summary = summaryRows.length > 0 ? summaryRows[0] : null;

    // Map DB rows to the shape expected by HistoryPanel
    const formattedAnalyses = (analyses || []).map(a => ({
      id: a.id,
      reason: a.reason,
      time: new Date(a.analyzed_at).toLocaleString('fr-FR'),
      ph: parseFloat(a.ph),
      temperature: parseFloat(a.temperature_c),
      turbidity: parseFloat(a.turbidity_ntu),
      volume: parseFloat(a.volume_m3),
      water_level_m: parseFloat(a.water_level_m),
      niveau_eau: a.water_level_status,
      ai_summary: a.ai_summary
    }));

    return {
      analyses: formattedAnalyses,
      dosages: dosages || [],
      telemetry: telemetry || [],
      summary
    };
  } catch (err) {
    console.error('Error in getPoolHistory:', err.message);
    return { analyses: [], dosages: [], telemetry: [], summary: null };
  }
}
