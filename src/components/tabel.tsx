/**
 * Bagian tabel padat yang dipakai lebih dari satu layar.
 *
 * Empat layar menggambar kisi yang sama — formatif, lingkup, asesmen, dan
 * daftar nilai — dan keempatnya membekukan dua kolom pertama. Lebar keduanya
 * tidak boleh berbeda antarlayar: `NAMA` yang bergeser sepuluh piksel saat
 * berpindah tab terbaca sebagai halaman yang melompat. Menyalin dua konstanta
 * ini ke empat berkas adalah cara paling pasti membuatnya melenceng — persis
 * kesalahan yang sudah dihindari `--kolom` di dalam satu tabel.
 */

// Lebarnya tinggal di globals.css (`--lebar-no`, `--lebar-nama`) supaya bisa
// menyempit di layar ponsel lewat media query tanpa menyentuh JS.
const LEBAR_NO = 'var(--lebar-no)'
// Tepi kiri kolom beku. Kosong (0) di kebanyakan tabel; `.beku-bertepi`
// mengisinya dengan sisipan halaman supaya kolom beku diam di tempat semula.
const KIRI = 'var(--beku-kiri, 0px)'
const KIRI_NAMA = `calc(${KIRI} + ${LEBAR_NO})`
const LEBAR_NAMA = 'var(--lebar-nama)'

/**
 * Rakit nilai `--kolom`. NO dan NAMA selalu jadi dua trek pertama, jadi
 * pemanggil hanya menyebut kolom miliknya sendiri dan tidak bisa lupa.
 *
 * Kolom lain tidak pernah lebih sempit dari isinya (`minmax(max-content, …)`),
 * jadi trek pemanggil (sebaiknya `auto`) hanya menentukan cara ia melebar.
 *
 * NAMA tidak pernah lebih sempit dari `--lebar-nama` dan melebar mengisi sisa
 * lebar, tapi paling lebar separuh tabel (`50%`). Bila kolom banyak dan sisa
 * lebar habis, NAMA kembali ke `--lebar-nama` (nama panjang terpotong elipsis).
 * Sisa lebar di atas batas 50% dibagi ke kolom lain.
 *
 * Pasangannya: kisi WAJIB `min-w-min`, bukan `min-w-max`. Dengan `min-w-max`
 * lebar kisi jadi lebar max-content-nya saat tabel tak muat, lalu `50%`
 * dihitung dari lebar yang sudah membengkak itu — NAMA ikut melebar persis saat
 * tabel seharusnya menyempit, dan tabel tergulir mendatar tanpa perlu.
 */
export function gayaKolom(...trek: string[]): React.CSSProperties {
  const kolom = [
    LEBAR_NO,
    `minmax(${LEBAR_NAMA}, 50%)`,
    ...trek.map((t) => `minmax(max-content, ${t})`),
  ].join(' ')
  return { ['--kolom' as string]: kolom } as React.CSSProperties
}

/**
 * Sepasang sel kepala beku. `duaBaris` membentangkannya ke baris kedua kepala,
 * untuk tabel yang kepalanya bertingkat (kolom bersub, bagian A/B/C).
 */
export function KepalaBeku({ duaBaris = false }: { duaBaris?: boolean }) {
  const baris = duaBaris ? '1 / 3' : undefined
  return (
    <>
      <div
        className="sel-padat beku sekat-sub mikro"
        style={{ gridColumn: 1, gridRow: baris, left: KIRI }}
      >
        NO
      </div>
      <div
        className="sel-padat beku beku-tepi mikro"
        style={{ gridColumn: 2, gridRow: baris, left: KIRI_NAMA }}
      >
        NAMA PESERTA DIDIK
      </div>
    </>
  )
}

/**
 * Sepasang sel NO + NAMA di dalam satu `.baris-padat`.
 *
 * `onKlik` menjadikan sel nama satu tombol selebar sel — dipakai layar asesmen
 * untuk memilih siswa yang sedang dikemudikan.
 */
/** Segitiga peringatan kecil di samping nama; teksnya muncul saat disorot. */
function TandaPeringatan({ pesan }: { pesan: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      className="shrink-0 text-[color:var(--color-bahaya)]"
      role="img"
      aria-label={pesan}
    >
      <title>{pesan}</title>
      <path d="M8 1.5 15 14H1L8 1.5Z" fill="currentColor" />
      <path d="M8 6v4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="12" r="0.9" fill="#fff" />
    </svg>
  )
}

export function SelBeku({
  no,
  nama,
  onKlik,
  peringatan,
}: {
  no: number
  nama: string
  onKlik?: () => void
  /** Bila diisi, tanda peringatan tampil di samping nama dengan pesan ini. */
  peringatan?: string
}) {
  const isi = (
    <>
      <span className="truncate">{nama}</span>
      {peringatan && <TandaPeringatan pesan={peringatan} />}
    </>
  )
  return (
    <>
      <div
        className="sel-padat beku sekat-sub text-[0.875rem] font-semibold text-[color:var(--color-samar)] angka"
        style={{ left: KIRI }}
      >
        {no}
      </div>
      {onKlik ? (
        <button
          className="sel-padat sel-lipat beku beku-tepi text-[0.9375rem] font-semibold"
          style={{ left: KIRI_NAMA }}
          onClick={onKlik}
          title={peringatan ? `${nama} — ${peringatan}` : nama}
        >
          {isi}
        </button>
      ) : (
        <div
          className="sel-padat beku beku-tepi text-[0.9375rem] font-semibold"
          style={{ left: KIRI_NAMA }}
          title={peringatan ? `${nama} — ${peringatan}` : nama}
        >
          {isi}
        </div>
      )}
    </>
  )
}

/** Panah antara angka mentah dan hasil turunannya. */
export function Panah() {
  return (
    <span className="flex-none text-[0.8438rem] font-medium text-[color:var(--color-samar)]">→</span>
  )
}
