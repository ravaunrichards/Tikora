-- Native Supabase version: 20270102060000
-- Performance-only RLS optimization: evaluate auth.uid() once per statement.
-- Policy roles, commands, predicates and ownership semantics are preserved.
-- The live-battle policy belongs to the canonical TIKORA schema and is applied
-- directly. Marketplace policies belong to the Marketplace submodule; the root
-- clean-install migration set intentionally carries those original migrations
-- as history-only markers. In production the Marketplace tables already exist,
-- so apply their policy optimizations conditionally without making a clean root
-- bootstrap depend on Marketplace-owned tables.

ALTER POLICY "battle invitations visible to participants" ON public."live_battle_invitations" USING ((((select auth.uid()) = inviter_id) OR ((select auth.uid()) = invitee_id)));

DO 'BEGIN
  IF to_regclass(''public.marketplace_buyer_addresses'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_addresses_owner" ON public."marketplace_buyer_addresses" USING (((buyer_user_id = (select auth.uid())) OR marketplace_is_admin())) WITH CHECK (((buyer_user_id = (select auth.uid())) OR marketplace_is_admin()));'';
  END IF;
  IF to_regclass(''public.marketplace_cart_items'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_cart_items_owner_all" ON public."marketplace_cart_items" USING ((EXISTS ( SELECT 1
   FROM marketplace_carts c
  WHERE ((c.id = marketplace_cart_items.cart_id) AND (c.buyer_user_id = (select auth.uid())))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM marketplace_carts c
  WHERE ((c.id = marketplace_cart_items.cart_id) AND (c.buyer_user_id = (select auth.uid()))))) AND (EXISTS ( SELECT 1
   FROM (marketplace_listings l
     JOIN marketplace_stores s ON ((s.id = l.store_id)))
  WHERE ((l.id = marketplace_cart_items.listing_id) AND (l.status = ''''active''''::marketplace_listing_status) AND (s.status = ''''active''''::text))))));'';
  END IF;
  IF to_regclass(''public.marketplace_carts'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_cart_owner_all" ON public."marketplace_carts" USING ((buyer_user_id = (select auth.uid()))) WITH CHECK ((buyer_user_id = (select auth.uid())));'';
  END IF;
  IF to_regclass(''public.marketplace_disputes'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_disputes_insert" ON public."marketplace_disputes" WITH CHECK (((opened_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_disputes.order_id) AND (o.buyer_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_disputes'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_disputes_read" ON public."marketplace_disputes" USING ((marketplace_is_admin() OR (opened_by = (select auth.uid())) OR (EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_disputes.order_id) AND (o.buyer_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_listings'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_listing_owner_delete" ON public."marketplace_listings" USING ((EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid()))))));'';
  END IF;
  IF to_regclass(''public.marketplace_listings'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_listing_owner_insert" ON public."marketplace_listings" WITH CHECK (((status = ''''draft''''::marketplace_listing_status) AND (EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_listings'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_listing_owner_read" ON public."marketplace_listings" USING ((EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid()))))));'';
  END IF;
  IF to_regclass(''public.marketplace_listings'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_listing_owner_update" ON public."marketplace_listings" USING ((EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid())))))) WITH CHECK (((status = ANY (ARRAY[''''draft''''::marketplace_listing_status, ''''paused''''::marketplace_listing_status])) AND (EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_order_events'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_order_events_access" ON public."marketplace_order_events" USING ((marketplace_is_admin() OR (EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_order_events.order_id) AND (o.buyer_user_id = (select auth.uid()))))) OR (EXISTS ( SELECT 1
   FROM (marketplace_vendor_orders vo
     JOIN marketplace_stores s ON ((s.id = vo.store_id)))
  WHERE ((vo.id = marketplace_order_events.vendor_order_id) AND (s.owner_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_order_items'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_order_items_buyer_read" ON public."marketplace_order_items" USING ((EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_order_items.order_id) AND (o.buyer_user_id = (select auth.uid()))))));'';
  END IF;
  IF to_regclass(''public.marketplace_orders'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_orders_buyer_read" ON public."marketplace_orders" USING ((buyer_user_id = (select auth.uid())));'';
  END IF;
  IF to_regclass(''public.marketplace_payout_records'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_payout_read" ON public."marketplace_payout_records" USING ((marketplace_is_admin() OR (EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_payout_records.store_id) AND (s.owner_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_profiles'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_profiles_self" ON public."marketplace_profiles" USING (((user_id = (select auth.uid())) OR marketplace_is_admin())) WITH CHECK ((((user_id = (select auth.uid())) AND (active_mode = ANY (ARRAY[''''buyer''''::text, ''''seller''''::text]))) OR marketplace_is_admin()));'';
  END IF;
  IF to_regclass(''public.marketplace_refund_requests'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_refunds_read" ON public."marketplace_refund_requests" USING ((marketplace_is_admin() OR (buyer_user_id = (select auth.uid()))));'';
  END IF;
  IF to_regclass(''public.marketplace_return_requests'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_returns_buyer_insert" ON public."marketplace_return_requests" WITH CHECK (((buyer_user_id = (select auth.uid())) AND (status = ''''requested''''::text) AND (EXISTS ( SELECT 1
   FROM (marketplace_orders o
     JOIN marketplace_order_items oi ON ((oi.order_id = o.id)))
  WHERE ((o.id = marketplace_return_requests.order_id) AND (oi.id = marketplace_return_requests.order_item_id) AND (o.buyer_user_id = (select auth.uid())) AND (o.status = ANY (ARRAY[''''paid''''::marketplace_order_status, ''''processing''''::marketplace_order_status, ''''fulfilled''''::marketplace_order_status])))))));'';
  END IF;
  IF to_regclass(''public.marketplace_return_requests'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_returns_read" ON public."marketplace_return_requests" USING ((marketplace_is_admin() OR (buyer_user_id = (select auth.uid())) OR (EXISTS ( SELECT 1
   FROM (marketplace_order_items oi
     JOIN marketplace_stores s ON ((s.id = oi.store_id)))
  WHERE ((oi.id = marketplace_return_requests.order_item_id) AND (s.owner_user_id = (select auth.uid())))))));'';
  END IF;
  IF to_regclass(''public.marketplace_reviews'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_reviews_insert" ON public."marketplace_reviews" WITH CHECK (((buyer_user_id = (select auth.uid())) AND (status = ''''pending''''::text) AND (EXISTS ( SELECT 1
   FROM (marketplace_order_items oi
     JOIN marketplace_orders o ON ((o.id = oi.order_id)))
  WHERE ((oi.id = marketplace_reviews.order_item_id) AND (oi.listing_id = marketplace_reviews.listing_id) AND (o.buyer_user_id = (select auth.uid())) AND (o.status = ANY (ARRAY[''''paid''''::marketplace_order_status, ''''processing''''::marketplace_order_status, ''''fulfilled''''::marketplace_order_status])))))));'';
  END IF;
  IF to_regclass(''public.marketplace_reviews'') IS NOT NULL THEN
    EXECUTE ''ALTER POLICY "marketplace_reviews_read" ON public."marketplace_reviews" USING (((status = ''''published''''::text) OR (buyer_user_id = (select auth.uid())) OR marketplace_is_admin()));'';
  END IF;
END';

-- End of RLS policy initialization optimization.
