-- ============================================================
-- Reset Face Descriptors
-- Jalankan ini jika ada siswa yang masih pakai descriptor lama
-- (dari @vladmandic/face-api, 128-dim) sebelum migrasi ke
-- TensorFlow BlazeFace (1024-dim).
--
-- Setelah dijalankan, Admin perlu registrasi ulang Face ID
-- untuk semua siswa.
-- ============================================================

-- Lihat siapa saja yang sudah punya face descriptor (opsional)
-- SELECT id, full_name, array_length(face_descriptor, 1) as desc_length
-- FROM users
-- WHERE face_descriptor IS NOT NULL
-- ORDER BY full_name;

-- Reset semua descriptor (hapus data lama yang tidak kompatibel)
UPDATE users
SET face_descriptor = NULL
WHERE face_descriptor IS NOT NULL
  AND array_length(face_descriptor, 1) != 1024;

-- Konfirmasi
SELECT 
  COUNT(*) FILTER (WHERE face_descriptor IS NULL)    AS "Belum ada Face ID",
  COUNT(*) FILTER (WHERE face_descriptor IS NOT NULL) AS "Sudah ada Face ID",
  COUNT(*) FILTER (WHERE array_length(face_descriptor,1) = 1024) AS "Descriptor valid (1024)"
FROM users
WHERE role = 'student';
