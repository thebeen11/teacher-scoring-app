-- RENTANG bisa dinonaktifkan per bab, per asesmen, dan untuk raport
--
-- Selama ini setiap kolom Formatif/Sumatif, setiap asesmen, dan NA selalu
-- direscale dari min/maks ke rentang yang diatur guru. Kini guru bisa
-- mematikan rescale itu lewat centang di samping RENTANG:
--   rentang aktif     -> (v - min) x (band_max - band_min) / (maks - min) + band_min
--   rentang nonaktif  -> v apa adanya (skor mentah, SKOR asesmen, atau NA + bonus)
--
-- band_min/band_max tidak disentuh, jadi mengaktifkan kembali memulihkan
-- rentang lama. Bawaannya true: nilai yang sudah ada tidak berubah.

alter table public.komponen
  add column if not exists rentang_aktif boolean not null default true;

alter table public.asesmen
  add column if not exists rentang_aktif boolean not null default true;

alter table public.kelas
  add column if not exists na_rentang_aktif boolean not null default true;
