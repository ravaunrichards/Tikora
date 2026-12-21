import test from 'node:test';
import assert from 'node:assert/strict';
import { hasProductionSupabaseConfig } from '../scripts/diagnostics-core.mjs';

const base = {
  VITE_SUPABASE_URL: 'https://wqakxkumflxptmhwktoz.supabase.co',
  VITE_TIKORA_DEMO_MODE: 'false',
};

test('accepts a configured Supabase publishable key', () => {
  assert.equal(hasProductionSupabaseConfig({
    ...base,
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_validPublicKey123',
  }), true);
});

test('retains compatibility with the legacy anon key', () => {
  assert.equal(hasProductionSupabaseConfig({
    ...base,
    VITE_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiJ9.public.verified',
  }), true);
});

test('rejects placeholders and secret keys', () => {
  for (const key of [
    'replace-with-publishable-key',
    'sb_secret_do_not_use',
    'service_role_key',
    'your-public-key',
  ]) {
    assert.equal(hasProductionSupabaseConfig({
      ...base,
      VITE_SUPABASE_PUBLISHABLE_KEY: key,
    }), false, `expected rejection for ${key}`);
  }
});

test('requires a valid Supabase URL and demo mode disabled', () => {
  assert.equal(hasProductionSupabaseConfig({
    ...base,
    VITE_SUPABASE_URL: 'https://your-project-ref.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_validPublicKey123',
  }), false);
  assert.equal(hasProductionSupabaseConfig({
    ...base,
    VITE_TIKORA_DEMO_MODE: 'true',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_validPublicKey123',
  }), false);
});
