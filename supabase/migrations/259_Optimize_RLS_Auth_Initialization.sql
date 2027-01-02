-- Native Supabase version: 20270102060000
-- Performance-only RLS optimization: evaluate auth.uid() once per statement.
-- Policy roles, commands, predicates and ownership semantics are preserved.
-- The expressions are sourced from the live production pg_policies catalog and
-- only bare auth.uid() calls are wrapped in scalar SELECTs, per Supabase guidance.
-- Nineteen canonical policies are altered directly; the legacy production-only
-- buyer-address policy is guarded so clean installs do not depend on that table.

ALTER POLICY "battle invitations visible to participants" ON public."live_battle_invitations" USING ((((select auth.uid()) = inviter_id) OR ((select auth.uid()) = invitee_id)));

-- This legacy table exists in production but is absent from the canonical fresh-install
-- migration chain and has no current source-code consumer. Preserve it if present.
DO $
BEGIN
  IF to_regclass('public.marketplace_buyer_addresses') IS NOT NULL THEN
    EXECUTE $policy$
      ALTER POLICY "marketplace_addresses_owner"
      ON public."marketplace_buyer_addresses"
      USING (((buyer_user_id = (select auth.uid())) OR marketplace_is_admin()))
      WITH CHECK (((buyer_user_id = (select auth.uid())) OR marketplace_is_admin()));
    $policy$;
  END IF;
END
$;

ALTER POLICY "marketplace_cart_items_owner_all" ON public."marketplace_cart_items" USING ((EXISTS ( SELECT 1
   FROM marketplace_carts c
  WHERE ((c.id = marketplace_cart_items.cart_id) AND (c.buyer_user_id = (select auth.uid())))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM marketplace_carts c
  WHERE ((c.id = marketplace_cart_items.cart_id) AND (c.buyer_user_id = (select auth.uid()))))) AND (EXISTS ( SELECT 1
   FROM (marketplace_listings l
     JOIN marketplace_stores s ON ((s.id = l.store_id)))
  WHERE ((l.id = marketplace_cart_items.listing_id) AND (l.status = 'active'::marketplace_listing_status) AND (s.status = 'active'::text))))));

ALTER POLICY "marketplace_cart_owner_all" ON public."marketplace_carts" USING ((buyer_user_id = (select auth.uid()))) WITH CHECK ((buyer_user_id = (select auth.uid())));

ALTER POLICY "marketplace_disputes_insert" ON public."marketplace_disputes" WITH CHECK (((opened_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_disputes.order_id) AND (o.buyer_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_disputes_read" ON public."marketplace_disputes" USING ((marketplace_is_admin() OR (opened_by = (select auth.uid())) OR (EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_disputes.order_id) AND (o.buyer_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_listing_owner_delete" ON public."marketplace_listings" USING ((EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid()))))));

ALTER POLICY "marketplace_listing_owner_insert" ON public."marketplace_listings" WITH CHECK (((status = 'draft'::marketplace_listing_status) AND (EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_listing_owner_read" ON public."marketplace_listings" USING ((EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid()))))));

ALTER POLICY "marketplace_listing_owner_update" ON public."marketplace_listings" USING ((EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid())))))) WITH CHECK (((status = ANY (ARRAY['draft'::marketplace_listing_status, 'paused'::marketplace_listing_status])) AND (EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_listings.store_id) AND (s.owner_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_order_events_access" ON public."marketplace_order_events" USING ((marketplace_is_admin() OR (EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_order_events.order_id) AND (o.buyer_user_id = (select auth.uid()))))) OR (EXISTS ( SELECT 1
   FROM (marketplace_vendor_orders vo
     JOIN marketplace_stores s ON ((s.id = vo.store_id)))
  WHERE ((vo.id = marketplace_order_events.vendor_order_id) AND (s.owner_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_order_items_buyer_read" ON public."marketplace_order_items" USING ((EXISTS ( SELECT 1
   FROM marketplace_orders o
  WHERE ((o.id = marketplace_order_items.order_id) AND (o.buyer_user_id = (select auth.uid()))))));

ALTER POLICY "marketplace_orders_buyer_read" ON public."marketplace_orders" USING ((buyer_user_id = (select auth.uid())));

ALTER POLICY "marketplace_payout_read" ON public."marketplace_payout_records" USING ((marketplace_is_admin() OR (EXISTS ( SELECT 1
   FROM marketplace_stores s
  WHERE ((s.id = marketplace_payout_records.store_id) AND (s.owner_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_profiles_self" ON public."marketplace_profiles" USING (((user_id = (select auth.uid())) OR marketplace_is_admin())) WITH CHECK ((((user_id = (select auth.uid())) AND (active_mode = ANY (ARRAY['buyer'::text, 'seller'::text]))) OR marketplace_is_admin()));

ALTER POLICY "marketplace_refunds_read" ON public."marketplace_refund_requests" USING ((marketplace_is_admin() OR (buyer_user_id = (select auth.uid()))));

ALTER POLICY "marketplace_returns_buyer_insert" ON public."marketplace_return_requests" WITH CHECK (((buyer_user_id = (select auth.uid())) AND (status = 'requested'::text) AND (EXISTS ( SELECT 1
   FROM (marketplace_orders o
     JOIN marketplace_order_items oi ON ((oi.order_id = o.id)))
  WHERE ((o.id = marketplace_return_requests.order_id) AND (oi.id = marketplace_return_requests.order_item_id) AND (o.buyer_user_id = (select auth.uid())) AND (o.status = ANY (ARRAY['paid'::marketplace_order_status, 'processing'::marketplace_order_status, 'fulfilled'::marketplace_order_status])))))));

ALTER POLICY "marketplace_returns_read" ON public."marketplace_return_requests" USING ((marketplace_is_admin() OR (buyer_user_id = (select auth.uid())) OR (EXISTS ( SELECT 1
   FROM (marketplace_order_items oi
     JOIN marketplace_stores s ON ((s.id = oi.store_id)))
  WHERE ((oi.id = marketplace_return_requests.order_item_id) AND (s.owner_user_id = (select auth.uid())))))));

ALTER POLICY "marketplace_reviews_insert" ON public."marketplace_reviews" WITH CHECK (((buyer_user_id = (select auth.uid())) AND (status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM (marketplace_order_items oi
     JOIN marketplace_orders o ON ((o.id = oi.order_id)))
  WHERE ((oi.id = marketplace_reviews.order_item_id) AND (oi.listing_id = marketplace_reviews.listing_id) AND (o.buyer_user_id = (select auth.uid())) AND (o.status = ANY (ARRAY['paid'::marketplace_order_status, 'processing'::marketplace_order_status, 'fulfilled'::marketplace_order_status])))))));

ALTER POLICY "marketplace_reviews_read" ON public."marketplace_reviews" USING (((status = 'published'::text) OR (buyer_user_id = (select auth.uid())) OR marketplace_is_admin()));

-- End of policy optimization. No data rows or grants are changed.
