import type { SupabaseClient } from "@supabase/supabase-js";

export async function setPostBookmarked(
  client: SupabaseClient,
  userId: string,
  postId: string,
  bookmarked: boolean
): Promise<void> {
  const result = bookmarked
    ? await client.from("post_bookmarks").insert({ user_id: userId, post_id: postId })
    : await client.from("post_bookmarks").delete().eq("user_id", userId).eq("post_id", postId);
  if (result.error) throw new Error(`Unable to update saved post: ${result.error.message}`);
}
