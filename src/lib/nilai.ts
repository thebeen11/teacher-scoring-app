/**
 * Inti perhitungan nilaiHub.
 *
 * Modul ini murni: tidak menyentuh React maupun Supabase, sehingga bisa diuji
 * langsung dan dipakai ulang di server. Semua rumus di sini diverifikasi
 * terhadap workbook asal (OLAH NILAI.xlsx, lembar Forf / Sums / ASTS / ASAS /
 * DafNil) — lihat nilai.test.ts.
 *
 * Rantainya:
 *
 *   skor mentah --rescale per kolom--> nilai konversi --rerata--> RT F, RT S
 *   butir A/B/C --(A*wa + B*wb + C*wc)--> SKOR --rescale ke rentang--> nilai asesmen
 *   RT F, RT S, ASTS, ASAS/ASAT --bobot 4 bagian--> NA --rescale ke band--> NILAI RAPORT
 *
 * Tiap rescale bisa dimatikan guru (rentangAktif / naRentangAktif = false);
 * nilainya lalu dipakai apa adanya.
 *
 * Dua sifat yang menentukan arsitektur aplikasi:
 *
 *  1. Min/maks bersifat SEKELAS. Mengubah satu sel menggeser nilai konversi
 *     SETIAP siswa di kolom itu. Karena itu seluruh kelas harus ada di memori
 *     dan dihitung ulang setiap kali ada perubahan.
 *  2. Tidak ada satu pun angka turunan yang disimpan. Semuanya dihitung ulang
 *     dari skor mentah.
 */

export type JenisKomponen = 'formatif' | 'lingkup'
export type JenisAsesmen = 'ASTS' | 'ASAS' | 'ASAT'
export type SumberMinMaks = 'kelas' | 'sekolah'
/**
 * 'bagian': A/B/C x bobot = SKOR; 'langsung': SKOR diketik langsung.
 * Keduanya lalu lewat rumus yang sama: SKOR direscale dari min/maks SKOR
 * sekelas ke rentang asesmen (bandMin..bandMax), seperti kolom formatif.
 */
export type ModeAsesmen = 'bagian' | 'langsung'

export type Komponen = {
  id: string
  jenis: JenisKomponen
  urutan: number
  /** Kode otomatis yang tidak pernah berubah: F1, S2, F1.1. */
  label: string
  /** Nama bebas dari guru ("Ulangan Bab 1"); boleh kosong. */
  nama: string
  /** Berisi id induk bila kolom ini sub-formatif. */
  indukId: string | null
  bandMin: number
  bandMax: number
  /** false = rentang dimatikan: konversi = skor mentah. Absen berarti aktif. */
  rentangAktif?: boolean
}

export type Asesmen = {
  id: string
  jenis: JenisAsesmen
  mode: ModeAsesmen
  bobotA: number
  bobotB: number
  bobotC: number
  /** Rentang tujuan NILAI, sama seperti band kolom formatif/sumatif. */
  bandMin: number
  bandMax: number
  /** false = rentang dimatikan: NILAI = SKOR apa adanya. Absen berarti aktif. */
  rentangAktif?: boolean
}

export type Siswa = {
  id: string
  noUrut: number
  nama: string
  jk: 'L' | 'P' | null
}

/** Isian mentah satu asesmen. `skor` hanya dipakai di mode 'langsung'. */
export type ButirAsesmen = { a: number; b: number; c: number; skor: number }

/** Bobot NA per bagian, dalam persen. Seharusnya berjumlah 100. */
export type Bobot = {
  formatif: number
  sumatif: number
  /** Asesmen tengah semester (ASTS). */
  tengah: number
  /** Asesmen akhir semester/tahun (ASAS atau ASAT). */
  akhir: number
  /** Nilai kehadiran (kategori Nilai Tambahan). */
  kehadiran: number
}

export type Kelas = {
  id: string
  mapelId: string
  nama: string
  tahunAjaran: string
  semester: number
  kktp: number
  bobot: Bobot
  naBandMin: number
  naBandMax: number
  /** false = rentang raport dimatikan: nilai akhir = NA + bonus. Absen berarti aktif. */
  naRentangAktif?: boolean
  sumberMinMaks: SumberMinMaks
  siswa: Siswa[]
  komponen: Komponen[]
  asesmen: Asesmen[]
  /** siswaId -> komponenId -> skor mentah */
  skorKomponen: Record<string, Record<string, number>>
  /** siswaId -> asesmenId -> butir A/B/C */
  skorAsesmen: Record<string, Record<string, ButirAsesmen>>
  /** siswaId -> isian nilai tambahan (kehadiran + keaktifan) */
  skorTambahan: Record<string, Tambahan>
}

/**
 * Isian mentah nilai tambahan satu siswa. Total pertemuan siswa itu adalah
 * H + S + I + A, dihitung oleh hitungKehadiran().
 */
export type Tambahan = { hadir: number; sakit: number; izin: number; alpa: number; keaktifan: number }

export type Rentang = readonly [number, number]

// --------------------------------------------------------------- primitif --

/**
 * Rescale linier — rumus yang di workbook tertulis
 *   (NA - NA MIN) x (NK MAX - NK MIN) : (NA MAX - NA MIN) + NK MIN
 *
 * Bila rentang sumber nol (semua siswa bernilai sama) pembagian menjadi nol.
 * Workbook menghasilkan #DIV/0! di situ; di sini jatuhnya ke BATAS BAWAH band.
 *
 * Batas atas pernah dipakai dan itu keliru: kolom yang belum diisi sama sekali
 * berentang 0..0, jadi seluruh siswa terbaca sempurna — RT F dan NA ikut
 * terangkat oleh kolom yang bahkan belum dinilai, dan mengubah band minimum
 * tidak mengubah apa pun karena hanya batas atas yang terpakai. Batas bawah
 * membaca keadaan itu apa adanya: belum ada yang dibuktikan siapa pun.
 */
export function resc(v: number, mn: number, mx: number, a: number, b: number): number {
  if (mx === mn) return a
  return ((v - mn) * (b - a)) / (mx - mn) + a
}

/** Rentang dianggap aktif kecuali dimatikan secara eksplisit. */
export function rentangAktif(v: boolean | undefined): boolean {
  return v !== false
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

function angka(x: unknown): number {
  const v = Number(x)
  return Number.isFinite(v) ? v : 0
}

/**
 * Kolom tingkat atas untuk satu jenis — sub-formatif tidak pernah ikut.
 *
 * Ini pemisah pokoknya: sub tidak masuk rerata RT F, tidak dapat baris band
 * sendiri, dan tidak dapat entri di PetaBounds. Yang direscale selalu induknya.
 */
export function komponenOf(kelas: Kelas, jenis: JenisKomponen): Komponen[] {
  return kelas.komponen
    .filter((k) => k.jenis === jenis && k.indukId === null)
    .sort((a, b) => a.urutan - b.urutan)
}

/** Sub-komponen sebuah kolom, terurut. Kosong bila kolomnya diketik langsung. */
export function subOf(kelas: Kelas, indukId: string): Komponen[] {
  return kelas.komponen
    .filter((k) => k.indukId === indukId)
    .sort((a, b) => a.urutan - b.urutan)
}

export function skorMentah(kelas: Kelas, siswaId: string, komponenId: string): number {
  return angka(kelas.skorKomponen[siswaId]?.[komponenId])
}

/**
 * Skor mentah yang benar-benar dipakai sebuah kolom.
 *
 * Kolom bersub tidak pernah diketik: skornya rerata sub-subnya, dan sub yang
 * masih kosong ikut sebagai nol — sama seperti sel kosong di mana pun di
 * aplikasi ini. Satu-satunya tempat aturan kompilasi sub hidup.
 */
export function skorKolom(kelas: Kelas, siswaId: string, kolom: Komponen): number {
  const sub = subOf(kelas, kolom.id)
  if (sub.length === 0) return skorMentah(kelas, siswaId, kolom.id)
  return mean(sub.map((s) => skorMentah(kelas, siswaId, s.id)))
}

export function butirMentah(kelas: Kelas, siswaId: string, asesmenId: string): ButirAsesmen {
  const b = kelas.skorAsesmen[siswaId]?.[asesmenId]
  return { a: angka(b?.a), b: angka(b?.b), c: angka(b?.c), skor: angka(b?.skor) }
}

export function tambahanMentah(kelas: Kelas, siswaId: string): Tambahan {
  const t = kelas.skorTambahan?.[siswaId]
  return {
    hadir: angka(t?.hadir),
    sakit: angka(t?.sakit),
    izin: angka(t?.izin),
    alpa: angka(t?.alpa),
    keaktifan: angka(t?.keaktifan),
  }
}

// --------------------------------------------------------- nilai tambahan --

export type HasilKehadiran = {
  /** Total pertemuan siswa ini: H + S + I + A. */
  total: number
  /** Total > 0. */
  valid: boolean
  /** Skor kehadiran berbobot (H 1 · S 0,5 · I 0,5 · A 0); null bila tidak valid. */
  nilai: number | null
  /** Persentase hadir aktual H ÷ T × 100; null bila tidak valid. */
  persenHadir: number | null
}

/**
 * NH = (H + 0,5·S + 0,5·I) ÷ T × 100, dengan T = H + S + I + A.
 *
 * Ini skor berbobot, bukan persentase hadir — sakit dan izin tetap memberi
 * separuh kredit. Persentase hadir aktual dihitung terpisah supaya keduanya
 * tidak tertukar di layar. Tidak dibulatkan: pembulatan hanya di nilai akhir.
 */
export function hitungKehadiran(t: Tambahan): HasilKehadiran {
  const T = t.hadir + t.sakit + t.izin + t.alpa
  const valid = T > 0
  if (!valid) return { total: T, valid, nilai: null, persenHadir: null }
  return {
    total: T,
    valid,
    nilai: ((t.hadir + 0.5 * t.sakit + 0.5 * t.izin) / T) * 100,
    persenHadir: (t.hadir / T) * 100,
  }
}

/**
 * Total pertemuan tiap siswa semestinya sama dalam satu kelas. Acuan adalah
 * total yang paling banyak dipakai (seri: yang terbesar); siswa yang belum
 * diisi sama sekali (total 0) diabaikan. `beda` berisi siswa yang totalnya
 * menyimpang dari acuan — hanya untuk peringatan, nilainya tetap dihitung.
 */
export function cekPertemuan(kelas: Kelas): { acuan: number | null; beda: Set<string> } {
  const total = new Map<string, number>()
  const frek = new Map<number, number>()
  for (const s of kelas.siswa) {
    const T = hitungKehadiran(tambahanMentah(kelas, s.id)).total
    if (T <= 0) continue
    total.set(s.id, T)
    frek.set(T, (frek.get(T) ?? 0) + 1)
  }
  let acuan: number | null = null
  let maks = 0
  for (const [T, f] of frek) {
    if (f > maks || (f === maks && acuan !== null && T > acuan)) {
      acuan = T
      maks = f
    }
  }
  const beda = new Set<string>()
  for (const [id, T] of total) if (T !== acuan) beda.add(id)
  return { acuan, beda }
}

/** Bonus maksimum keaktifan. */
export const BONUS_MAKS = 10

/** B = min(skor × 0,5; 10) — bonus di luar bobot akademis. */
export function bonusKeaktifan(skor: number): number {
  return Math.min(Math.max(angka(skor), 0) * 0.5, BONUS_MAKS)
}

// ----------------------------------------------------------------- bounds --

/**
 * Min/maks skor mentah untuk satu kolom.
 *
 * `sumberMinMaks = 'kelas'`   -> hanya kelas ini (baris MAX/MIN di bawah blok).
 * `sumberMinMaks = 'sekolah'` -> seluruh kelas dalam grup (mapel + semester
 *                                sama), supaya nilai antar kelas sebanding.
 *
 * Kolomnya diberikan langsung, bukan dicari: `urutan` TIDAK unik sekelas —
 * sub bernomor 1..n di dalam induknya dan mewarisi `jenis`-nya, jadi F1.2 dan
 * F2 sama-sama ('formatif', 2). Mencari dengan pasangan itu bisa mendarat di
 * sub yang masih kosong, rentangnya jadi 0..0, dan seluruh kolom terbaca rata.
 *
 * Hanya kelas LAIN dalam grup yang masih perlu dicocokkan — di situ id memang
 * berbeda — dan pencocokannya wajib menyaring kolom tingkat atas saja.
 */
export function bounds(kelas: Kelas, kolom: Komponen, grup: Kelas[] = [kelas]): Rentang {
  const cakupan = kelas.sumberMinMaks === 'sekolah' ? grup : [kelas]
  const nilai: number[] = []

  for (const k of cakupan) {
    const kol =
      k.id === kelas.id
        ? kolom
        : k.komponen.find(
            (c) =>
              c.jenis === kolom.jenis && c.indukId === null && c.urutan === kolom.urutan,
          )
    if (!kol) continue
    for (const s of k.siswa) nilai.push(skorKolom(k, s.id, kol))
  }

  if (nilai.length === 0) return [0, 0]
  return [Math.min(...nilai), Math.max(...nilai)]
}

/**
 * Peta bounds untuk semua kolom sekaligus — dihitung sekali per render.
 *
 * Dikunci id komponen. `urutan` tidak layak jadi kunci: ia hanya unik di antara
 * kolom tingkat atas sejenis, jadi sebuah sub akan menempati entri milik kolom
 * lain.
 */
export type PetaBounds = Record<string, Rentang>

export function hitungBounds(kelas: Kelas, grup: Kelas[] = [kelas]): PetaBounds {
  const peta: PetaBounds = {}
  for (const jenis of ['formatif', 'lingkup'] as const) {
    for (const kol of komponenOf(kelas, jenis)) {
      peta[kol.id] = bounds(kelas, kol, grup)
    }
  }
  for (const a of kelas.asesmen) {
    peta[a.id] = boundsAsesmen(kelas, a, grup)
  }
  return peta
}

/**
 * Min/maks SKOR sebuah asesmen — cakupannya sama dengan bounds() kolom.
 * Kelas lain dalam grup dicocokkan lewat `jenis` (ASTS/ASAS/ASAT unik sekelas).
 */
export function boundsAsesmen(kelas: Kelas, asesmen: Asesmen, grup: Kelas[] = [kelas]): Rentang {
  const cakupan = kelas.sumberMinMaks === 'sekolah' ? grup : [kelas]
  const nilai: number[] = []

  for (const k of cakupan) {
    const a = k.id === kelas.id ? asesmen : k.asesmen.find((x) => x.jenis === asesmen.jenis)
    if (!a) continue
    for (const s of k.siswa) nilai.push(skorAsesmen(butirMentah(k, s.id, a.id), a))
  }

  if (nilai.length === 0) return [0, 0]
  return [Math.min(...nilai), Math.max(...nilai)]
}

// ------------------------------------------------------- hitung per siswa --

export type HasilKolom = {
  komponen: Komponen
  mentah: number
  konversi: number
  bounds: Rentang
  /** Skor mentah tiap sub; kosong bila kolom ini diketik langsung. */
  sub: { komponen: Komponen; mentah: number }[]
}

export type HasilAsesmen = {
  asesmen: Asesmen
  butir: ButirAsesmen
  /** (A*wa) + (B*wb) + (C*wc), atau SKOR yang diketik di mode 'langsung' */
  total: number
  /** min/maks SKOR yang menjadi sumber rescale */
  bounds: Rentang
  /** total direscale dari bounds ke rentang asesmen */
  nilai: number
}

export type HasilSiswa = {
  siswa: Siswa
  formatif: HasilKolom[]
  lingkup: HasilKolom[]
  asesmen: HasilAsesmen[]
  rtF: number
  rtNS: number
  /** Rerata seluruh asesmen — untuk tampilan. */
  rtA: number
  /** Nilai ASTS; null bila kelas tidak punya ASTS. */
  rtTengah: number | null
  /** Rerata ASAS/ASAT; null bila kelas tidak punya keduanya. */
  rtAkhir: number | null
  kehadiran: HasilKehadiran
  na: number
}

export function totalBobot(b: Bobot): number {
  return b.formatif + b.sumatif + b.tengah + b.akhir + b.kehadiran
}

/**
 * NA = Σ(w × nilai) ÷ Σw, hanya atas bagian yang ADA di kelas ini.
 *
 * Bagian yang tidak ada (kelas tanpa ASTS, tanpa kolom formatif, ...) keluar
 * dari pembilang dan penyebut sekaligus, supaya bobotnya tidak diam-diam
 * menarik NA ke nol. Pembaginya Σw, bukan 100, sehingga total sementara yang
 * belum genap 100 tetap menghasilkan angka di skala yang sama.
 */
export function hitungNA(
  bobot: Bobot,
  bagian: {
    formatif: number | null
    sumatif: number | null
    tengah: number | null
    akhir: number | null
    /** Skor kehadiran; null/absen bila belum bisa dihitung (T = 0 dsb.). */
    kehadiran?: number | null
  },
): number {
  let pembilang = 0
  let penyebut = 0
  for (const k of ['formatif', 'sumatif', 'tengah', 'akhir', 'kehadiran'] as const) {
    const v = bagian[k]
    if (v === null || v === undefined) continue
    pembilang += bobot[k] * v
    penyebut += bobot[k]
  }
  return penyebut === 0 ? 0 : pembilang / penyebut
}

/** SKOR dari rincian bagian: (A*wa) + (B*wb) + (C*wc). */
export function skorBagian(butir: ButirAsesmen, a: Asesmen): number {
  return butir.a * a.bobotA + butir.b * a.bobotB + butir.c * a.bobotC
}

/** SKOR yang dipakai asesmen sesuai modenya. */
export function skorAsesmen(butir: ButirAsesmen, a: Asesmen): number {
  return a.mode === 'langsung' ? butir.skor : skorBagian(butir, a)
}

export function hitungAsesmen(butir: ButirAsesmen, a: Asesmen, bd: Rentang): HasilAsesmen {
  const total = skorAsesmen(butir, a)
  return {
    asesmen: a,
    butir,
    total,
    bounds: bd,
    nilai: rentangAktif(a.rentangAktif) ? resc(total, bd[0], bd[1], a.bandMin, a.bandMax) : total,
  }
}

export function hitungSiswa(kelas: Kelas, siswa: Siswa, peta: PetaBounds): HasilSiswa {
  const kolom = (jenis: JenisKomponen): HasilKolom[] =>
    komponenOf(kelas, jenis).map((k) => {
      const bd = peta[k.id] ?? ([0, 0] as const)
      const mentah = skorKolom(kelas, siswa.id, k)
      return {
        komponen: k,
        mentah,
        bounds: bd,
        konversi: rentangAktif(k.rentangAktif)
          ? resc(mentah, bd[0], bd[1], k.bandMin, k.bandMax)
          : mentah,
        sub: subOf(kelas, k.id).map((s) => ({
          komponen: s,
          mentah: skorMentah(kelas, siswa.id, s.id),
        })),
      }
    })

  const formatif = kolom('formatif')
  const lingkup = kolom('lingkup')
  const asesmen = kelas.asesmen.map((a) =>
    hitungAsesmen(butirMentah(kelas, siswa.id, a.id), a, peta[a.id] ?? [0, 0]),
  )

  const rtF = mean(formatif.map((c) => c.konversi))
  const rtNS = mean(lingkup.map((c) => c.konversi))
  const rtA = mean(asesmen.map((a) => a.nilai))

  // Pemisahan slot sama dengan layar entri: ASTS di tengah, sisanya di akhir.
  const tengah = asesmen.filter((a) => a.asesmen.jenis === 'ASTS')
  const akhir = asesmen.filter((a) => a.asesmen.jenis !== 'ASTS')
  const rtTengah = tengah.length ? mean(tengah.map((a) => a.nilai)) : null
  const rtAkhir = akhir.length ? mean(akhir.map((a) => a.nilai)) : null

  // Kehadiran yang belum diisi (total pertemuan 0) keluar dari NA seperti
  // bagian yang tidak ada — bukan terbaca nol.
  const kehadiran = hitungKehadiran(tambahanMentah(kelas, siswa.id))

  const na = hitungNA(kelas.bobot, {
    formatif: formatif.length ? rtF : null,
    sumatif: lingkup.length ? rtNS : null,
    tengah: rtTengah,
    akhir: rtAkhir,
    kehadiran: kehadiran.nilai,
  })

  return { siswa, formatif, lingkup, asesmen, rtF, rtNS, rtA, rtTengah, rtAkhir, kehadiran, na }
}

// ------------------------------------------------------- hitung per kelas --

export type BarisNilai = HasilSiswa & {
  /** Bonus keaktifan, min(skor × 0,5; 10). */
  bonus: number
  /** NA direscale ke rentang raport + bonus, dibatasi RENTANG maks; belum dibulatkan. */
  nilaiAkhir: number
  /** nilaiAkhir dibulatkan. */
  raport: number
  tuntas: boolean
  /** 1 = nilai akhir tertinggi sekelas; nilai sama berbagi peringkat (1, 2, 2, 4). */
  peringkat: number
}

export type HasilKelas = {
  kelas: Kelas
  bounds: PetaBounds
  baris: BarisNilai[]
  /** rentang NA yang dipakai sebagai sumber rescale nilai raport */
  naRange: Rentang
  rerataRaport: number
  jumlahTuntas: number
  jumlahBelum: number
}

/** Rentang NA — sekelas, atau se-angkatan bila sumbernya 'sekolah'. */
export function naRange(kelas: Kelas, grup: Kelas[] = [kelas]): Rentang {
  const cakupan = kelas.sumberMinMaks === 'sekolah' ? grup : [kelas]
  const nilai: number[] = []

  for (const k of cakupan) {
    const peta = hitungBounds(k, grup)
    for (const s of k.siswa) nilai.push(hitungSiswa(k, s, peta).na)
  }

  if (nilai.length === 0) return [0, 0]
  return [Math.min(...nilai), Math.max(...nilai)]
}

/**
 * Nilai akhir sebelum dibulatkan: NA direscale ke rentang raport, lalu ditambah
 * bonus keaktifan.
 *
 * Bonus ditambahkan SETELAH rescale. Kalau ditambahkan ke NA, min/maks kelas
 * ikut bergeser dan menelan sebagian bonusnya — bila semua siswa mendapat +5,
 * tidak ada raport yang berubah sama sekali. Hasilnya dibatasi RENTANG maks,
 * tetapi tidak pernah diturunkan: bonus tidak boleh mengurangi nilai siapa pun.
 *
 * Bila rentang raport dimatikan, NA dipakai apa adanya dan bonus dibatasi 100.
 */
export function nilaiAkhir(na: number, rentang: Rentang, kelas: Kelas, bonus = 0): number {
  const aktif = rentangAktif(kelas.naRentangAktif)
  const dasar = aktif ? resc(na, rentang[0], rentang[1], kelas.naBandMin, kelas.naBandMax) : na
  return Math.max(dasar, Math.min(dasar + bonus, aktif ? kelas.naBandMax : 100))
}

export function nilaiRaport(na: number, rentang: Rentang, kelas: Kelas, bonus = 0): number {
  return Math.round(nilaiAkhir(na, rentang, kelas, bonus))
}

/**
 * Peringkat tiap NA, sejajar indeks masukan. NA tertinggi = 1, dan NA yang
 * sama berbagi peringkat lalu melompati sisanya (1, 2, 2, 4).
 *
 * Dibandingkan pada satu desimal — presisi yang tampil di layar. Dua siswa yang
 * sama-sama terbaca 84,3 tidak boleh berbeda peringkat karena pecahan yang tak
 * terlihat siapa pun.
 */
export function peringkatNA(na: number[]): number[] {
  const bulat = na.map((x) => Math.round(x * 10))
  return bulat.map((x) => 1 + bulat.filter((y) => y > x).length)
}

export function hitungKelas(kelas: Kelas, grup: Kelas[] = [kelas]): HasilKelas {
  const peta = hitungBounds(kelas, grup)
  const hasil = kelas.siswa
    .slice()
    .sort((a, b) => a.noUrut - b.noUrut)
    .map((s) => hitungSiswa(kelas, s, peta))

  // Rentang NA harus berasal dari populasi yang sama dengan sumber min/maks.
  const rentang: Rentang =
    kelas.sumberMinMaks === 'sekolah'
      ? naRange(kelas, grup)
      : hasil.length === 0
        ? [0, 0]
        : [Math.min(...hasil.map((h) => h.na)), Math.max(...hasil.map((h) => h.na))]

  const akhir = hasil.map((h) => {
    const bonus = bonusKeaktifan(tambahanMentah(kelas, h.siswa.id).keaktifan)
    return { bonus, nilaiAkhir: nilaiAkhir(h.na, rentang, kelas, bonus) }
  })

  // Peringkat mengikuti nilai akhir, jadi bonus keaktifan bisa menggeser urutan.
  const peringkat = peringkatNA(akhir.map((a) => a.nilaiAkhir))
  const baris: BarisNilai[] = hasil.map((h, i) => {
    const raport = Math.round(akhir[i].nilaiAkhir)
    return { ...h, ...akhir[i], raport, tuntas: raport >= kelas.kktp, peringkat: peringkat[i] }
  })

  const jumlahTuntas = baris.filter((b) => b.tuntas).length
  return {
    kelas,
    bounds: peta,
    baris,
    naRange: rentang,
    rerataRaport: mean(baris.map((b) => b.raport)),
    jumlahTuntas,
    jumlahBelum: baris.length - jumlahTuntas,
  }
}

// ------------------------------------------------------------ kelengkapan --

/**
 * Berapa persen sel kolom ini yang sudah terisi (bukan nol).
 *
 * Kolom bersub dihitung dari sub-subnya, bukan dari nilai turunannya: satu dari
 * tiga sub terisi harus terbaca 33%, bukan 100%.
 */
export function kelengkapanKolom(kelas: Kelas, komponenId: string): number {
  if (kelas.siswa.length === 0) return 0

  const sub = subOf(kelas, komponenId)
  if (sub.length > 0) return mean(sub.map((s) => kelengkapanKolom(kelas, s.id)))

  const terisi = kelas.siswa.filter((s) => skorMentah(kelas, s.id, komponenId) !== 0).length
  return (terisi / kelas.siswa.length) * 100
}

export function kelengkapanAsesmen(kelas: Kelas, asesmenId: string): number {
  if (kelas.siswa.length === 0) return 0
  const langsung = kelas.asesmen.find((a) => a.id === asesmenId)?.mode === 'langsung'
  const terisi = kelas.siswa.filter((s) => {
    const b = butirMentah(kelas, s.id, asesmenId)
    if (langsung) return b.skor !== 0
    return b.a !== 0 || b.b !== 0 || b.c !== 0
  }).length
  return (terisi / kelas.siswa.length) * 100
}

/** Kelengkapan seluruh kelas: semua kolom komponen + semua asesmen. */
export function kelengkapanKelas(kelas: Kelas): number {
  return mean([
    // Kolom tingkat atas saja: sub sudah terhitung lewat induknya.
    ...kelas.komponen
      .filter((k) => k.indukId === null)
      .map((k) => kelengkapanKolom(kelas, k.id)),
    ...kelas.asesmen.map((a) => kelengkapanAsesmen(kelas, a.id)),
  ])
}
