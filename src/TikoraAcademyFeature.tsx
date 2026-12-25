import { useEffect, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import type { Session } from '@supabase/supabase-js';
import { createTikoraProfileRevision } from './lib/profile-revision';

const ACADEMY_ORIGIN = window.location.origin;
const ACADEMY_URL = '/academy/';
type CanonicalProfile = { userId: string | null; displayName: string; username: string; avatarUrl: string; coverUrl: string; bio: string };
type Props = {
  session: Session | null;
  canonicalProfile: CanonicalProfile;
  onAuthRequired: () => void;
  onClose: () => void;
};

export default function TikoraAcademyFeature({ session, canonicalProfile, onAuthRequired, onClose }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const currentSession = useRef<Session | null>(session);
  const currentProfile = useRef<CanonicalProfile>(canonicalProfile);
  const [availability, setAvailability] = useState<'checking' | 'ready' | 'maintenance' | 'unavailable' | 'signed-out'>('checking');
  const [profileSynced, setProfileSynced] = useState(false);
  currentSession.current = session;
  currentProfile.current = canonicalProfile;

  function sendSession() {
    const active = currentSession.current;
    const target = frame.current?.contentWindow;
    const profile = currentProfile.current;
    if (!target) return;
    if (!active?.access_token || !active.expires_at || active.expires_at * 1000 <= Date.now()) {
      target.postMessage({ type: 'TIKORA_ACADEMY_LOGOUT' }, ACADEMY_ORIGIN);
      return;
    }
    setProfileSynced(false);
    target.postMessage({
      type: 'TIKORA_ACADEMY_SESSION',
      protocolVersion: 1,
      accessToken: active.access_token,
      expiresAt: active.expires_at * 1000,
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
      supabaseAnonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '',
      user: { id: active.user.id, email: active.user.email || '', name: String(profile.displayName || active.user.user_metadata?.display_name || active.user.user_metadata?.full_name || active.user.email || 'Tikora learner'), username: profile.username, avatarUrl: profile.avatarUrl || '', coverUrl: profile.coverUrl || '', bio: profile.bio || '', profileRevision: createTikoraProfileRevision([profile.userId, profile.displayName, profile.username, profile.avatarUrl, profile.coverUrl, profile.bio]) },
    }, ACADEMY_ORIGIN);
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== ACADEMY_ORIGIN || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'TIKORA_ACADEMY_READY' && event.data?.protocolVersion === 1) {
        ready.current = true;
        sendSession();
      }
      if (event.data?.type === 'TIKORA_ACADEMY_PROFILE_SYNC_ACK' && event.data?.protocolVersion === 1) {
        const profile = currentProfile.current;
        const expectedRevision = createTikoraProfileRevision([profile.userId, profile.displayName, profile.username, profile.avatarUrl, profile.coverUrl, profile.bio]);
        if (event.data.userId === profile.userId && event.data.profileRevision === expectedRevision) setProfileSynced(true);
      }
    }
    window.addEventListener('message', receive);
    return () => {
      window.removeEventListener('message', receive);
      ready.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!session?.access_token) {
      setAvailability('signed-out');
      return () => { active = false; };
    }
    if (!supabase) {
      setAvailability('unavailable');
      return () => { active = false; };
    }
    setAvailability('checking');
    supabase.functions.invoke('academy-classroom', {
      body: { action: 'status' },
      headers: { Authorization: 'Bearer ' + session.access_token },
    }).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) setAvailability('unavailable');
      else if (!data.enabled || data.maintenanceMode) setAvailability('maintenance');
      else setAvailability('ready');
    }).catch(() => { if (active) setAvailability('unavailable'); });
    return () => { active = false; };
  }, [session?.access_token]);

  useEffect(() => {
    if (ready.current) sendSession();
  }, [session, canonicalProfile.userId, canonicalProfile.displayName, canonicalProfile.username, canonicalProfile.avatarUrl, canonicalProfile.coverUrl, canonicalProfile.bio]);

  return (
    <section className="tikora-academy-feature" style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', width: '100%', gap: 0 }}>
      <header className="tikora-academy-fullscreen-header"><div><strong>TIKORA ACADEMY</strong><span>Learning, courses and classrooms</span><span role="status" aria-live="polite">{session ? (profileSynced ? 'TIKORA profile synchronized' : 'Synchronizing TIKORA profile…') : 'Sign in to synchronize your TIKORA profile'}</span></div><button type="button" onClick={onClose}>Back to Tikora</button></header>
      {availability === 'checking' && session && <div role="status" style={{ padding: 10, color: 'var(--muted, #6b7280)', fontSize: 13 }}>Checking Academy availability…</div>}
      {availability === 'maintenance' && <div role="alert" style={{ padding: 18, borderRadius: 14, background: 'var(--surface-secondary, #f3f4f6)' }}><strong>Tikora Academy is temporarily unavailable.</strong><p>Academy administrators have paused access for maintenance. Your TIKORA account and other features remain available.</p></div>}
      {availability === 'unavailable' && session && <div role="status" style={{ padding: 10, color: 'var(--muted, #6b7280)', fontSize: 13 }}>Academy service status could not be verified. Course browsing may still be available; live classrooms require the shared provider to be online.</div>}
      {!session && (
        <div role="status" style={{ padding: 16, borderRadius: 12, background: 'var(--surface-secondary, #f3f4f6)' }}>
          <strong>Sign in to Tikora to use Tikora Academy.</strong>
          <p>Your Tikora account is used for Academy access. Course permissions and progress remain Academy-specific.</p>
          <button type="button" onClick={onAuthRequired}>Sign in</button>
        </div>
      )}
      {availability !== 'maintenance' && <iframe
        ref={frame}
        title="Tikora Academy"
        src={ACADEMY_URL}
                allow="camera; microphone; fullscreen; display-capture"
        referrerPolicy="strict-origin"
        style={{ border: 0, borderRadius: 0, width: '100%', flex: 1, minHeight: 'calc(100dvh - 72px)', background: 'transparent' }}
      />}
    </section>
  );
}
