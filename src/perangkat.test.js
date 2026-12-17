import { test } from "node:test";
import assert from "node:assert/strict";
import { AWAL, BATAS_SUHU, terapkan, bacaStatus, jumlahDiRak } from "./perangkat.js";

test("jumlah barang di rak mengikuti stok fisik", () => {
  assert.equal(jumlahDiRak(120, 60, 2), 2); // 2× minimum = penuh
  assert.equal(jumlahDiRak(500, 60, 2), 2); // tidak lebih dari model yang ada
  assert.equal(jumlahDiRak(25, 30, 27), 11); // pisang menipis: rak tinggal sebagian
  assert.equal(jumlahDiRak(1, 60, 4), 1); // sisa sedikit tetap kelihatan
  assert.equal(jumlahDiRak(0, 60, 4), 0);
  assert.equal(jumlahDiRak(undefined, 60, 4), 0);
});

test("tutup warung mematikan kompor, gas, dan lampu", () => {
  const nyala = terapkan(AWAL, { jenis: "kompor", nilai: true }).s;
  const { s } = terapkan(nyala, { jenis: "tutup" });
  assert.deepEqual([s.buka, s.kompor, s.gas, s.lampu], [false, false, false, "mati"]);
  assert.equal(terapkan(s, { jenis: "kompor", nilai: true }).ditolak, true);
  assert.equal(terapkan(s, { jenis: "gas", nilai: true }).ditolak, true);
});

test("kompor butuh gas, menutup gas mematikan kompor", () => {
  const tanpaGas = terapkan(AWAL, { jenis: "gas", nilai: false }).s;
  assert.equal(terapkan(tanpaGas, { jenis: "kompor", nilai: true }).ditolak, true);
  const nyala = terapkan(AWAL, { jenis: "kompor", nilai: true }).s;
  assert.equal(terapkan(nyala, { jenis: "gas", nilai: false }).s.kompor, false);
});

test("suhu lewat batas mematikan kompor dan gas otomatis", () => {
  const nyala = terapkan(AWAL, { jenis: "kompor", nilai: true }).s;
  const aman = terapkan(nyala, { jenis: "suhu", nilai: BATAS_SUHU });
  assert.equal(aman.s.kompor, true);
  const r = terapkan(nyala, { jenis: "suhu", nilai: BATAS_SUHU + 5 });
  assert.equal(r.peringatan, true);
  assert.deepEqual([r.s.kompor, r.s.gas], [false, false]);
  assert.equal(terapkan(AWAL, { jenis: "suhu", nilai: "abc" }).ditolak, true);
});

test("kompor tidak bisa dinyalakan bila suhu target di atas batas", () => {
  const panas = terapkan(AWAL, { jenis: "suhu", nilai: 215 }).s;
  assert.equal(panas.kompor, false);
  assert.equal(terapkan(panas, { jenis: "kompor", nilai: true }).ditolak, true);
  assert.equal(bacaStatus(JSON.stringify({ ...AWAL, kompor: true, suhu: 215 })).kompor, false);
});

test("status tersimpan yang rusak kembali aman", () => {
  assert.deepEqual(bacaStatus("{rusak"), { ...AWAL });
  const s = bacaStatus(JSON.stringify({ buka: false, kompor: true, gas: true, lampu: "disko", suhu: 999 }));
  assert.deepEqual(s, { buka: false, lampu: "terang", kompor: false, gas: false, suhu: 220 });
});
