# 📱 SIMPKL — Sistem Informasi & Absensi Praktik Kerja Lapangan (PKL)

SIMPKL adalah platform manajemen dan absensi Praktik Kerja Lapangan (PKL) modern berbasis web yang dirancang untuk sekolah, instansi, dan siswa. Sistem ini dilengkapi dengan kecerdasan buatan (**AI Face Recognition**), pembatasan lokasi berbasis GPS (**Geofencing**), penghematan *bandwidth* otomatis via **CDN ImageKit**, serta sistem rekapitulasi data dan jurnal kegiatan harian secara *real-time*.

---

## 🚀 Fitur Utama

### 👨‍🎓 1. Portal Siswa (Student)
- **Absensi Berbasis AI Wajah (Face Verification):** Verifikasi wajah langsung di peramban (browser) menggunakan model TensorFlow.js BlazeFace sebelum melakukan *check-in* atau *check-out*.
- **Geofencing GPS Presisi:** Validasi jarak lokasi siswa terhadap koordinat perusahaan/mitra PKL yang telah ditentukan (radius toleransi dalam meter).
- **Penghematan Bandwidth & CDN ImageKit:** Foto absensi diunggah langsung dari browser ke ImageKit CDN via API signature aman, sehingga database hanya menyimpan string URL (mencegah *egress leak* pada Supabase).
- **Jurnal Kegiatan Harian:** Pengisian jurnal harian lengkap dengan status, draf, dan proteksi integritas tanggal absensi via database trigger.
- **Riwayat & Statistik Kehadiran:** Pemantauan status kehadiran (*On Time*, *Late*, *Permission*, *Absent*) beserta statistik bulanan.

### 👨‍🏫 2. Portal Admin / Pembimbing (Admin)
- **Monitoring Kehadiran Real-time:** Dasbor pemantauan siswa bimbingan secara langsung.
- **Interactive Leaflet Map:** Peta lokasi interaktif untuk melihat titik *check-in* siswa vs lokasi mitra PKL.
- **Registrasi Wajah Siswa:** Fitur mengekstrak & menyelaraskan *face descriptor* (vektor 1024-dimensi) milik siswa.
- **Persetujuan & Manajemen Izin/Sakit:** Penanganan pengajuan izin/sakit, input absensi manual, dan penetapan hari libur khusus.
- **Rekapitulasi & Ekspor Data:** Ekspor laporan kehadiran dan jurnal ke format Excel, CSV, atau PDF dengan dukungan optimasi gambar *thumbnail* ImageKit (`?tr=w-120,h-120,q-60`).

### 🛠️ 3. Portal Super Admin (Super Admin)
- **Manajemen Pengguna:** Pengelolaan penuh akun Siswa, Admin Pembimbing, dan Super Admin.
- **Manajemen Mitra & Lokasi PKL:** Pengaturan koordinat Latitude, Longitude, dan Radius Geofence per perusahaan/instansi.
- **Manajemen Jurusan & Kalender:** Pengaturan struktur jurusan, kalender akademik, serta absen/jurnal masal (misal: libur nasional/kegiatan khusus).
- **Mode Pemeliharaan (Maintenance Switch):** Pengontrol status *maintenance* global melalui `config/maintenance.js`.

---

## 🛠️ Teknologi & Arsitektur

- **Frontend & Framework:** [Next.js 16 (App Router)](https://nextjs.org/) + [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Styling & UI:** [Tailwind CSS v4](https://tailwindcss.com/), [Radix UI](https://www.radix-ui.com/), [Lucide React Icons](https://lucide.dev/), [Recharts](https://recharts.org/)
- **Database & Auth:** [Supabase PostgreSQL](https://supabase.com/) dengan Row-Level Security (RLS) & Triggers
- **Storage & CDN:** [ImageKit.io](https://imagekit.io/) (Client-side Direct Upload dengan Server Authentication Signature)
- **Kecerdasan Buatan (AI):** [TensorFlow.js](https://www.tensorflow.org/js) & [BlazeFace Model](https://github.com/tensorflow/tfjs-models/tree/master/blazeface)
- **Peta & Geolokasi:** [Leaflet.js](https://leafletjs.com/) & OpenStreetMap

---

## 📁 Struktur Direktori Project

```text
SIMPKL/
├── app/                        # Next.js App Router (Routes & Layouts)
│   ├── (auth)/                 # Route Autentikasi (Login)
│   ├── (dashboard)/            # Route Dashboard Berdasarkan Role
│   │   ├── admin/              # Dashboard Admin Pembimbing
│   │   ├── student/            # Dashboard Siswa
│   │   └── super-admin/        # Dashboard Super Admin
│   ├── actions/                # Server Actions (Auth, Journal, Holiday, Mass Attendance)
│   ├── api/                    # API Routes (/api/imagekit-auth, /api/cron, /api/v1)
│   └── maintenance/            # Halaman Maintenance System
├── components/                 # React Components
│   ├── auth/                   # Komponen Form Auth
│   ├── dashboard/              # Komponen Dashboard (Admin, Student, Super Admin)
│   ├── providers/              # React Providers (Theme, Auth, dll)
│   └── ui/                     # UI Primitives (Radix UI / Shadcn)
├── config/                     # Konfigurasi Sistem (maintenance.js)
├── hooks/                      # Custom React Hooks
├── lib/                        # Utility, Helpers, & Service API
│   ├── api.ts                  # Query Supabase & Mappers (Optimized Light Queries)
│   ├── api-monitoring.ts       # Monitoring & Rekapitulasi Data
│   ├── export.ts               # Generator Export File (Excel, CSV, PDF)
│   ├── face-detection.ts       # Utility TensorFlow.js + BlazeFace AI
│   ├── helpers.ts              # Rumus Haversine Distance & Helpers
│   └── supabase/               # Client & Admin Supabase SDK
├── public/                     # Asset Statis (Logo, Sound Effect, Model Weights)
├── supabase/                   # Script SQL (Migrations, Triggers, RLS Policies, Seed)
├── AGENTS.md                   # Technical Blueprint & Aturan AI Agent
├── PRD.md                      # Product Requirements Document
└── README.md                   # Dokumentasi Utama Project
```

---

## ⚙️ Panduan Instalasi & Jalankan Lokal

### 1. Prerequisites
Pastikan perangkat Anda telah terpasang:
- **Node.js**: versi 18.x atau lebih baru
- **Package Manager**: `npm` atau `pnpm`

### 2. Clone Repository & Install Dependencies
```bash
git clone https://github.com/Lynel135/SIMPKL.git
cd SIMPKL
npm install
```

### 3. Konfigurasi Environment Variables (`.env.local`)
Buat file `.env.local` di root proyek dan tambahkan variabel berikut:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# ImageKit Configuration (CDN & Storage)
NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_imagekit_id
IMAGEKIT_PUBLIC_KEY=your_imagekit_public_key
IMAGEKIT_PRIVATE_KEY=your_imagekit_private_key
```

### 4. Menjalankan Server Pengembangan (Development)
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) pada browser Anda.

---

## 🗄️ Penyiapan Database (Supabase)

1. Eksekusi file SQL yang berada pada direktori `supabase/` di SQL Editor Supabase secara berurutan:
   - `supabase/setup.sql` atau `supabase/database_simpkl.sql` (Skema Utama)
   - `supabase/setup_monitoring_pkl.sql` (Skema Monitoring)
   - `supabase/all_rls_policies.sql` (Kebijakan RLS)
   - `supabase/seed_superadmin.sql` (Akun Awal Super Admin)
   - Script trigger pendukung (`enforce-journal-date-trigger.sql`, `sync_students_trigger.sql`, dll)

---

## 📄 Lisensi & Kontribusi

Pengembangan aplikasi SIMPKL berfokus pada efisiensi tinggi, keamanan data RLS, dan pengalaman pengguna (*user experience*) yang cepat dan modern. Silakan merujuk ke [`PRD.md`](file:///d:/simpkl/PRD.md) untuk rincian kebutuhan produk dan [`AGENTS.md`](file:///d:/simpkl/AGENTS.md) untuk aturan arsitektur kode..
