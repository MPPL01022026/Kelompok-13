// Kendali perangkat warung: mode buka/tutup, lampu teras, kompor, suhu minyak, dan katup gas.
// Fungsi di sini murni (tanpa DOM), jadi aturan keamanannya bisa dites.
// shortcut: perangkat masih disimulasikan di denah 3D dan statusnya disimpan di browser; ganti dengan
// pengiriman perintah ke ESP32/colokan pintar bila perangkat sungguhan dipasang.

export const BATAS_SUHU = 190;
export const SUHU = { min: 100, max: 220, awal: 170 };
export const LAMPU = ["terang", "redup", "mati"];
export const AWAL = Object.freeze({ buka: true, lampu: "terang", kompor: false, suhu: SUHU.awal, gas: true });

const tolak = (pesan) => ({ ditolak: true, pesan });
const batasi = (n) => Math.min(SUHU.max, Math.max(SUHU.min, Math.round(n)));

// Mengembalikan { s: status baru, pesan, peringatan? } atau { ditolak: true, pesan }.
export function terapkan(s, aksi) {
  const b = { ...s };
  switch (aksi.jenis) {
    case "buka":
      Object.assign(b, { buka: true, lampu: "terang", gas: true });
      return { s: b, pesan: "Warung dibuka: lampu terang, etalase diisi, kursi ditata, kotak uang dan tabung gas dikeluarkan." };
    case "tutup":
      Object.assign(b, { buka: false, lampu: "mati", kompor: false, gas: false });
      return { s: b, pesan: "Warung ditutup: kompor mati, tabung gas dan kotak uang dibawa masuk, kursi ditumpuk, lampu mati." };
    case "lampu":
      if (!LAMPU.includes(aksi.nilai)) return tolak("Pilihan lampu tidak dikenal.");
      b.lampu = aksi.nilai;
      return { s: b, pesan: `Lampu teras diatur: ${aksi.nilai}.` };
    case "kompor":
      if (aksi.nilai && !b.buka) return tolak("Warung sedang tutup. Buka warung dulu.");
      if (aksi.nilai && !b.gas) return tolak("Kompor tidak bisa menyala: katup gas tertutup.");
      if (aksi.nilai && b.suhu > BATAS_SUHU) return tolak(`Turunkan suhu minyak ke ${BATAS_SUHU} °C atau kurang sebelum menyalakan kompor.`);
      b.kompor = Boolean(aksi.nilai);
      return { s: b, pesan: b.kompor ? `Kompor dinyalakan, suhu minyak ${b.suhu} °C.` : "Kompor dimatikan." };
    case "suhu": {
      const n = Number(aksi.nilai);
      if (!Number.isFinite(n)) return tolak("Suhu tidak valid.");
      b.suhu = batasi(n);
      if (b.kompor && b.suhu > BATAS_SUHU) {
        Object.assign(b, { kompor: false, gas: false, suhu: SUHU.awal });
        return { s: b, peringatan: true, pesan: `Suhu minyak melewati ${BATAS_SUHU} °C: kompor dimatikan dan katup gas ditutup otomatis.` };
      }
      return { s: b, pesan: `Suhu minyak diatur ke ${b.suhu} °C.` };
    }
    case "gas":
      if (aksi.nilai && !b.buka) return tolak("Tabung gas disimpan di dalam rumah saat warung tutup.");
      b.gas = Boolean(aksi.nilai);
      if (!b.gas) b.kompor = false;
      return { s: b, pesan: b.gas ? "Katup gas dibuka." : "Katup gas ditutup, kompor ikut mati." };
    default:
      return tolak("Perintah tidak dikenal.");
  }
}

// Status tersimpan bisa rusak/diubah manual: ambil nilai yang valid saja dan jaga aturan keamanannya.
// Berapa barang yang tampil di rak 3D untuk stok `fisik`, dari `kapasitas` model yang tersedia.
// shortcut: rak dianggap penuh di 2× stok minimum; ganti dengan kapasitas rak asli bila datanya ada.
export function jumlahDiRak(fisik, minimum, kapasitas) {
  if (!(fisik > 0) || !kapasitas) return 0;
  const penuh = minimum > 0 ? minimum * 2 : fisik;
  return Math.max(1, Math.round(Math.min(1, fisik / penuh) * kapasitas));
}

export function bacaStatus(teks) {
  let o;
  try { o = JSON.parse(teks ?? "null"); } catch { o = null; }
  if (!o || typeof o !== "object") return { ...AWAL };
  const s = {
    buka: o.buka !== false,
    lampu: LAMPU.includes(o.lampu) ? o.lampu : AWAL.lampu,
    kompor: o.kompor === true,
    gas: o.gas !== false,
    suhu: Number.isFinite(o.suhu) ? batasi(o.suhu) : SUHU.awal,
  };
  if (!s.buka) s.gas = false;
  if (!s.gas || !s.buka || s.suhu > BATAS_SUHU) s.kompor = false;
  return s;
}
