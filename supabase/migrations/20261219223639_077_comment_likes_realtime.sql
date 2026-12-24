-- Publish durable comment reactions so feed counts and active states update across sessions.
alter publication supabase_realtime add table public.comment_likes;
