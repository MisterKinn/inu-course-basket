import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";

const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const migration = readFileSync("supabase/migrations/20261125090000_payment_permissions.sql", "utf8");

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to authenticated;
  `);
  await db.exec(readFileSync("supabase/migrations/20261112050000_initial_schema.sql", "utf8").replace("create extension if not exists pgcrypto;", ""));
  await db.exec(readFileSync("supabase/migrations/20261112070000_payments_and_order_delete.sql", "utf8"));
  await db.exec(`grant all on all tables in schema public to service_role;
    insert into auth.users (id) values ('${owner}'), ('${other}');
    insert into public.courses (id, completion_type, completion_area, course_code, course_name, credits, price)
    values (1, '핵심교양', '인문', 'TEST', '테스트', 3, 150000);
  `);
}, 30000);
afterAll(async () => { await db.close(); });

test("original policy permits fabricated paid orders; migration rejects them", async () => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${owner}', false)`);
  await db.exec(`insert into public.orders (user_id, total_credits, total_price, status) values ('${owner}', 0, 0, 'completed')`);
  await db.exec("reset role");
  await db.exec(migration);
  await db.exec("set role authenticated");
  await expect(db.exec(`insert into public.orders (user_id, total_credits, total_price) values ('${owner}', 0, 0)`)).rejects.toThrow(/permission denied/);
  await expect(db.exec(`insert into public.order_items (order_id, course_name, credits, price) values (gen_random_uuid(), 'fake', 0, 0)`)).rejects.toThrow(/permission denied/);
  await expect(db.exec("select public.checkout_cart()")).rejects.toThrow(/permission denied/);
  await expect(db.exec(`select public.complete_paid_checkout_for_user('${owner}', 'test-key', 'test-order', 150000)`)).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});

test("RLS keeps cart and order reads inside account boundaries", async () => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${owner}', false)`);
  await db.exec(`insert into public.cart_items (user_id, course_id) values ('${owner}', 1)`);
  await expect(db.exec(`insert into public.cart_items (user_id, course_id) values ('${other}', 1)`)).rejects.toThrow(/row-level security/);
  await db.exec(`select set_config('request.jwt.claim.sub', '${other}', false)`);
  expect((await db.query("select * from public.cart_items")).rows).toHaveLength(0);
  expect((await db.query("select * from public.orders")).rows).toHaveLength(0);
  await db.exec("reset role");
});

test("server checkout rolls back invalid amount and commits matching snapshot once", async () => {
  await db.exec("set role service_role");
  const call = (key: string, amount: number) => db.query<{ id: string }>(`select public.complete_paid_checkout_for_user($1, $2, 'test-order', $3) id`, [owner, key, amount]);
  await expect(call("test-key", 1)).rejects.toThrow(/amount mismatch/);
  expect((await db.query("select * from public.cart_items")).rows).toHaveLength(1);
  const first = await call("test-key", 150000);
  expect((await call("test-key", 150000)).rows).toEqual(first.rows);
  await expect(call("different-key", 150000)).rejects.toThrow(/identity conflict/);
  await expect(call("test-key", 1)).rejects.toThrow(/identity conflict/);
  expect((await db.query("select * from public.cart_items")).rows).toHaveLength(0);
  expect((await db.query("select course_name, credits, price from public.order_items")).rows).toEqual([{ course_name: "테스트", credits: 3, price: 150000 }]);
  await db.exec("reset role");
});
