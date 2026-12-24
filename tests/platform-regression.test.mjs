import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = (path) => readFileSync(resolve(root, path), 'utf8');

test('every registered check command points to a real check script', () => {
  const pkg = JSON.parse(read('package.json'));
  const checks = Object.entries(pkg.scripts).filter(([name]) => name.startsWith('check:'));
  assert.ok(checks.length >= 30, `Expected a broad feature-check suite, found ${checks.length}`);
  for (const [name, command] of checks) {
    assert.match(command, /^node scripts\/check-[\w-]+\.mjs$/, `${name} must call a dedicated check script`);
    const scriptPath = command.replace(/^node /, '');
    assert.ok(existsSync(resolve(root, scriptPath)), `${name} references missing ${scriptPath}`);
  }
});

test('diagnostics command and CI test entry points are wired', () => {
  const pkg = JSON.parse(read('package.json'));
  const workflow = read('.github/workflows/ci.yml');
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.mjs');
  assert.equal(pkg.scripts.diagnostics, 'node scripts/diagnostics.mjs');
  assert.match(workflow, /name: Run automated diagnostics and platform regression tests\s+run: npm test/);
  const buildStep = workflow.indexOf('name: Build application bundle');
  const diagnosticsStep = workflow.indexOf('name: Run full Tikora diagnostics and generate JSON report');
  assert.ok(buildStep >= 0 && diagnosticsStep > buildStep, 'production build must run before diagnostics that inspect dist assets');
});

test('LiveKit publisher tokens require an authenticated, active room member', () => {
  const source = read('supabase/functions/livekit-token/index.ts');
  assert.match(source, /Authorization required/);
  assert.match(source, /auth\.getUser\(\)/);
  assert.match(source, /\.maybeSingle\(\)/);
  assert.match(source, /const hostMayInitialize = room\.status === 'scheduled' && isHost && body\.canPublish === true/);
  assert.match(source, /if \(room\.status !== 'live' && !hostMayInitialize\)/);
  assert.match(source, /publishAuthorized = isHost \|\| isCohost \|\| isGuest/);
  assert.match(source, /body\.canPublish === true && !publishAuthorized/);
  assert.match(source, /canPublish: body\.canPublish === true && publishAuthorized/);
  assert.match(source, /livekitAdmin\.listRooms\(\)/);
});

test('participant removal is limited to host or self and revokes database membership first', () => {
  const source = read('supabase/functions/manage-live-participant/index.ts');
  assert.match(source, /auth\.getUser\(\)/);
  assert.match(source, /if \(!isHost && !isSelfRemoval\)/);
  assert.match(source, /Only the LIVE host can remove another participant/);
  assert.match(source, /\.delete\(\)[\s\S]*?\.eq\('role', 'co_host'\)/);
  assert.match(source, /Database access was revoked, but LiveKit could not disconnect/);
});

test('PayPal order creation validates identity, request idempotency and server-owned pricing', () => {
  const source = read('supabase/functions/paypal-create-order/index.ts');
  assert.match(source, /auth\.getUser\(\)/);
  assert.match(source, /body\.requestId/);
  assert.match(source, /\.eq\('user_id', authData\.user\.id\)[\s\S]*?\.eq\('idempotency_key', body\.requestId\)/);
  assert.match(source, /\.eq\('active', true\)/);
  assert.match(source, /Math\.round\(coins \* Number\(settings\.price_per_coin\) \* 100\)/);
  assert.match(source, /getPayPalAccessToken\(config\)/);
  assert.match(source, /paymentEnvironment = body\.paymentEnvironment \?\? 'live'/);
  assert.match(read('supabase/functions/paypal-public-config/index.ts'), /body\?\.paymentEnvironment \?\? 'live'/);
  assert.match(source, /if \(paymentEnvironment === 'sandbox'\)[\s\S]*?is_tikora_admin/);
});

test('wallet credit requires a provider order and is protected against duplicate capture', () => {
  const migration = read('supabase/migrations/20261216051009_021_wallet_topups.sql');
  assert.match(migration, /where id = p_order_id\s+for update/i);
  assert.match(migration, /if v_order\.status = 'completed'/i);
  assert.match(migration, /v_order\.provider_capture_id <> p_capture_id/i);
  assert.match(migration, /v_order\.provider_order_id is null/i);
  assert.match(migration, /revoke all on function public\.credit_tikora_wallet_topup\(uuid, text\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.credit_tikora_wallet_topup\(uuid, text\) to service_role/i);
});

test('admin RPCs enforce administrator authorization and audit changes', () => {
  const migration = read('supabase/migrations/20261218071451_044_admin_centre.sql');
  assert.match(migration, /create or replace function public\.require_tikora_admin\(\)/i);
  assert.match(migration, /a\.role in \('admin','super_admin'\)/i);
  assert.match(migration, /perform public\.require_tikora_admin\(\)/i);
  assert.match(migration, /insert into public\.tikora_admin_audit_log/i);
  assert.match(migration, /Super Admin authorization required/i);
});

test('banned accounts are filtered from public surfaces', () => {
  const moderation = read('supabase/migrations/20261216051037_031_platform_account_moderation.sql');
  const lifecycle = read('supabase/migrations/20261216051025_025_video_gifts_verification_account_lifecycle.sql');
  assert.match(moderation, /public\.is_tikora_account_active\(e\.recipient_id\)/);
  assert.match(moderation, /public\.is_tikora_account_active\(s\.user_id\)/);
  assert.match(moderation, /public\.is_tikora_account_active\(r\.host_id\)/);
  assert.match(lifecycle, /on public\.profiles as restrictive for select/i);
  assert.match(lifecycle, /on public\.live_rooms as restrictive for select/i);
});

test('CI workflow retains a disposable Supabase migration reset and type checks', () => {
  const workflow = read('.github/workflows/ci.yml');
  assert.match(workflow, /supabase start/);
  assert.match(workflow, /supabase db reset/);
  assert.match(workflow, /npm run typecheck/);
  assert.match(workflow, /deno check/);
  assert.match(workflow, /npm run build/);
});

test('account registration and sign-in use Supabase Auth without local password persistence', () => {
  const source = read('src/App.tsx');
  assert.match(source, /supabase\.auth\.signInWithPassword\(\{ email: authEmail\.trim\(\), password: authPassword \}\)/);
  assert.match(source, /supabase\.auth\.signUp\([\s\S]*?password: authPassword/);
  assert.match(source, /setAuthPassword\(''\)/);
  assert.match(source, /Authentication uses Supabase Auth/);
  assert.doesNotMatch(source, /localStorage\.setItem\([^\n]*authPassword|localStorage\.setItem\([^\n]*password/i);
});

test('regular customers are forced to live checkout and sandbox controls remain admin-only', () => {
  const source = read('src/WalletTopUp.tsx');
  assert.match(source, /effectivePaymentEnvironment = isTikoraAdmin \? paymentEnvironment : 'live'/);
  assert.match(source, /effectivePaymentEnvironment/);
  assert.match(source, /isTikoraAdmin/);
});

test('PayPal capture verifies the authenticated owner and provider payment before credit', () => {
  const source = read('supabase/functions/paypal-capture-order/index.ts');
  assert.match(source, /auth\.getUser\(\)/);
  assert.match(source, /\.eq\('user_id', authData\.user\.id\)/);
  assert.match(source, /validCurrencyAmount\(/);
  assert.match(source, /credit_tikora_wallet_topup/);
  assert.match(source, /payment_environment/);
});

test('PayPal webhook rejects unverified and mismatched payment events', () => {
  const source = read('supabase/functions/paypal-webhook/index.ts');
  assert.match(source, /verifyPayPalWebhook\(/);
  assert.match(source, /if \(!verified\)/);
  assert.match(source, /Webhook signature verification failed/);
  assert.match(source, /validCurrencyAmount\(/);
  assert.match(source, /payment event does not match a Tikora order/i);
  assert.match(source, /credit_tikora_wallet_topup/);
});

test('messaging gateway authenticates active users and forwards only the caller session to Supabase', () => {
  const source = read('infrastructure/rebuild-v2/src/server.js');
  const userAuthStart = source.indexOf('async function userFor(req)');
  const restStart = source.indexOf('async function rest(path,authorization,init={})');
  const rpcStart = source.indexOf('async function rpc(fn,authorization,payload={})');
  assert.ok(userAuthStart >= 0 && restStart > userAuthStart && rpcStart > restStart);
  const userAuth = source.slice(userAuthStart, restStart);
  const restHelper = source.slice(restStart, rpcStart);
  assert.match(userAuth, /Authentication required/);
  assert.match(userAuth, /auth\/v1\/user/);
  assert.match(userAuth, /rpc\/is_tikora_account_active/);
  assert.match(userAuth, /This Tikora account is not active/);
  assert.match(restHelper, /headers=\{apikey:anon,authorization/);
  assert.doesNotMatch(restHelper, /secret|service_role/i, 'user-scoped REST calls must not use the gateway service token');
});

test('direct-message creation derives sender identity from the authenticated session', () => {
  const source = read('infrastructure/rebuild-v2/src/server.js');
  const start = source.indexOf('if(req.method==="POST"&&url.pathname==="/v1/messages")');
  const end = source.indexOf('const readMatch=', start);
  assert.ok(start >= 0 && end > start, 'messaging POST route must exist');
  const route = source.slice(start, end);
  assert.match(route, /uuidPattern\.test\(recipient\)/);
  assert.match(route, /recipient===auth\.user\.id/);
  assert.match(route, /body\.length>4000/);
  assert.match(route, /sender_id:auth\.user\.id/);
  assert.doesNotMatch(route, /sender_id\s*:\s*payload\.sender_id/, 'clients must not choose the sender identity');
  assert.match(route, /rest\("dm_messages",auth\.authorization/);
});

test('direct-message reads and read receipts remain scoped to the two participants', () => {
  const source = read('infrastructure/rebuild-v2/src/server.js');
  const messagingStart = source.indexOf('if(role==="messaging")');
  const moderationStart = source.indexOf('if(role==="moderation")', messagingStart);
  assert.ok(messagingStart >= 0 && moderationStart > messagingStart);
  const routes = source.slice(messagingStart, moderationStart);
  assert.match(routes, /sender_id\.eq\.\s*"?\+auth\.user\.id/);
  assert.match(routes, /recipient_id\.eq\.\s*"?\+auth\.user\.id/);
  assert.ok(routes.includes('recipient_id=eq."+auth.user.id'));
  assert.match(routes, /PATCH/);
});

test('every Admin Centre SECURITY DEFINER RPC is guarded and unavailable to anonymous callers', () => {
  const migrationDir = resolve(root, 'supabase/migrations');
  const migrationFiles = readdirSync(migrationDir)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  const latest = new Map();

  for (const file of migrationFiles) {
    const sql = read('supabase/migrations/' + file);
    const pattern = /create or replace function public\.(admin_[a-z0-9_]+)\s*\([\s\S]*?\bas\s+\$\$([\s\S]*?)\$\$;/gi;
    for (const match of sql.matchAll(pattern)) {
      const start = match.index ?? 0;
      const bodyStart = sql.indexOf('as $$', start);
      latest.set(match[1].toLowerCase(), {
        file,
        header: sql.slice(start, bodyStart),
        body: match[2],
        migration: sql,
      });
    }
  }

  assert.ok(latest.size >= 15, `Expected broad Admin Centre RPC coverage, found ${latest.size}`);
  for (const [name, definition] of latest) {
    assert.match(definition.header, /security definer/i, name + ' must declare its privileged execution mode');
    assert.match(definition.header, /set\s+search_path\s*=\s*''/i, name + ' must use an empty search_path');
    assert.match(definition.header, /set\s+row_security\s*=\s*'?off'?/i, name + ' must explicitly define its RLS execution context');

    const standardAdminGuard = /perform\s+public\.require_tikora_admin\s*\(\s*\)/i.test(definition.body);
    const superAdminGuard = /role\s*=\s*'super_admin'/i.test(definition.body) &&
      /auth\.uid\s*\(\s*\)/i.test(definition.body);
    const targetScopedDepartmentGuard = ['admin_list_account_profiles', 'admin_list_assigned_reports'].includes(name) &&
      /auth\.uid\s*\(\s*\)/i.test(definition.body) &&
      /public\.tikora_admin_has_permission\s*\(/i.test(definition.body);
    assert.ok(standardAdminGuard || superAdminGuard || targetScopedDepartmentGuard,
      name + ' must enforce legacy admin, Super Admin, or an explicitly approved target-scoped department permission');

    assert.match(definition.migration, new RegExp(String.raw`revoke\s+all\s+on\s+function\s+public\.${name}\(`, 'i'),
      name + ' must revoke default PUBLIC/anon execution');
    assert.match(definition.migration, new RegExp(String.raw`grant\s+execute\s+on\s+function\s+public\.${name}\([\s\S]*?\)\s+to\s+authenticated`, 'i'),
      name + ' must grant the authenticated API role explicitly');
  }
});

test('LIVE and video gifts reject mutually blocked accounts before wallet debit', () => {
  const migration = read('supabase/migrations/20261220195953_086_086_enforce_blocked_account_gifting.sql');
  const liveStart = migration.indexOf('create or replace function public.send_gift(');
  const videoStart = migration.indexOf('create or replace function public.send_video_gift(');
  assert.ok(liveStart >= 0, 'LIVE gift function replacement must exist');
  assert.ok(videoStart > liveStart, 'video gift function replacement must exist');

  const liveEnd = migration.indexOf('$$;', liveStart) + 3;
  const videoEnd = migration.indexOf('$$;', videoStart) + 3;
  assert.ok(liveEnd > liveStart && videoEnd > videoStart, 'both replacement functions must be complete');
  const liveGift = migration.slice(liveStart, liveEnd);
  const videoGift = migration.slice(videoStart, videoEnd);

  assert.ok(liveGift.includes('public.is_tikora_user_blocked(p_recipient_id)'));
  assert.ok(videoGift.includes('public.is_tikora_user_blocked(v_recipient_id)'));
  assert.ok(liveGift.indexOf('public.is_tikora_user_blocked(p_recipient_id)') < liveGift.indexOf('update public.wallets'),
    'LIVE gift block check must run before coin debit');
  assert.ok(videoGift.indexOf('public.is_tikora_user_blocked(v_recipient_id)') < videoGift.indexOf('update public.wallets'),
    'video gift block check must run before coin debit');
  assert.ok(migration.includes('revoke all on function public.send_gift(uuid, uuid, text, integer) from public, anon'));
  assert.ok(migration.includes('revoke all on function public.send_video_gift(uuid, text, integer) from public, anon'));
});

test('LIVE room access rejects inactive hosts and mutually blocked viewers', () => {
  const migration = read('supabase/migrations/20261220195954_087_087_enforce_live_room_account_blocks.sql');
  const start = migration.indexOf('create or replace function public.can_view_tikora_live_room(');
  const end = migration.indexOf('$$;', start) + 3;
  assert.ok(start >= 0 && end > start, 'LIVE room access function replacement must exist');
  const fn = migration.slice(start, end);
  assert.ok(fn.includes('not public.is_tikora_user_blocked(r.host_id)'));
  assert.ok(
    fn.indexOf('not public.is_tikora_user_blocked(r.host_id)') < fn.indexOf("r.status = 'live' and r.audience = 'public'"),
    'account lifecycle and mutual-block checks must run before public audience access'
  );
  assert.ok(fn.includes("r.status = 'live' and r.audience = 'followers'"));
  assert.ok(fn.includes("r.status = 'live' and r.audience = 'public'"));
  assert.ok(migration.includes("set search_path = ''"));
  assert.ok(migration.includes('set row_security = off'));
  assert.ok(migration.includes('grant execute on function public.can_view_tikora_live_room(uuid) to anon, authenticated'));
});

test('public client roles cannot truncate, alter triggers, or maintain public tables', () => {
  const migration = read('supabase/migrations/20261220195956_088_088_revoke_excess_public_table_privileges.sql');
  assert.ok(migration.includes('revoke truncate, references, trigger, maintain'));
  assert.ok(migration.includes('on all tables in schema public'));
  assert.ok(migration.includes('alter default privileges for role postgres'));
  assert.ok(migration.includes("d.defaclrole = 'postgres'::regrole"));
  assert.ok(migration.includes('must not\n-- assume membership in supabase_admin'));
  assert.ok(migration.includes("has_table_privilege('anon', c.oid, 'TRUNCATE')"));
  assert.ok(migration.includes("has_table_privilege('authenticated', c.oid, 'TRUNCATE')"));
  assert.ok(migration.includes("a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN')"));
  assert.ok(migration.includes('raise exception'));
});

test('Render deployment preflights every service and deploys only main-aligned Tikora services', () => {
  const workflow = read('.github/workflows/deploy.yml');
  const preflight = workflow.indexOf('const services = await Promise.all(unique.map(async id => {');
  const deployRequest = workflow.indexOf("method: 'POST'");
  const eligible = workflow.indexOf("service.branch === 'main' && service.repo === expectedRepo");
  const skipped = workflow.indexOf('const skipped = services.filter');
  assert.ok(preflight >= 0, 'Render deployment must preflight every configured service');
  assert.ok(eligible > preflight, 'service eligibility must be determined after every service is inspected');
  assert.ok(skipped > eligible, 'independently configured services must be explicitly tracked as skipped');
  assert.ok(deployRequest > skipped, 'no deploy request may be sent before the complete inventory is classified');
  assert.match(workflow, /No configured Render services track main[\s\S]*?refusing an empty production deployment/);
  assert.match(workflow, /Skipping independently configured Render service/);
});
