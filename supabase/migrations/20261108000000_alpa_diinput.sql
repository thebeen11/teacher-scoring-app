-- Kehadiran: Alpa diinput, total pertemuan dihitung per siswa
--
-- Sebelumnya guru mengisi total pertemuan (T) sekali per kelas dan Alpa
-- dihitung sebagai T − H − S − I. Kini guru mengetik H/S/I/A per siswa dan
-- total pertemuan siswa itu adalah H + S + I + A:
--   NH = (H + 0,5·S + 0,5·I) / (H + S + I + A) × 100
--
-- Total antar siswa sekelas yang tidak sama hanya diberi peringatan di
-- aplikasi (src/lib/nilai.ts, cekPertemuan), tidak ditolak.
--
-- Alpa data lama diisi dari total pertemuan kelas sebelum kolom itu dibuang,
-- supaya NH yang sudah ada tidak berubah.

alter table public.nilai_tambahan
  add column if not exists alpa numeric not null default 0
    check (alpa >= 0);

update public.nilai_tambahan nt
set alpa = greatest(k.total_pertemuan - nt.hadir - nt.sakit - nt.izin, 0)
from public.siswa s
join public.kelas k on k.id = s.kelas_id
where s.id = nt.siswa_id and k.total_pertemuan > 0;

alter table public.kelas drop column if exists total_pertemuan;
