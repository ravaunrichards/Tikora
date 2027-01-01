import test from 'node:test'
import assert from 'node:assert/strict'

import {
  resolveSupabaseDatabasePoolerUrl,
} from '../scripts/render-supabase-release.mjs'

const projectRef = 'wqakxkumflxptmhwktoz'
const sessionUrl = 'postgresql://postgres.' + projectRef + ':encoded%21password@aws-0-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require'
const directUrl = 'postgresql://postgres:encoded%21password@db.' + projectRef + '.supabase.co:5432/postgres'
const transactionUrl = 'postgresql://postgres.' + projectRef + ':encoded%21password@aws-0-us-east-1.pooler.supabase.com:6543/postgres'

test('Render release resolves the existing plural Session Pooler alias', () => {
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: sessionUrl,
  }), sessionUrl)
})

test('Render release accepts the singular Session Pooler alias and its VITE-prefixed form', () => {
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSION_POOLER: sessionUrl,
  }), sessionUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    VITE_SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: sessionUrl,
  }), sessionUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    VITE_SUPABASE_DB_POOLER_URL_SESSION_POOLER: sessionUrl,
  }), sessionUrl)
})

test('canonical server-side URL remains highest priority, then Session Pooler aliases', () => {
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL: directUrl,
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: sessionUrl,
  }), directUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: sessionUrl,
    SUPABASE_DB_POOLER_URL_DIRECT: directUrl,
  }), sessionUrl)
})

test('legacy generic VITE URL and explicit direct aliases remain supported', () => {
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    VITE_SUPABASE_DB_POOLER_URL: sessionUrl,
  }), sessionUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_DIRECT: directUrl,
  }), directUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    VITE_SUPABASE_DB_POOLER_URL_DIRECT: directUrl,
  }), directUrl)
})

test('transaction-mode variables are not selected for the migration release path', () => {
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      SUPABASE_DB_POOLER_URL_TRANSACTION_POOLER: transactionUrl,
      VITE_SUPABASE_DB_POOLER_URL_TRANSACTION_POOLER: transactionUrl,
    }),
    /is required for Render production releases/,
  )
})
