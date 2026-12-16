-- Enable Supabase's native scheduler and asynchronous HTTP extension for production jobs.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
