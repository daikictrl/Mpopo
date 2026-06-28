// src/services/dbSeeder.js
// Simple utility to seed some test rows into the NeonDB tables.
// Run this script manually (e.g., `node src/services/dbSeeder.js`) after the app starts.

import { query } from '../lib/neon.js';

async function seedTestData() {
  try {
    // Ensure a configuration exists first
    let configId;
    const configs = await query('SELECT id FROM pool_configuration LIMIT 1');
    if (configs.length > 0) {
      configId = configs[0].id;
      console.log('Using existing pool_configuration ID:', configId);
    } else {
      const inserted = await query(
        `INSERT INTO pool_configuration (pool_type, volume_input_mode, length_m, width_m, depth_m, volume_m3, is_active, validated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        ['rectangulaire', 'dimensions', 8.0, 4.0, 1.5, 30.0, true, new Date().toISOString()]
      );
      configId = inserted[0].id;
      console.log('✅ Created new pool_configuration with ID:', configId);
    }

    // 1️⃣ Insert a dummy telemetry reading
    await query(
      `INSERT INTO telemetry_readings (pool_config_id, recorded_at, temperature_c, ph, turbidity_ntu, tds_ppm, water_level_status, connection_mode)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        configId,
        new Date().toISOString(),
        25.3, // temperature
        7.2, // pH
        0.45, // turbidity
        820, // tds
        'OK',
        'SIMULATOR'
      ]
    );
    console.log('✅ Telemetry reading inserted');

    // 2️⃣ Insert a dummy water analysis
    await query(
      `INSERT INTO water_analyses (pool_config_id, analyzed_at, reason, ph, temperature_c, turbidity_ntu, tds_ppm, water_level_m, water_level_status, volume_m3, ai_summary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        configId,
        new Date().toISOString(),
        'Test analysis',
        7.1,
        24.8,
        0.5,
        800,
        1.5,
        'OK',
        30.0,
        'Analyse de test générée automatiquement.'
      ]
    );
    console.log('✅ Water analysis inserted');

    // 3️⃣ Insert a dummy dosage calculation
    await query(
      `INSERT INTO dosage_calculations (pool_config_id, calculated_at, pool_volume_m3, water_level_m, telemetry_ph, telemetry_turbidity, telemetry_temperature_c, chlore_g, ph_plus_g, ph_minus_g, floculant_l, algicide_l, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        configId,
        new Date().toISOString(),
        30.0,
        1.5,
        7.2,
        0.45,
        25.3,
        0.5,
        0.0,
        0.0,
        0.0,
        0.0,
        'Dosage test insertion.'
      ]
    );
    console.log('✅ Dosage calculation inserted');

    console.log('All test rows inserted successfully.');
  } catch (err) {
    console.error('❌ Error inserting test data:', err);
  }
}

// Execute when run
seedTestData();

export { seedTestData };
