-- Sekali jalan: geser data contoh (penjualan_harian) supaya hari terakhirnya = hari ini (WIB),
-- lalu tandai angka harian sekarang sebagai milik hari ini. Jalankan SETELAH input-operator.sql.
-- Mulai besok, pencatatan pertama Operator otomatis membuka hari baru (lihat mulai_hari()).
-- Aman dijalankan ulang: bila hari terakhir sudah hari ini, tidak ada yang bergeser.
do $$
declare
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_geser integer;
begin
  select v_hari - max(tanggal) into v_geser from penjualan_harian;
  if coalesce(v_geser, 0) > 0 then
    -- lewat tabel sementara: menggeser kunci utama satu per satu bisa bentrok dengan tanggal yang sudah ada
    create temp table harian_lama on commit drop as select * from penjualan_harian;
    delete from penjualan_harian;
    insert into penjualan_harian (tanggal, hari, omzet, transaksi, pembeli, produk)
      select tanggal + v_geser,
             (array['Min','Sen','Sel','Rab','Kam','Jum','Sab'])[extract(dow from tanggal + v_geser)::integer + 1],
             omzet, transaksi, pembeli, produk
      from harian_lama;
  end if;
  insert into pengaturan (kunci, nilai) values ('hari_aktif', to_jsonb(v_hari::text))
    on conflict (kunci) do update set nilai = excluded.nilai;
end $$;
