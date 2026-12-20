export function hasProductionSupabaseConfig(env = {}) {
  const supabaseUrl = env.VITE_SUPABASE_URL ?? '';
  const publicKey = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '';
  const placeholderPattern = /placeholder|example|your[_-]|replace[_-]?with/i;
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supabaseUrl) &&
    !placeholderPattern.test(supabaseUrl) &&
    Boolean(publicKey) &&
    !placeholderPattern.test(publicKey) &&
    !/service_role|sb_secret_/i.test(publicKey) &&
    env.VITE_TIKORA_DEMO_MODE === 'false';
}

export function discoverChecks(packageJson) {
  return Object.entries(packageJson.scripts ?? {})
    .filter(([name, command]) => name.startsWith('check:') && /^node scripts\/check-[\w-]+\.mjs$/.test(command))
    .map(([name, command]) => ({ name, script: command.replace(/^node /, '') }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function summarizeResults(results) {
  const passed = results.filter((result) => result.status === 'passed').length;
  const failed = results.filter((result) => result.status === 'failed').length;
  const skipped = results.filter((result) => result.status === 'skipped').length;
  return {
    total: results.length,
    passed,
    failed,
    skipped,
    status: failed === 0 ? 'passed' : 'failed',
  };
}

export function trimOutput(value, limit = 6000) {
  const text = String(value ?? '').trim();
  if (text.length <= limit) return text;
  return `… output truncated; showing final ${limit} characters …\n${text.slice(-limit)}`;
}
