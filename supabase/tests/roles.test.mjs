// Menguji skema dan RLS di Postgres sungguhan (PGlite, WASM): tiga tingkat akses.
import test, { before } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"

const mig = (f) => readFileSync(new URL(`../migrations/${f}`, import.meta.url), "utf8")
const ADMIN = "11111111-1111-1111-1111-111111111111"
const MEMBER = "22222222-2222-2222-2222-222222222222"
const OTHER = "33333333-3333-3333-3333-333333333333"
let db

async function as(role, sub, sql, params) {
  await db.exec(`set role ${role}; select set_config('request.jwt.sub', '${sub}', false);`)
  try {
    return { r: await db.query(sql, params) }
  } catch (e) {
    return { e: e.message }
  } finally {
    await db.exec("reset role")
  }
}

before(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create publication supabase_realtime;
    grant usage on schema public, auth to anon, authenticated, service_role;
  `)
  await db.exec(mig("20261220000000_init.sql"))
  await db.exec(mig("20261220000200_roles.sql"))
  await db.exec(`
    insert into auth.users values ('${ADMIN}'), ('${MEMBER}'), ('${OTHER}');
    insert into public.admins values ('${ADMIN}');
    -- 3 hari data, tiap 10 menit; volume naik lalu reset (ESP32 restart) di tengah.
    insert into public.readings (device_id, ts, water_height_cm, ph, turbidity_ntu, volume_l, temp_c, rh)
    select 'ecosense-01', now() - interval '3 days' + g * interval '10 minutes',
           100 + (g % 50), 7 + (g % 3) * 0.1, 10 + (g % 20),
           case when g < 216 then g * 0.5 else (g - 216) * 0.5 end, 27, 65
    from generate_series(0, 431) g;
    insert into public.alarm_events (device_id, kind, started_at, ended_at)
    values ('ecosense-01', 'lowWater', now() - interval '2 days', now() - interval '47 hours'),
           ('ecosense-01', 'ph', now() - interval '1 day', null);
  `)
  await db.exec(`grant select, insert, delete on public.telegram_subscribers to service_role;`)
})

test("tamu: tidak bisa membaca data monitoring sama sekali", async () => {
  for (const t of ["readings", "device_state", "alarm_events", "station_config", "telegram_subscribers", "telegram_link_codes", "admins"]) {
    const x = await as("anon", "", `select * from public.${t} limit 1`)
    assert.ok(x.e, `anon seharusnya ditolak membaca ${t}`)
  }
})

test("tamu: tidak bisa memanggil fungsi riwayat mentah maupun tautan Telegram", async () => {
  for (const sql of [
    "select * from public.get_history(now() - interval '1 day', now())",
    "select public.get_usage(now() - interval '1 day', now())",
    "select public.create_telegram_link_code()",
    "select public.telegram_link_status()",
    "select public.unlink_telegram()",
    "select public.consume_telegram_link_code('X', 1)",
    "select public.is_admin()",
  ]) {
    assert.ok((await as("anon", "", sql)).e, `anon seharusnya ditolak: ${sql}`)
  }
})

test("tamu: get_public_stats hanya agregat harian, tanpa baris mentah", async () => {
  const x = await as("anon", "", "select * from public.get_public_stats(30)")
  assert.ok(!x.e, x.e)
  const rows = x.r.rows
  assert.ok(rows.length >= 3 && rows.length <= 5, `hari=${rows.length}`)
  assert.deepEqual(Object.keys(rows[0]).sort(), ["alarm_count", "day", "n", "ph_avg", "ph_max", "ph_min", "reservoir_cm", "rh_avg", "temp_avg", "turb_avg", "turb_max", "usage_l", "water_avg", "water_max", "water_min"].sort())
  assert.ok(rows.every((r) => r.n > 1), "tiap baris adalah ringkasan banyak titik")
  assert.ok(rows.reduce((s, r) => s + r.alarm_count, 0) === 2, "jumlah alarm cocok dengan alarm_events")
  const usage = rows.reduce((s, r) => s + r.usage_l, 0)
  // naik 215*0.5 sebelum reset, reset (nilai 0 dihitung 0), lalu naik 215*0.5 lagi
  assert.ok(Math.abs(usage - 215) < 1, `pemakaian=${usage}`)
})

test("tamu: p_days dibatasi 90 dan nilai aneh tidak error", async () => {
  await db.exec(`insert into public.readings (device_id, ts, water_height_cm, volume_l)
    values ('ecosense-01', now() - interval '120 days', 50, 1), ('ecosense-01', now() - interval '120 days' + interval '1 minute', 50, 2)`)
  const big = await as("anon", "", "select min(day) d from public.get_public_stats(1000)")
  const oldest = await db.query("select (now() - interval '91 days')::date d")
  assert.ok(big.r.rows[0].d >= oldest.rows[0].d, "data 120 hari lalu tidak boleh ikut")
  const one = await as("anon", "", "select count(*)::int c from public.get_public_stats(-5)")
  assert.ok(one.r.rows[0].c <= 2, "nilai negatif dianggap 1 hari")
  for (const d of [1000, 0, -5, null]) {
    const x = await as("anon", "", "select count(*)::int c from public.get_public_stats($1)", [d])
    assert.ok(!x.e, `p_days=${d}: ${x.e}`)
  }
})

test("member: membaca data monitoring dan fungsi riwayat", async () => {
  for (const t of ["readings", "device_state", "alarm_events", "station_config"]) {
    const x = await as("authenticated", MEMBER, `select count(*) c from public.${t}`)
    assert.ok(!x.e, `${t}: ${x.e}`)
  }
  assert.ok(!(await as("authenticated", MEMBER, "select * from public.get_history(now() - interval '1 day', now())")).e)
  assert.ok(!(await as("authenticated", MEMBER, "select public.get_usage(now() - interval '1 day', now())")).e)
})

test("member: tidak bisa menulis data, membaca subscriber lain, atau mengubah konfigurasi", async () => {
  assert.ok((await as("authenticated", MEMBER, "insert into public.readings (device_id) values ('x')")).e)
  assert.ok((await as("authenticated", MEMBER, "select * from public.telegram_subscribers")).e)
  assert.ok((await as("authenticated", MEMBER, "select * from public.admins")).e)
  const u = await as("authenticated", MEMBER, "update public.station_config set low_water_cm = 20 returning 1")
  assert.ok(u.e || u.r.rows.length === 0, "member bukan admin")
})

test("admin: bisa mengubah konfigurasi, nilai tidak valid ditolak", async () => {
  const ok = await as("authenticated", ADMIN, "update public.station_config set low_water_cm = 20 returning low_water_cm")
  assert.equal(ok.r.rows[0].low_water_cm, 20)
  assert.ok((await as("authenticated", ADMIN, "update public.station_config set low_water_cm = 500")).e)
})

test("Telegram: alur tautan kode sekali pakai", async () => {
  const code = (await as("authenticated", MEMBER, "select public.create_telegram_link_code() c")).r.rows[0].c
  assert.match(code, /^[0-9A-F]{10}$/)
  assert.equal((await as("authenticated", MEMBER, "select public.telegram_link_status() s")).r.rows[0].s, false)

  // kode salah dan kode milik orang lain tidak bisa dipakai tanpa kodenya
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code('SALAHSALAH', 555) ok")).r.rows[0].ok, false)
  // huruf kecil dan spasi diterima
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code($1, 555) ok", [` ${code.toLowerCase()} `])).r.rows[0].ok, true)
  // sekali pakai
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code($1, 556) ok", [code])).r.rows[0].ok, false)
  assert.equal((await as("authenticated", MEMBER, "select public.telegram_link_status() s")).r.rows[0].s, true)
  assert.equal((await as("authenticated", OTHER, "select public.telegram_link_status() s")).r.rows[0].s, false)
})

test("Telegram: kode kedaluwarsa ditolak, satu akun satu chat dan sebaliknya", async () => {
  const code = (await as("authenticated", OTHER, "select public.create_telegram_link_code() c")).r.rows[0].c
  await db.exec(`update public.telegram_link_codes set expires_at = now() - interval '1 minute' where code = '${code}'`)
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code($1, 777) ok", [code])).r.rows[0].ok, false)

  // chat 555 sudah tertaut ke MEMBER; OTHER menautkan chat yang sama -> chat berpindah, MEMBER terlepas
  const c2 = (await as("authenticated", OTHER, "select public.create_telegram_link_code() c")).r.rows[0].c
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code($1, 555) ok", [c2])).r.rows[0].ok, true)
  assert.equal((await as("authenticated", MEMBER, "select public.telegram_link_status() s")).r.rows[0].s, false)
  assert.equal((await as("authenticated", OTHER, "select public.telegram_link_status() s")).r.rows[0].s, true)

  await as("authenticated", OTHER, "select public.unlink_telegram()")
  assert.equal((await as("authenticated", OTHER, "select public.telegram_link_status() s")).r.rows[0].s, false)
})

test("Telegram: membuat kode baru mengganti kode lama", async () => {
  const a = (await as("authenticated", MEMBER, "select public.create_telegram_link_code() c")).r.rows[0].c
  const b = (await as("authenticated", MEMBER, "select public.create_telegram_link_code() c")).r.rows[0].c
  assert.notEqual(a, b)
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code($1, 901) ok", [a])).r.rows[0].ok, false)
  assert.equal((await as("service_role", "", "select public.consume_telegram_link_code($1, 901) ok", [b])).r.rows[0].ok, true)
})
