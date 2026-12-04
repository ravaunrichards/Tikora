import { createHmac as nodeCreateHmac, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'tikora_session';
const DAY = 24 * 60 * 60;

export function createSupabaseAuth({ url, publishableKey, secret, redirectUrl, production = false }) {
  const baseUrl = String(url || '').replace(/\/+$/, '');
  const safeRedirectUrl = String(redirectUrl || '').trim();
  const configured = Boolean(baseUrl && publishableKey && secret);
  const sign = value => nodeCreateHmac('sha256', secret).update(value).digest('hex');

  function cookieValue(req) {
    return (req.headers.cookie || '').split(';').map(v => v.trim())
      .find(v => v.startsWith(COOKIE_NAME + '='))?.slice(COOKIE_NAME.length + 1);
  }
  function cookieHeader(session, maxAge = 30 * DAY) {
    const payload = Buffer.from(JSON.stringify(session)).toString('base64url');
    return COOKIE_NAME + '=' + encodeURIComponent(payload + '.' + sign(payload)) + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAge + (production ? '; Secure' : '');
  }
  const clearCookie = () => COOKIE_NAME + '=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' + (production ? '; Secure' : '');

  async function request(path, { method = 'GET', body, accessToken, headers: extraHeaders = {} } = {}) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        apikey: publishableKey,
        ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...extraHeaders
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
    let data = {};
    try { data = await response.json(); } catch {}
    return { ok: response.ok, status: response.status, data };
  }

  function readSession(req) {
    const raw = cookieValue(req);
    if (!raw) return null;
    try {
      const [payload, signature] = decodeURIComponent(raw).split('.');
      if (!payload || !signature) return null;
      const expected = Buffer.from(sign(payload), 'hex');
      const actual = Buffer.from(signature, 'hex');
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
      return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch { return null; }
  }

  async function sessionFor(req, res) {
    let session = readSession(req);
    if (!session?.access_token || !session?.refresh_token) return null;
    if (Number(session.expires_at || 0) <= Math.floor(Date.now() / 1000) + 45) {
      let refreshed;
      try {
        refreshed = await request('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', body: { refresh_token: session.refresh_token }
        });
      } catch {
        throw Object.assign(new Error('Authentication service is temporarily unavailable.'), { status: 503 });
      }
      if (!refreshed.ok || !refreshed.data.access_token) {
        if ([400, 401, 403].includes(refreshed.status)) {
          res.setHeader('Set-Cookie', clearCookie());
          return null;
        }
        throw Object.assign(new Error('Authentication service is temporarily unavailable.'), { status: 503 });
      }
      session = {
        access_token: refreshed.data.access_token,
        refresh_token: refreshed.data.refresh_token || session.refresh_token,
        expires_at: refreshed.data.expires_at || Math.floor(Date.now() / 1000) + (refreshed.data.expires_in || 3600)
      };
      res.setHeader('Set-Cookie', cookieHeader(session));
    }
    return session;
  }

  async function userFromSession(req, res) {
    if (!configured) return { error: { status: 503, body: { error: 'Supabase authentication is not configured. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SESSION_SECRET.' } } };
    const session = await sessionFor(req, res);
    if (!session) return { user: null };
    let authResult;
    try {
      authResult = await request('/auth/v1/user', { accessToken: session.access_token });
    } catch {
      throw Object.assign(new Error('Authentication service is temporarily unavailable.'), { status: 503 });
    }
    if (!authResult.ok || !authResult.data?.id) {
      if ([401, 403].includes(authResult.status)) {
        res.setHeader('Set-Cookie', clearCookie());
        return { user: null };
      }
      throw Object.assign(new Error('Authentication service is temporarily unavailable.'), { status: 503 });
    }
    const authUser = authResult.data;
    const profilePath = '/rest/v1/profiles?id=eq.' + encodeURIComponent(authUser.id) + '&select=id,username,display_name,bio,location,avatar_url,cover_url,created_at';
    const profileResult = await request(profilePath, { accessToken: session.access_token });
    const profile = profileResult.ok && Array.isArray(profileResult.data) ? profileResult.data[0] : null;
    const metadata = authUser.user_metadata || {};
    const name = profile?.display_name || metadata.display_name || metadata.full_name || authUser.email?.split('@')[0] || 'TIKORA member';
    const username = profile?.username || metadata.username || authUser.email?.split('@')[0]?.replace(/[^a-z0-9_]/gi, '').toLowerCase() || ('member_' + authUser.id.slice(0, 8));
    return {
      user: {
        id: authUser.id, name, username, email: authUser.email || '',
        bio: profile?.bio || '', location: profile?.location || '',
        avatar: profile?.avatar_url || '', cover: profile?.cover_url || '',
        createdAt: profile?.created_at || authUser.created_at || new Date().toISOString()
      }
    };
  }

  function saveSession(res, data) {
    res.setHeader('Set-Cookie', cookieHeader({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600)
    }));
  }

  async function register(input, res) {
    if (!configured) return { status: 503, body: { error: 'Supabase authentication is not configured.' } };
    const name = String(input.name || '').trim();
    const username = String(input.username || '').trim().toLowerCase();
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    if (name.length < 2 || username.length < 3 || !/^[a-z0-9_]+$/.test(username) || !/^\S+@\S+\.\S+$/.test(email) || password.length < 10) {
      return { status: 400, body: { error: 'Enter your name, a valid username and email, and a password of at least 10 characters.' } };
    }
    const signupPath = '/auth/v1/signup' + (safeRedirectUrl ? '?redirect_to=' + encodeURIComponent(safeRedirectUrl) : '');
    const result = await request(signupPath, {
      method: 'POST',
      body: { email, password, data: { display_name: name, full_name: name, username } }
    });
    if (!result.ok) return {
      status: result.status,
      body: { error: result.data.msg || result.data.message || result.data.error_description || result.data.error || 'Could not create your account.' }
    };
    if (!result.data.access_token || !result.data.refresh_token) {
      return {
        status: 202,
        body: {
          user: null, confirmationRequired: true,
          message: 'Your account request was received. Check your email to complete sign-up, then log in.'
        }
      };
    }
    saveSession(res, result.data);
    const authUser = result.data.user;
    return {
      status: 201,
      body: {
        user: {
          id: authUser.id, name, username, email, bio: '', location: '',
          avatar: '', cover: '', createdAt: authUser.created_at || new Date().toISOString()
        }
      }
    };
  }

  async function login(input, res) {
    if (!configured) return { status: 503, body: { error: 'Supabase authentication is not configured.' } };
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    if (!email || !password) return { status: 400, body: { error: 'Enter your email and password.' } };
    const result = await request('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email, password }
    });
    if (!result.ok || !result.data.access_token) {
      const message = result.data.msg || result.data.message || result.data.error_description || result.data.error || 'Email or password is incorrect.';
      return { status: result.status || 401, body: { error: message } };
    }
    saveSession(res, result.data);
    const authUser = result.data.user;
    const metadata = authUser.user_metadata || {};
    const profilePath = '/rest/v1/profiles?id=eq.' + encodeURIComponent(authUser.id) + '&select=username,display_name,bio,location,avatar_url,cover_url,created_at';
    const profileResult = await request(profilePath, { accessToken: result.data.access_token });
    const profile = profileResult.ok && Array.isArray(profileResult.data) ? profileResult.data[0] : null;
    return {
      status: 200,
      body: {
        user: {
          id: authUser.id,
          name: profile?.display_name || metadata.display_name || metadata.full_name || authUser.email.split('@')[0],
          username: profile?.username || metadata.username || authUser.email.split('@')[0],
          email: authUser.email,
          bio: profile?.bio || '', location: profile?.location || '',
          avatar: profile?.avatar_url || '', cover: profile?.cover_url || '',
          createdAt: profile?.created_at || authUser.created_at || new Date().toISOString()
        }
      }
    };
  }

  async function logout(req) {
    const session = readSession(req);
    try {
      if (configured && session?.access_token) {
        await request('/auth/v1/logout?scope=local', { method: 'POST', accessToken: session.access_token });
      }
    } catch { /* Clear this device's cookie even when remote revocation is temporarily unavailable. */ }
    return { status: 200, body: { ok: true }, setCookie: clearCookie() };
  }

  async function requestForUser(req, res, path, options = {}) {
    if (!configured) return { ok: false, status: 503, data: { error: 'Supabase authentication is not configured.' } };
    const session = await sessionFor(req, res);
    if (!session?.access_token) return { ok: false, status: 401, data: { error: 'Sign in to continue.' } };
    try { return await request(path, { ...options, accessToken: session.access_token }); }
    catch { return { ok: false, status: 503, data: { error: 'Supabase is temporarily unavailable.' } }; }
  }

  return { configured, userFromSession, requestForUser, register, login, logout };
}
