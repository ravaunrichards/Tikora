-- Match invitations contain private participant intent; expose only to sender and recipient.
drop policy if exists "battle invitations visible to participants" on public.live_battle_invitations;
create policy "battle invitations visible to participants"
on public.live_battle_invitations for select to authenticated
using (auth.uid()=inviter_id or auth.uid()=invitee_id);
