-- ============================================================
-- Aqua Monitor — Schéma Supabase
-- Historique, suivi et configuration des bassins
-- ============================================================

-- Extensions utiles
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- 1. Configurations de bassin (validées par l'utilisateur)
-- Profondeur = niveau d'eau (mètres)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pool_configurations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  pool_type       TEXT NOT NULL CHECK (pool_type IN ('rectangulaire', 'circulaire', 'ovale')),
  volume_input_mode TEXT NOT NULL DEFAULT 'dimensions'
                  CHECK (volume_input_mode IN ('direct', 'dimensions')),

  length_m        NUMERIC(10, 2),          -- longueur ou diamètre (m)
  width_m         NUMERIC(10, 2),          -- largeur (m), NULL si circulaire
  depth_m         NUMERIC(10, 2) NOT NULL, -- profondeur = niveau d'eau (m)
  volume_m3       NUMERIC(10, 2) NOT NULL, -- volume d'eau (m³)

  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  validated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pool_configurations_user_id
  ON pool_configurations(user_id);

CREATE INDEX IF NOT EXISTS idx_pool_configurations_active
  ON pool_configurations(user_id, is_active)
  WHERE is_active = TRUE;

-- ------------------------------------------------------------
-- 2. Relevés capteurs (télémétrie temps réel / historique)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS telemetry_readings (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_config_id      UUID NOT NULL REFERENCES pool_configurations(id) ON DELETE CASCADE,

  recorded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  temperature_c       NUMERIC(5, 2),
  ph                  NUMERIC(4, 2),
  turbidity_ntu       NUMERIC(6, 3),
  tds_ppm             INTEGER,
  water_level_status  TEXT CHECK (water_level_status IN ('OK', 'BAS', 'INCONNU')),
  connection_mode     TEXT NOT NULL DEFAULT 'DISCONNECTED'
                      CHECK (connection_mode IN ('MQTT', 'SIMULATOR', 'DISCONNECTED'))
);

CREATE INDEX IF NOT EXISTS idx_telemetry_pool_recorded
  ON telemetry_readings(pool_config_id, recorded_at DESC);

-- ------------------------------------------------------------
-- 3. Analyses de qualité d'eau (historique IA / snapshots)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS water_analyses (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_config_id      UUID NOT NULL REFERENCES pool_configurations(id) ON DELETE CASCADE,

  analyzed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reason              TEXT,

  ph                  NUMERIC(4, 2),
  temperature_c       NUMERIC(5, 2),
  turbidity_ntu       NUMERIC(6, 3),
  tds_ppm             INTEGER,
  water_level_m       NUMERIC(10, 2),      -- profondeur / niveau (m)
  water_level_status  TEXT CHECK (water_level_status IN ('OK', 'BAS', 'INCONNU')),
  volume_m3           NUMERIC(10, 2),

  ai_summary          TEXT,                -- réponse Gemini
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_water_analyses_pool_date
  ON water_analyses(pool_config_id, analyzed_at DESC);

-- ------------------------------------------------------------
-- 4. Calculs de dosage chimique
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dosage_calculations (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_config_id      UUID NOT NULL REFERENCES pool_configurations(id) ON DELETE CASCADE,
  analysis_id         UUID REFERENCES water_analyses(id) ON DELETE SET NULL,

  calculated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  pool_volume_m3      NUMERIC(10, 2) NOT NULL,
  water_level_m       NUMERIC(10, 2) NOT NULL,

  telemetry_ph        NUMERIC(4, 2),
  telemetry_turbidity NUMERIC(6, 3),
  telemetry_temperature_c NUMERIC(5, 2),

  chlore_g            NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ph_plus_g           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ph_minus_g          NUMERIC(10, 2) NOT NULL DEFAULT 0,
  floculant_l         NUMERIC(10, 3) NOT NULL DEFAULT 0,
  algicide_l          NUMERIC(10, 3) NOT NULL DEFAULT 0,

  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dosage_pool_date
  ON dosage_calculations(pool_config_id, calculated_at DESC);

-- ------------------------------------------------------------
-- 5. Journal système (événements, alertes, actions)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS system_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_config_id  UUID REFERENCES pool_configurations(id) ON DELETE SET NULL,

  event_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_type      TEXT NOT NULL CHECK (event_type IN ('info', 'warn', 'error', 'action')),
  message         TEXT NOT NULL,
  metadata        JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_system_events_date
  ON system_events(event_at DESC);

-- ------------------------------------------------------------
-- 6. Suivi de l'état des pompes / traitements
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pump_activity_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_config_id  UUID NOT NULL REFERENCES pool_configurations(id) ON DELETE CASCADE,

  pump_name       TEXT NOT NULL CHECK (pump_name IN ('phPlus', 'phMinus', 'filtration', 'algicide')),
  action          TEXT NOT NULL CHECK (action IN ('ON', 'OFF')),
  trigger_mode    TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_mode IN ('manual', 'auto', 'safety')),
  duration_sec    INTEGER,

  telemetry_ph    NUMERIC(4, 2),
  telemetry_turbidity NUMERIC(6, 3),
  water_level_status TEXT,

  logged_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pump_activity_pool
  ON pump_activity_log(pool_config_id, logged_at DESC);

-- ------------------------------------------------------------
-- Trigger updated_at automatique
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_pool_configurations_updated_at ON pool_configurations;
CREATE TRIGGER trg_pool_configurations_updated_at
  BEFORE UPDATE ON pool_configurations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- Row Level Security (RLS)
-- ------------------------------------------------------------
ALTER TABLE pool_configurations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetry_readings    ENABLE ROW LEVEL SECURITY;
ALTER TABLE water_analyses        ENABLE ROW LEVEL SECURITY;
ALTER TABLE dosage_calculations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_events         ENABLE ROW LEVEL SECURITY;
ALTER TABLE pump_activity_log     ENABLE ROW LEVEL SECURITY;

-- Politiques : chaque utilisateur ne voit que ses propres données
CREATE POLICY "pool_configurations_select_own"
  ON pool_configurations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "pool_configurations_insert_own"
  ON pool_configurations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "pool_configurations_update_own"
  ON pool_configurations FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "telemetry_readings_via_pool"
  ON telemetry_readings FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = telemetry_readings.pool_config_id
        AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "water_analyses_via_pool"
  ON water_analyses FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = water_analyses.pool_config_id
        AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "dosage_calculations_via_pool"
  ON dosage_calculations FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = dosage_calculations.pool_config_id
        AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "system_events_select_own"
  ON system_events FOR SELECT
  USING (
    pool_config_id IS NULL OR EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = system_events.pool_config_id
        AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "pump_activity_via_pool"
  ON pump_activity_log FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = pump_activity_log.pool_config_id
        AND pc.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = pump_activity_log.pool_config_id
        AND pc.user_id = auth.uid()
    )
  );

-- Politiques INSERT explicites (WITH CHECK requis)
CREATE POLICY "telemetry_readings_insert"
  ON telemetry_readings FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = pool_config_id AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "water_analyses_insert"
  ON water_analyses FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = pool_config_id AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "dosage_calculations_insert"
  ON dosage_calculations FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = pool_config_id AND pc.user_id = auth.uid()
    )
  );

CREATE POLICY "system_events_insert"
  ON system_events FOR INSERT
  WITH CHECK (
    pool_config_id IS NULL OR EXISTS (
      SELECT 1 FROM pool_configurations pc
      WHERE pc.id = pool_config_id AND pc.user_id = auth.uid()
    )
  );

-- Permissions API REST
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO anon, authenticated;

-- ------------------------------------------------------------
-- IMPORTANT : activer l'auth anonyme dans Supabase Dashboard
-- Authentication > Providers > Anonymous Sign-ins > Enable
-- ------------------------------------------------------------

-- ------------------------------------------------------------
-- Vue de suivi consolidé (dashboard Supabase / rapports)
DROP VIEW IF EXISTS pool_monitoring_summary CASCADE;
CREATE OR REPLACE VIEW pool_monitoring_summary 
WITH (security_invoker = true) AS
SELECT
  pc.id AS pool_config_id,
  pc.user_id,
  pc.pool_type,
  pc.depth_m AS water_level_m,
  pc.volume_m3,
  pc.validated_at,
  (
    SELECT COUNT(*) FROM water_analyses wa
    WHERE wa.pool_config_id = pc.id
  ) AS total_analyses,
  (
    SELECT COUNT(*) FROM dosage_calculations dc
    WHERE dc.pool_config_id = pc.id
  ) AS total_dosages,
  (
    SELECT wr.ph FROM telemetry_readings wr
    WHERE wr.pool_config_id = pc.id
    ORDER BY wr.recorded_at DESC
    LIMIT 1
  ) AS last_ph,
  (
    SELECT wr.temperature_c FROM telemetry_readings wr
    WHERE wr.pool_config_id = pc.id
    ORDER BY wr.recorded_at DESC
    LIMIT 1
  ) AS last_temperature_c,
  (
    SELECT wr.recorded_at FROM telemetry_readings wr
    WHERE wr.pool_config_id = pc.id
    ORDER BY wr.recorded_at DESC
    LIMIT 1
  ) AS last_reading_at
FROM pool_configurations pc
WHERE pc.is_active = TRUE;

-- ------------------------------------------------------------
-- 7. Profils utilisateurs (pour stocker le nom complet, etc.)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name       TEXT,
  email           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index pour les profils
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Activer RLS pour les profils
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Politiques RLS pour les profils
CREATE POLICY "Les utilisateurs peuvent voir leur propre profil"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Les utilisateurs peuvent modifier leur propre profil"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Déclencheur pour créer automatiquement le profil à l'inscription
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Utilisateur'),
    NEW.email
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

GRANT SELECT ON pool_monitoring_summary TO anon, authenticated;
