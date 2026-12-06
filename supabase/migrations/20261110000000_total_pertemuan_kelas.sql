-- Kehadiran: total pertemuan kembali diisi sekali per kelas, Hadir dihitung
--
-- Guru mengisi total pertemuan (T) sekali per kelas lalu Sakit/Izin/Alpa per
-- siswa; Hadir adalah sisanya:
--   H  = T − S − I − A
--   NH = (H + 0,5·S + 0,5·I) / T × 100
--
-- T tiap kelas diisi dari total H + S + I + A yang paling banyak dipakai
-- siswanya, supaya NH sebagian besar siswa tidak berubah.
--
-- Kolom nilai_tambahan.hadir tidak dibuang (tidak lagi dibaca/ditulis
-- aplikasi), jadi data lama tetap ada.

alter table public.kelas
  add column if not exists total_pertemuan integer not null default 0
    check (total_pertemuan >= 0);

update public.kelas k
set total_pertemuan = m.t
from (
  select s.kelas_id,
         mode() within group (order by (nt.hadir + nt.sakit + nt.izin + nt.alpa)) as t
  from public.nilai_tambahan nt
  join public.siswa s on s.id = nt.siswa_id
  where nt.hadir + nt.sakit + nt.izin + nt.alpa > 0
  group by s.kelas_id
) m
where m.kelas_id = k.id and k.total_pertemuan = 0;
