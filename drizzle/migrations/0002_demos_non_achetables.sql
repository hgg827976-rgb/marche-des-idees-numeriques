create or replace function public.quote_order(_product_ids uuid[], _coupon_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_mode text; v_sellers boolean; v_ids uuid[]; v_n int; v_sub int; v_disc int := 0; c public.coupons; p record; v_admin boolean;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  v_admin := public.has_role(auth.uid(),'admin');
  select array_agg(distinct x) into v_ids from unnest(_product_ids) x;
  if v_ids is null then raise exception 'Votre panier est vide.'; end if;
  if cardinality(v_ids) > 50 then raise exception 'Le panier est limité à 50 produits.'; end if;
  select value into v_mode from public.platform_settings where key = 'payment_mode';
  select value = 'true' into v_sellers from public.platform_settings where key = 'seller_sales_enabled';
  select count(*), coalesce(sum(price_cents),0) into v_n, v_sub from public.products where id = any(v_ids) and status = 'approved';
  if v_n <> cardinality(v_ids) then raise exception 'Un produit de votre panier n''est plus disponible.'; end if;
  for p in select * from public.products where id = any(v_ids) loop
    if p.is_demo and (v_mode = 'live' or not v_admin) then
      raise exception '« % » est une démo non disponible à l''achat.', p.title; end if;
    if p.seller_id is not null and not coalesce(v_sellers,false) then
      raise exception '« % » n''est pas encore ouvert à la vente.', p.title; end if;
    if v_mode = 'live' and not exists (select 1 from public.product_files f where f.product_id = p.id and f.is_active) then
      raise exception '« % » n''est pas commercialisable pour le moment.', p.title; end if;
    if exists (select 1 from public.download_entitlements e where e.user_id = auth.uid() and e.product_id = p.id and e.revoked_at is null
               and (e.expires_at is null or e.expires_at > now())) then
      raise exception 'Vous possédez déjà « % ».', p.title; end if;
  end loop;
  if nullif(trim(_coupon_code),'') is not null then
    select * into c from public.coupons where code = upper(trim(_coupon_code)) and is_active
      and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now())
      and (max_redemptions is null or redemption_count < max_redemptions);
    if not found then raise exception 'Ce code promo n''est pas valable.'; end if;
    v_disc := least(v_sub, coalesce(c.amount_off_cents, round(v_sub * c.percent_off / 100.0)::int));
  end if;
  if v_sub - v_disc < 50 then raise exception 'Le montant à payer doit être d''au moins 0,50 €.'; end if;
  return jsonb_build_object('subtotal_cents', v_sub, 'discount_cents', v_disc, 'total_cents', v_sub - v_disc, 'coupon_id', c.id);
end $$;