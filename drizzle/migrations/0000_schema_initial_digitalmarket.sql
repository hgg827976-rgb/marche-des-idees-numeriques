create type public.app_role as enum ('admin','seller','customer');
create type public.product_status as enum ('draft','pending','approved','rejected','archived');
create type public.order_status as enum ('pending','paid','failed','refunded');
create type public.application_status as enum ('pending','approved','rejected');
create type public.seller_status as enum ('active','suspended');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '' check (char_length(display_name) <= 80),
  country text check (country in ('BE','FR','LU','CH')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '' check (char_length(description) <= 400),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 60),
  bio text not null default '' check (char_length(bio) <= 600),
  country text not null check (country in ('BE','FR','LU','CH')),
  status public.seller_status not null default 'active',
  -- Prévu pour un futur versement vendeur ; verrouillé tant que ce n'est pas configuré.
  payout_account_ref text,
  payouts_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sellers_payouts_locked_mvp check (payouts_enabled = false)
);
create table public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  shop_name text not null check (char_length(shop_name) between 2 and 60),
  country text not null check (country in ('BE','FR','LU','CH')),
  legal_status text not null default '' check (char_length(legal_status) <= 120),
  vat_number text not null default '' check (char_length(vat_number) <= 40),
  website text not null default '' check (website = '' or website ~ '^https?://'),
  description text not null check (char_length(description) between 20 and 1500),
  status public.application_status not null default 'pending',
  admin_note text not null default '',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index seller_applications_one_pending on public.seller_applications(user_id) where status = 'pending';
create index seller_applications_user_idx on public.seller_applications(user_id, created_at desc);
create index seller_applications_status_idx on public.seller_applications(status, created_at desc);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid references public.sellers(id) on delete restrict,
  category_id uuid not null references public.categories(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 120),
  short_description text not null check (char_length(short_description) between 10 and 240),
  description text not null check (char_length(description) between 20 and 8000),
  highlights text[] not null default '{}' check (cardinality(highlights) <= 10),
  price_cents integer not null check (price_cents between 50 and 1000000),
  currency text not null default 'EUR' check (currency = 'EUR'),
  format text not null check (char_length(format) between 1 and 40),
  is_demo boolean not null default false,
  is_featured boolean not null default false,
  status public.product_status not null default 'draft',
  review_note text not null default '' check (char_length(review_note) <= 1000),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id, status);
create index products_seller_idx on public.products(seller_id, created_at desc);
create index products_status_idx on public.products(status, created_at desc);

create table public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  size_bytes bigint not null check (size_bytes > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint product_files_path_scoped check (storage_path like product_id::text || '/%')
);
create index product_files_product_idx on public.product_files(product_id);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),
  percent_off integer check (percent_off between 1 and 100),
  amount_off_cents integer check (amount_off_cents > 0),
  starts_at timestamptz,
  expires_at timestamptz,
  max_redemptions integer check (max_redemptions > 0),
  redemption_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint coupons_one_discount check (num_nonnulls(percent_off, amount_off_cents) = 1)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  user_id uuid references public.profiles(id) on delete set null,
  email text not null,
  status public.order_status not null default 'pending',
  is_test boolean not null default true,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'EUR',
  coupon_id uuid references public.coupons(id) on delete set null,
  billing_country text not null check (billing_country in ('BE','FR','LU','CH')),
  terms_accepted_at timestamptz not null,
  immediate_supply_consent_at timestamptz not null,
  withdrawal_waiver_ack_at timestamptz not null,
  client_token uuid not null,
  provider text,
  provider_session_id text unique,
  provider_payment_id text,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  constraint orders_total_consistent check (total_cents = subtotal_cents - discount_cents),
  unique (user_id, client_token)
);
create index orders_user_idx on public.orders(user_id, created_at desc);
create index orders_status_idx on public.orders(status, created_at desc);
create index orders_coupon_idx on public.orders(coupon_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  seller_id uuid references public.sellers(id) on delete set null,
  title text not null,
  format text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  unique (order_id, product_id)
);
create index order_items_product_idx on public.order_items(product_id);
create index order_items_seller_idx on public.order_items(seller_id);

create table public.download_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_item_id uuid not null unique references public.order_items(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  max_downloads integer not null default 5 check (max_downloads > 0),
  download_count integer not null default 0 check (download_count >= 0 and download_count <= max_downloads),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index download_entitlements_user_idx on public.download_entitlements(user_id, created_at desc);
create index download_entitlements_product_idx on public.download_entitlements(product_id);

create table public.download_logs (
  id uuid primary key default gen_random_uuid(),
  entitlement_id uuid not null references public.download_entitlements(id) on delete cascade,
  user_id uuid not null,
  file_id uuid references public.product_files(id) on delete set null,
  outcome text not null,
  created_at timestamptz not null default now()
);
create index download_logs_entitlement_idx on public.download_logs(entitlement_id, created_at desc);
create index download_logs_file_idx on public.download_logs(file_id);
create index download_logs_user_idx on public.download_logs(user_id);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  order_id uuid references public.orders(id) on delete set null,
  result text not null default 'received',
  amount_cents integer,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);
create index payment_events_order_idx on public.payment_events(order_id);
create index payment_events_created_idx on public.payment_events(created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  recipient text not null,
  order_id uuid references public.orders(id) on delete cascade,
  status text not null default 'not_configured' check (status in ('not_configured','queued','sent','failed')),
  error text,
  created_at timestamptz not null default now(),
  unique (kind, order_id)
);
create index email_outbox_order_idx on public.email_outbox(order_id);

create table public.cart_recovery_consents (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  product_ids uuid[] not null default '{}' check (cardinality(product_ids) <= 50),
  consented_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) <= 200),
  topic text not null check (topic in ('question','commande','vendeur','donnees','autre')),
  message text not null check (char_length(message) between 10 and 4000),
  is_handled boolean not null default false,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages(created_at desc);

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 140),
  excerpt text not null default '' check (char_length(excerpt) <= 300),
  body text not null default '',
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_settings (
  key text primary key,
  value text not null default '' check (char_length(value) <= 1000),
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

-- GRANTS
grant select on public.categories, public.products, public.guides, public.platform_settings to anon;
grant select (id, display_name, bio, country) on public.sellers to anon;
grant select on public.profiles, public.user_roles, public.sellers, public.seller_applications, public.product_files, public.coupons,
  public.orders, public.order_items, public.download_entitlements, public.download_logs, public.payment_events, public.audit_logs,
  public.email_outbox, public.contact_messages to authenticated;
grant update (display_name, country) on public.profiles to authenticated;
grant update (display_name, bio, country) on public.sellers to authenticated;
grant insert (user_id, shop_name, country, legal_status, vat_number, website, description) on public.seller_applications to authenticated;
grant select, insert, update, delete on public.categories, public.products, public.guides, public.cart_recovery_consents to authenticated;
grant insert, delete on public.product_files to authenticated;
grant insert (code, percent_off, amount_off_cents, starts_at, expires_at, max_redemptions, is_active),
  update (percent_off, amount_off_cents, starts_at, expires_at, max_redemptions, is_active), delete on public.coupons to authenticated;
grant update (is_handled) on public.contact_messages to authenticated;
grant select, update on public.platform_settings to authenticated;
grant all on all tables in schema public to service_role;

-- ROLES
create function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create function public.my_seller_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.sellers where user_id = auth.uid() and status = 'active'
$$;
create function public.can_edit_product_files(_product_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.products p join public.sellers s on s.id = p.seller_id
    where p.id::text = _product_id and s.user_id = auth.uid() and s.status = 'active'
      and p.status in ('draft','pending','rejected'))
$$;
revoke execute on function public.has_role(uuid, public.app_role), public.my_seller_id(), public.can_edit_product_files(text) from public, anon;
grant execute on function public.has_role(uuid, public.app_role), public.my_seller_id(), public.can_edit_product_files(text) to authenticated, service_role;

-- RLS
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.sellers enable row level security;
alter table public.seller_applications enable row level security;
alter table public.products enable row level security;
alter table public.product_files enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.download_entitlements enable row level security;
alter table public.download_logs enable row level security;
alter table public.payment_events enable row level security;
alter table public.audit_logs enable row level security;
alter table public.email_outbox enable row level security;
alter table public.cart_recovery_consents enable row level security;
alter table public.contact_messages enable row level security;
alter table public.guides enable row level security;
alter table public.platform_settings enable row level security;

create policy "profil lisible" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "profil modifiable" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "roles lisibles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));

create policy "categories publiques" on public.categories for select to anon using (is_active);
create policy "categories lisibles" on public.categories for select to authenticated using (is_active or (select public.has_role((select auth.uid()),'admin')));
create policy "categories ajout admin" on public.categories for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "categories modif admin" on public.categories for update to authenticated using ((select public.has_role((select auth.uid()),'admin'))) with check ((select public.has_role((select auth.uid()),'admin')));
create policy "categories suppr admin" on public.categories for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));

create policy "vendeurs publics" on public.sellers for select to anon using (status = 'active');
create policy "vendeurs lisibles" on public.sellers for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "vendeur modifie son profil" on public.sellers for update to authenticated using (user_id = (select auth.uid()) and status = 'active') with check (user_id = (select auth.uid()) and status = 'active');

create policy "demandes lisibles" on public.seller_applications for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "demande a son nom" on public.seller_applications for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending' and not exists (select 1 from public.sellers s where s.user_id = (select auth.uid())));

create policy "produits approuves publics" on public.products for select to anon using (status = 'approved');
create policy "produits lisibles" on public.products for select to authenticated using (status = 'approved' or seller_id = (select public.my_seller_id()) or (select public.has_role((select auth.uid()),'admin')));
create policy "produits ajout" on public.products for insert to authenticated with check (
  (select public.has_role((select auth.uid()),'admin'))
  or (seller_id = (select public.my_seller_id()) and status in ('draft','pending') and not is_demo and not is_featured));
create policy "produits modif" on public.products for update to authenticated using (
  (select public.has_role((select auth.uid()),'admin'))
  or (seller_id = (select public.my_seller_id()) and status in ('draft','pending','rejected')))
with check (
  (select public.has_role((select auth.uid()),'admin'))
  or (seller_id = (select public.my_seller_id()) and status in ('draft','pending') and not is_demo and not is_featured));
create policy "produits suppr" on public.products for delete to authenticated using (
  (select public.has_role((select auth.uid()),'admin'))
  or (seller_id = (select public.my_seller_id()) and status in ('draft','rejected')));

create policy "fichiers lisibles" on public.product_files for select to authenticated using (
  (select public.has_role((select auth.uid()),'admin')) or exists (select 1 from public.products p where p.id = product_id and p.seller_id = (select public.my_seller_id())));
create policy "fichiers ajout" on public.product_files for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')) or public.can_edit_product_files(product_id::text));
create policy "fichiers suppr" on public.product_files for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')) or public.can_edit_product_files(product_id::text));

create policy "coupons lecture admin" on public.coupons for select to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "coupons ajout admin" on public.coupons for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "coupons modif admin" on public.coupons for update to authenticated using ((select public.has_role((select auth.uid()),'admin'))) with check ((select public.has_role((select auth.uid()),'admin')));
create policy "coupons suppr admin" on public.coupons for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));

create policy "commandes lisibles" on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "lignes lisibles" on public.order_items for select to authenticated using ((select public.has_role((select auth.uid()),'admin')) or order_id in (select id from public.orders where user_id = (select auth.uid())));
create policy "droits lisibles" on public.download_entitlements for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "journal telechargements lisible" on public.download_logs for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "paiements lecture admin" on public.payment_events for select to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "audit lecture admin" on public.audit_logs for select to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "emails lecture admin" on public.email_outbox for select to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "consentement panier" on public.cart_recovery_consents for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "messages lecture admin" on public.contact_messages for select to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "messages modif admin" on public.contact_messages for update to authenticated using ((select public.has_role((select auth.uid()),'admin'))) with check ((select public.has_role((select auth.uid()),'admin')));
create policy "guides publics" on public.guides for select to anon using (is_published);
create policy "guides lisibles" on public.guides for select to authenticated using (is_published or (select public.has_role((select auth.uid()),'admin')));
create policy "guides ajout admin" on public.guides for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "guides modif admin" on public.guides for update to authenticated using ((select public.has_role((select auth.uid()),'admin'))) with check ((select public.has_role((select auth.uid()),'admin')));
create policy "guides suppr admin" on public.guides for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "parametres publics" on public.platform_settings for select to anon using (is_public);
create policy "parametres lisibles" on public.platform_settings for select to authenticated using (is_public or (select public.has_role((select auth.uid()),'admin')));
-- payment_mode et seller_sales_enabled ne se changent pas depuis l'interface
create policy "parametres modif admin" on public.platform_settings for update to authenticated
  using ((select public.has_role((select auth.uid()),'admin')) and key not in ('payment_mode','seller_sales_enabled'))
  with check ((select public.has_role((select auth.uid()),'admin')) and key not in ('payment_mode','seller_sales_enabled'));

-- STOCKAGE PRIVE
create policy "fichiers produits: depot" on storage.objects for insert to authenticated with check (bucket_id = 'product-files' and ((select public.has_role((select auth.uid()),'admin')) or public.can_edit_product_files((storage.foldername(name))[1])));
create policy "fichiers produits: lecture admin et vendeur" on storage.objects for select to authenticated using (bucket_id = 'product-files' and ((select public.has_role((select auth.uid()),'admin')) or public.can_edit_product_files((storage.foldername(name))[1])));
create policy "fichiers produits: suppression" on storage.objects for delete to authenticated using (bucket_id = 'product-files' and ((select public.has_role((select auth.uid()),'admin')) or public.can_edit_product_files((storage.foldername(name))[1])));

-- TRIGGERS
create function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
create trigger t_profiles before update on public.profiles for each row execute function public.touch_updated_at();
create trigger t_sellers before update on public.sellers for each row execute function public.touch_updated_at();
create trigger t_products before update on public.products for each row execute function public.touch_updated_at();
create trigger t_guides before update on public.guides for each row execute function public.touch_updated_at();
create trigger t_settings before update on public.platform_settings for each row execute function public.touch_updated_at();

create function public.set_published_at() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'approved' then new.published_at := coalesce(new.published_at, now()); new.review_note := ''; end if;
  return new;
end $$;
create trigger t_products_pub before insert or update on public.products for each row execute function public.set_published_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name) values (new.id, coalesce(new.email,''),
    left(coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 80));
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.audit_change() returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
        n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
        r jsonb := case when tg_op = 'DELETE' then o else n end; d jsonb := '{}';
begin
  if tg_op = 'UPDATE' then
    d := jsonb_build_object('champs', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(n) k where n->k is distinct from o->k and k <> 'updated_at'));
  end if;
  if r ? 'status' then d := d || jsonb_build_object('statut', r->>'status'); end if;
  if r ? 'role' then d := d || jsonb_build_object('role', r->>'role', 'utilisateur', r->>'user_id'); end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(r->>'id', r->>'key'), d);
  return null;
end $$;
create trigger a_products after insert or update or delete on public.products for each row execute function public.audit_change();
create trigger a_categories after insert or update or delete on public.categories for each row execute function public.audit_change();
create trigger a_coupons after insert or update or delete on public.coupons for each row execute function public.audit_change();
create trigger a_roles after insert or delete on public.user_roles for each row execute function public.audit_change();
create trigger a_sellers after insert or update on public.sellers for each row execute function public.audit_change();
create trigger a_apps after insert or update on public.seller_applications for each row execute function public.audit_change();
create trigger a_orders after insert or update on public.orders for each row execute function public.audit_change();
create trigger a_files after insert or delete on public.product_files for each row execute function public.audit_change();
create trigger a_settings after update on public.platform_settings for each row execute function public.audit_change();

-- COMMANDES
create function public.quote_order(_product_ids uuid[], _coupon_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_mode text; v_sellers boolean; v_ids uuid[]; v_n int; v_sub int; v_disc int := 0; c public.coupons; p record;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  select array_agg(distinct x) into v_ids from unnest(_product_ids) x;
  if v_ids is null then raise exception 'Votre panier est vide.'; end if;
  if cardinality(v_ids) > 50 then raise exception 'Le panier est limité à 50 produits.'; end if;
  select value into v_mode from public.platform_settings where key = 'payment_mode';
  select value = 'true' into v_sellers from public.platform_settings where key = 'seller_sales_enabled';
  select count(*), coalesce(sum(price_cents),0) into v_n, v_sub from public.products where id = any(v_ids) and status = 'approved';
  if v_n <> cardinality(v_ids) then raise exception 'Un produit de votre panier n''est plus disponible.'; end if;
  for p in select * from public.products where id = any(v_ids) loop
    if p.seller_id is not null and not coalesce(v_sellers,false) then
      raise exception '« % » n''est pas encore ouvert à la vente.', p.title; end if;
    if v_mode = 'live' and (p.is_demo or not exists (select 1 from public.product_files f where f.product_id = p.id and f.is_active)) then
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

create function public.create_order(_product_ids uuid[], _coupon_code text, _country text, _client_token uuid,
  _accept_terms boolean, _immediate_supply boolean, _waiver_ack boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q jsonb; v_id uuid; v_num bigint; v_uid uuid := auth.uid(); v_email text; v_mode text; v_status public.order_status;
begin
  if v_uid is null then raise exception 'Connexion requise.'; end if;
  if _accept_terms is not true then raise exception 'Vous devez accepter les conditions générales de vente.'; end if;
  if _immediate_supply is not true or _waiver_ack is not true then
    raise exception 'Votre accord exprès est requis pour la fourniture immédiate du contenu numérique.'; end if;
  if _country is null or _country not in ('BE','FR','LU','CH') then raise exception 'Pays non desservi.'; end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
  select id, order_number into v_id, v_num from public.orders where user_id = v_uid and client_token = _client_token;
  if found then return jsonb_build_object('id', v_id, 'order_number', v_num, 'created', false); end if;
  q := public.quote_order(_product_ids, _coupon_code);
  select email into v_email from auth.users where id = v_uid;
  select value into v_mode from public.platform_settings where key = 'payment_mode';
  insert into public.orders(user_id, email, is_test, subtotal_cents, discount_cents, total_cents, coupon_id, billing_country,
      terms_accepted_at, immediate_supply_consent_at, withdrawal_waiver_ack_at, client_token)
  values (v_uid, coalesce(v_email,''), coalesce(v_mode,'disabled') <> 'live', (q->>'subtotal_cents')::int, (q->>'discount_cents')::int, (q->>'total_cents')::int,
      (q->>'coupon_id')::uuid, _country, now(), now(), now(), _client_token)
  returning id, order_number into v_id, v_num;
  insert into public.order_items(order_id, product_id, seller_id, title, format, unit_price_cents)
  select v_id, p.id, p.seller_id, p.title, p.format, p.price_cents from public.products p where p.id = any(_product_ids);
  return jsonb_build_object('id', v_id, 'order_number', v_num, 'created', true);
end $$;

-- Point d'entrée unique et idempotent des événements de paiement déjà vérifiés côté serveur
create function public.apply_payment_event(_provider text, _event_id text, _event_type text, _outcome text, _order_id uuid,
  _amount_cents integer, _currency text, _payment_ref text) returns text
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_evt uuid; r text;
begin
  if _outcome not in ('paid','failed','refunded') then raise exception 'Résultat de paiement inconnu : %', _outcome; end if;
  insert into public.payment_events(provider, provider_event_id, event_type, amount_cents)
  values (_provider, _event_id, _event_type, _amount_cents) on conflict do nothing returning id into v_evt;
  if v_evt is null then return 'duplicate'; end if;
  select * into o from public.orders where id = _order_id for update;
  if not found then r := 'order_not_found';
  elsif _outcome = 'paid' then
    if o.status not in ('pending','failed') then r := 'ignored';
    elsif _amount_cents is distinct from o.total_cents or upper(coalesce(_currency,'')) <> o.currency then r := 'amount_mismatch';
    else
      update public.orders set status = 'paid', paid_at = now(), provider = _provider, provider_payment_id = _payment_ref where id = o.id;
      insert into public.download_entitlements(user_id, order_item_id, product_id)
        select o.user_id, i.id, i.product_id from public.order_items i where i.order_id = o.id and o.user_id is not null on conflict do nothing;
      update public.coupons set redemption_count = redemption_count + 1 where id = o.coupon_id;
      insert into public.email_outbox(kind, recipient, order_id) values ('order_confirmation', o.email, o.id) on conflict do nothing;
      r := 'applied';
    end if;
  elsif _outcome = 'failed' then
    if o.status = 'pending' then update public.orders set status = 'failed' where id = o.id; r := 'applied'; else r := 'ignored'; end if;
  else
    if o.status = 'refunded' then r := 'ignored';
    elsif _amount_cents < o.total_cents then r := 'partial_refund';
    else
      update public.orders set status = 'refunded', refunded_at = now() where id = o.id;
      update public.download_entitlements e set revoked_at = now() from public.order_items i where i.id = e.order_item_id and i.order_id = o.id and e.revoked_at is null;
      r := 'applied';
    end if;
  end if;
  update public.payment_events set result = r, order_id = o.id where id = v_evt;
  return r;
end $$;

create function public.consume_download(_user_id uuid, _entitlement_id uuid, _file_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare e public.download_entitlements; v_status public.order_status; r text;
begin
  select * into e from public.download_entitlements where id = _entitlement_id and user_id = _user_id for update;
  if not found then return 'not_found'; end if;
  select o.status into v_status from public.order_items i join public.orders o on o.id = i.order_id where i.id = e.order_item_id;
  if v_status is distinct from 'paid' then r := 'not_paid';
  elsif e.revoked_at is not null then r := 'revoked';
  elsif e.expires_at is not null and e.expires_at <= now() then r := 'expired';
  elsif not exists (select 1 from public.product_files f where f.id = _file_id and f.product_id = e.product_id and f.is_active) then r := 'no_file';
  elsif e.download_count >= e.max_downloads then r := 'limit_reached';
  else update public.download_entitlements set download_count = download_count + 1 where id = e.id; r := 'ok'; end if;
  insert into public.download_logs(entitlement_id, user_id, file_id, outcome)
  values (e.id, _user_id, (select id from public.product_files where id = _file_id), r);
  return r;
end $$;

-- ADMINISTRATION
create function public.assert_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Accès réservé à l''administration.'; end if; end $$;

create function public.review_seller_application(_application_id uuid, _approve boolean, _note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare a public.seller_applications;
begin
  perform public.assert_admin();
  select * into a from public.seller_applications where id = _application_id for update;
  if not found or a.status <> 'pending' then raise exception 'Cette demande a déjà été traitée.'; end if;
  update public.seller_applications set status = case when _approve then 'approved' else 'rejected' end::public.application_status,
    admin_note = left(coalesce(_note,''),1000), reviewed_by = auth.uid(), reviewed_at = now() where id = a.id;
  if _approve then
    insert into public.sellers(user_id, display_name, country) values (a.user_id, a.shop_name, a.country) on conflict (user_id) do nothing;
    insert into public.user_roles(user_id, role) values (a.user_id, 'seller') on conflict do nothing;
  end if;
end $$;

create function public.review_product(_product_id uuid, _approve boolean, _note text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  if not _approve and coalesce(trim(_note),'') = '' then raise exception 'Indiquez au vendeur la raison du refus.'; end if;
  update public.products set status = case when _approve then 'approved' else 'rejected' end::public.product_status,
    review_note = left(coalesce(_note,''),1000) where id = _product_id and status = 'pending';
  if not found then raise exception 'Ce produit n''est plus en attente.'; end if;
end $$;

create function public.set_seller_status(_seller_id uuid, _status public.seller_status) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.sellers set status = _status where id = _seller_id;
  if _status = 'suspended' then update public.products set status = 'archived' where seller_id = _seller_id and status = 'approved'; end if;
end $$;

create function public.set_admin_role(_user_id uuid, _grant boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  perform pg_advisory_xact_lock(hashtext('admin-role'));
  if _grant then insert into public.user_roles(user_id, role) values (_user_id,'admin') on conflict do nothing;
  else
    if (select count(*) from public.user_roles where role = 'admin') <= 1 then raise exception 'Impossible de retirer le dernier administrateur.'; end if;
    delete from public.user_roles where user_id = _user_id and role = 'admin';
  end if;
end $$;

create function public.close_pending_order(_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.orders set status = 'failed' where id = _order_id and status = 'pending';
  if not found then raise exception 'Seule une commande en attente peut être clôturée.'; end if;
end $$;

create function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'revenue_cents', (select coalesce(sum(total_cents),0) from public.orders where status='paid' and not is_test),
    'paid_orders', (select count(*) from public.orders where status='paid' and not is_test),
    'test_orders', (select count(*) from public.orders where is_test),
    'pending_orders', (select count(*) from public.orders where status='pending'),
    'approved_products', (select count(*) from public.products where status='approved'),
    'demo_products', (select count(*) from public.products where status='approved' and is_demo),
    'pending_products', (select count(*) from public.products where status='pending'),
    'pending_applications', (select count(*) from public.seller_applications where status='pending'),
    'users', (select count(*) from public.profiles),
    'sellers', (select count(*) from public.sellers where status='active'),
    'open_messages', (select count(*) from public.contact_messages where not is_handled),
    'payment_issues', (select count(*) from public.payment_events where result in ('order_not_found','amount_mismatch','partial_refund')));
end $$;

create function public.seller_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s uuid := public.my_seller_id();
begin
  if s is null then raise exception 'Espace vendeur non actif.'; end if;
  return jsonb_build_object(
    'draft', (select count(*) from public.products where seller_id=s and status='draft'),
    'pending', (select count(*) from public.products where seller_id=s and status='pending'),
    'approved', (select count(*) from public.products where seller_id=s and status='approved'),
    'rejected', (select count(*) from public.products where seller_id=s and status='rejected'),
    'sales', (select count(*) from public.order_items i join public.orders o on o.id=i.order_id where i.seller_id=s and o.status='paid' and not o.is_test));
end $$;

revoke execute on all functions in schema public from public, anon;
revoke execute on function public.apply_payment_event(text,text,text,text,uuid,integer,text,text), public.consume_download(uuid,uuid,uuid),
  public.handle_new_user(), public.audit_change(), public.touch_updated_at(), public.set_published_at() from authenticated;
grant execute on function public.apply_payment_event(text,text,text,text,uuid,integer,text,text), public.consume_download(uuid,uuid,uuid) to service_role;
grant execute on function public.has_role(uuid, public.app_role), public.my_seller_id(), public.can_edit_product_files(text), public.assert_admin(),
  public.quote_order(uuid[],text), public.create_order(uuid[],text,text,uuid,boolean,boolean,boolean),
  public.review_seller_application(uuid,boolean,text), public.review_product(uuid,boolean,text), public.set_seller_status(uuid,public.seller_status),
  public.set_admin_role(uuid,boolean), public.close_pending_order(uuid), public.admin_stats(), public.seller_stats() to authenticated, service_role;

-- DONNEES DE DEPART
insert into public.platform_settings(key, value, is_public) values
 ('payment_mode','disabled',true), ('seller_sales_enabled','false',true),
 ('company_name','',true), ('company_legal_form','',true), ('company_address','',true), ('company_number','',true), ('vat_number','',true),
 ('contact_email','',true), ('publication_director','',true), ('mediator','',true);

insert into public.categories(id, slug, name, description, sort_order) values
 ('c0000000-0000-4000-8000-000000000001','ebooks-guides','Ebooks et guides','Des lectures pratiques à consulter sur ordinateur, tablette ou liseuse.',1),
 ('c0000000-0000-4000-8000-000000000002','prompts-ia','Prompts IA','Des instructions prêtes à adapter pour vos assistants IA.',2),
 ('c0000000-0000-4000-8000-000000000003','templates','Templates','Des modèles de documents, de présentations et d''espaces de travail.',3),
 ('c0000000-0000-4000-8000-000000000004','formations','Formations','Des parcours à suivre à votre rythme.',4),
 ('c0000000-0000-4000-8000-000000000005','fichiers-excel','Fichiers Excel','Des tableurs structurés pour calculer, suivre et planifier.',5),
 ('c0000000-0000-4000-8000-000000000006','ressources-marketing','Ressources marketing','Des supports pour préparer vos contenus et vos campagnes.',6);

insert into public.products(category_id, slug, title, short_description, description, highlights, price_cents, format, is_demo, is_featured, status) values
 ('c0000000-0000-4000-8000-000000000001','demo-guide-lancer-activite-independante','Guide : préparer son activité indépendante','Exemple d''ebook qui structure les questions à se poser avant de se lancer.','Cette fiche montre comment présenter un ebook sur DigitalMarket. Le contenu définitif pourrait couvrir la définition de l''offre, le budget de départ et la préparation des démarches.','{"Structure en chapitres courts","Questions de préparation","Page de synthèse à imprimer"}',1900,'PDF',true,true,'approved'),
 ('c0000000-0000-4000-8000-000000000001','demo-guide-organisation-numerique','Guide : organiser ses fichiers et ses outils','Exemple de guide pratique pour remettre de l''ordre dans son espace numérique.','Cette fiche illustre un guide court et pratique. Le contenu définitif pourrait proposer une méthode de classement, des règles de nommage et une routine d''entretien.','{"Méthode de classement","Règles de nommage","Routine mensuelle"}',1200,'EPUB',true,false,'approved'),
 ('c0000000-0000-4000-8000-000000000002','demo-prompts-redaction-professionnelle','Prompts : rédaction professionnelle','Exemple de recueil d''instructions pour e-mails, comptes rendus et propositions.','Cette fiche montre comment présenter un recueil de prompts. Le contenu définitif pourrait regrouper des instructions commentées, classées par situation, avec des champs à personnaliser.','{"Classement par situation","Champs à personnaliser","Conseils de relecture"}',1500,'TXT',true,true,'approved'),
 ('c0000000-0000-4000-8000-000000000002','demo-prompts-etude-de-marche','Prompts : étude de marché','Exemple de séquence d''instructions pour cadrer une recherche de marché.','Cette fiche illustre une séquence de prompts à suivre dans l''ordre. Le contenu définitif pourrait guider la formulation d''hypothèses, de questions d''entretien et d''une synthèse à vérifier.','{"Séquence étape par étape","Grille d''hypothèses","Rappels de vérification des sources"}',1700,'MD',true,false,'approved'),
 ('c0000000-0000-4000-8000-000000000003','demo-template-proposition-commerciale','Template : proposition commerciale','Exemple de modèle de document pour présenter une offre à un client.','Cette fiche montre comment présenter un modèle de document. Le contenu définitif pourrait inclure une page de garde, le contexte, le périmètre, le calendrier et le prix.','{"Sections modifiables","Mise en page sobre","Version courte et version longue"}',2400,'DOCX',true,true,'approved'),
 ('c0000000-0000-4000-8000-000000000003','demo-template-presentation-projet','Template : présentation de projet','Exemple de modèle de diapositives pour expliquer un projet clairement.','Cette fiche illustre un modèle de présentation. Le contenu définitif pourrait proposer des diapositives pour le problème, la solution, le planning et les prochaines étapes.','{"Diapositives modifiables","Schémas simples","Format 16:9"}',2200,'PPTX',true,false,'approved'),
 ('c0000000-0000-4000-8000-000000000004','demo-formation-bases-tableur','Formation : les bases du tableur','Exemple de parcours vidéo pour débuter avec les formules et les tableaux.','Cette fiche montre comment présenter une formation. Le contenu définitif pourrait réunir des leçons courtes, des exercices et leurs corrigés.','{"Leçons courtes","Exercices à refaire","Corrigés"}',4900,'MP4',true,true,'approved'),
 ('c0000000-0000-4000-8000-000000000005','demo-excel-budget-tresorerie','Excel : budget et trésorerie','Exemple de tableur pour suivre les entrées, les sorties et le solde prévu.','Cette fiche illustre un fichier Excel. Le contenu définitif pourrait comporter une saisie mensuelle, un récapitulatif annuel et un graphique de trésorerie.','{"Saisie mensuelle","Récapitulatif annuel","Graphique de solde"}',1900,'XLSX',true,true,'approved'),
 ('c0000000-0000-4000-8000-000000000005','demo-excel-suivi-projets','Excel : suivi de projets','Exemple de tableur pour planifier les tâches, les échéances et les responsables.','Cette fiche illustre un outil de suivi simple. Le contenu définitif pourrait proposer une liste de tâches, un calendrier et une vue par responsable.','{"Liste de tâches","Vue calendrier","Filtres par responsable"}',1600,'XLSX',true,false,'approved'),
 ('c0000000-0000-4000-8000-000000000006','demo-calendrier-editorial-marketing','Kit : calendrier éditorial','Exemple de ressources pour préparer un mois de publications.','Cette fiche montre comment présenter un kit marketing. Le contenu définitif pourrait réunir un calendrier, une grille d''idées et une liste de contrôle avant publication.','{"Calendrier mensuel","Grille d''idées","Liste de contrôle"}',2100,'ZIP',true,true,'approved');
