revoke execute on function public.mw_create_meeting(text,text,text,text,text,timestamptz,integer,text) from public, anon, authenticated;
revoke execute on function public.mw_join_meeting(uuid,text) from public, anon, authenticated;
revoke execute on function public.mw_vote_question(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.mw_create_meeting(text,text,text,text,text,timestamptz,integer,text) to service_role;
grant execute on function public.mw_join_meeting(uuid,text) to service_role;
grant execute on function public.mw_vote_question(uuid,uuid,text) to service_role;