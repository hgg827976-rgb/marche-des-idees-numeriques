ALTER TABLE public.products
  ADD COLUMN ebook jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN cover_path text,
  ADD COLUMN preview_path text,
  ADD CONSTRAINT products_ebook_check CHECK (jsonb_typeof(ebook) = 'object' AND octet_length(ebook::text) <= 40000),
  ADD CONSTRAINT products_cover_scoped CHECK (cover_path LIKE id::text || '/%'),
  ADD CONSTRAINT products_preview_scoped CHECK (preview_path LIKE id::text || '/%');

CREATE FUNCTION public.check_ebook_ready() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE missing text[] := '{}';
BEGIN
  IF new.is_demo OR new.status NOT IN ('pending','approved')
     OR new.category_id <> 'c0000000-0000-4000-8000-000000000001'::uuid THEN
    RETURN new;
  END IF;
  IF coalesce(trim(new.ebook->>'authors'),'') = '' THEN missing := missing || 'auteur'::text; END IF;
  IF coalesce(trim(new.ebook->>'language'),'') = '' THEN missing := missing || 'langue'::text; END IF;
  IF coalesce(trim(new.ebook->>'toc'),'') = '' THEN missing := missing || 'sommaire'::text; END IF;
  IF new.cover_path IS NULL THEN missing := missing || 'couverture'::text; END IF;
  IF new.ebook->'rightsConfirmed' IS DISTINCT FROM 'true'::jsonb THEN missing := missing || 'confirmation des droits'::text; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.product_files f WHERE f.product_id = new.id AND f.is_active) THEN
    missing := missing || 'fichier à livrer'::text; END IF;
  IF cardinality(missing) > 0 THEN
    RAISE EXCEPTION 'Il manque à cet ebook : %. Enregistrez-le en brouillon pour le compléter.', array_to_string(missing, ', ') USING ERRCODE = 'P0001';
  END IF;
  RETURN new;
END $$;
REVOKE ALL ON FUNCTION public.check_ebook_ready() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER c_products_ebook BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.check_ebook_ready();

CREATE POLICY "medias produits: depot" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-media' AND ((SELECT public.has_role((SELECT auth.uid()),'admin')) OR public.can_edit_product_files((storage.foldername(name))[1])));
CREATE POLICY "medias produits: lecture gestion" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'product-media' AND ((SELECT public.has_role((SELECT auth.uid()),'admin')) OR public.can_edit_product_files((storage.foldername(name))[1])));
CREATE POLICY "medias produits: suppression" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-media' AND ((SELECT public.has_role((SELECT auth.uid()),'admin')) OR public.can_edit_product_files((storage.foldername(name))[1])));