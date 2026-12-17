import test from "node:test";
import assert from "node:assert/strict";
import { hariIni, namaHari, sesuaikanHariIni } from "./hari.js";

const contoh = () => ({
  harian: [
    { tanggal: "2026-11-14", hari: "Sab", omzet: 100, transaksi: 1, pembeli: 1, produk: { bakso: 100 } },
    { tanggal: "2026-11-15", hari: "Min", omzet: 200, transaksi: 2, pembeli: 2, produk: { bakso: 200 } },
  ],
  produk: [{ id: "bakso", dibuat: 10, terjual: 5, rusak: 1 }],
  perJam: [{ jam: 8, omzet: 200 }],
  cek: [
    { id: "sisa_bakso", produk_id: "bakso", digital: 18, fisik: 7 },
    { id: "kas", digital: 938500, fisik: 412000 },
    { id: "tepung", digital: 12, fisik: 10.5 },
  ],
});

test("hari ini memakai zona WIB", () => {
  // 17.30 UTC = 00.30 WIB keesokan harinya
  assert.equal(hariIni(new Date("2026-12-15T17:30:00Z")), "2026-12-16");
  assert.equal(namaHari("2026-12-16"), "Rab");
});

test("data contoh digeser utuh sampai hari terakhir = hari ini", () => {
  const d = sesuaikanHariIni(contoh(), "2026-12-16", { geser: true });
  assert.deepEqual(d.harian.map((h) => [h.tanggal, h.hari, h.omzet]), [["2026-12-15", "Sel", 100], ["2026-12-16", "Rab", 200]]);
  assert.equal(d.produk[0].terjual, 5); // angka harian tetap milik hari ini
});

test("hari baru tanpa catatan: hari kosong ditambahkan, angka harian nol", () => {
  const d = sesuaikanHariIni({ ...contoh(), hariAktif: "2026-11-15" }, "2026-12-16");
  assert.deepEqual(d.harian.at(-1), { tanggal: "2026-12-16", hari: "Rab", omzet: 0, transaksi: 0, pembeli: 0, produk: {} });
  assert.equal(d.harian.length, 3);
  assert.deepEqual([d.produk[0].dibuat, d.produk[0].terjual, d.perJam.length], [0, 0, 0]);
  // sisa etalase & kas mulai nol, stok bahan gudang tetap
  assert.deepEqual(d.cek.map((c) => [c.id, c.digital, c.fisik]), [["sisa_bakso", 0, 0], ["kas", 0, 0], ["tepung", 12, 10.5]]);
});

test("Supabase tanpa tanda hari aktif: dianggap hari baru", () => {
  const d = sesuaikanHariIni(contoh(), "2026-12-17");
  assert.equal(d.cek[0].digital, 0);
});

test("hari ini sudah tercatat: tidak ada yang diubah", () => {
  const d = sesuaikanHariIni({ ...contoh(), hariAktif: "2026-11-15" }, "2026-11-15");
  assert.equal(d.harian.length, 2);
  assert.equal(d.produk[0].terjual, 5);
});
