import type { SupabaseClient } from "@supabase/supabase-js";

export type LiveCoHostLayout = "grid_2" | "grid_3" | "grid_4" | "versus_1v1" | "versus_2v2";

export interface LiveCoHostParticipant {
  userId: string;
  displayName: string;
  role: "host" | "cohost";
  isPublishing: boolean;
}

export interface LiveCoHostLayoutState {
  layout: LiveCoHostLayout;
  participants: LiveCoHostParticipant[];
  requiredHosts: number;
  capacity: number;
}

const requiredHosts: Record<LiveCoHostLayout, number> = {
  grid_2: 2,
  grid_3: 3,
  grid_4: 4,
  versus_1v1: 2,
  versus_2v2: 4
};

export function validateLiveCoHostLayout(
  layout: LiveCoHostLayout,
  participants: LiveCoHostParticipant[],
  maxHosts = 4
): LiveCoHostLayoutState {
  const hostIds = new Set(participants.map((participant) => participant.userId));
  if (hostIds.size !== participants.length) {
    throw new Error("A LIVE participant can only occupy one host tile");
  }
  if (participants.some((participant) => participant.role !== "host" && participant.role !== "cohost")) {
    throw new Error("Only the host and co-host roles can occupy co-host layout tiles");
  }
  if (participants.length > maxHosts || maxHosts > 4 || maxHosts < 2) {
    throw new Error("TIKORA co-host layouts support two to four independent hosts");
  }
  const required = requiredHosts[layout];
  if (participants.length !== required) {
    throw new Error(`${layout} requires exactly ${required} active hosts`);
  }
  if (participants.filter((participant) => participant.isPublishing).length === 0) {
    throw new Error("At least one host must be publishing media");
  }
  return {
    layout,
    participants: [...participants],
    requiredHosts: required,
    capacity: maxHosts
  };
}

export async function inviteLiveCoHost(
  client: SupabaseClient,
  sessionId: string,
  inviteeUserId: string
): Promise<string> {
  const { data, error } = await client.rpc("tikora_invite_live_cohost", {
    p_session_id: sessionId,
    p_invitee_user_id: inviteeUserId
  });
  if (error) throw new Error(`Unable to invite co-host: ${error.message}`);
  if (typeof data !== "string") throw new Error("The co-host invitation did not return an ID");
  return data;
}

export async function respondToLiveCoHostInvitation(
  client: SupabaseClient,
  invitationId: string,
  accept: boolean
): Promise<string> {
  const { data, error } = await client.rpc("tikora_respond_live_cohost_invitation", {
    p_invitation_id: invitationId,
    p_accept: accept
  });
  if (error) throw new Error(`Unable to respond to co-host invitation: ${error.message}`);
  if (typeof data !== "string") throw new Error("The co-host response did not return a LIVE session ID");
  return data;
}

export async function removeLiveCoHost(
  client: SupabaseClient,
  sessionId: string,
  cohostUserId: string
): Promise<void> {
  const { error } = await client.rpc("tikora_remove_live_cohost", {
    p_session_id: sessionId,
    p_cohost_user_id: cohostUserId
  });
  if (error) throw new Error(`Unable to remove co-host: ${error.message}`);
}

export async function setLiveCoHostLayout(
  client: SupabaseClient,
  sessionId: string,
  layout: LiveCoHostLayout
): Promise<void> {
  const { error } = await client.rpc("tikora_set_live_cohost_layout", {
    p_session_id: sessionId,
    p_layout: layout
  });
  if (error) throw new Error(`Unable to change co-host layout: ${error.message}`);
}

export async function leaveLiveCoHost(
  client: SupabaseClient,
  sessionId: string
): Promise<void> {
  const { error } = await client.rpc("tikora_leave_live_cohost", {
    p_session_id: sessionId
  });
  if (error) throw new Error(`Unable to leave LIVE as co-host: ${error.message}`);
}
