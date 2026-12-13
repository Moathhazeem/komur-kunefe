-- Stored discountAmount includes the reward. Add it back to test goods after coupons only.
alter table public.komur_orders
  add constraint komur_minimum_redemption_subtotal
  check (spent = 0 or coalesce(
    (payload->>'subtotal')::numeric - (payload->>'discountAmount')::numeric + reward >= 30,
    false
  ));
