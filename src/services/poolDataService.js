// src/services/poolDataService.js
import { supabase } from '../lib/supabase';

// Helper: get (or create) the user's active pool configuration record.
export async function getOrCreateActiveConfig(defaultConfig = {}, userId) {
  if (!supabase || !userId) return null;
  try {
    // Fetch the user's active configuration.
    const { data: existingRows, error: fetchError } = await supabase
      .from('pool_configurations')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('validated_at', { ascending: false })
      .limit(1);

    if (fetchError) throw fetchError;
    if (existingRows && existingRows.length > 0) return existingRows[0];

    // No config yet – create a default one.
    const newConfig = {
      user_id: userId,
      pool_type: defaultConfig.poolType || 'rectangulaire',
      volume_input_mode: defaultConfig.volumeInputMode || 'dimensions',
      length_m: defaultConfig.length || 8.0,
      width_m: defaultConfig.poolType === 'circulaire' ? null : (defaultConfig.width || 4.0),
      depth_m: defaultConfig.depth || 1.5,
      volume_m3: defaultConfig.poolVolume || 30.0,
      is_active: true,
      validated_at: new Date().toISOString()
    };

    const { data: insertedRows, error: insertError } = await supabase
      .from('pool_configurations')
      .insert(newConfig)
      .select();

    if (insertError) throw insertError;
    return insertedRows ? insertedRows[0] : null;
  } catch (err) {
    console.error('Error in getOrCreateActiveConfig:', err.message);
    return null;
  }
}

// Update the active configuration.
export async function updateActiveConfig(configId, configDetails) {
  if (!supabase || !configId) return null;
  try {
    const updatedDetails = {
      pool_type: configDetails.poolType,
      volume_input_mode: configDetails.volumeInputMode,
      length_m: configDetails.length,
      width_m: configDetails.poolType === 'circulaire' ? null : configDetails.width,
      depth_m: configDetails.depth,
      volume_m3: configDetails.poolVolume,
      validated_at: new Date().toISOString()
    };

    const { data: updatedRows, error } = await supabase
      .from('pool_configurations')
      .update(updatedDetails)
      .eq('id', configId)
      .select();

    if (error) throw error;
    return updatedRows ? updatedRows[0] : null;
  } catch (err) {
    console.error('Error in updateActiveConfig:', err.message);
    return null;
  }
}

// Save a telemetry reading.
export async function saveTelemetryReading(configId, telemetry, connectionMode) {
  if (!supabase || !configId) return null;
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

    const { data: insertedRows, error } = await supabase
      .from('telemetry_readings')
      .insert(reading)
      .select();

    if (error) throw error;
    return insertedRows ? insertedRows[0] : null;
  } catch (err) {
    console.error('Error in saveTelemetryReading:', err.message);
    return null;
  }
}

// Save a water analysis snapshot (Gemini response).
export async function saveWaterAnalysis(configId, telemetry, poolVolume, depth, reason, aiSummary) {
  if (!supabase || !configId) return null;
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

    const { data: insertedRows, error } = await supabase
      .from('water_analyses')
      .insert(analysis)
      .select();

    if (error) throw error;
    return insertedRows ? insertedRows[0] : null;
  } catch (err) {
    console.error('Error in saveWaterAnalysis:', err.message);
    return null;
  }
}

// Save a dosage calculation.
export async function saveDosageCalculation(configId, poolVolume, depth, telemetry, doses, notes = '') {
  if (!supabase || !configId) return null;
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

    const { data: insertedRows, error } = await supabase
      .from('dosage_calculations')
      .insert(dosage)
      .select();

    if (error) throw error;
    return insertedRows ? insertedRows[0] : null;
  } catch (err) {
    console.error('Error in saveDosageCalculation:', err.message);
    return null;
  }
}

// Save a system event log.
export async function saveSystemEvent(configId, eventType, message, metadata = {}) {
  if (!supabase) return null;
  try {
    const event = {
      pool_config_id: configId || null,
      event_at: new Date().toISOString(),
      event_type: eventType || 'info',
      message: message || '',
      metadata: metadata || {}
    };

    const { data: insertedRows, error } = await supabase
      .from('system_events')
      .insert(event)
      .select();

    if (error) throw error;
    return insertedRows ? insertedRows[0] : null;
  } catch (err) {
    console.error('Error in saveSystemEvent:', err.message);
    return null;
  }
}

// Save a pump activity log.
export async function savePumpActivity(configId, pumpName, action, triggerMode, durationSec, telemetry) {
  if (!supabase || !configId) return null;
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

    const { data: insertedRows, error } = await supabase
      .from('pump_activity_log')
      .insert(log)
      .select();

    if (error) throw error;
    return insertedRows ? insertedRows[0] : null;
  } catch (err) {
    console.error('Error in savePumpActivity:', err.message);
    return null;
  }
}

// Fetch complete pool history (analyses, dosages, telemetry, summary).
export async function getPoolHistory(configId) {
  if (!supabase || !configId) {
    return { analyses: [], dosages: [], telemetry: [], summary: null };
  }
  try {
    // Fetch water analyses
    const { data: analyses, error: errAnalyses } = await supabase
      .from('water_analyses')
      .select('*')
      .eq('pool_config_id', configId)
      .order('analyzed_at', { ascending: false })
      .limit(30);

    if (errAnalyses) throw errAnalyses;

    // Fetch dosage calculations
    const { data: dosages, error: errDosages } = await supabase
      .from('dosage_calculations')
      .select('*')
      .eq('pool_config_id', configId)
      .order('calculated_at', { ascending: false })
      .limit(30);

    if (errDosages) throw errDosages;

    // Fetch telemetry readings
    const { data: telemetry, error: errTelemetry } = await supabase
      .from('telemetry_readings')
      .select('*')
      .eq('pool_config_id', configId)
      .order('recorded_at', { ascending: false })
      .limit(50);

    if (errTelemetry) throw errTelemetry;

    // Fetch consolidated summary view
    const { data: summaryRows, error: errSummary } = await supabase
      .from('pool_monitoring_summary')
      .select('*')
      .eq('pool_config_id', configId)
      .limit(1);

    if (errSummary) throw errSummary;
    const summary = summaryRows && summaryRows.length > 0 ? summaryRows[0] : null;

    // Format analyses for display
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
