-- ============================================================================
-- INDOMARET LIFE SIMULATOR 3D — SUPABASE DATABASE SETUP
-- Cara pakai: Buka Dashboard Supabase -> SQL Editor -> New Query -> Paste -> Run
-- ============================================================================

-- 1. Tabel Utama: Ringkasan Statistik & Progres Toko (Auto-Save per Pemain)
CREATE TABLE IF NOT EXISTS public.indomaret_store_stats (
    player_id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL DEFAULT 'Indomaret Cabang Utama',
    money BIGINT NOT NULL DEFAULT 250000,
    day INTEGER NOT NULL DEFAULT 1,
    time_minutes NUMERIC(8, 2) NOT NULL DEFAULT 420.00,
    rating NUMERIC(4, 2) NOT NULL DEFAULT 4.70,
    energy NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
    warehouse_crates INTEGER NOT NULL DEFAULT 8,
    customers_served INTEGER NOT NULL DEFAULT 0,
    today_income BIGINT NOT NULL DEFAULT 0,
    today_served INTEGER NOT NULL DEFAULT 0,
    total_revenue BIGINT NOT NULL DEFAULT 0,
    upgrades JSONB NOT NULL DEFAULT '{"fastScan":false,"promoJSM":false,"autoCashier":false,"energyCoffee":false}'::jsonb,
    shelves_stock JSONB NOT NULL DEFAULT '{"mie":10,"snack":10,"sembako":10,"home":10,"chiller":10,"freezer":10}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Riwayat Shift Harian (Log Laporan Otomatis Tiap Ganti Hari)
CREATE TABLE IF NOT EXISTS public.indomaret_shift_history (
    id BIGSERIAL PRIMARY KEY,
    player_id TEXT NOT NULL REFERENCES public.indomaret_store_stats(player_id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL,
    customers_served INTEGER NOT NULL DEFAULT 0,
    daily_income BIGINT NOT NULL DEFAULT 0,
    ending_money BIGINT NOT NULL DEFAULT 0,
    ending_rating NUMERIC(4, 2) NOT NULL DEFAULT 4.70,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Indeks untuk Performa Query & Leaderboard Cepat
CREATE INDEX IF NOT EXISTS idx_indomaret_stats_revenue
    ON public.indomaret_store_stats (total_revenue DESC);

CREATE INDEX IF NOT EXISTS idx_indomaret_stats_updated
    ON public.indomaret_store_stats (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_indomaret_history_player
    ON public.indomaret_shift_history (player_id, day_number DESC);

-- 4. Trigger Otomatis Memperbarui Kolom updated_at
CREATE OR REPLACE FUNCTION public.set_indomaret_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_indomaret_store_stats_updated_at ON public.indomaret_store_stats;
CREATE TRIGGER trg_indomaret_store_stats_updated_at
    BEFORE UPDATE ON public.indomaret_store_stats
    FOR EACH ROW
    EXECUTE FUNCTION public.set_indomaret_updated_at();

-- 5. View Ringkasan Statistik Toko (Untuk Cek Cepat di Table Editor / Dashboard)
CREATE OR REPLACE VIEW public.indomaret_dashboard_summary AS
SELECT
    player_id,
    store_name,
    day AS shift_hari,
    money AS saldo_toko,
    today_income AS omzet_hari_ini,
    total_revenue AS total_omzet_keseluruhan,
    customers_served AS total_pelanggan,
    rating AS rating_toko,
    warehouse_crates AS kardus_gudang,
    updated_at AS terakhir_disimpan
FROM public.indomaret_store_stats
ORDER BY updated_at DESC;

-- 6. Aktifkan Row Level Security (RLS) + Policy Akses Aplikasi (Bebas Error 401/403)
ALTER TABLE public.indomaret_store_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indomaret_shift_history ENABLE ROW LEVEL SECURITY;

-- Hapus policy lama jika query dijalankan ulang (idempotent)
DROP POLICY IF EXISTS "allow_anon_select_stats" ON public.indomaret_store_stats;
DROP POLICY IF EXISTS "allow_anon_insert_stats" ON public.indomaret_store_stats;
DROP POLICY IF EXISTS "allow_anon_update_stats" ON public.indomaret_store_stats;
DROP POLICY IF EXISTS "allow_anon_select_history" ON public.indomaret_shift_history;
DROP POLICY IF EXISTS "allow_anon_insert_history" ON public.indomaret_shift_history;

-- Izinkan aplikasi game membaca, membuat, dan memperbarui statistik toko
CREATE POLICY "allow_anon_select_stats"
    ON public.indomaret_store_stats
    FOR SELECT
    TO anon, authenticated
    USING (true);

CREATE POLICY "allow_anon_insert_stats"
    ON public.indomaret_store_stats
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (char_length(player_id) >= 4);

CREATE POLICY "allow_anon_update_stats"
    ON public.indomaret_store_stats
    FOR UPDATE
    TO anon, authenticated
    USING (true)
    WITH CHECK (char_length(player_id) >= 4);

-- Izinkan aplikasi game menyimpan & membaca riwayat shift harian
CREATE POLICY "allow_anon_select_history"
    ON public.indomaret_shift_history
    FOR SELECT
    TO anon, authenticated
    USING (true);

CREATE POLICY "allow_anon_insert_history"
    ON public.indomaret_shift_history
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (char_length(player_id) >= 4);

-- 7. Pastikan Role anon & authenticated Memiliki Hak Akses Schema & Sequence
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.indomaret_store_stats TO anon, authenticated;
GRANT SELECT, INSERT ON public.indomaret_shift_history TO anon, authenticated;
GRANT SELECT ON public.indomaret_dashboard_summary TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
