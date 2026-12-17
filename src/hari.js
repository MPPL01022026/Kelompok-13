// "Hari ini" mengikuti tanggal sungguhan (WIB), bukan tanggal terakhir yang kebetulan ada di data.
const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MS_HARI = 86400000;

export const hariIni = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
const keMs = (t) => Date.parse(t + "T00:00:00Z");
const dariMs = (ms) => new Date(ms).toISOString().slice(0, 10);
export const namaHari = (t) => NAMA_HARI[new Date(keMs(t)).getUTCDay()];

// geser: data contoh digeser utuh supaya hari terakhirnya = hari ini.
// Tanpa geser (Supabase): bila hari ini belum ada catatan, tambahkan hari kosong; bila angka harian
// (produksi/terjual/per jam, sisa etalase, kas) masih milik hari lain (hariAktif), tampilkan nol sampai ada
// catatan baru (fungsi mulai_hari() di Supabase mengenolkannya juga). Stok bahan gudang tidak diubah.
export function sesuaikanHariIni(data, hari, { geser = false } = {}) {
  const akhir = data.harian.at(-1)?.tanggal;
  if (geser && akhir) {
    const selisih = keMs(hari) - keMs(akhir);
    data.harian = data.harian.map((h) => {
      const t = dariMs(keMs(h.tanggal) + selisih);
      return { ...h, tanggal: t, hari: namaHari(t) };
    });
    data.hariAktif = hari;
  }
  if (data.harian.at(-1)?.tanggal !== hari) {
    data.harian.push({ tanggal: hari, hari: namaHari(hari), omzet: 0, transaksi: 0, pembeli: 0, produk: {} });
  }
  if (data.hariAktif !== hari) {
    data.produk = data.produk.map((p) => ({ ...p, dibuat: 0, terjual: 0, rusak: 0 }));
    data.perJam = [];
    data.cek = (data.cek ?? []).map((c) => (c.produk_id || c.id === "kas" ? { ...c, digital: 0, fisik: 0, catatan: undefined } : c));
  }
  return data;
}
