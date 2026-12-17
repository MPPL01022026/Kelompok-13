// Data contoh Warung Bu Pita (hari Minggu, 15 Nov 2026).
// Dipakai saat Supabase belum diatur. Bentuknya sama dengan hasil ambilData() di data.js.

export const dataContoh = {
  // Produk yang dijual.
  produk: [
    {
      id: "bakso",
      nama: "Bakso goreng",
      harga: 3000,
      dibuat: 80,
      rusak: 3,
      terjual: 70,
      warna: "#22a447",
    },
    {
      id: "pisang",
      nama: "Pisang coklat",
      harga: 2500,
      dibuat: 60,
      rusak: 2,
      terjual: 52,
      warna: "#2f5bff",
    },
    {
      id: "risol",
      nama: "Risol",
      harga: 2000,
      dibuat: 45,
      rusak: 2,
      terjual: 36,
      warna: "#e0488e",
    },
  ],

  // Penjualan harian 1–15 Nov 2026. Data "minggu" (7 hari terakhir) dan "bulan" diturunkan di ambilData().
  harian: [
    {
      tanggal: "2026-11-01",
      hari: "Min",
      omzet: 398000,
      transaksi: 102,
      pembeli: 91,
      produk: {
        bakso: 201000,
        pisang: 125000,
        risol: 72000,
      },
    },
    {
      tanggal: "2026-11-02",
      hari: "Sen",
      omzet: 352000,
      transaksi: 90,
      pembeli: 81,
      produk: {
        bakso: 177000,
        pisang: 108000,
        risol: 67000,
      },
    },
    {
      tanggal: "2026-11-03",
      hari: "Sel",
      omzet: 336000,
      transaksi: 86,
      pembeli: 78,
      produk: {
        bakso: 168000,
        pisang: 103000,
        risol: 65000,
      },
    },
    {
      tanggal: "2026-11-04",
      hari: "Rab",
      omzet: 371000,
      transaksi: 95,
      pembeli: 86,
      produk: {
        bakso: 186000,
        pisang: 115000,
        risol: 70000,
      },
    },
    {
      tanggal: "2026-11-05",
      hari: "Kam",
      omzet: 359000,
      transaksi: 92,
      pembeli: 83,
      produk: {
        bakso: 180000,
        pisang: 111000,
        risol: 68000,
      },
    },
    {
      tanggal: "2026-11-06",
      hari: "Jum",
      omzet: 432000,
      transaksi: 110,
      pembeli: 99,
      produk: {
        bakso: 216000,
        pisang: 135000,
        risol: 81000,
      },
    },
    {
      tanggal: "2026-11-07",
      hari: "Sab",
      omzet: 498000,
      transaksi: 126,
      pembeli: 113,
      produk: {
        bakso: 249000,
        pisang: 156000,
        risol: 93000,
      },
    },
    {
      tanggal: "2026-11-08",
      hari: "Min",
      omzet: 405000,
      transaksi: 104,
      pembeli: 93,
      produk: {
        bakso: 204000,
        pisang: 127000,
        risol: 74000,
      },
    },
    {
      tanggal: "2026-11-09",
      hari: "Sen",
      omzet: 385000,
      transaksi: 98,
      pembeli: 88,
      produk: {
        bakso: 192000,
        pisang: 121000,
        risol: 72000,
      },
    },
    {
      tanggal: "2026-11-10",
      hari: "Sel",
      omzet: 342000,
      transaksi: 87,
      pembeli: 79,
      produk: {
        bakso: 171000,
        pisang: 105000,
        risol: 66000,
      },
    },
    {
      tanggal: "2026-11-11",
      hari: "Rab",
      omzet: 410000,
      transaksi: 104,
      pembeli: 93,
      produk: {
        bakso: 207000,
        pisang: 128000,
        risol: 75000,
      },
    },
    {
      tanggal: "2026-11-12",
      hari: "Kam",
      omzet: 368000,
      transaksi: 94,
      pembeli: 85,
      produk: {
        bakso: 186000,
        pisang: 112000,
        risol: 70000,
      },
    },
    {
      tanggal: "2026-11-13",
      hari: "Jum",
      omzet: 455000,
      transaksi: 115,
      pembeli: 103,
      produk: {
        bakso: 228000,
        pisang: 142000,
        risol: 85000,
      },
    },
    {
      tanggal: "2026-11-14",
      hari: "Sab",
      omzet: 520000,
      transaksi: 131,
      pembeli: 118,
      produk: {
        bakso: 261000,
        pisang: 163000,
        risol: 96000,
      },
    },
    {
      tanggal: "2026-11-15",
      hari: "Min",
      omzet: 412000,
      transaksi: 106,
      pembeli: 94,
      produk: {
        bakso: 210000,
        pisang: 130000,
        risol: 72000,
      },
    },
  ],

  // Omzet per jam hari ini (jam buka 08.00–17.00).
  perJam: [
    {
      jam: 8,
      omzet: 38000,
    },
    {
      jam: 9,
      omzet: 52000,
    },
    {
      jam: 10,
      omzet: 44000,
    },
    {
      jam: 11,
      omzet: 40000,
    },
    {
      jam: 12,
      omzet: 48000,
    },
    {
      jam: 13,
      omzet: 36000,
    },
    {
      jam: 14,
      omzet: 42000,
    },
    {
      jam: 15,
      omzet: 60000,
    },
    {
      jam: 16,
      omzet: 52000,
    },
  ],

  // Cek kesesuaian: catatan digital vs hitungan fisik per zona.
  cek: [
    {
      id: "tepung",
      tab: "persediaan",
      zona: "zona_persiapan",
      nama: "Tepung terigu",
      satuan: "kg",
      digital: 12,
      fisik: 10.5,
      minimum: 5,
      catatan: "Pemakaian adonan risol pagi belum dicatat (±1,5 kg).",
    },
    {
      id: "kulit_risol",
      tab: "persediaan",
      zona: "zona_gudang_stok",
      nama: "Kulit risol",
      satuan: "lembar",
      digital: 120,
      fisik: 120,
      minimum: 60,
    },
    {
      id: "isi_bakso",
      tab: "persediaan",
      zona: "zona_gudang_stok",
      nama: "Bakso mentah",
      satuan: "butir",
      digital: 150,
      fisik: 150,
      minimum: 100,
    },
    {
      id: "pisang_kepok",
      tab: "persediaan",
      zona: "zona_gudang_stok",
      nama: "Pisang kepok",
      satuan: "buah",
      digital: 25,
      fisik: 25,
      minimum: 30,
    },
    {
      id: "coklat",
      tab: "persediaan",
      zona: "zona_gudang_stok",
      nama: "Meses coklat",
      satuan: "bungkus",
      digital: 6,
      fisik: 6,
      minimum: 4,
    },
    {
      id: "minyak",
      tab: "persediaan",
      zona: "zona_penggorengan",
      nama: "Minyak goreng",
      satuan: "liter",
      digital: 5,
      fisik: 5,
      minimum: 4,
    },
    {
      id: "goreng_bakso",
      tab: "produksi",
      zona: "zona_penggorengan",
      nama: "Bakso goreng digoreng",
      satuan: "pcs",
      digital: 80,
      fisik: 80,
      produk_id: "bakso",
    },
    {
      id: "goreng_pisang",
      tab: "produksi",
      zona: "zona_penggorengan",
      nama: "Pisang coklat digoreng",
      satuan: "pcs",
      digital: 60,
      fisik: 60,
      produk_id: "pisang",
    },
    {
      id: "gulung_risol",
      tab: "produksi",
      zona: "zona_persiapan",
      nama: "Risol digulung",
      satuan: "pcs",
      digital: 45,
      fisik: 45,
      produk_id: "risol",
    },
    {
      id: "sisa_bakso",
      tab: "penjualan",
      zona: "zona_etalase",
      nama: "Sisa bakso goreng",
      satuan: "pcs",
      digital: 7,
      fisik: 7,
      produk_id: "bakso",
    },
    {
      id: "sisa_pisang",
      tab: "penjualan",
      zona: "zona_etalase",
      nama: "Sisa pisang coklat",
      satuan: "pcs",
      digital: 6,
      fisik: 6,
      produk_id: "pisang",
    },
    {
      id: "sisa_risol",
      tab: "penjualan",
      zona: "zona_etalase",
      nama: "Sisa risol",
      satuan: "pcs",
      digital: 7,
      fisik: 7,
      produk_id: "risol",
    },
    {
      id: "kas",
      tab: "penjualan",
      zona: "zona_uang",
      nama: "Uang di kaleng",
      satuan: "Rp",
      digital: 412000,
      fisik: 412000,
    },
  ],

  // Catatan produksi yang sedang berjalan (kosong di awal).
  produksi: [],

  // Skenario simulasi yang tersimpan (kosong di awal).
  skenario: [],

  // Takaran bahan per 1 pcs (sama dengan pengaturan "resep" di supabase/simulasi.sql).
  resep: {
    bakso: {
      isi_bakso: 1,
      tepung: 0.02,
      minyak: 0.01,
    },
    pisang: {
      pisang_kepok: 0.5,
      coklat: 0.05,
      tepung: 0.03,
      minyak: 0.01,
    },
    risol: {
      kulit_risol: 1,
      tepung: 0.02,
      minyak: 0.01,
    },
  },

  // Skor kesesuaian minggu lalu, sebagai pembanding.
  skorMingguLalu: 88,

  // Selisih stok minggu ini: ditemukan dan sudah selesai direkonsiliasi.
  rekonsiliasi: {
    ditemukan: 12,
    selesai: 11,
  },
};
