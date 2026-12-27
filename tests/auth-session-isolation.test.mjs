import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('main Tikora sign-out is local, not global', async () => {
  const source = await read('../src/App.tsx');
  const signOut = source.match(/async function signOut\(\) \{([\s\S]*?)\n  \}/);
  assert.ok(signOut, 'main App sign-out handler exists');
  assert.match(signOut[1], /supabase\.auth\.signOut\(\{\s*scope:\s*'local'\s*\}\)/);
  assert.doesNotMatch(signOut[1], /supabase\.auth\.signOut\(\s*\)/);
});

test('both Admin Centre sign-out controls are local', async () => {
  const source = await read('../administrator-portal/src/UnifiedAdminPortal.tsx');
  const calls = source.match(/db\.auth\.signOut\([^)]*\)/g) ?? [];
  assert.equal(calls.length, 2, 'staff and owner sign-out controls remain available');
  for (const call of calls) {
    assert.match(call, /db\.auth\.signOut\(\{\s*scope:\s*'local'\s*\}\)/);
  }
  assert.doesNotMatch(source, /db\.auth\.signOut\(\s*\)/);
});

test('diagnostic and test consoles do not revoke other TIKORA sessions', async () => {
  const environmentCentre = await read('../environment-test-centre/src/main.js');
  const liveKitConsole = await read('../livekit-test-console/app.js');
  assert.match(environmentCentre, /supabase\.auth\.signOut\(\{\s*scope:\s*'local'\s*\}\)/);
  assert.doesNotMatch(environmentCentre, /supabase\.auth\.signOut\(\s*\)/);
  assert.match(liveKitConsole, /client\(\)\.auth\.signOut\(\{\s*scope:\s*'local'\s*\}\)/);
  assert.doesNotMatch(liveKitConsole, /client\(\)\.auth\.signOut\(\s*\)/);
});

test('shared Supabase auth facade defaults sign-out to local scope', async () => {
  const auth = await read('../src/lib/supabase.ts');
  assert.match(auth, /options\.scope \?\? 'local'/);
  assert.match(auth, /scope: options\.scope \?\? 'local'/);
});

test('shared Tikora password recovery sends email through the existing Supabase Auth client', async () => {
  const app = await read('../src/App.tsx');
  const auth = await read('../src/lib/supabase.ts');
  assert.match(app, /Forgot password\?/);
  assert.ok(app.includes("supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })"), "reset email must return to the requesting Tikora app");
  assert.match(app, /If an account exists for this address, password-reset instructions have been sent/);
  assert.match(app, /completeTikoraPasswordRecovery\(recoveryPassword\)/);
  assert.match(app, /tikora:password-recovery/);
  assert.match(auth, /event !== 'PASSWORD_RECOVERY'/);
  assert.match(auth, /completeTikoraPasswordRecovery/);
  assert.match(auth, /auth\.updateUser\(\{ password \}\)/);
  assert.match(auth, /auth\.setSession\(\{/);
});
