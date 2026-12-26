import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import WalletTopUp from '../src/WalletTopUp';
import { isSupabaseConfigured, signInToTikoraAccount, supabase } from '../src/lib/supabase';

const appUrl = String(import.meta.env.VITE_TIKORA_APP_URL || 'https://tikora-main.onrender.com').replace(/\/$/, '');

export default function RechargePortal() {
  const [session, setSession] = useState<Session | null>(null);
  const [coinBalance, setCoinBalance] = useState(0);
  const [walletSynced, setWalletSynced] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError('Tikora could not restore your account session. Sign in again.');
      setSession(data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session) {
      setCoinBalance(0);
      setWalletSynced(false);
      return;
    }
    let active = true;
    const client = supabase;
    setWalletSynced(false);
    void client.from('wallets').select('coins').eq('user_id', session.user.id).maybeSingle().then(({ data, error: walletError }) => {
      if (!active) return;
      if (walletError || !data) {
        setWalletSynced(false);
        setError(walletError ? 'Tikora could not synchronize your wallet.' : 'Your Tikora wallet has not been initialized yet.');
      } else {
        setCoinBalance(Number(data.coins) || 0);
        setWalletSynced(true);
      }
    });
    const channel = client.channel('tikora-recharge-portal-' + session.user.id)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'wallets',
        filter: 'user_id=eq.' + session.user.id,
      }, (payload) => {
        const nextCoins = Number((payload.new as { coins?: number }).coins);
        if (active && Number.isFinite(nextCoins)) setCoinBalance(nextCoins);
      })
      .subscribe();
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [session?.user.id]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const nextSession = await signInToTikoraAccount(email, password);
      setSession(nextSession);
      setPassword('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tikora could not sign you in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <main className="recharge-portal-auth-shell">
        <section className="recharge-portal-auth-card">
          <img src="/assets/brand/tikora-symbol.png" alt="" />
          <p className="eyebrow">TIKORA RECHARGE</p>
          <h1>Recharge is being connected.</h1>
          <p>The Recharge service needs the same public Supabase URL and publishable key as your Tikora deployment before accounts and checkout can load.</p>
          <a href={appUrl}>Return to Tikora</a>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="recharge-portal-auth-shell">
        <section className="recharge-portal-auth-card">
          <div className="recharge-portal-brand"><img src="/assets/brand/tikora-symbol.png" alt="" /><span><strong>TIKORA</strong><small>Recharge Centre</small></span></div>
          <p className="eyebrow">GET COINS</p>
          <h1>Sign in to recharge.</h1>
          <p>Use the same Tikora account that should receive the coins. Your balance, packages and payment history stay connected to your Tikora wallet.</p>
          <form onSubmit={signIn}>
            <label htmlFor="recharge-email">Email address</label>
            <input id="recharge-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
            <label htmlFor="recharge-password">Password</label>
            <input id="recharge-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            {error && <p className="recharge-portal-error" role="alert">{error}</p>}
            <button type="submit" disabled={busy || !email.trim() || !password}>{busy ? 'Signing in…' : 'Continue to Recharge'}</button>
          </form>
          <a href={appUrl}>Back to Tikora</a>
          <small className="recharge-portal-security">Secure authentication through your Tikora account. Tikora does not store PayPal-hosted card details.</small>
        </section>
      </main>
    );
  }

  return (
    <WalletTopUp
      open
      presentation="full"
      session={session}
      coinBalance={coinBalance}
      walletSynced={walletSynced}
      onClose={() => { window.location.assign(appUrl); }}
      onBalanceUpdated={(balance) => { setCoinBalance(balance); setWalletSynced(true); }}
      onPaymentReturn={() => undefined}
      profileName={String(session.user.user_metadata?.display_name ?? session.user.user_metadata?.full_name ?? session.user.email ?? 'Tikora member')}
      username={String(session.user.user_metadata?.username ?? '')}
      inviteCode={'TIK' + session.user.id.replace(/-/g, '').slice(0, 8).toUpperCase()}
    />
  );
}
