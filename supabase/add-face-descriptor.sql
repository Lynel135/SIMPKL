-- Menambahkan kolom face_descriptor untuk menyimpan array fitur wajah
ALTER TABLE users ADD COLUMN IF NOT EXISTS face_descriptor JSONB;
