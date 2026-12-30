create or replace function public.can_edit_product_files(_product_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.products p join public.sellers s on s.id = p.seller_id
    where p.id::text = _product_id and s.user_id = auth.uid() and s.status = 'active'
      and p.status in ('draft','rejected'))
$$;

create function public.lock_pending_product() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and old.status = 'pending' and new.status = 'pending' and not public.has_role(auth.uid(),'admin') then
    raise exception 'Ce produit est en cours d''examen. Retirez-le de l''examen pour le modifier.';
  end if;
  if auth.uid() is not null and new.status = 'pending' and old.status <> 'pending' and not public.has_role(auth.uid(),'admin')
     and not exists (select 1 from public.product_files f where f.product_id = new.id and f.is_active) then
    raise exception 'Ajoutez au moins un fichier avant de soumettre le produit.';
  end if;
  return new;
end $$;
create trigger b_products_lock before update on public.products for each row execute function public.lock_pending_product();

alter policy "produits ajout" on public.products with check (
  (select public.has_role((select auth.uid()),'admin'))
  or (seller_id = (select public.my_seller_id()) and status = 'draft' and not is_demo and not is_featured));

create or replace function public.review_product(_product_id uuid, _approve boolean, _note text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  if not _approve and coalesce(trim(_note),'') = '' then raise exception 'Indiquez au vendeur la raison du refus.'; end if;
  if _approve and not exists (select 1 from public.product_files f where f.product_id = _product_id and f.is_active) then
    raise exception 'Ce produit n''a aucun fichier : il ne peut pas être approuvé.'; end if;
  update public.products set status = case when _approve then 'approved' else 'rejected' end::public.product_status,
    review_note = left(coalesce(_note,''),1000) where id = _product_id and status = 'pending';
  if not found then raise exception 'Ce produit n''est plus en attente.'; end if;
end $$;

create function public.set_payment_mode(_mode text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  if _mode is null or _mode not in ('disabled','test') then raise exception 'Le mode réel ne s''active pas depuis cet écran.'; end if;
  update public.platform_settings set value = _mode where key = 'payment_mode';
end $$;

create function public.reset_downloads(_entitlement_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.download_entitlements set download_count = 0 where id = _entitlement_id and revoked_at is null;
  if not found then raise exception 'Cet accès a été retiré.'; end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id) values (auth.uid(), 'reset', 'download_entitlements', _entitlement_id::text);
end $$;

revoke execute on function public.lock_pending_product() from public, anon, authenticated;
revoke execute on function public.set_payment_mode(text), public.reset_downloads(uuid) from public, anon;
grant execute on function public.set_payment_mode(text), public.reset_downloads(uuid) to authenticated, service_role;