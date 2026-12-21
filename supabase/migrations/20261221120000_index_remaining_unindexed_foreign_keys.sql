-- Add the missing referencing-side indexes for foreign keys identified by
-- the Supabase database advisor. These indexes improve joins and avoid scans
-- when referenced rows are updated or deleted.
CREATE INDEX IF NOT EXISTS creator_playlist_items_post_id_idx
  ON public.creator_playlist_items(post_id);
CREATE INDEX IF NOT EXISTS dm_group_conversations_created_by_idx
  ON public.dm_group_conversations(created_by);
CREATE INDEX IF NOT EXISTS dm_group_messages_sender_id_idx
  ON public.dm_group_messages(sender_id);
CREATE INDEX IF NOT EXISTS licensed_music_usage_jobs_owner_id_idx
  ON public.licensed_music_usage_jobs(owner_id);
CREATE INDEX IF NOT EXISTS live_battle_achievements_user_id_idx
  ON public.live_battle_achievements(user_id);
CREATE INDEX IF NOT EXISTS live_battle_event_log_actor_id_idx
  ON public.live_battle_event_log(actor_id);
CREATE INDEX IF NOT EXISTS live_battle_invitations_inviter_id_idx
  ON public.live_battle_invitations(inviter_id);
CREATE INDEX IF NOT EXISTS live_battle_invitations_room_id_idx
  ON public.live_battle_invitations(room_id);
CREATE INDEX IF NOT EXISTS live_battle_powerup_uses_actor_id_idx
  ON public.live_battle_powerup_uses(actor_id);
CREATE INDEX IF NOT EXISTS live_battle_powerup_uses_powerup_id_idx
  ON public.live_battle_powerup_uses(powerup_id);
CREATE INDEX IF NOT EXISTS live_battle_results_room_id_idx
  ON public.live_battle_results(room_id);
CREATE INDEX IF NOT EXISTS live_battle_score_events_recipient_id_idx
  ON public.live_battle_score_events(recipient_id);
CREATE INDEX IF NOT EXISTS live_battle_score_events_room_id_idx
  ON public.live_battle_score_events(room_id);
CREATE INDEX IF NOT EXISTS live_battle_score_events_sender_id_idx
  ON public.live_battle_score_events(sender_id);
CREATE INDEX IF NOT EXISTS media_processing_jobs_owner_id_idx
  ON public.media_processing_jobs(owner_id);
CREATE INDEX IF NOT EXISTS post_draft_media_items_owner_id_idx
  ON public.post_draft_media_items(owner_id);
CREATE INDEX IF NOT EXISTS post_media_items_owner_id_idx
  ON public.post_media_items(owner_id);
CREATE INDEX IF NOT EXISTS post_recommendation_feedback_post_id_idx
  ON public.post_recommendation_feedback(post_id);

CREATE INDEX IF NOT EXISTS gift_assets_created_by_idx
  ON public.gift_assets(created_by);
CREATE INDEX IF NOT EXISTS gift_assets_gift_id_idx
  ON public.gift_assets(gift_id);
CREATE INDEX IF NOT EXISTS wallet_financial_audit_actor_user_id_idx
  ON public.wallet_financial_audit(actor_user_id);
CREATE INDEX IF NOT EXISTS wallet_financial_audit_case_id_idx
  ON public.wallet_financial_audit(case_id);
CREATE INDEX IF NOT EXISTS wallet_financial_audit_order_id_idx
  ON public.wallet_financial_audit(order_id);
CREATE INDEX IF NOT EXISTS wallet_financial_cases_topup_order_id_idx
  ON public.wallet_financial_cases(topup_order_id);
CREATE INDEX IF NOT EXISTS wallet_financial_cases_user_id_idx
  ON public.wallet_financial_cases(user_id);
CREATE INDEX IF NOT EXISTS wallet_gift_favorites_gift_id_idx
  ON public.wallet_gift_favorites(gift_id);
CREATE INDEX IF NOT EXISTS wallet_payment_events_order_id_idx
  ON public.wallet_payment_events(order_id);
CREATE INDEX IF NOT EXISTS wallet_payment_events_user_id_idx
  ON public.wallet_payment_events(user_id);
CREATE INDEX IF NOT EXISTS wallet_reversal_events_order_id_idx
  ON public.wallet_reversal_events(order_id);
CREATE INDEX IF NOT EXISTS wallet_reversal_events_user_id_idx
  ON public.wallet_reversal_events(user_id);

DO $$
DECLARE
  missing_count integer;
BEGIN
  SELECT count(*) INTO missing_count
  FROM (VALUES
    ('creator_playlist_items','creator_playlist_items_post_id_idx'),
    ('dm_group_conversations','dm_group_conversations_created_by_idx'),
    ('dm_group_messages','dm_group_messages_sender_id_idx'),
    ('licensed_music_usage_jobs','licensed_music_usage_jobs_owner_id_idx'),
    ('live_battle_achievements','live_battle_achievements_user_id_idx'),
    ('live_battle_event_log','live_battle_event_log_actor_id_idx'),
    ('live_battle_invitations','live_battle_invitations_inviter_id_idx'),
    ('live_battle_invitations','live_battle_invitations_room_id_idx'),
    ('live_battle_powerup_uses','live_battle_powerup_uses_actor_id_idx'),
    ('live_battle_powerup_uses','live_battle_powerup_uses_powerup_id_idx'),
    ('live_battle_results','live_battle_results_room_id_idx'),
    ('live_battle_score_events','live_battle_score_events_recipient_id_idx'),
    ('live_battle_score_events','live_battle_score_events_room_id_idx'),
    ('live_battle_score_events','live_battle_score_events_sender_id_idx'),
    ('media_processing_jobs','media_processing_jobs_owner_id_idx'),
    ('post_draft_media_items','post_draft_media_items_owner_id_idx'),
    ('post_media_items','post_media_items_owner_id_idx'),
    ('post_recommendation_feedback','post_recommendation_feedback_post_id_idx'),
    ('gift_assets','gift_assets_created_by_idx'),
    ('gift_assets','gift_assets_gift_id_idx'),
    ('wallet_financial_audit','wallet_financial_audit_actor_user_id_idx'),
    ('wallet_financial_audit','wallet_financial_audit_case_id_idx'),
    ('wallet_financial_audit','wallet_financial_audit_order_id_idx'),
    ('wallet_financial_cases','wallet_financial_cases_topup_order_id_idx'),
    ('wallet_financial_cases','wallet_financial_cases_user_id_idx'),
    ('wallet_gift_favorites','wallet_gift_favorites_gift_id_idx'),
    ('wallet_payment_events','wallet_payment_events_order_id_idx'),
    ('wallet_payment_events','wallet_payment_events_user_id_idx'),
    ('wallet_reversal_events','wallet_reversal_events_order_id_idx'),
    ('wallet_reversal_events','wallet_reversal_events_user_id_idx')
  ) expected(table_name,index_name)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_indexes i
    WHERE i.schemaname='public'
      AND i.tablename=expected.table_name
      AND i.indexname=expected.index_name
  );

  IF missing_count <> 0 THEN
    RAISE EXCEPTION 'Expected foreign-key indexes are missing: %', missing_count;
  END IF;
END
$$;
