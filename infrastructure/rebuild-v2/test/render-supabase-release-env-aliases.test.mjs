import test from 'node:test'
import assert from 'node:assert/strict'

import {
  resolveSupabaseDatabasePoolerUrl,
  resolveSupabaseDatabasePoolerUrlCandidates,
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

test('explicit Session Pooler aliases take priority over stale generic URLs, then direct URL remains supported', () => {
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL: directUrl,
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: sessionUrl,
  }), sessionUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: sessionUrl,
    SUPABASE_DB_POOLER_URL_DIRECT: directUrl,
  }), sessionUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL: directUrl,
  }), directUrl)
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


test('dedicated SUPABASE_DB_PASSWORD overrides a stale embedded password and safely encodes reserved characters', () => {
  const passwordlessSessionUrl = 'postgresql://postgres.' + projectRef + '@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require'
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: passwordlessSessionUrl,
    SUPABASE_DB_PASSWORD: 'correct horse @#:/? password',
  }), 'postgresql://postgres.' + projectRef + ':correct%20horse%20%40%23%3A%2F%3F%20password@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require')
})

test('raw password secrets encode literal percent sequences instead of treating them as URL escapes', () => {
  const passwordlessSessionUrl = 'postgresql://postgres.' + projectRef + '@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require'
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: passwordlessSessionUrl,
    SUPABASE_DB_PASSWORD: 'literal%40text',
  }), 'postgresql://postgres.' + projectRef + ':literal%2540text@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require')
})

test('database credential candidates safely cover raw, pre-encoded and embedded password sources', () => {
  const staleUrl = 'postgresql://postgres.' + projectRef + ':embedded%21password@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require'
  const candidates = resolveSupabaseDatabasePoolerUrlCandidates({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: staleUrl,
    SUPABASE_DB_PASSWORD: 'literal%40text',
  })
  assert.deepEqual(candidates.map((candidate) => candidate.source), [
    'SUPABASE_DB_PASSWORD_RAW',
    'SUPABASE_DB_PASSWORD_URL_ENCODED',
    'SESSION_POOLER_URL_EMBEDDED',
  ])
  assert.ok(candidates[0].url.includes(':literal%2540text@'))
  assert.ok(candidates[1].url.includes(':literal%40text@'))
  assert.ok(candidates[2].url.includes(':embedded%21password@'))
  assert.ok(candidates.every((candidate) => !candidate.url.includes('literal%40text') || candidate.source === 'SUPABASE_DB_PASSWORD_URL_ENCODED'))
})

test('database credential candidates deduplicate identical secret formats and never require an embedded password', () => {
  const passwordlessSessionUrl = 'postgresql://postgres.' + projectRef + '@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require'
  const candidates = resolveSupabaseDatabasePoolerUrlCandidates({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: passwordlessSessionUrl,
    SUPABASE_DB_PASSWORD: 'plain-password',
  })
  assert.deepEqual(candidates.map((candidate) => candidate.source), ['SUPABASE_DB_PASSWORD_RAW'])
})

test('database credential candidates retry trimmed and quoted raw secrets without exposing them', () => {
  const passwordlessSessionUrl = 'postgresql://postgres.' + projectRef + '@aws-1-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require'
  const trimmed = resolveSupabaseDatabasePoolerUrlCandidates({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: passwordlessSessionUrl,
    SUPABASE_DB_PASSWORD: '  password-with-newline\n',
  })
  assert.deepEqual(trimmed.map((candidate) => candidate.source), [
    'SUPABASE_DB_PASSWORD_RAW',
    'SUPABASE_DB_PASSWORD_TRIMMED',
  ])
  assert.ok(trimmed[0].url.includes('%20%20password-with-newline%0A'))
  assert.ok(trimmed[1].url.includes(':password-with-newline@'))

  const quoted = resolveSupabaseDatabasePoolerUrlCandidates({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: passwordlessSessionUrl,
    SUPABASE_DB_PASSWORD: '"quoted-password"',
  })
  assert.deepEqual(quoted.map((candidate) => candidate.source), [
    'SUPABASE_DB_PASSWORD_RAW',
    'SUPABASE_DB_PASSWORD_STRIPPED_QUOTES',
  ])
  assert.ok(quoted[1].url.includes(':quoted-password@'))
})

test('dedicated SUPABASE_DB_PASSWORD replaces an incorrect password already embedded in the Session Pooler URL', () => {
  const staleUrl = 'postgresql://postgres.' + projectRef + ':old-password@aws-1-ca-central-1.pooler.supabase.com:5432/postgres'
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    SUPABASE_DB_POOLER_URL_SESSIONS_POOLER: staleUrl,
    SUPABASE_DB_PASSWORD: 'new-password',
  }), 'postgresql://postgres.' + projectRef + ':new-password@aws-1-ca-central-1.pooler.supabase.com:5432/postgres')
})
