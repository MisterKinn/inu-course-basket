alter table public.orders
  alter column status set default 'pending',
  add column if not exists toss_payment_key text,
  add column if not exists toss_order_id text;

create unique index if not exists orders_toss_order_id_key
  on public.orders (toss_order_id) where toss_order_id is not null;

grant delete on public.orders to authenticated;
create policy "orders_delete_own" on public.orders for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.delete_own_order(target_order_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.orders
  where id = target_order_id and user_id = (select auth.uid());
  if not found then raise exception 'Order not found or access denied'; end if;
end;
$$;

revoke all on function public.delete_own_order(uuid) from public, anon;
grant execute on function public.delete_own_order(uuid) to authenticated;

create or replace function public.complete_paid_checkout_for_user(
  target_user_id uuid,
  payment_key text,
  payment_order_id text,
  approved_amount bigint
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_order_id uuid;
  cart_count integer;
  credit_total integer;
  price_total bigint;
begin
  if target_user_id is null then raise exception 'User is required'; end if;
  if exists (select 1 from public.orders where toss_order_id = payment_order_id) then
    select id into new_order_id from public.orders where toss_order_id = payment_order_id and user_id = target_user_id;
    if new_order_id is null then raise exception 'Order already processed'; end if;
    return new_order_id;
  end if;
  select count(*), coalesce(sum(c.credits), 0), coalesce(sum(c.price), 0)
  into cart_count, credit_total, price_total
  from public.cart_items ci join public.courses c on c.id = ci.course_id
  where ci.user_id = target_user_id;
  if cart_count = 0 then raise exception 'Cart is empty'; end if;
  if price_total <> approved_amount then raise exception 'Approved amount mismatch'; end if;
  insert into public.orders (user_id, total_credits, total_price, status, toss_payment_key, toss_order_id)
  values (target_user_id, credit_total, price_total, 'completed', payment_key, payment_order_id)
  returning id into new_order_id;
  insert into public.order_items (order_id, course_id, course_name, professor, credits, price)
  select new_order_id, c.id, c.course_name, coalesce(c.professor, ''), c.credits, c.price
  from public.cart_items ci join public.courses c on c.id = ci.course_id
  where ci.user_id = target_user_id;
  delete from public.cart_items where user_id = target_user_id;
  return new_order_id;
end;
$$;

revoke all on function public.checkout_cart() from authenticated;
revoke all on function public.complete_paid_checkout_for_user(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.complete_paid_checkout_for_user(uuid, text, text, bigint) to service_role;
