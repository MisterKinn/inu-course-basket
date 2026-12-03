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
