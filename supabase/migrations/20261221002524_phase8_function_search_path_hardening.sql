-- Phase 8: apply hardened function search paths to already deployed routines.
alter function public.create_tikora_live_match(uuid,text,integer,timestamptz) set search_path='';
alter function public.invite_tikora_live_match_participant(uuid,uuid,text) set search_path='';
alter function public.respond_tikora_live_match_invitation(uuid,boolean) set search_path='';
alter function public.start_tikora_live_battle(uuid) set search_path='';
alter function public.use_tikora_live_battle_powerup(uuid,text) set search_path='';
alter function public.end_tikora_live_battle(uuid) set search_path='';
alter function public.update_tikora_goals_and_battles_from_gift() set search_path='';
alter function public.complete_expired_tikora_live_battles() set search_path='';
alter function public.admin_manage_tikora_live_battle(uuid,text) set search_path='';
