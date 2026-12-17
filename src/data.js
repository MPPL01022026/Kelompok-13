// Satu-satunya pintu data. Nanti isi ambilData() diganti query Supabase/API,
// bentuk objek yang dikembalikan harus tetap sama.

import { dataContoh } from "./data-contoh.js";
import { hariIni, sesuaikanHariIni } from "./hari.js";

const INTERVAL_POLLING_MS = 6000;

export const ZONA = {
  zona_gudang_stok: "Gudang stok",
  zona_persiapan: "Persiapan",
  zona_penggorengan: "Penggorengan",
  zona_etalase: "Etalase",
  zona_uang: "Kotak uang",
};

export { dataContoh };

// ---------- Supabase ----------
// Aktif bila VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY diisi (file .env). Tanpa itu, web memakai data contoh.
const env = import.meta.env ?? {};
const URL_SB = env.VITE_SUPABASE_URL;
const KEY_SB = env.VITE_SUPABASE_ANON_KEY;
export const pakaiSupabase = Boolean(URL_SB && KEY_SB);

let klien = null;
async function sb() {
  if (!klien) {
    const { createClient } = await import("@supabase/supabase-js");
    klien = createClient(URL_SB, KEY_SB);
  }
  return klien;
}

async function ambilDariSupabase() {
  const db = await sb();
  const tanya = (q) => q.then(({ data, error }) => { if (error) throw error; return data; });
  const [produk, cek, hari, jam, atur, produksi, skenario] = await Promise.all([
    tanya(db.from("produk").select("*").order("urutan")),
    tanya(db.from("cek_kesesuaian").select("*").order("urutan")),
    tanya(db.from("penjualan_harian").select("*").order("tanggal", { ascending: false }).limit(31)),
    tanya(db.from("penjualan_jam").select("*").order("jam")),
    tanya(db.from("pengaturan").select("*")),
    // tabel produksi baru ada setelah input-operator.sql dijalankan; tanpa itu dashboard tetap jalan
    tanya(db.from("produksi").select("id, produk_id, jumlah, status, dibuat_pada").order("id", { ascending: false }).limit(20)).catch(() => []),
    // tabel skenario baru ada setelah simulasi.sql dijalankan
    tanya(db.from("skenario").select("id, nama, parameter, hasil, dibuat_pada").order("id", { ascending: false }).limit(20)).catch(() => []),
  ]);
  const p = Object.fromEntries(atur.map((r) => [r.kunci, r.nilai]));
  return {
    produk: produk.map(({ urutan, ...r }) => r),
    harian: hari.reverse().map((r) => ({ tanggal: r.tanggal, hari: r.hari, omzet: r.omzet, transaksi: r.transaksi, pembeli: r.pembeli, produk: r.produk })),
    perJam: jam.map((r) => ({ jam: r.jam, omzet: r.omzet })),
    cek: cek.map((r) => ({
      id: r.id, tab: r.tab, zona: r.zona, nama: r.nama, satuan: r.satuan,
      digital: Number(r.digital), fisik: Number(r.fisik), ...(r.catatan ? { catatan: r.catatan } : {}),
      minimum: r.minimum == null ? null : Number(r.minimum), produk_id: r.produk_id ?? null,
    })),
    produksi,
    skenario,
    resep: p.resep ?? dataContoh.resep,
    skorMingguLalu: p.skor_minggu_lalu,
    rekonsiliasi: p.rekonsiliasi,
    // status perangkat warung bersama (supabase/kendali.sql); null = belum dipasang, pakai status di browser
    perangkat: p.perangkat ?? null,
    // tanggal pemilik angka harian (produksi, terjual, per jam); diisi fungsi mulai_hari() di Supabase
    hariAktif: p.hari_aktif ?? null,
  };
}

// Mengembalikan Promise; bentuk objek sama untuk Supabase maupun data contoh.
export async function ambilData() {
  let data, sumber = "contoh";
  if (pakaiSupabase) {
    try {
      data = await ambilDariSupabase();
      sumber = "supabase";
    } catch (e) {
      console.error("Gagal memuat dari Supabase, memakai data contoh:", e);
      sumber = "contoh-gagal";
    }
  }
  const contoh = !data;
  data ??= structuredClone(dataContoh);
  // "Hari ini" = tanggal sungguhan (WIB); minggu = 7 hari terakhir; bulan = bulan berjalan.
  sesuaikanHariIni(data, hariIni(), { geser: contoh });
  const akhir = data.tanggal = data.harian.at(-1).tanggal;
  data.minggu = data.harian.slice(-7);
  data.bulan = data.harian.filter((h) => h.tanggal.slice(0, 7) === akhir.slice(0, 7));
  data.sumber = sumber;
  data.diperbarui = new Date().toISOString();
  return data;
}

// Simpan hasil hitung fisik satu item. Tanpa Supabase, perubahan hanya tersimpan di tab browser ini.
export async function simpanHitunganFisik(id, fisik, catatan) {
  if (!Number.isFinite(fisik) || fisik < 0) throw new Error("Jumlah fisik harus angka 0 atau lebih.");
  const isi = { fisik, catatan: catatan?.trim().slice(0, 200) || null };
  if (pakaiSupabase) {
    const db = await sb();
    const { data, error } = await db.from("cek_kesesuaian").update({ ...isi, diperbarui: new Date().toISOString() }).eq("id", id).select("id");
    if (error) throw error;
    if (!data.length) throw new Error("Item tidak ditemukan, atau akun ini bukan Operator.");
    return;
  }
  const item = dataContoh.cek.find((c) => c.id === id);
  if (!item) throw new Error("Item tidak ditemukan.");
  item.fisik = isi.fisik;
  if (isi.catatan) item.catatan = isi.catatan; else delete item.catatan;
}

// ---------- Input Operator (fungsi di supabase/input-operator.sql) ----------
// Fungsi database memeriksa peran Operator dan mengubah beberapa tabel sekaligus.
async function panggil(fungsi, argumen) {
  if (!pakaiSupabase) throw new Error("Fitur ini butuh koneksi Supabase.");
  const { data, error } = await (await sb()).rpc(fungsi, argumen);
  if (error) {
    if (error.code === "PGRST202") throw new Error("Fungsi input belum dipasang. Jalankan supabase/input-operator.sql di Supabase.");
    throw new Error(error.message);
  }
  return data;
}
const bulatPositif = (n, label) => {
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${label} harus bilangan bulat lebih dari 0.`);
  return n;
};
export const catatProduksi = async (produk, jumlah) => panggil("catat_produksi", { p_produk: produk, p_jumlah: bulatPositif(jumlah, "Jumlah produksi") });
export const selesaikanProduksi = async (id) => panggil("selesaikan_produksi", { p_id: id });
export const catatPenjualan = async (produk, jumlah) => panggil("catat_penjualan", { p_produk: produk, p_jumlah: bulatPositif(jumlah, "Jumlah terjual") });
// Skenario simulasi (Pemilik).
export async function simpanSkenario(nama, parameter, hasil) {
  nama = String(nama ?? "").trim().slice(0, 80);
  if (!nama) throw new Error("Beri nama skenario dulu.");
  if (!pakaiSupabase) throw new Error("Fitur ini butuh koneksi Supabase.");
  const { error } = await (await sb()).from("skenario").insert({ nama, parameter, hasil });
  if (error) {
    if (error.code === "42501") throw new Error("Hanya Pemilik yang boleh menyimpan skenario.");
    throw new Error(error.code === "42P01" || error.code === "PGRST205" ? "Tabel skenario belum ada. Jalankan supabase/simulasi.sql di Supabase." : error.message);
  }
}
export async function hapusSkenario(id) {
  if (!pakaiSupabase) throw new Error("Fitur ini butuh koneksi Supabase.");
  const { data, error } = await (await sb()).from("skenario").delete().eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if (!data.length) throw new Error("Skenario tidak ditemukan, atau akun ini bukan Pemilik.");
}

// Kendali warung (Operator & Pemilik): simpan status perangkat + riwayat ke Supabase (supabase/kendali.sql).
export async function simpanPerangkat(status, pesan) {
  const { data, error } = await (await sb()).rpc("atur_perangkat", { p_status: status, p_pesan: pesan ?? "" });
  if (error) {
    if (error.code === "PGRST202") throw new Error("Fungsi kendali belum dipasang. Jalankan supabase/kendali.sql di Supabase.");
    throw new Error(error.message);
  }
  return data;
}

export async function ubahStok(id, digital, minimum) {
  if (!Number.isFinite(digital) || digital < 0) throw new Error("Stok harus angka 0 atau lebih.");
  if (minimum != null && (!Number.isFinite(minimum) || minimum < 0)) throw new Error("Batas minimum harus angka 0 atau lebih.");
  return panggil("ubah_stok", { p_id: id, p_digital: digital, p_minimum: minimum ?? null });
}

// ---------- Login & peran ----------
// Tanpa Supabase (mode contoh) peran dipilih langsung di layar masuk, tanpa kata sandi.
let sesiContoh = null;

// Mengembalikan { email, nama, peran } atau null bila belum login.
export async function sesiSaya() {
  if (!pakaiSupabase) return sesiContoh;
  const db = await sb();
  const { data: { session } } = await db.auth.getSession();
  if (!session) return null;
  const { data, error } = await db.from("profil").select("nama, peran").eq("id", session.user.id).maybeSingle();
  if (error) throw error;
  if (!data) {
    await db.auth.signOut();
    throw new Error("Akun ini belum diberi peran Operator atau Pemilik.");
  }
  return { email: session.user.email, ...data };
}

export async function masuk(email, sandi) {
  const db = await sb();
  const { error } = await db.auth.signInWithPassword({ email: email.trim(), password: sandi });
  if (error) throw new Error(error.message === "Invalid login credentials" ? "Email atau kata sandi salah." : error.message);
  return sesiSaya();
}

export function masukContoh(peran) {
  if (!["operator", "pemilik"].includes(peran)) throw new Error("Peran tidak dikenal.");
  sesiContoh = { email: null, nama: peran === "pemilik" ? "Bu Pita" : "Operator Warung", peran };
  return sesiContoh;
}

export async function keluar() {
  sesiContoh = null;
  if (!pakaiSupabase) return;
  let gagal = true;
  try {
    const { error } = await (await sb()).auth.signOut({ scope: "local" });
    gagal = Boolean(error);
  } catch {
    // ditangani di bawah
  }
  // Bila sesi sudah kedaluwarsa/gagal diperpanjang, Supabase tidak menghapus sesi tersimpan.
  // Hapus sendiri supaya pengguna tetap benar-benar keluar.
  if (gagal) {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith("sb-") && k.includes("auth-token")).forEach((k) => localStorage.removeItem(k));
    } catch {
      // penyimpanan browser diblokir: tidak ada sesi tersimpan untuk dihapus
    }
  }
}

// Memanggil callback(data) sekarang, lalu tiap ada perubahan (Supabase Realtime) atau tiap interval polling.
// Mengembalikan fungsi untuk berhenti.
export function subscribeRealtime(callback) {
  const muat = () => ambilData().then(callback).catch((e) => console.error("Gagal memuat data:", e));
  muat();
  const timer = setInterval(muat, pakaiSupabase ? 60000 : INTERVAL_POLLING_MS);
  let kanal = null;
  if (pakaiSupabase) {
    sb().then((db) => {
      kanal = db.channel("warung").on("postgres_changes", { event: "*", schema: "public" }, muat).subscribe();
    });
  }
  return () => { clearInterval(timer); kanal?.unsubscribe(); };
}
