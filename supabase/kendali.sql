-- Tahap 3: Kendali warung (buka/tutup, lampu, kompor, suhu, gas) untuk Operator DAN Pemilik.
-- Jalankan SETELAH input-operator.sql. Aman dijalankan ulang.
-- Status perangkat disimpan di pengaturan (kunci 'perangkat') supaya semua perangkat yang login melihat
-- kondisi warung yang sama; perubahan disiarkan lewat realtime (pengaturan sudah ada di supabase_realtime).

insert into pengaturan (kunci, nilai) values
  ('perangkat', '{"status": {"buka": true, "lampu": "terang", "kompor": false, "suhu": 170, "gas": true}, "riwayat": []}')
on conflict (kunci) do nothing;

-- Simpan status baru + satu baris riwayat (siapa, kapan, apa). Aturan keamanan diperiksa ulang di sini,
-- jadi status berbahaya (kompor menyala saat gas tertutup / suhu di atas 190 °C) tidak bisa disimpan.
create or replace function atur_perangkat(p_status jsonb, p_pesan text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_nama text;
  v_lama jsonb;
  v_baru jsonb;
  v_buka boolean := (p_status ->> 'buka')::boolean;
  v_lampu text := p_status ->> 'lampu';
  v_kompor boolean := (p_status ->> 'kompor')::boolean;
  v_gas boolean := (p_status ->> 'gas')::boolean;
  v_suhu integer := (p_status ->> 'suhu')::integer;
begin
  select nama into v_nama from profil where id = auth.uid() and peran in ('operator', 'pemilik');
  if v_nama is null then raise exception 'Hanya Operator atau Pemilik yang boleh mengendalikan warung.'; end if;

  if v_buka is null or v_kompor is null or v_gas is null or v_suhu is null or v_lampu is null then
    raise exception 'Status perangkat tidak lengkap.';
  end if;
  if v_lampu not in ('terang', 'redup', 'mati') then raise exception 'Pilihan lampu tidak dikenal.'; end if;
  if v_suhu < 100 or v_suhu > 220 then raise exception 'Suhu minyak harus 100–220 °C.'; end if;
  if v_kompor and not v_buka then raise exception 'Warung sedang tutup. Buka warung dulu.'; end if;
  if v_kompor and not v_gas then raise exception 'Kompor tidak bisa menyala: katup gas tertutup.'; end if;
  if v_kompor and v_suhu > 190 then raise exception 'Suhu minyak di atas 190 °C: kompor harus mati.'; end if;

  select nilai into v_lama from pengaturan where kunci = 'perangkat' for update;
  v_baru := jsonb_build_object(
    'status', jsonb_build_object('buka', v_buka, 'lampu', v_lampu, 'kompor', v_kompor, 'suhu', v_suhu, 'gas', v_gas),
    'riwayat', (
      select coalesce(jsonb_agg(r order by i), '[]'::jsonb) from (
        select r, i from jsonb_array_elements(
          jsonb_build_array(jsonb_build_object('waktu', now(), 'oleh', v_nama, 'teks', left(coalesce(p_pesan, ''), 200)))
          || coalesce(v_lama -> 'riwayat', '[]'::jsonb)
        ) with ordinality as x(r, i) where nullif(p_pesan, '') is not null or i > 1
        order by i limit 4
      ) t
    )
  );
  insert into pengaturan (kunci, nilai) values ('perangkat', v_baru)
  on conflict (kunci) do update set nilai = excluded.nilai;
  return v_baru;
end $$;

revoke execute on function atur_perangkat(jsonb, text) from public, anon;
grant execute on function atur_perangkat(jsonb, text) to authenticated;
