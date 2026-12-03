create extension if not exists pgcrypto;

create table if not exists public.courses (
  id bigint primary key,
  completion_type text not null,
  completion_area text not null,
  course_code text not null,
  course_name text not null,
  course_name_en text,
  professor text,
  classroom text,
  schedule_period text,
  schedule_time text,
  period_type text,
  price bigint not null default 0,
  unit_price bigint not null default 0,
  credits integer not null default 0,
  hours integer not null default 0,
  theory_hours integer not null default 0,
  practice_hours integer not null default 0,
  capacity integer not null default 0,
  class_division text,
  class_type text,
  grading text,
  foreign_language boolean not null default false
);

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id bigint not null references public.courses(id) on delete cascade,
  added_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ordered_at timestamptz not null default now(),
  total_credits integer not null,
  total_price bigint not null,
  status text not null default 'pending',
  toss_payment_key text,
  toss_order_id text unique
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  course_id bigint references public.courses(id) on delete set null,
  course_name text not null,
  professor text not null default '',
  credits integer not null,
  price bigint not null
);

grant select on public.courses to anon, authenticated;
grant select, insert, update on public.users to authenticated;
grant select, insert, delete on public.cart_items to authenticated;
grant select, insert on public.orders to authenticated;
grant delete on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;

alter table public.courses enable row level security;
alter table public.users enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "courses_public_read" on public.courses for select to anon, authenticated using (true);
create policy "users_select_own" on public.users for select to authenticated using ((select auth.uid()) = id);
create policy "users_insert_own" on public.users for insert to authenticated with check ((select auth.uid()) = id);
create policy "users_update_own" on public.users for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "cart_select_own" on public.cart_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "cart_insert_own" on public.cart_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cart_delete_own" on public.cart_items for delete to authenticated using ((select auth.uid()) = user_id);

create policy "orders_select_own" on public.orders for select to authenticated using ((select auth.uid()) = user_id);
create policy "orders_insert_own" on public.orders for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "orders_delete_own" on public.orders for delete to authenticated using ((select auth.uid()) = user_id);
create policy "order_items_select_own" on public.order_items for select to authenticated using (exists (select 1 from public.orders where orders.id = order_items.order_id and orders.user_id = (select auth.uid())));
create policy "order_items_insert_own" on public.order_items for insert to authenticated with check (exists (select 1 from public.orders where orders.id = order_items.order_id and orders.user_id = (select auth.uid())));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, display_name, avatar_url)
  values (new.id, coalesce(new.email, ''), new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do update set email = excluded.email, display_name = excluded.display_name, avatar_url = excluded.avatar_url;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.checkout_cart() returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  current_user_id uuid := (select auth.uid());
  new_order_id uuid;
  cart_count integer;
  credit_total integer;
  price_total bigint;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  select count(*), coalesce(sum(c.credits), 0), coalesce(sum(c.price), 0)
  into cart_count, credit_total, price_total
  from public.cart_items ci join public.courses c on c.id = ci.course_id
  where ci.user_id = current_user_id;
  if cart_count = 0 then raise exception 'Cart is empty'; end if;

  insert into public.orders (user_id, total_credits, total_price)
  values (current_user_id, credit_total, price_total) returning id into new_order_id;
  insert into public.order_items (order_id, course_id, course_name, professor, credits, price)
  select new_order_id, c.id, c.course_name, coalesce(c.professor, ''), c.credits, c.price
  from public.cart_items ci join public.courses c on c.id = ci.course_id
  where ci.user_id = current_user_id;
  delete from public.cart_items where user_id = current_user_id;
  return new_order_id;
end;
$$;

revoke all on function public.checkout_cart() from public, anon;
grant execute on function public.checkout_cart() to authenticated;

create or replace function public.delete_own_order(target_order_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.orders where id = target_order_id and user_id = (select auth.uid());
  if not found then raise exception 'Order not found or access denied'; end if;
end;
$$;

revoke all on function public.delete_own_order(uuid) from public, anon;
grant execute on function public.delete_own_order(uuid) to authenticated;

-- Paid orders are created only by the server after provider verification.
revoke insert, update on public.orders, public.order_items from anon, authenticated;
drop policy if exists orders_insert_own on public.orders;
drop policy if exists order_items_insert_own on public.order_items;
revoke all on function public.checkout_cart() from public, anon, authenticated;

create or replace function public.complete_paid_checkout_for_user(
  target_user_id uuid, payment_key text, payment_order_id text, approved_amount bigint
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  existing public.orders%rowtype;
  new_order_id uuid;
  snapshot jsonb;
  credit_total integer;
  price_total bigint;
begin
  if target_user_id is null or nullif(payment_key, '') is null
    or nullif(payment_order_id, '') is null or approved_amount is null or approved_amount <= 0
    then raise exception 'Invalid payment input'; end if;

  -- Serialize same-order callbacks and separate payments by the same account.
  perform pg_advisory_xact_lock(hashtextextended(payment_order_id, 0));
  perform pg_advisory_xact_lock(hashtextextended(target_user_id::text, 1));
  select * into existing from public.orders where toss_order_id = payment_order_id;
  if found then
    if existing.user_id is distinct from target_user_id
      or existing.toss_payment_key is distinct from payment_key
      or existing.total_price is distinct from approved_amount
      then raise exception 'Payment identity conflict'; end if;
    return existing.id;
  end if;
  if exists (select 1 from public.orders where toss_payment_key = payment_key) then
    raise exception 'Payment key already used';
  end if;

  -- One snapshot feeds totals and line items. Delete only captured cart rows.
  select jsonb_agg(jsonb_build_object(
    'cart_id', ci.id, 'course_id', c.id, 'course_name', c.course_name,
    'professor', coalesce(c.professor, ''), 'credits', c.credits, 'price', c.price
  )), coalesce(sum(c.credits), 0), coalesce(sum(c.price), 0)
  into snapshot, credit_total, price_total
  from public.cart_items ci join public.courses c on c.id = ci.course_id
  where ci.user_id = target_user_id;
  if snapshot is null then raise exception 'Cart is empty'; end if;
  if price_total <> approved_amount then raise exception 'Approved amount mismatch'; end if;

  insert into public.orders (user_id, total_credits, total_price, status, toss_payment_key, toss_order_id)
  values (target_user_id, credit_total, price_total, 'completed', payment_key, payment_order_id)
  returning id into new_order_id;
  insert into public.order_items (order_id, course_id, course_name, professor, credits, price)
  select new_order_id, x.course_id, x.course_name, x.professor, x.credits, x.price
  from jsonb_to_recordset(snapshot) as x(course_id bigint, course_name text, professor text, credits integer, price bigint);
  delete from public.cart_items where user_id = target_user_id
    and id in (select (x ->> 'cart_id')::uuid from jsonb_array_elements(snapshot) x);
  return new_order_id;
end;
$$;

revoke all on function public.complete_paid_checkout_for_user(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.complete_paid_checkout_for_user(uuid, text, text, bigint) to service_role;
