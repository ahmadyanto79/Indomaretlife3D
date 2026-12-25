# Indomaret Life Simulator 3D v2 (Auto-Save Supabase + GitHub APK Build)

Game simulasi kehidupan kasir & pengelola Indomaret 3D lengkap dengan:
- Intro sinematik 3D & layar Menu Utama interaktif
- Sistem audio Web Audio API real-time (Musik BGM, Efek Suara/SFX, Suara Sekitar AC & Jalanan)
- Menu Pengaturan lengkap: Volume Musik, Volume SFX, Volume Suara Sekitar, Sensitivitas Kamera, serta grafik **Rendah / Sedang / Tinggi**
- Karakter NPC 3D artikulasi postur tubuh realistis (bukan poster/kotak kaku)
- **Auto-Save Cloud Database Supabase** (`indomaret_store_stats` & `indomaret_shift_history`) dengan dukungan Offline-First + ID Toko untuk pulihkan progres di HP mana saja!

## Langkah Setup Database Supabase (Wajib Sekali Saja)
1. Buka Dashboard Supabase → menu **SQL Editor** → klik **New Query**.
2. Salin seluruh isi file `supabase_setup.sql`, tempel di SQL Editor, lalu klik **Run**.
3. Buka **Project Settings → API**, salin **Project URL** dan **anon public key**.
4. Tempel ke file `app/src/main/assets/js/config.js` sebelum push ke GitHub (atau bisa juga diisi langsung di dalam game lewat **HP Toko → tab Cloud DB**).

## Cara Build APK di GitHub Actions
1. Push seluruh isi folder proyek ini ke repository GitHub kamu.
2. Buka tab **Actions** → tunggu workflow **Build Indomaret Life Simulator 3D APK** selesai (centang hijau).
3. Unduh **IndomaretLifeSimulator3D-APK** di bagian **Artifacts**, ekstrak, dan install APK di HP Android.
