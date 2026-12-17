// Denah 3D: warung jajanan di teras depan rumah Bu Pita.
// Modelnya dibuat di Blender (blender/denah_warung.blend) lalu diekspor ke glTF; Three.js hanya memuat dan
// menambahkan interaksi. Nama objek zona di Blender = id zona di data.js, supaya klik bisa dipetakan ke data.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ZONA } from "./data.js";
import { jumlahDiRak } from "./perangkat.js";
import urlModel from "./assets/denah-warung.glb?url";

const WARNA_STATUS = { sesuai: 0x22a447, selisih: 0xe5484d, netral: 0x9a9a9a };

// Teras: x -5.6..5.6, z -3 (dinding rumah) .. 2.4 (bibir teras). Jalan di z > 2.4.
// [lebar, dalam, x, z]
const TATA = {
  zona_gudang_stok: [2.0, 1.9, -4.4, -1.95],
  zona_persiapan: [2.6, 1.9, -1.9, -1.95],
  zona_penggorengan: [2.6, 2.0, 3.9, -1.9],
  zona_etalase: [3.6, 1.7, 0.2, 1.25],
  zona_uang: [1.5, 1.5, 3.1, 1.35],
};

const KAMERA_AWAL = { pos: new THREE.Vector3(0, 7.4, 11.6), target: new THREE.Vector3(0, 0.9, -1.0) };

// Objek model Blender yang dikendalikan (nama glTF: titik dihapus, "Risol.001" → "Risol001").
const POLA = {
  bakso: /^Bakso_goreng\d*$/,
  pisang: /^Pisang_coklat\d*$/,
  risol: /^Risol\d*$/,
  saus: /^Saus_coklat\d*$/,
  kerupuk: /^Kerupuk\d*$/,
  kas: /^(Kaleng_uang|Tutup_kaleng|Buku_catatan|Sampul_buku|Pena)$/,
  uang: /^Uang\d*$/,
  gas: /^(Tabung_LPG|Kepala_LPG|Katup_LPG|Selang_gas\d*)$/,
  isiWajan: /^(Gorengan|Risol_goreng)\d*$/,
  // dikemas saat tutup: minyak di wajan dibuang/disimpan, bahan & alat di meja persiapan dan etalase dibereskan
  kemas: /^(Adonan|Baskom_adonan|Baskom_pisang|Irisan_pisang\d*|Kulit_risol\d*|Risol_gulung\d*|Piring|Pisau|Gagang_pisau|Talenan|Tirisan|Capitan|Kertas_bungkus|Karung_tepung003|Label_tepung)$/,
  // dibawa masuk rumah oleh pekerja saat tutup (bersama stok rak gudang)
  kompor: /^(Kompor|Tungku\d*|Wajan|Pegangan_wajan\d*|Panci|Tutup_panci|Knop_panci)$/,
};
// Tempat kursi ditumpuk saat warung tutup: pojok kiri teras, di antara gudang dan tanaman.
const TEMPAT_KURSI = new THREE.Vector3(-4.35, 0, 0.5);
const CAHAYA = { terang: 1, redup: 0.72, mati: 0.48 };
const LAMPU_TERAS = { terang: 2.5, redup: 0.9, mati: 0 };
const KAMERA_KOMPOR = new THREE.Vector3(-1.15, 1.25, 1.9);

function papanTutup() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 200;
  const g = c.getContext("2d");
  g.fillStyle = "#b8321f";
  g.beginPath();
  g.roundRect(6, 6, 500, 188, 26);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(20, 20, 472, 160, 18);
  g.stroke();
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.font = "600 104px Inter, sans-serif";
  g.fillText("TUTUP", 256, 128);
  g.font = "500 28px Inter, sans-serif";
  g.fillText("Buka lagi besok pukul 08.00", 256, 168);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 200 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.name = "Papan_tutup";
  m.visible = false;
  return m;
}

function persegiBulat(w, d, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  s.lineTo(w / 2, d / 2 - r);
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  s.lineTo(-w / 2 + r, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  s.lineTo(-w / 2, -d / 2 + r);
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  return s;
}

export function buatDenah(wadah, { onPilih }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  wadah.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = "lapisan-label";
  wadah.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.copy(KAMERA_AWAL.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.44;
  controls.minDistance = 3.5;
  controls.maxDistance = 26;
  controls.enablePan = false;
  controls.target.copy(KAMERA_AWAL.target);

  const langit = new THREE.HemisphereLight(0xfff6e8, 0x8a8170, 1.1);
  scene.add(langit);
  const matahari = new THREE.DirectionalLight(0xfff1dc, 2.6);
  matahari.position.set(7, 11, 8);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(2048, 2048);
  Object.assign(matahari.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  matahari.shadow.bias = -0.0004;
  matahari.shadow.normalBias = 0.02;
  scene.add(matahari);
  const lampu = new THREE.PointLight(0xffd59a, 2.5, 6, 2);
  lampu.position.set(0.2, 2.45, -2.6);
  scene.add(lampu);

  // Zona: tanda lantai berwarna status + label. Isi (perabot) datang dari model Blender.
  const zona = {};
  for (const [id, [w, d, x, z]] of Object.entries(TATA)) {
    const g = new THREE.Group();
    g.name = id;
    g.position.set(x, 0, z);

    const isi = new THREE.Mesh(new THREE.ShapeGeometry(persegiBulat(w, d, 0.18)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    const bentukTepi = persegiBulat(w, d, 0.18);
    bentukTepi.holes.push(persegiBulat(w - 0.08, d - 0.08, 0.14));
    const tepi = new THREE.Mesh(new THREE.ShapeGeometry(bentukTepi), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    for (const m of [isi, tepi]) {
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.006;
      m.renderOrder = 1;
      g.add(m);
    }
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 16), new THREE.MeshStandardMaterial({ color: WARNA_STATUS.selisih, emissive: WARNA_STATUS.selisih, emissiveIntensity: 0.6 }));
    pin.rotation.x = Math.PI;
    pin.position.set(0, 2.2, 0);
    pin.visible = false;
    g.add(pin);

    const el = document.createElement("button");
    el.type = "button";
    el.className = "label-zona";
    el.textContent = ZONA[id];
    el.addEventListener("click", () => onPilih(id));
    const label = new CSS2DObject(el);
    label.position.set(0, 1.85, 0);
    g.add(label);

    g.traverse((o) => (o.userData.zona = id));
    scene.add(g);
    zona[id] = { g, isi, tepi, pin, el, status: "netral", pusat: new THREE.Vector3(x, 0.7, z) };
  }

  // Muat model dari Blender: node zona_* dipindah ke grup zona (supaya klik, label, dan status tetap berfungsi),
  // sisanya (rumah, teras, jalan, tanaman, kursi) langsung ke scene.
  new GLTFLoader().loadAsync(urlModel).then((gltf) => {
    const model = gltf.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      if (o.material?.transparent) o.material.depthWrite = false; // kaca etalase & jendela
    });
    for (const [id, z] of Object.entries(zona)) {
      const node = model.getObjectByName(id);
      if (!node) { console.warn(`Model 3D tidak punya objek "${id}"`); continue; }
      while (node.children.length) z.g.add(node.children[0]);
      node.removeFromParent();
      z.g.traverse((o) => (o.userData.zona = id));
    }
    scene.add(model);
    siapkanKendali();
  }).catch((e) => console.error("Gagal memuat model 3D:", e));

  // ---------- kendali perangkat (simulasi di model) ----------
  const ref = { kursi: [] };
  for (const k of Object.keys(POLA)) ref[k] = [];
  const api = new THREE.Group();
  const lidah = [];
  const uap = [];
  const cahayaApi = new THREE.PointLight(0xff9a4a, 0, 1.8, 2);
  let status = null;
  let isiEtalase = {};
  let isiGudang = {};
  let gudangDisimpan = false; // warung tutup: stok rak gudang sudah dibawa masuk ke rumah
  let komporTerpasang = true; // kompor + wajan ada di meja (dibawa masuk saat tutup)
  let minyakDituang = true; // minyak di wajan: dituang setelah kompor dipasang, dibuang sebelum diangkat
  let etalaseTertata = true; // gorengan & kerupuk di etalase: ditata pekerja saat buka, dikosongkan saat tutup
  let kasTertata = true; // kaleng uang & buku catatan di kotak uang
  let siap = false;
  let apiKini = 0;
  let apiTujuan = 0;
  let cahayaKini = 1;
  let cahayaTujuan = 1;
  let fokusKompor = false;
  const gerakan = new Map();

  const asal = (o) => (o.userData.asal ??= { pos: o.position.clone(), quat: o.quaternion.clone(), skala: o.scale.clone() });
  function gerak(o, t, langsung) {
    asal(o);
    if (langsung) {
      if (t.pos) o.position.copy(t.pos);
      if (t.quat) o.quaternion.copy(t.quat);
      if (t.skala) o.scale.copy(t.skala);
      o.visible = !t.sembunyi;
      gerakan.delete(o);
    } else gerakan.set(o, t);
  }
  // Muncul/hilang dengan efek mengecil, supaya perubahan terlihat seperti barang diangkat.
  function tampil(o, ya, langsung) {
    const a = asal(o);
    if (ya) {
      if (!o.visible) {
        o.scale.copy(a.skala).multiplyScalar(0.01);
        o.visible = true;
      }
      gerak(o, { skala: a.skala }, langsung);
    } else if (o.visible || langsung) gerak(o, { skala: a.skala.clone().multiplyScalar(0.01), sembunyi: true }, langsung);
  }
  const kotak = (o) => new THREE.Box3().setFromObject(o);
  const satuMaterial = (o) => o.traverse((m) => { if (m.isMesh) m.material = m.material.clone(); });

  // Keranjang pisang dari Blender hanya berisi satu sisir tipis: salin sisirnya dua kali, diputar dan ditumpuk.
  function isiKeranjangPisang() {
    const keranjang = scene.getObjectByName("Keranjang_pisang");
    const pisang = [];
    scene.traverse((o) => { if (/^Pisang\d*$/.test(o.name)) pisang.push(o); });
    if (!keranjang || !pisang.length) return;
    const kotakK = kotak(keranjang);
    const pusat = kotakK.getCenter(new THREE.Vector3());
    // mesh keranjang dari Blender tanpa alas: tutup dasarnya supaya lantai tidak tembus
    const lebar = kotakK.getSize(new THREE.Vector3());
    const alas = new THREE.Mesh(
      new THREE.CircleGeometry(Math.min(lebar.x, lebar.z) * 0.42, 32).rotateX(-Math.PI / 2),
      keranjang.material,
    );
    alas.position.set(pusat.x, kotakK.min.y + 0.03, pusat.z); // di atas lantai zona yang berwarna
    scene.add(alas);
    [1, 2].forEach((i) => {
      const putar = new THREE.Group();
      putar.position.copy(pusat);
      scene.add(putar);
      putar.updateMatrixWorld();
      for (const p of pisang) {
        const salin = p.clone();
        p.parent.add(salin); // attach() butuh induk asli agar posisi dunianya benar
        putar.attach(salin);
      }
      putar.rotation.y = (i * 2 * Math.PI) / 3;
      putar.position.y += 0.025 * i;
    });
  }

  // Pekerja low-poly (ibu bergamis, kerudung, celemek, sutil) dari bentuk dasar, tinggi ±1,72 sebelum diskalakan.
  // Menghadap +z; lookAt() memutarnya ke arah wajan.
  function buatPekerja() {
    const bahan = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    const kulit = bahan(0xc98d63), kerudung = bahan(0x6f4a8e), baju = bahan(0xd9773a), rok = bahan(0x7a3f2a);
    const g = new THREE.Group();
    const taruh = (geo, mat, x, y, z, induk = g) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      induk.add(m);
      return m;
    };
    for (const x of [-0.07, 0.07]) taruh(new THREE.BoxGeometry(0.09, 0.05, 0.16), bahan(0x2a2a2a), x, 0.025, 0.05);
    taruh(new THREE.CylinderGeometry(0.18, 0.25, 0.86, 24), rok, 0, 0.47, 0); // rok panjang
    taruh(new THREE.CapsuleGeometry(0.17, 0.26, 6, 20), baju, 0, 1.1, 0).scale.z = 0.8; // badan
    // celemek mengikuti lengkung rok (potongan tabung di sisi depan) + kain dada + tali pinggang
    const putih = bahan(0xf2efe8);
    putih.side = THREE.DoubleSide;
    taruh(new THREE.CylinderGeometry(0.19, 0.236, 0.62, 16, 1, true, -0.75, 1.5), putih, 0, 0.61, 0);
    taruh(new THREE.CylinderGeometry(0.187, 0.187, 0.035, 24, 1, true), putih, 0, 0.92, 0);
    taruh(new THREE.BoxGeometry(0.17, 0.2, 0.01), putih, 0, 1.04, 0.14);
    taruh(new THREE.CylinderGeometry(0.11, 0.2, 0.18, 24), kerudung, 0, 1.44, 0); // kerudung menutup bahu
    taruh(new THREE.SphereGeometry(0.14, 24, 16), kerudung, 0, 1.6, -0.01);
    taruh(new THREE.SphereGeometry(0.1, 20, 14), kulit, 0, 1.59, 0.07).scale.set(1, 1.1, 0.8); // wajah
    for (const x of [-0.035, 0.035]) taruh(new THREE.SphereGeometry(0.012, 8, 8), bahan(0x1a1a1a), x, 1.61, 0.148);
    const lengan = [];
    for (const s of [-1, 1]) {
      const bahu = new THREE.Group();
      bahu.position.set(s * 0.2, 1.33, 0);
      bahu.rotation.set(-0.35, 0, s * 0.12);
      g.add(bahu);
      taruh(new THREE.CapsuleGeometry(0.048, 0.2, 4, 10), baju, 0, -0.13, 0, bahu);
      const siku = new THREE.Group();
      siku.position.y = -0.28;
      siku.rotation.x = -1.2; // lengan bawah menekuk ke depan, ke arah wajan
      bahu.add(siku);
      taruh(new THREE.CapsuleGeometry(0.043, 0.18, 4, 10), baju, 0, -0.11, 0, siku);
      taruh(new THREE.SphereGeometry(0.045, 10, 8), kulit, 0, -0.25, 0, siku);
      if (s === 1) {
        const sutil = new THREE.Group();
        taruh(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 6), bahan(0x6b4423), 0, 0.02, 0, sutil);
        taruh(new THREE.BoxGeometry(0.07, 0.005, 0.06), bahan(0x9aa0a6), 0, -0.14, 0, sutil);
        sutil.position.set(0, -0.25, 0.02);
        sutil.rotation.x = 1.0;
        siku.add(sutil);
      }
      lengan.push(bahu);
    }
    // kardus bahan yang dibawa keluar dari rumah saat menyiapkan barang
    const bawaan = taruh(new THREE.BoxGeometry(0.34, 0.2, 0.26), bahan(0xc49a6c), 0, 1.02, 0.3);
    bawaan.visible = false;
    // jeriken minyak di tangan saat menuang minyak ke wajan
    const jeriken = new THREE.Group();
    taruh(new THREE.BoxGeometry(0.16, 0.24, 0.1), bahan(0xf2c230), 0, 0, 0, jeriken);
    taruh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 10), bahan(0xc0392b), 0.05, 0.14, 0, jeriken);
    taruh(new THREE.BoxGeometry(0.03, 0.05, 0.08), bahan(0xe0b020), -0.05, 0.13, 0, jeriken);
    jeriken.position.set(0, 1.12, 0.34);
    jeriken.visible = false;
    g.add(jeriken);
    g.userData.lengan = lengan;
    g.userData.bawaan = bawaan;
    g.userData.jeriken = jeriken;
    return g;
  }

  function siapkanKendali() {
    scene.updateMatrixWorld(true); // objek baru dipindah ke grup zona: hitung posisi dunianya sebelum diukur
    scene.traverse((o) => {
      for (const [k, pola] of Object.entries(POLA)) if (pola.test(o.name)) ref[k].push(o);
      if (/^Kursi_\d$/.test(o.name)) ref.kursi.push(o);
    });
    for (const k of ["bakso", "pisang", "risol", "saus", "uang"]) ref[k].sort((a, b) => a.name.localeCompare(b.name));
    isiKeranjangPisang();
    gantiKarungBesar();
    rapikanKarungRak();
    kumpulkanRakGudang();
    for (const nama of ["Wajan", "Kompor", "Minyak_panas", "Katup_LPG", "Bohlam_lampu", "Papan_nama"]) ref[nama] = scene.getObjectByName(nama);
    ref.jerikenMeja = scene.getObjectByName("Jeriken_minyak");
    for (const nama of ["Minyak_panas", "Katup_LPG", "Bohlam_lampu"]) if (ref[nama]) satuMaterial(ref[nama]);

    // Kursi ditumpuk: kursi kedua sedikit lebih tinggi dari yang pertama, arah sama.
    ref.kursi.sort((a, b) => a.name.localeCompare(b.name));
    if (ref.kursi.length) {
      const tinggi = kotak(ref.kursi[0]).getSize(new THREE.Vector3()).y;
      ref.kursi.forEach((k, i) => {
        const dunia = k.getWorldPosition(new THREE.Vector3());
        const t = new THREE.Vector3(TEMPAT_KURSI.x, dunia.y + i * tinggi * 0.16, TEMPAT_KURSI.z - i * 0.03);
        k.userData.tumpuk = { pos: k.parent.worldToLocal(t), quat: asal(ref.kursi[0]).quat.clone() };
      });
    }

    // Api kompor: cincin lidah api biru di bawah wajan, ditambah cahaya dan uap minyak.
    if (ref.Wajan && ref.Kompor) {
      const w = kotak(ref.Wajan);
      const pusat = w.getCenter(new THREE.Vector3());
      const r = Math.min(w.max.x - w.min.x, w.max.z - w.min.z) * 0.27;
      api.position.set(pusat.x, kotak(ref.Kompor).max.y, pusat.z);
      const bentuk = new THREE.ConeGeometry(0.02, 1, 8).translate(0, 0.5, 0);
      for (let i = 0; i < 16; i++) {
        const sudut = (i / 16) * Math.PI * 2;
        const l = new THREE.Mesh(bentuk, new THREE.MeshBasicMaterial({ color: 0x2f6bff, transparent: true, opacity: 0.92, depthWrite: false }));
        l.position.set(Math.cos(sudut) * r, 0, Math.sin(sudut) * r);
        l.userData.fase = Math.random() * 6;
        lidah.push(l);
        api.add(l);
      }
      cahayaApi.position.set(0, 0.06, 0);
      api.add(cahayaApi);
      api.visible = false;
      scene.add(api);
      const bola = new THREE.SphereGeometry(0.035, 8, 6);
      for (let i = 0; i < 12; i++) {
        const u = new THREE.Mesh(bola, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
        u.userData = { fase: i / 12, x: (Math.random() - 0.5) * r * 2, z: (Math.random() - 0.5) * r * 2, dasar: w.max.y };
        u.position.set(pusat.x + u.userData.x, w.max.y, pusat.z + u.userData.z);
        uap.push(u);
        scene.add(u);
      }
      ref.pusatWajan = pusat;

      // Pekerja berdiri di depan-kanan kompor (kamera fokus kompor datang dari kiri, jadi tidak menghalangi).
      const k = kotak(ref.Kompor);
      const lantai = ref.kursi.length ? kotak(ref.kursi[0]).min.y : 0;
      ref.pekerja = buatPekerja();
      ref.pekerja.scale.setScalar(((k.max.y - lantai) * 1.85) / 1.72);
      // Tempat berdiri tiap zona: [x, z, titik yang dihadap]. Zona belakang dihadap dari depan,
      // etalase & kotak uang dari belakang (sisi penjual).
      const di = (id, dx, dz, hadapZ) => {
        const [, , x, z] = TATA[id];
        return { pos: new THREE.Vector3(x + dx, lantai, z + dz), hadap: new THREE.Vector3(x + dx, lantai, z + dz + hadapZ) };
      };
      ref.tempatPekerja = {
        zona_gudang_stok: di("zona_gudang_stok", 0.6, 0.95, -1),
        zona_persiapan: di("zona_persiapan", 0, 1.0, -1),
        zona_etalase: di("zona_etalase", 0.3, -0.95, 1),
        zona_uang: di("zona_uang", 0, -0.85, 1),
        zona_penggorengan: { pos: new THREE.Vector3(pusat.x + 0.38, lantai, k.max.z + 0.32), hadap: new THREE.Vector3(pusat.x, lantai, pusat.z) },
      };
      const awal = ref.tempatPekerja.zona_penggorengan;
      ref.pekerja.position.copy(awal.pos);
      ref.pekerja.lookAt(awal.hadap);
      Object.assign(ref.pekerja.userData, { tujuan: "zona_penggorengan", lantai, antre: [], hadir: true, didalam: false });
      scene.add(ref.pekerja);

      // Jalan depan: pekerja datang/pulang lewat celah kanan teras (antara kotak uang dan pagar).
      const jalan = scene.getObjectByName("Jalan_paving");
      const bibir = scene.getObjectByName("Bibir_teras");
      ref.pekerja.userData.jalan = jalan ? kotak(jalan).max.y : lantai;
      ref.pekerja.userData.tepiTeras = bibir ? kotak(bibir).max.z : 2.45;
      // ujung: ujung kanan jalan, di luar pandangan kamera; di sana pekerja muncul/hilang tanpa animasi menyusut
      const ujungX = jalan ? kotak(jalan).max.x : 10;
      ref.ruteJalan = { ujung: new THREE.Vector3(ujungX, lantai, 4.2), luar: new THREE.Vector3(4.7, lantai, 4.2), lorong: new THREE.Vector3(4.7, lantai, -0.2) };

      // Pintu: daun pintu diputar pada engselnya (sisi kiri), membuka ke arah teras.
      const daun = ["Daun_pintu", "Panel_pintu", "Panel_pintu001", "Gagang_pintu"].map((n) => scene.getObjectByName(n)).filter(Boolean);
      if (daun.length) {
        const db = new THREE.Box3();
        daun.forEach((d) => db.expandByObject(d));
        const engsel = new THREE.Group();
        engsel.position.set(db.min.x, db.min.y, (db.min.z + db.max.z) / 2);
        scene.add(engsel);
        engsel.updateMatrixWorld();
        daun.forEach((d) => engsel.attach(d));
        // ruang gelap di balik pintu (tertutup daun pintu saat pintu tertutup)
        const lebar = db.max.x - db.min.x, tinggi = db.max.y - db.min.y;
        const gelap = new THREE.Mesh(new THREE.PlaneGeometry(lebar, tinggi), new THREE.MeshBasicMaterial({ color: 0x2a2420 }));
        gelap.position.set(db.min.x + lebar / 2, db.min.y + tinggi / 2, db.min.z - 0.01);
        scene.add(gelap);
        ref.engsel = engsel;
        ref.pintuBuka = 0;
        const tengah = db.min.x + lebar / 2;
        ref.rutePintu = { depan: new THREE.Vector3(tengah, lantai, db.max.z + 0.75), dalam: new THREE.Vector3(tengah, lantai, db.min.z - 0.05) };
      }
    }

    // Papan TUTUP digantung di depan papan nama etalase (etalase menghadap jalan, arah +z).
    ref.papan = papanTutup();
    if (ref.Papan_nama) {
      const p = kotak(ref.Papan_nama);
      const lebar = Math.min(1.1, (p.max.x - p.min.x) * 0.55);
      ref.papan.scale.setScalar(lebar);
      ref.papan.position.set((p.min.x + p.max.x) / 2, (p.min.y + p.max.y) / 2, p.max.z + 0.02);
      ref.papan.rotation.z = -0.04;
    }
    scene.add(ref.papan);

    // Wadah bertutup di meja persiapan: tempat bahan & alat yang dikemas saat warung tutup.
    const meja = scene.getObjectByName("Meja_adonan_papan");
    if (meja) {
      const km = kotak(meja);
      const wadah = new THREE.Group();
      const plastik = new THREE.MeshStandardMaterial({ color: 0x3f7fbf, roughness: 0.45 });
      const badan = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.36), plastik);
      badan.position.y = 0.12;
      const tutup = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.035, 0.4), new THREE.MeshStandardMaterial({ color: 0x2b5f94, roughness: 0.4 }));
      tutup.position.y = 0.257;
      const kecil = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.24), plastik);
      kecil.position.set(0.5, 0.07, 0.02);
      const tutupKecil = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.26), tutup.material);
      tutupKecil.position.set(0.5, 0.155, 0.02);
      wadah.add(badan, tutup, kecil, tutupKecil);
      wadah.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
      wadah.position.set((km.min.x + km.max.x) / 2 - 0.2, km.max.y, (km.min.z + km.max.z) / 2);
      scene.add(wadah);
      ref.wadah = wadah;
    }
    siap = true;
    if (status) sinkron(true);
    sinkronGudang(true);
  }

  function sinkron(langsung = false) {
    const buka = status.buka;
    // pekerja yang menata/mengemas etalase, kas, gudang & kompor; tanpa pekerja langsung ikut status
    if (ref.pekerja) aturKehadiran(buka, langsung);
    else etalaseTertata = kasTertata = buka;
    for (const k of ["bakso", "pisang", "risol"]) {
      const n = etalaseTertata ? Math.min(ref[k].length, isiEtalase[k] ?? ref[k].length) : 0;
      ref[k].forEach((o, i) => tampil(o, i < n, langsung));
      if (k === "pisang") ref.saus.forEach((o, i) => tampil(o, i < n, langsung));
    }
    for (const k of ["gas", "kemas"]) ref[k].forEach((o) => tampil(o, buka, langsung));
    ref.kerupuk.forEach((o) => tampil(o, etalaseTertata, langsung));
    ref.kas.forEach((o) => tampil(o, kasTertata, langsung));
    if (ref.wadah) tampil(ref.wadah, !buka, langsung);
    const nUang = kasTertata ? ref.uang.length : 0;
    ref.uang.forEach((o, i) => tampil(o, i < nUang, langsung));
    tampil(ref.papan, !buka, langsung);
    for (const k of ref.kursi) {
      const a = asal(k);
      gerak(k, buka ? { pos: a.pos, quat: a.quat } : k.userData.tumpuk, langsung);
    }
    ref.Katup_LPG?.traverse((m) => {
      if (!m.isMesh) return;
      m.userData.warnaAsli ??= m.material.color.clone();
      m.material.color.copy(status.gas ? m.userData.warnaAsli : new THREE.Color(0xd33a2c));
    });
    ref.Bohlam_lampu?.traverse((m) => {
      if (!m.isMesh) return;
      m.material.emissive = new THREE.Color(0xffd59a);
      m.material.emissiveIntensity = { terang: 3, redup: 1, mati: 0 }[status.lampu];
    });
    cahayaTujuan = CAHAYA[status.lampu];
    lampu.intensity = LAMPU_TERAS[status.lampu];
    sinkronKompor(langsung);
    if (langsung) cahayaKini = cahayaTujuan;
  }

  // Kompor, minyak, gorengan di wajan, dan api mengikuti apa yang sudah dipasang pekerja, supaya
  // minyak/gorengan tidak melayang saat kompornya belum ada dan api tidak menyala tanpa kompor.
  function sinkronKompor(langsung = false) {
    const buka = status.buka;
    ref.kompor.forEach((o) => tampil(o, komporTerpasang, langsung));
    if (ref.Minyak_panas) tampil(ref.Minyak_panas, komporTerpasang && minyakDituang, langsung);
    ref.isiWajan.forEach((o) => tampil(o, buka && komporTerpasang && minyakDituang, langsung));
    apiTujuan = buka && komporTerpasang && status.gas && status.kompor ? 0.35 + 0.65 * ((status.suhu - 100) / 120) : 0;
    if (langsung) apiKini = apiTujuan;
  }

  function atur(s, langsung = false) {
    status = s;
    if (siap) sinkron(langsung);
  }
  // Stok gudang -> barang di rak. Satu unit = satu barang (botol minyak + tutupnya dihitung satu).
  const RAK_GUDANG = {
    kulit_risol: [/^Kardus_\d$/],
    coklat: [/^Meses_\d$/],
    minyak: [/^Botol_minyak\d*$/, /^Tutup_botol\d*$/],
    tepung: [/^Karung_tepung\d*$/],
    pisang_kepok: [/^Pisang\d*$/],
  };
  // Tekstur karung plastik anyam: dasar putih gading, garis anyaman, sablon biru di sisi depan (u = 0,5).
  function teksturKarung() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const x = c.getContext("2d");
    x.fillStyle = "#ebe6d8";
    x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1024; i += 4) {
      x.fillStyle = `rgba(120,110,90,${i % 8 ? 0.06 : 0.12})`;
      x.fillRect(i, 0, 1, 512);
    }
    for (let j = 0; j < 512; j += 4) {
      x.fillStyle = `rgba(120,110,90,${j % 8 ? 0.05 : 0.1})`;
      x.fillRect(0, j, 1024, 1);
    }
    // sablon: v naik dari bawah karung, jadi kanvas dibalik (y kanvas 0 = atas karung)
    x.fillStyle = "#1f4f9c";
    x.fillRect(370, 250, 284, 8);
    x.fillRect(370, 372, 284, 8);
    x.textAlign = "center";
    x.font = "bold 44px sans-serif";
    x.fillText("TEPUNG", 512, 300);
    x.fillText("TERIGU", 512, 345);
    x.fillStyle = "#c8312c";
    x.font = "bold 26px sans-serif";
    x.fillText("25 kg", 512, 405);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // Karung besar di lantai gudang dari Blender berbentuk telur polos: ganti dengan karung tepung
  // yang badannya melorot, berlekuk, lehernya dikerut dan diikat rafia.
  function gantiKarungBesar() {
    const asli = scene.getObjectByName("Karung_besar");
    if (!asli) return;
    const b = kotak(asli);
    const uk = b.getSize(new THREE.Vector3());
    const pusat = b.getCenter(new THREE.Vector3());
    asli.visible = false;
    // profil (jari-jari, tinggi) dengan tinggi 1 dan jari-jari maks 1
    const profil = [
      [0, 0], [0.78, 0], [0.94, 0.03], [1, 0.12], [0.99, 0.3], [0.95, 0.48], [0.86, 0.63],
      [0.68, 0.76], [0.42, 0.85], [0.2, 0.9], [0.17, 0.93], [0.2, 0.96], [0.3, 1],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(profil, 64);
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const sudut = Math.atan2(v.x, v.z);
      const y = v.y;
      // lipatan halus di badan, kerutan rapat di leher, badan sedikit melorot ke depan-kiri
      const kerut = y > 0.7 ? 0.14 * Math.sin(sudut * 16) * Math.min(1, (y - 0.7) / 0.2) : 0;
      const lipat = 0.035 * Math.sin(sudut * 5 + y * 7) + 0.02 * Math.sin(sudut * 11 - y * 13);
      const s = 1 + lipat * Math.sin(Math.PI * Math.min(1, y / 0.75)) + kerut;
      v.x = v.x * s + 0.05 * Math.sin(y * Math.PI) ;
      v.z = v.z * s * 0.82 + 0.04 * Math.sin(y * Math.PI);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const bahan = new THREE.MeshStandardMaterial({ map: teksturKarung(), roughness: 0.95, side: THREE.DoubleSide });
    const karung = new THREE.Mesh(geo, bahan);
    karung.castShadow = karung.receiveShadow = true;
    const r = Math.min(uk.x, uk.z) / 2;
    karung.scale.set(r, uk.y * 0.92, r);
    karung.rotation.y = Math.PI + 0.9; // sablon menghadap ke arah kamera (depan-kanan teras)
    karung.position.set(pusat.x, b.min.y, pusat.z);
    const tali = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 8, 24), new THREE.MeshStandardMaterial({ color: 0xc8312c, roughness: 0.6 }));
    tali.rotation.x = Math.PI / 2;
    tali.position.y = 0.93;
    tali.scale.set(1, 1, 1 / (uk.y * 0.92 / r)); // batalkan skala tinggi karung agar tali tetap bulat
    karung.add(tali);
    karung.name = "Karung_tepung_lantai";
    scene.add(karung);
    ref.karungBesar = karung;
  }

  // Karung tepung yang ditidurkan di rak gudang: bentuk bantal dari Blender diganti karung pipih
  // yang ujungnya gepeng (bekas jahitan), permukaan berlekuk, bahan anyam bersablon.
  // Mesh aslinya tetap dipakai (hanya geometri & bahannya diganti) supaya aturan stok rak tetap jalan.
  function rapikanKarungRak() {
    const [w, d, x, z] = TATA.zona_gudang_stok;
    const dunia = new THREE.Vector3();
    const bahan = new THREE.MeshStandardMaterial({ map: teksturKarung(), roughness: 0.95 });
    scene.traverse((o) => {
      if (!/^Karung_tepung\d*$/.test(o.name)) return;
      o.getWorldPosition(dunia);
      if (Math.abs(dunia.x - x) > w / 2 || Math.abs(dunia.z - z) > d / 2) return;
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox;
        const uk = bb.getSize(new THREE.Vector3());
        const pusat = bb.getCenter(new THREE.Vector3());
        const panjangDiZ = uk.z > uk.x;
        const [P, L] = panjangDiZ ? [uk.z, uk.x] : [uk.x, uk.z];
        const geo = new THREE.BoxGeometry(2, 2, 2, 32, 8, 14);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i), h = p.getY(i), s = p.getZ(i);
          const ujung = 1 - Math.pow(Math.abs(u), 3.5); // 1 di tengah, 0 di ujung jahitan
          let y = h * 1.08 * (0.12 + 0.88 * Math.sqrt(Math.max(0, ujung))) * Math.sqrt(Math.max(0, 1 - 0.85 * s * s));
          if (h > 0) y += (0.07 * Math.sin(u * 7 + s * 3) + 0.04 * Math.sin(u * 17 - s * 6)) * ujung; // lekuk isi tepung di atas
          else y *= 0.85; // sisi bawah sedikit rata menempel papan rak
          p.setXYZ(i, (u * P) / 2, (y * uk.y) / 2, (s * (0.72 + 0.28 * ujung) * L) / 2);
        }
        if (panjangDiZ) geo.rotateY(Math.PI / 2);
        geo.translate(pusat.x, pusat.y - uk.y * 0.04, pusat.z);
        geo.computeVertexNormals();
        m.geometry = geo;
        m.material = bahan;
        m.castShadow = m.receiveShadow = true;
      });
    });
  }

  function kumpulkanRakGudang() {
    const [w, d, x, z] = TATA.zona_gudang_stok;
    const dunia = new THREE.Vector3();
    const diGudang = (o) => (o.getWorldPosition(dunia), Math.abs(dunia.x - x) < w / 2 && Math.abs(dunia.z - z) < d / 2);
    ref.rak = {};
    for (const [id, pola] of Object.entries(RAK_GUDANG)) {
      // urut dari bawah ke atas, supaya saat stok berkurang yang hilang barang paling atas dulu
      const daftar = pola.map((re) => {
        const isi = [];
        scene.traverse((o) => { if (re.test(o.name) && diGudang(o)) isi.push(o); });
        const tinggi = new Map(isi.map((o) => [o, o.getWorldPosition(new THREE.Vector3()).y]));
        return isi.sort((a, b) => tinggi.get(a) - tinggi.get(b) || a.name.localeCompare(b.name));
      });
      ref.rak[id] = daftar[0].map((o, i) => daftar.map((l) => l[i]).filter(Boolean));
    }
  }
  function sinkronGudang(langsung = false) {
    if (ref.karungBesar) tampil(ref.karungBesar, !gudangDisimpan, langsung);
    for (const [id, unit] of Object.entries(ref.rak ?? {})) {
      if (gudangDisimpan) { unit.forEach((u) => u.forEach((o) => tampil(o, false, langsung))); continue; }
      const c = isiGudang[id];
      if (!c) continue; // tidak ada data: biarkan rak seperti model aslinya
      const n = jumlahDiRak(c.fisik, c.minimum, unit.length);
      unit.forEach((u, i) => u.forEach((o) => tampil(o, i < n, langsung)));
    }
  }

  function setGudang(stok) {
    isiGudang = stok;
    if (siap) sinkronGudang();
  }

  function setEtalase(jumlah) {
    isiEtalase = jumlah;
    if (siap && status) sinkron();
  }

  // Kamera mendekat ke kompor saat kompor/gas/suhu diatur; fokus(null) kembali ke tampilan sebelumnya.
  function fokus(apa) {
    if (apa === "kompor" && ref.pusatWajan) {
      fokusKompor = true;
      panggilPekerja("zona_penggorengan");
      controls.minDistance = 0.8;
      tujuan = { target: ref.pusatWajan.clone(), pos: ref.pusatWajan.clone().add(KAMERA_KOMPOR) };
    } else if (fokusKompor) {
      fokusKompor = false;
      pilih(terpilih);
    }
  }

  // Klik & hover objek 3D.
  const ray = new THREE.Raycaster();
  const titik = new THREE.Vector2();
  const zonaDi = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    titik.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(titik, camera);
    return ray.intersectObjects(Object.values(zona).map((z) => z.g), true)[0]?.object.userData.zona;
  };
  let tekan = null;
  renderer.domElement.addEventListener("pointerdown", (e) => (tekan = [e.clientX, e.clientY]));
  renderer.domElement.addEventListener("pointerup", (e) => {
    // abaikan klik bila pengguna sedang memutar kamera
    if (!tekan || Math.hypot(e.clientX - tekan[0], e.clientY - tekan[1]) > 5) return;
    const id = zonaDi(e);
    if (id) onPilih(id);
  });
  let hover = null;
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.buttons) return;
    const id = zonaDi(e);
    if (id === hover) return;
    hover = id;
    renderer.domElement.style.cursor = id ? "pointer" : "grab";
    for (const [zid, z] of Object.entries(zona)) z.el.classList.toggle("hover", zid === id);
    perbaruiTanda();
  });

  let tujuan = null;
  let terpilih = null;
  function perbaruiTanda() {
    for (const [id, z] of Object.entries(zona)) {
      const aktif = id === terpilih || id === hover;
      z.isi.material.color.set(WARNA_STATUS[z.status]);
      z.tepi.material.color.set(id === terpilih && z.status === "netral" ? 0x111111 : WARNA_STATUS[z.status]);
      z.isi.material.opacity = (z.status === "netral" ? 0.06 : 0.16) + (aktif ? 0.16 : 0);
      z.tepi.material.opacity = id === terpilih ? 1 : z.status === "netral" ? 0.35 : 0.75;
    }
  }

  // jarak kamera agar lebar teras ±12 m pas dengan lebar layar
  function jarakMuat() {
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    return 6.2 / Math.tan(hfov / 2);
  }

  function pilih(id) {
    terpilih = id;
    if (id) panggilPekerja(id);
    for (const [zid, z] of Object.entries(zona)) z.el.classList.toggle("aktif", zid === id);
    perbaruiTanda();
    // layar potret (HP) butuh kamera lebih jauh agar zona tetap utuh
    const jauh = camera.aspect < 1.1 ? 1.35 : 1;
    tujuan = id
      ? { target: zona[id].pusat.clone(), pos: zona[id].pusat.clone().add(new THREE.Vector3(2.2, 3.6, 4.6).multiplyScalar(jauh)) }
      : {
          target: KAMERA_AWAL.target.clone(),
          // potret: kamera lebih tinggi & jauh supaya lebar teras (11 m) muat di layar sempit
          pos: camera.aspect < 1.1 ? KAMERA_AWAL.target.clone().add(new THREE.Vector3(0.04, 0.8, 0.6).normalize().multiplyScalar(jarakMuat())) : KAMERA_AWAL.pos.clone(),
        };
  }

  function setStatus(peta) {
    for (const [id, z] of Object.entries(zona)) {
      z.status = peta[id] ?? "netral";
      z.pin.visible = z.status === "selisih";
      z.el.dataset.status = z.status;
    }
    perbaruiTanda();
  }

  const ukur = () => {
    const { clientWidth: w, clientHeight: h } = wadah;
    if (!w || !h) return;
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 1.1 ? 50 : 36;
    // geser pusat pandang ke atas agar denah tidak tertutup panel kaca di dasar kartu
    // (di HP panel pindah ke bawah kanvas, jadi tidak perlu digeser)
    const panel = wadah.parentElement.querySelector(".panel-kaca");
    const tertutup = panel && getComputedStyle(panel).position === "absolute";
    camera.setViewOffset(w, h, 0, tertutup ? Math.round(h * 0.13) : 0, w, h);
    camera.updateProjectionMatrix();
    // kanvas bisa baru tampil setelah login / layar diputar: hitung ulang posisi awal sesuai ukuran baru
    if (fokusKompor) fokus("kompor");
    else if (!terpilih) pilih(null);
  };
  new ResizeObserver(ukur).observe(wadah);
  ukur();
  pilih(null);

  // Pekerja berjalan ke tempat zona yang diklik, lalu menghadap meja kerjanya. Sebelum itu ia bisa
  // menjalani antrean langkah dulu (datang dari jalan, pulang, keluar-masuk pintu).
  // shortcut: jalan lurus antar titik tanpa menghindari perabot, cukup karena titik-titiknya ada di lorong teras.
  const arah = new THREE.Vector3();
  const hadapKe = new THREE.Object3D();
  function jalankanPekerja(t, dt) {
    const p = ref.pekerja;
    const u = p.userData;
    const tempat = ref.tempatPekerja[u.tujuan];
    const langkah = u.antre[0];
    if (ref.engsel) ref.engsel.rotation.y += (-1.4 * ref.pintuBuka - ref.engsel.rotation.y) * 0.12;
    if (!u.hadir && !langkah) return; // sudah pulang: diam di jalan, tak terlihat
    const ke = langkah ? langkah.pos : tempat.pos;
    arah.subVectors(ke, p.position).setY(0);
    const sisa = arah.length();
    // titik lewat (tanpa aksi/tunggu): belok lebih awal supaya tidak berhenti di tiap sudut
    if (langkah && !langkah.aksi && !langkah.tunggu && sisa < 0.45 && (u.antre.length > 1 || u.hadir)) {
      u.antre.shift();
      return jalankanPekerja(t, 0);
    }
    const berjalan = sisa > 0.02;
    if (berjalan) {
      // arah langkah berbelok perlahan ke tujuan, badan menghadap arah langkah: lintasan melengkung halus
      arah.normalize();
      // dekat tujuan atau berbalik arah: langsung lurus (cegah berputar-putar di sekitar titik / vektor nol)
      if (!u.arahJalan || sisa < 0.3 || u.arahJalan.dot(arah) < -0.5) u.arahJalan = arah.clone();
      else u.arahJalan.lerp(arah, Math.min(1, dt * 7)).normalize();
      p.position.addScaledVector(u.arahJalan, Math.min(sisa, 1.8 * dt));
    } else u.arahJalan = null;
    hadapKe.position.copy(p.position);
    hadapKe.lookAt(berjalan ? hadapKe.position.clone().add(u.arahJalan) : (langkah ? langkah.hadap ?? ke : tempat.hadap));
    p.quaternion.slerp(hadapKe.quaternion, berjalan ? 0.25 : 0.15);
    if (!berjalan && langkah) {
      if (!langkah.mulai) { langkah.mulai = true; langkah.aksi?.(); }
      langkah.tunggu = (langkah.tunggu ?? 0) - dt;
      if (langkah.tunggu <= 0) u.antre.shift();
    } else if (!berjalan && u.bawaan.visible) u.bawaan.visible = false; // barang sudah sampai di meja
    // di jalan (lebih rendah dari teras) kakinya mengikuti permukaan jalan
    // turun dari teras ke paving bertahap (seperti melangkah turun), bukan langsung anjlok
    const turun = THREE.MathUtils.smoothstep(p.position.z, u.tepiTeras - 0.1, u.tepiTeras + 0.45);
    const dasar = THREE.MathUtils.lerp(u.lantai, u.jalan, turun);
    p.position.y = dasar + (berjalan ? Math.abs(Math.sin(t * 9)) * 0.035 : 0);
    // berjalan: tangan berayun (atau memeluk kardus); di kompor yang menyala: tangan kanan mengaduk
    const aduk = !berjalan && !langkah && u.tujuan === "zona_penggorengan" ? Math.min(1, apiKini * 3) : 0;
    const pose = !berjalan ? langkah?.pose : null;
    u.lengan.forEach((bahu, i) => {
      const ayun = berjalan && !u.bawaan.visible ? (i ? 1 : -1) * 0.45 * Math.sin(t * 9) : 0;
      bahu.rotation.x = -0.35 + ayun + (i ? aduk * 0.18 * Math.sin(t * 5) : 0);
      bahu.rotation.y = i ? aduk * 0.25 * Math.cos(t * 5) : 0;
      // menuang: kedua tangan terangkat memegang jeriken; menata: tangan bergantian meraih ke depan
      if (pose === "tuang") bahu.rotation.x = -0.95;
      if (pose === "tata") bahu.rotation.x = -0.75 + 0.35 * Math.sin(t * 6 + i * Math.PI);
    });
    // jeriken miring perlahan saat menuang
    u.jeriken.visible = pose === "tuang";
    if (pose === "tuang") u.jeriken.rotation.x = Math.min(1.3, u.jeriken.rotation.x + dt * 1.6);
    else u.jeriken.rotation.x = 0;
  }
  // Batalkan rute yang sedang berjalan; bila pekerja sedang di dalam rumah, munculkan lagi di pintu.
  function batalkanRute() {
    const p = ref.pekerja, u = p.userData;
    u.antre = [];
    if (u.didalam) {
      u.didalam = false;
      p.position.copy(ref.rutePintu.depan);
      tampil(p, true, true);
    }
    ref.pintuBuka = 0;
  }
  // Menyiapkan barang: masuk rumah lewat pintu, lalu keluar membawa kardus bahan.
  // Masuk rumah lewat pintu lalu keluar lagi; bawaKeluar: keluar sambil membawa kardus.
  function ruteLewatPintu(bawaKeluar = true) {
    const p = ref.pekerja, u = p.userData, r = ref.rutePintu;
    if (!r) return [];
    return [
      { pos: r.depan, hadap: r.dalam, aksi: () => { ref.pintuBuka = 1; }, tunggu: 0.35 },
      { pos: r.dalam, aksi: () => { u.didalam = true; u.bawaan.visible = false; tampil(p, false, true); }, tunggu: 1.1 },
      { pos: r.dalam, aksi: () => { u.didalam = false; u.bawaan.visible = bawaKeluar; tampil(p, true, true); }, tunggu: 0.25 },
      { pos: r.depan, aksi: () => { ref.pintuBuka = 0; } },
    ];
  }
  // Rak gudang: stok diambil (tutup) atau ditata kembali (buka) oleh pekerja.
  // Rak gudang & karung tepung, lalu kompor: diambil (tutup) atau dipasang kembali (buka) oleh pekerja.
  function langkahGudang(simpan) {
    const u = ref.pekerja.userData, g = ref.tempatPekerja.zona_gudang_stok;
    return { pos: g.pos, hadap: g.hadap, tunggu: 0.7, aksi: () => {
      gudangDisimpan = simpan;
      sinkronGudang();
      u.bawaan.visible = true; // tutup: membawa stok; buka: masih membawa kompor untuk dipasang
    } };
  }
  // Buka: pasang kompor & wajan, lalu tuang minyak. Tutup: buang minyak dulu, lalu angkat kompornya.
  function langkahKompor(simpan) {
    const u = ref.pekerja.userData, k = ref.tempatPekerja.zona_penggorengan;
    const di = (tunggu, aksi) => ({ pos: k.pos, hadap: k.hadap, tunggu, aksi: () => { aksi(); sinkronKompor(); } });
    return simpan
      ? [di(0.9, () => { minyakDituang = false; }), di(0.7, () => { komporTerpasang = false; u.bawaan.visible = true; })]
      : [
          di(0.8, () => { komporTerpasang = true; u.bawaan.visible = false; }),
          // ambil jeriken dari bawah meja, tuang ke wajan, lalu kembalikan
          { ...di(1.8, () => { if (ref.jerikenMeja) tampil(ref.jerikenMeja, false); }), pose: "tuang" },
          di(0.3, () => { minyakDituang = true; if (ref.jerikenMeja) tampil(ref.jerikenMeja, true); }),
        ];
  }
  function panggilPekerja(id) {
    const p = ref.pekerja;
    if (!p || !ref.tempatPekerja?.[id]) return;
    const u = p.userData;
    if (id === u.tujuan) return;
    u.tujuan = id;
    if (!u.hadir) return; // belum datang / sudah pulang: tujuan dipakai saat datang nanti
    batalkanRute();
    if (id === "zona_persiapan") u.antre = ruteLewatPintu();
  }
  // Tata (buka) atau kosongkan (tutup) etalase dan kotak uang, dengan gerakan tangan menata.
  function langkahTata(zona, ubah) {
    const t = ref.tempatPekerja[zona];
    return [
      { pos: t.pos, hadap: t.hadap, tunggu: 1.6, pose: "tata" },
      { pos: t.pos, hadap: t.hadap, tunggu: 0.2, aksi: () => { ubah(); sinkron(); } },
    ];
  }
  const langkahEtalase = (tata) => langkahTata("zona_etalase", () => { etalaseTertata = tata; });
  const langkahKas = (tata) => langkahTata("zona_uang", () => { kasTertata = tata; });

  function aturKehadiran(buka, langsung) {
    const p = ref.pekerja, u = p.userData, r = ref.ruteJalan;
    if (langsung) {
      batalkanRute();
      u.hadir = buka;
      gudangDisimpan = !buka;
      etalaseTertata = kasTertata = buka;
      sinkronGudang(true);
      komporTerpasang = minyakDituang = buka;
      sinkronKompor(true);
      if (buka) p.position.copy(ref.tempatPekerja[u.tujuan].pos);
      tampil(p, buka, true);
      return;
    }
    if (buka && !u.hadir) {
      // datang kerja dari jalan depan
      batalkanRute();
      u.hadir = true;
      // masih di teras (tutup lalu dibuka lagi sebelum sempat pulang): tidak perlu datang dari jalan
      const dariJalan = !p.visible;
      if (dariJalan) p.position.copy(r.ujung);
      tampil(p, true, true);
      u.antre = dariJalan ? [{ pos: r.luar }, { pos: r.lorong }] : [];
      // stok gudang masih di dalam rumah: ambil lewat pintu, lalu tata di rak
      if (gudangDisimpan) u.antre.push(...ruteLewatPintu(true), langkahGudang(false), ...langkahKompor(false));
      if (!etalaseTertata) u.antre.push(...langkahEtalase(true));
      if (!kasTertata) u.antre.push(...langkahKas(true));
    } else if (!buka && u.hadir) {
      // tutup: angkut stok rak gudang ke dalam rumah lewat pintu, lalu pulang ke jalan depan
      batalkanRute();
      u.hadir = false;
      u.bawaan.visible = false;
      u.antre = [
        ...(kasTertata ? langkahKas(false) : []),
        ...(etalaseTertata ? langkahEtalase(false) : []),
        ...(gudangDisimpan ? [] : [langkahGudang(true), ...langkahKompor(true), ...ruteLewatPintu(false)]),
        { pos: r.lorong }, { pos: r.luar }, { pos: r.ujung, aksi: () => tampil(p, false, true) },
      ];
    }
  }

  let tLalu = 0;
  const jam = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = jam.getElapsedTime();
    if (tujuan) {
      camera.position.lerp(tujuan.pos, 0.08);
      controls.target.lerp(tujuan.target, 0.08);
      if (camera.position.distanceTo(tujuan.pos) < 0.02) tujuan = null;
    } else if (!fokusKompor) controls.minDistance = 3.5;
    for (const z of Object.values(zona)) if (z.pin.visible) z.pin.position.y = 2.2 + Math.sin(t * 3) * 0.1;

    for (const [o, g] of gerakan) {
      let selesai = true;
      if (g.pos) { o.position.lerp(g.pos, 0.1); selesai &&= o.position.distanceTo(g.pos) < 0.003; }
      if (g.quat) { o.quaternion.slerp(g.quat, 0.1); selesai &&= o.quaternion.angleTo(g.quat) < 0.003; }
      if (g.skala) { o.scale.lerp(g.skala, 0.16); selesai &&= o.scale.distanceTo(g.skala) < 0.003; }
      if (selesai) gerak(o, g, true);
    }
    if (ref.pekerja) jalankanPekerja(t, Math.min(0.05, t - tLalu));
    tLalu = t;
    cahayaKini += (cahayaTujuan - cahayaKini) * 0.06;
    langit.intensity = 1.1 * cahayaKini;
    matahari.intensity = 2.6 * cahayaKini;
    scene.environmentIntensity = 0.45 * cahayaKini;
    apiKini += (apiTujuan - apiKini) * 0.08;
    api.visible = apiKini > 0.02;
    if (api.visible) {
      const biru = new THREE.Color(0x3d7bff).lerp(new THREE.Color(0xff8a2a), Math.max(0, apiKini - 0.6) * 1.6);
      for (const l of lidah) {
        l.scale.set(1, apiKini * (0.1 + 0.03 * Math.sin(t * 18 + l.userData.fase)), 1);
        l.material.color.copy(biru);
      }
      cahayaApi.intensity = apiKini * 1.6 * (0.9 + 0.1 * Math.sin(t * 25));
    }
    const minyak = ref.Minyak_panas;
    minyak?.traverse((m) => {
      if (!m.isMesh) return;
      m.material.emissive = new THREE.Color(0xff6a1f);
      m.material.emissiveIntensity = apiKini * 0.9;
    });
    for (const u of uap) {
      const p = (t * 0.35 + u.userData.fase) % 1;
      u.position.y = u.userData.dasar + p * 0.55;
      u.position.x = (ref.pusatWajan?.x ?? 0) + u.userData.x + Math.sin(t + u.userData.fase * 9) * 0.03;
      u.scale.setScalar(0.6 + p * 1.4);
      u.material.opacity = Math.max(0, apiKini - 0.3) * 0.5 * (1 - p);
      u.visible = u.material.opacity > 0.005;
    }
    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  });
  controls.addEventListener("start", () => (tujuan = null));

  return { pilih, setStatus, atur, setEtalase, setGudang, pekerja: panggilPekerja, fokus, get terpilih() { return terpilih; } };
}
