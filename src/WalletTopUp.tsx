import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { tikoraApi } from './lib/api';
import { TikoraIcon3D } from './TikoraIcon3D'

type WalletPackage = {
  id: string;
  label: string;
  coins: number;
  amount: number;
  currency_code: string;
};

type WalletTopUpStatus = 'created' | 'completed' | 'failed' | 'cancelled';
type WalletTopUpSettings = { currency_code: string; price_per_coin: number | null; min_custom_coins: number; max_custom_coins: number; custom_enabled: boolean };

type WalletTransaction = { id: string; transaction_type: string; amount: number; reference_id: string | null; note: string | null; created_at: string }
type WalletTopUpOrder = {
  id: string;
  coins: number;
  amount: number;
  currency_code: string;
  status: WalletTopUpStatus;
  created_at: string;
  credited_at: string | null;
  payment_environment: 'live' | 'sandbox';
};

type Props = {
  open: boolean;
  session: Session | null;
  coinBalance: number;
  walletSynced: boolean;
  onClose: () => void;
  onBalanceUpdated: (balance: number) => void;
  onPaymentReturn: () => void;
  presentation?: 'modal' | 'full' | 'mini';
  profileName?: string;
  username?: string;
  inviteCode?: string;
  onAuthRequired?: () => void;
};

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return currency + ' ' + amount.toFixed(2);
  }
}

function formatHistoryDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function topUpStatusLabel(status: WalletTopUpStatus): string {
  switch (status) {
    case 'completed': return 'Completed';
    case 'failed': return 'Failed';
    case 'cancelled': return 'Cancelled';
    case 'created': return 'Pending';
  }
}

function removePayPalReturnParameters() {
  const url = new URL(window.location.href);
  url.searchParams.delete('paypal');
  url.searchParams.delete('token');
  url.searchParams.delete('PayerID');
  window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
}

export default function WalletTopUp({
  open,
  session: providedSession,
  coinBalance,
  walletSynced,
  onClose,
  onBalanceUpdated,
  onPaymentReturn,
  presentation = 'modal',
  profileName = '',
  username = '',
  inviteCode,
  onAuthRequired = () => undefined,
}: Props) {
  // Resolve the current Supabase session before displaying the sign-in fallback.
  // The parent app can briefly render this feature before its auth listener finishes restoring.
  const [resolvedSession, setResolvedSession] = useState<Session | null>(providedSession);
  useEffect(() => {
    let cancelled = false;
    if (providedSession) {
      setResolvedSession(providedSession);
      return () => { cancelled = true; };
    }
    if (!open || !supabase) return () => { cancelled = true; };
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setResolvedSession(data.session);
    }).catch(() => {
      if (!cancelled) setResolvedSession(null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!cancelled) setResolvedSession(nextSession);
    });
    return () => { cancelled = true; subscription.unsubscribe(); };
  }, [open, providedSession?.user.id]);
  const session = providedSession ?? resolvedSession;
  const isFullPage = presentation === 'full';
  const isMini = presentation === 'mini';
  const [rechargeTab, setRechargeTab] = useState<'Coins' | 'Profile'>('Coins');
  const [inviteCopyMessage, setInviteCopyMessage] = useState('');
  const effectiveInviteCode = inviteCode || (session ? 'TIK' + session.user.id.replace(/-/g, '').slice(0, 8).toUpperCase() : '');
  const rechargeProfileName = profileName || String(session?.user.user_metadata?.display_name ?? session?.user.user_metadata?.full_name ?? session?.user.email ?? 'Tikora member');
  const rechargeUsername = username || String(session?.user.user_metadata?.username ?? '');
  const [packages, setPackages] = useState<WalletPackage[]>([]);
  const [isTikoraAdmin, setIsTikoraAdmin] = useState(false);
  const [sandboxCoinBalance, setSandboxCoinBalance] = useState(0);
  const [paymentEnvironment, setPaymentEnvironment] = useState<'live' | 'sandbox'>('live');
  const [cardCheckoutBusy, setCardCheckoutBusy] = useState(false);
  const effectivePaymentEnvironment = isTikoraAdmin ? paymentEnvironment : 'live';
  const [topUpSettings, setTopUpSettings] = useState<WalletTopUpSettings | null>(null);
  const [purchaseMode, setPurchaseMode] = useState<'package' | 'custom'>('package');
  const [customCoins, setCustomCoins] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [packageError, setPackageError] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [checkoutError, setCheckoutError] = useState(false);
  const [topUpOrders, setTopUpOrders] = useState<WalletTopUpOrder[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [paymentHistoryHidden, setPaymentHistoryHidden] = useState(false);
  const [historyPreferenceLoading, setHistoryPreferenceLoading] = useState(false);
  const nativeStoreBillingRequired = Capacitor.isNativePlatform();
  const customQuickAmounts = [100, 500, 1000, 5000, 10000, 25000]
    .filter((coins) => coins >= (topUpSettings?.min_custom_coins ?? 0) && coins <= (topUpSettings?.max_custom_coins ?? -1));

  const selectedPackage = useMemo(
    () => packages.find((item) => item.id === selectedPackageId) ?? packages[0] ?? null,
    [packages, selectedPackageId],
  );
  const customCoinQuantity = Number(customCoins);
  const customAmount = topUpSettings?.price_per_coin
    ? Math.round(customCoinQuantity * Number(topUpSettings.price_per_coin) * 100) / 100 : 0;
  const customPurchaseValid = Boolean(topUpSettings?.custom_enabled && Number.isSafeInteger(customCoinQuantity) &&
    customCoinQuantity >= topUpSettings.min_custom_coins && customCoinQuantity <= topUpSettings.max_custom_coins && customAmount > 0);

  useEffect(() => {
    if (!open || !session || !supabase) { setPaymentHistoryHidden(false); return; }
    let cancelled = false;
    void (supabase as any).from('wallet_payment_history_preferences')
      .select('hide_payment_history').eq('user_id', session.user.id).maybeSingle()
      .then(({ data, error }: { data: any; error: any }) => {
        if (!cancelled && !error) setPaymentHistoryHidden(Boolean(data?.hide_payment_history));
      });
    return () => { cancelled = true; };
  }, [open, session?.user.id]);

  async function updatePaymentHistoryVisibility(hidden: boolean) {
    if (!session || !supabase) return;
    setHistoryPreferenceLoading(true);
    const { error } = await (supabase as any).rpc('set_wallet_payment_history_visibility', {
      p_user_id: session.user.id, p_hidden: hidden,
    });
    if (error) setHistoryError('Payment-history visibility could not be updated. Please try again.');
    else setPaymentHistoryHidden(hidden);
    setHistoryPreferenceLoading(false);
  }

  async function copyInviteCode() {
    if (!effectiveInviteCode) return;
    try {
      await navigator.clipboard.writeText(effectiveInviteCode);
      setInviteCopyMessage('Invite code copied.');
    } catch {
      setInviteCopyMessage('Copy is unavailable in this browser. Select the code to copy it.');
    }
  }

  useEffect(() => {
    if (!open || !session || !supabase) { setIsTikoraAdmin(false); setPaymentEnvironment('live'); setSandboxCoinBalance(0); return; }
    setSandboxCoinBalance(0);
    let cancelled = false;
    void supabase.rpc('is_tikora_admin').then(async ({ data, error }) => {
      if (cancelled) return;
      const allowed = !error && data === true;
      setIsTikoraAdmin(allowed);
      if (!allowed) { setPaymentEnvironment('live'); setSandboxCoinBalance(0); return; }
      try {
        const sandboxWallet = await tikoraApi<{ coins: number }>('/v1/commerce/paypal/sandbox-wallet', { method: 'POST', body: {} });
        if (!cancelled && Number.isFinite(Number(sandboxWallet?.coins))) setSandboxCoinBalance(Number(sandboxWallet.coins));
      } catch { /* Sandbox balance is optional until the admin sandbox is configured. */ }
    });
    return () => { cancelled = true; };
  }, [open, session?.user.id]);

  useEffect(() => {
    if (!open || !session || !supabase) return;
    let cancelled = false;
    setLoadingPackages(true);
    setPackageError('');

    async function loadPackages() {
      const [packageRows, settingsResult] = await Promise.all([
        tikoraApi<WalletPackage[]>('/v1/commerce/coin-packages').catch(() => null),
        supabase!.from('wallet_topup_settings').select('currency_code, price_per_coin, min_custom_coins, max_custom_coins, custom_enabled')
          .eq('id', true).maybeSingle(),
      ]);
      if (cancelled) return;
      if (!packageRows) {
        setPackages([]);
        setPackageError('Coin packages could not be loaded. Please try again later.');
      } else {
        const rows = packageRows.map((row) => ({
          id: row.id, label: row.label, coins: Number(row.coins), amount: Number(row.amount),
          currency_code: String(row.currency_code).toUpperCase(),
        })).filter((row) => Number.isFinite(row.coins) && row.coins > 0 &&
          Number.isFinite(row.amount) && row.amount > 0 && /^[A-Z]{3}$/.test(row.currency_code));
        setPackages(rows);
        setSelectedPackageId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? '');
      }
      if (!settingsResult.error && settingsResult.data) {
        const settings = {
          currency_code: String(settingsResult.data.currency_code).toUpperCase(),
          price_per_coin: settingsResult.data.price_per_coin == null ? null : Number(settingsResult.data.price_per_coin),
          min_custom_coins: Number(settingsResult.data.min_custom_coins),
          max_custom_coins: Number(settingsResult.data.max_custom_coins),
          custom_enabled: Boolean(settingsResult.data.custom_enabled),
        };
        setTopUpSettings(settings);
        if ((packageRows ?? []).length === 0 && settings.custom_enabled) setPurchaseMode('custom');
      } else setTopUpSettings(null);
      setLoadingPackages(false);
    }

    void loadPackages();
    return () => { cancelled = true; };
  }, [open, session?.user.id]);

  useEffect(() => {
    if (!open || !session || !supabase) {
      setWalletTransactions([]);
      setTransactionsLoading(false);
      setTransactionsError('');
      return;
    }
    let cancelled = false;
    setTransactionsLoading(true);
    setTransactionsError('');
    void supabase.from('wallet_transactions')
      .select('id,transaction_type,amount,reference_id,note,created_at')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(25)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setWalletTransactions([]);
          setTransactionsError('Wallet transaction ledger could not be loaded.');
        } else {
          setWalletTransactions((data ?? []).map(row => ({
            id: row.id,
            transaction_type: row.transaction_type,
            amount: Number(row.amount),
            reference_id: row.reference_id,
            note: row.note,
            created_at: row.created_at,
          })));
        }
        setTransactionsLoading(false);
      });
    return () => { cancelled = true; };
  }, [open, session?.user.id, historyRefreshKey]);

  useEffect(() => {
    if (!open || !session || !supabase) {
      setTopUpOrders([]);
      setHistoryLoading(false);
      setHistoryError('');
      return;
    }
    let cancelled = false;
    setHistoryLoading(true);
    setHistoryError('');

    async function loadTopUpHistory() {
      const { data, error } = await supabase!
        .from('wallet_topup_orders')
        .select('id, coins, amount, currency_code, status, created_at, credited_at, payment_environment')
        .eq('user_id', session!.user.id)
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .limit(10);
      if (cancelled) return;
      if (error) {
        setTopUpOrders([]);
        setHistoryError('Recharge history could not be loaded. Please try again.');
      } else {
        setTopUpOrders((data ?? []).map((row) => ({
          id: row.id,
          coins: Number(row.coins),
          amount: Number(row.amount),
          currency_code: String(row.currency_code).toUpperCase(),
          status: row.status as WalletTopUpStatus,
          created_at: row.created_at,
          credited_at: row.credited_at,
          payment_environment: row.payment_environment === 'sandbox' ? 'sandbox' : 'live',
        })));
      }
      setHistoryLoading(false);
    }

    void loadTopUpHistory();
    return () => { cancelled = true; };
  }, [open, session?.user.id, historyRefreshKey]);




  // PayPal redirects back to the app after approval. Capture it only after the
  // Supabase session is restored, then remove the query token to prevent replay.
  useEffect(() => {
    if (!session || !supabase || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get('paypal');
    const providerOrderId = url.searchParams.get('token');

    if (outcome === 'cancel') {
      removePayPalReturnParameters();
      setCheckoutMessage('Checkout was cancelled. Your wallet has not been charged.');
      setCheckoutError(false);
      onPaymentReturn();
      return;
    }
    if (outcome !== 'success' || !providerOrderId) return;

    removePayPalReturnParameters();
    onPaymentReturn();
    setCheckoutBusy(true);
    setCheckoutMessage('Confirming your secure payment with PayPal…');
    setCheckoutError(false);
    let cancelled = false;

    async function capturePayment() {
      let data: any;
      try { data = await tikoraApi<any>('/v1/commerce/checkout/capture', { method: 'POST', body: { providerOrderId } }); }
      catch (error) { data = { error: error instanceof Error ? error.message : 'Payment status could not be confirmed.' }; }
      if (cancelled) return;
      if (!data?.success || !Number.isFinite(Number(data.coins))) {
        setCheckoutMessage(data?.error ??
          'Payment status could not be confirmed. Do not pay again; contact Tikora support.');
        setCheckoutError(true);
      } else if (data.paymentEnvironment === 'sandbox') {
        const balance = Number(data.sandboxBalance ?? data.coins);
        setSandboxCoinBalance(balance);
        setCheckoutMessage((data.alreadyCredited ? 'Sandbox payment was already recorded. ' : 'Sandbox payment verified. ') + balance.toLocaleString() + ' test coins are in your Sandbox wallet. Your LIVE wallet was not changed.');
        setCheckoutError(false);
      } else {
        onBalanceUpdated(Number(data.coins));
        setCheckoutMessage(data.alreadyCredited
          ? 'This payment was already added to your wallet.'
          : 'Payment confirmed. Your Tikora coins are now available.');
        setCheckoutError(false);
      }
      setCheckoutBusy(false);
      setHistoryRefreshKey((current) => current + 1);
    }

    void capturePayment();
    return () => { cancelled = true; };
  }, [session?.user.id]);

  // WiPay returns the customer to this page with signed transaction details.
  // The server verifies the response hash before any wallet credit is issued.
  useEffect(() => {
    if (!session || !supabase || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('wipay') !== 'return') return;
    const body = {
      status: url.searchParams.get('status') ?? '',
      transaction_id: url.searchParams.get('transaction_id') ?? '',
      order_id: url.searchParams.get('order_id') ?? '',
      total: url.searchParams.get('total') ?? '',
      hash: url.searchParams.get('hash') ?? '',
      currency: url.searchParams.get('currency') ?? '',
      data: url.searchParams.get('data') ?? '',
    };
    url.searchParams.delete('wipay');
    for (const key of ['status','transaction_id','order_id','total','hash','currency','data']) url.searchParams.delete(key);
    window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
    setCheckoutBusy(true);
    setCheckoutMessage('Verifying your secure card payment with WiPay…');
    setCheckoutError(false);
    let cancelled = false;
    void supabase.functions.invoke('wipay-verify-return', { body }).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data?.success) {
        setCheckoutMessage(data?.error ?? error?.message ?? 'Card payment could not be verified. Do not pay again; contact Tikora support.');
        setCheckoutError(true);
      } else if (data.paymentEnvironment === 'sandbox') {
        setSandboxCoinBalance(Number(data.coins ?? 0));
        setCheckoutMessage('Sandbox card payment verified. Your LIVE wallet was not changed.');
        setCheckoutError(false);
      } else {
        onBalanceUpdated(Number(data.coins));
        setCheckoutMessage(data.alreadyCredited ? 'This card payment was already added to your wallet.' : 'Card payment confirmed. Your Tikora coins are now available.');
        setCheckoutError(false);
      }
      setCheckoutBusy(false);
      setHistoryRefreshKey((current) => current + 1);
      onPaymentReturn();
    }).catch(() => {
      if (cancelled) return;
      setCheckoutMessage('Card payment could not be verified. Do not pay again; contact Tikora support.');
      setCheckoutError(true);
      setCheckoutBusy(false);
    });
    return () => { cancelled = true; };
  }, [session?.user.id]);

  async function startCardCheckout() {
    if (nativeStoreBillingRequired || !session || !supabase || (purchaseMode === 'package' && !selectedPackage) || (purchaseMode === 'custom' && !customPurchaseValid) || !walletSynced || checkoutBusy || cardCheckoutBusy) return;
    const checkoutWindow = isMini ? window.open('about:blank', '_blank') : null;
    if (isMini && !checkoutWindow) {
      setCheckoutMessage('Allow pop-ups for Tikora to complete secure card checkout without closing your LIVE.');
      setCheckoutError(true);
      return;
    }
    setCardCheckoutBusy(true);
    setCheckoutMessage('Preparing secure credit/debit card checkout…');
    setCheckoutError(false);
    try {
      const { data, error } = await supabase.functions.invoke('wipay-create-order', {
        body: {
          ...(purchaseMode === 'custom' ? { customCoins: customCoinQuantity } : { packageId: selectedPackage!.id }),
          paymentEnvironment: effectivePaymentEnvironment,
          requestId: crypto.randomUUID(),
        },
      });
      if (error || !data?.approvalUrl) throw new Error(data?.error ?? error?.message ?? 'Secure card checkout could not be started.');
      const approvalUrl = new URL(data.approvalUrl);
      if (approvalUrl.protocol !== 'https:' || !approvalUrl.hostname.endsWith('wipayfinancial.com')) {
        throw new Error('The card provider returned an invalid hosted checkout link.');
      }
      if (isMini && checkoutWindow) {
        checkoutWindow.location.assign(approvalUrl.toString());
        setCheckoutMessage('Secure card checkout opened separately. Complete payment there, then return to LIVE.');
        setCheckoutError(false);
      } else window.location.assign(approvalUrl.toString());
    } catch (error) {
      try { checkoutWindow?.close(); } catch { /* Provider tab may already be navigating. */ }
      setCheckoutMessage(error instanceof Error ? error.message : 'Secure card checkout could not be started.');
      setCheckoutError(true);
    } finally {
      setCardCheckoutBusy(false);
    }
  }

  async function startCheckout() {
    if (nativeStoreBillingRequired || !session || !supabase || (purchaseMode === 'package' && !selectedPackage) || (purchaseMode === 'custom' && !customPurchaseValid) || !walletSynced || checkoutBusy) return;
    const checkoutWindow = isMini ? window.open('about:blank', '_blank') : null;
    if (isMini && !checkoutWindow) {
      setCheckoutMessage('Allow pop-ups for Tikora to complete checkout without closing your LIVE.');
      setCheckoutError(true);
      return;
    }
    setCheckoutBusy(true);
    setCheckoutMessage('Creating your secure checkout…');
    setCheckoutError(false);
    try {
      const data = await tikoraApi<{ approvalUrl?: string; error?: string }>('/v1/commerce/checkout/orders', {
        method: 'POST',
        body: {
          ...(purchaseMode === 'custom' ? { customCoins: customCoinQuantity } : { packageId: selectedPackage!.id }),
          checkoutMode: 'redirect',
          paymentEnvironment: effectivePaymentEnvironment,
          requestId: crypto.randomUUID(),
        },
      });
      if (!data?.approvalUrl || typeof data.approvalUrl !== 'string') {
        throw new Error(data?.error ?? 'Secure checkout could not be started.');
      }
      const approvalUrl = new URL(data.approvalUrl);
      if (approvalUrl.protocol !== 'https:' ||
          !['www.paypal.com', 'www.sandbox.paypal.com'].includes(approvalUrl.hostname)) {
        throw new Error('The checkout provider returned an invalid approval link.');
      }
      if (isMini && checkoutWindow) {
        checkoutWindow.location.assign(approvalUrl.toString());
        setCheckoutMessage('Secure checkout opened in a separate tab. Complete payment there, then return to LIVE; your Tikora balance will synchronize automatically.');
        setCheckoutError(false);
        setCheckoutBusy(false);
      } else window.location.assign(approvalUrl.toString());
    } catch (error) {
      try { checkoutWindow?.close(); } catch { /* A provider tab may already be navigating. */ }
      setCheckoutMessage(error instanceof Error ? error.message : 'Secure checkout could not be started.');
      setCheckoutError(true);
      setCheckoutBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className={isFullPage ? 'recharge-page-shell' : isMini ? 'modal-backdrop wallet-live-backdrop' : 'modal-backdrop wallet-standard-backdrop'}
      onMouseDown={(event) => {
        if (!isFullPage && event.target === event.currentTarget && !checkoutBusy) onClose();
      }}
    >
      <div className={isFullPage ? 'recharge-page-content wallet-modal' : 'modal-card wallet-modal' + (isMini ? ' wallet-modal-mini' : '')}>
        {isFullPage && <header className="recharge-full-header">
          <div className="recharge-brand-lockup"><img src="/assets/brand/tikora-symbol.png" alt="" /><span><strong>TIKORA</strong><small>Recharge Centre</small></span></div>
          <button type="button" onClick={onClose}>Back to Tikora</button>
        </header>}
        <div className="modal-heading recharge-heading">
          <div>
            <div className="eyebrow">{isFullPage ? 'GET COINS' : isMini ? 'TIKORA LIVE RECHARGE' : 'TIKORA WALLET'}</div>
            <h2>{isFullPage ? 'Recharge your coins.' : isMini ? 'Get coins without leaving LIVE.' : 'Recharge & get coins.'}</h2>
            <p>{isMini ? 'Choose a package and return straight to the LIVE.' : 'Choose a coin package or enter a custom amount for your Tikora wallet.'}</p>
          </div>
          {!isFullPage && <button className="modal-close" type="button" onClick={onClose} disabled={checkoutBusy}>×</button>}
        </div>

        <div className="wallet-balance-panel">
          <span><TikoraIcon3D name="coin" size={28} /></span>
          <div><small>AVAILABLE COIN BALANCE</small><strong>{coinBalance.toLocaleString()} <em>Tikora Coins</em></strong></div>
        </div>

        {!nativeStoreBillingRequired && <div className="wallet-web-savings"><strong>Save around 25% with a lower third-party service fee*</strong><small>*Actual savings depend on your region, payment provider, taxes and final checkout fees. The exact total is shown before payment.</small></div>}
        {isFullPage && session && <div className="recharge-page-tabs" role="tablist" aria-label="Recharge sections">
          <button type="button" role="tab" aria-selected={rechargeTab === 'Coins'} className={rechargeTab === 'Coins' ? 'active' : ''} onClick={() => setRechargeTab('Coins')}><TikoraIcon3D name="coin" size={20} /> Coins</button>
          <button type="button" role="tab" aria-selected={rechargeTab === 'Profile'} className={rechargeTab === 'Profile' ? 'active' : ''} onClick={() => setRechargeTab('Profile')}><TikoraIcon3D name="profile" size={20} /> Profile</button>
        </div>}

        {isFullPage && rechargeTab === 'Profile' ? (
          <section className="recharge-profile-tab" aria-label="Tikora profile and invite rewards">
            <article className="recharge-account-card">
              <span className="recharge-account-avatar">{rechargeProfileName.trim().slice(0, 1).toUpperCase() || 'T'}</span>
              <div><small>PROFILE</small><strong>{rechargeProfileName}</strong><span>{rechargeUsername ? '@' + rechargeUsername : session?.user.email ?? 'Tikora account'}</span></div>
              <span className="recharge-account-balance"><TikoraIcon3D name="coin" size={18} /> {coinBalance.toLocaleString()}</span>
            </article>
            <article className="recharge-invite-card">
              <div className="recharge-invite-heading"><div><small>GROW WITH TIKORA</small><h3>Invite &amp; get rewards <span>›</span></h3></div><TikoraIcon3D name="friends" size={34} /></div>
              <p>Share your Tikora invite code with friends. Referral reward tracking will activate when Tikora's invitation programme is enabled.</p>
              <div className="recharge-invite-code"><span>{effectiveInviteCode || 'SIGN IN TO GET YOUR CODE'}</span><button type="button" onClick={() => void copyInviteCode()} disabled={!effectiveInviteCode}>Copy code</button></div>
              {inviteCopyMessage && <small className="recharge-copy-status" role="status">{inviteCopyMessage}</small>}
            </article>
          </section>
        ) : session ? (
          <div className="wallet-checkout">
            {isTikoraAdmin && <label className="wallet-payment-environment">Payment environment <select value={paymentEnvironment} onChange={(event) => { setPaymentEnvironment(event.target.value as 'live' | 'sandbox'); setCheckoutMessage(''); setCheckoutError(false); }} disabled={checkoutBusy}><option value="live">LIVE — real payments</option><option value="sandbox">SANDBOX — test payments only</option></select></label>}
            {effectivePaymentEnvironment === 'sandbox' && <><p className="wallet-demo-note" role="status">Sandbox testing only. Test transactions do not charge real money and cannot credit LIVE orders.</p><div className="wallet-balance-panel"><span><TikoraIcon3D name="coin" size={28} /></span><div><small>SANDBOX TEST BALANCE</small><strong>{sandboxCoinBalance.toLocaleString()} <em>test coins</em></strong></div></div></>}
            <div className="wallet-secure-heading">
              <span className="wallet-secure-icon"><TikoraIcon3D name="shield" size={22} /></span>
              <div><strong>Get Tikora coins</strong><small>{nativeStoreBillingRequired ? 'Store billing setup required for this app' : 'Secure payment hosted by PayPal'}</small></div>
            </div>

            {!walletSynced && <p className="wallet-demo-note" role="status">Your wallet is still synchronizing. Checkout will be available when your balance is verified.</p>}
            {nativeStoreBillingRequired && <p className="wallet-store-billing-note" role="status">Coin purchases are temporarily unavailable in this installed app. Tikora must enable the platform's in-app billing before purchases can be offered here. No payment will be redirected to PayPal from this app.</p>}
            {loadingPackages && <p className="wallet-payment-status" role="status">Loading available coin packages…</p>}
            {packageError && <p className="wallet-payment-error" role="alert">{packageError}</p>}

            {!loadingPackages && !packageError && packages.length === 0 && !topUpSettings?.custom_enabled && (
              <p className="wallet-demo-note">
                Coin purchases are not available yet. Tikora must configure and activate its coin packages and PayPal merchant checkout before accepting payments.
              </p>
            )}

            {(packages.length > 0 || topUpSettings?.custom_enabled) && (
              <>
                {topUpSettings?.custom_enabled && <div className="wallet-purchase-modes" role="tablist" aria-label="Coin purchase type">
                  <button type="button" className={purchaseMode === 'package' ? 'active' : ''} onClick={() => setPurchaseMode('package')}>Coin packages</button>
                  <button type="button" className={purchaseMode === 'custom' ? 'active' : ''} onClick={() => setPurchaseMode('custom')}>Custom amount</button>
                </div>}
                {purchaseMode === 'package' && packages.length > 0 && <>
                <div className="wallet-package-list" role="radiogroup" aria-label="Choose a Tikora coin package">
                  {packages.map((item) => (
                    <label className={selectedPackage?.id === item.id ? 'wallet-package selected' : 'wallet-package'} key={item.id}>
                      <input
                        type="radio"
                        name="wallet-package"
                        value={item.id}
                        checked={selectedPackage?.id === item.id}
                        onChange={() => setSelectedPackageId(item.id)}
                      />
                      <span className="wallet-package-coin"><TikoraIcon3D name="coin" size={28} /></span>
                      <span><strong>{item.coins.toLocaleString()} coins</strong><small>{item.label}</small></span>
                      <b>{formatMoney(item.amount, item.currency_code)}</b>
                    </label>
                  ))}
                </div>


                <div className="wallet-total">
                  <span>Total</span>
                  <strong>{selectedPackage ? formatMoney(selectedPackage.amount, selectedPackage.currency_code) : '—'}</strong>
                </div>

                </>}
                {purchaseMode === 'custom' && topUpSettings?.custom_enabled && <div className="wallet-custom-purchase">
                  <label htmlFor="wallet-custom-coins"><TikoraIcon3D name="coin" size={19} /> Enter coin quantity</label>
                  <input id="wallet-custom-coins" type="number" min={topUpSettings.min_custom_coins} max={topUpSettings.max_custom_coins} step="1" inputMode="numeric" value={customCoins} onChange={(event) => setCustomCoins(event.target.value)} placeholder={`Between ${topUpSettings.min_custom_coins.toLocaleString()} and ${topUpSettings.max_custom_coins.toLocaleString()}`} />
                  <small>Minimum {topUpSettings.min_custom_coins.toLocaleString()} · Maximum {topUpSettings.max_custom_coins.toLocaleString()} coins</small>
                  {customQuickAmounts.length > 0 && <div className="wallet-custom-quick-picks" aria-label="Suggested custom coin quantities">
                    {customQuickAmounts.map((amount) => <button key={amount} type="button" className={customCoinQuantity === amount ? 'selected' : ''} aria-pressed={customCoinQuantity === amount} onClick={() => setCustomCoins(String(amount))}>{amount.toLocaleString()}</button>)}
                  </div>}
                  <div className="wallet-total"><span>Estimated total</span><strong>{customPurchaseValid ? formatMoney(customAmount, topUpSettings.currency_code) : '—'}</strong></div>
                  {!customPurchaseValid && <p className="wallet-demo-note">Enter a whole coin quantity within the allowed range. The final price is calculated securely by Tikora.</p>}
                </div>}
                {!nativeStoreBillingRequired && <div className="wallet-payment-options" aria-label="Choose payment method">
                  <section className="wallet-payment-method wallet-paypal-section" aria-label="Pay with PayPal">
                    <div className="wallet-paypal-horizontal-copy"><strong>PayPal Wallet</strong><small>Sign in to PayPal and approve your payment. Tikora verifies the payment when you return.</small></div>
                    <button className="button button-primary wallet-pay-button" type="button" onClick={() => void startCheckout()} disabled={!walletSynced || checkoutBusy || cardCheckoutBusy || !isSupabaseConfigured || (purchaseMode === 'package' ? !selectedPackage : !customPurchaseValid)}>
                      {checkoutBusy ? 'Please wait…' : 'Continue with PayPal'}
                    </button>
                  </section>
                  <section className="wallet-payment-method wallet-card-section" aria-label="Pay with credit or debit card">
                    <div className="wallet-paypal-horizontal-copy"><strong>Credit or Debit Card</strong><small>Visa and Mastercard via WiPay's secure hosted card form. Your card details are entered on WiPay, not stored by Tikora.</small></div>
                    <button className="button button-secondary wallet-pay-button" type="button" onClick={() => void startCardCheckout()} disabled={!walletSynced || checkoutBusy || cardCheckoutBusy || (purchaseMode === 'package' ? !selectedPackage : !customPurchaseValid)}>
                      {cardCheckoutBusy ? 'Please wait…' : 'Continue with Card'}
                    </button>
                  </section>
                </div>}

              </>
            )}

            {checkoutMessage && <p className={checkoutError ? 'wallet-payment-error' : 'wallet-payment-status'} role="status">{checkoutMessage}</p>}

            {!isMini && <>
            {paymentHistoryHidden ? (
              <section className="wallet-history" aria-label="Payment history visibility">
                <div className="wallet-history-heading"><strong>Payment history is hidden</strong><span>Private display setting</span></div>
                <p className="wallet-history-empty">Your recharge and wallet transaction history is retained securely but hidden from this screen.</p>
                <button type="button" className="button button-secondary" disabled={historyPreferenceLoading} onClick={() => void updatePaymentHistoryVisibility(false)}>{historyPreferenceLoading ? 'Updating…' : 'Show payment history'}</button>
              </section>
            ) : <>
            <section className="wallet-history" aria-labelledby="wallet-history-title">
              <div className="wallet-history-heading">
                <strong id="wallet-history-title">Recent recharges</strong>
                <span>Latest 10</span>
              </div>
              {historyLoading && <p className="wallet-payment-status" role="status">Loading recharge history…</p>}
              {historyError && <p className="wallet-payment-error" role="alert">{historyError}</p>}
              {!historyLoading && !historyError && topUpOrders.length === 0 && (
                <p className="wallet-history-empty">No recharge activity yet.</p>
              )}
              {topUpOrders.length > 0 && (
                <div className="wallet-history-list">
                  {topUpOrders.map((order) => (
                    <article className="wallet-history-row" key={order.id}>
                      <div className="wallet-history-details">
                        <strong><TikoraIcon3D name="coin" size={15} /> {order.coins.toLocaleString()} coins</strong>
                        <small>{formatHistoryDate(order.created_at)}{isTikoraAdmin && order.payment_environment === 'sandbox' ? ' · Sandbox test' : ''}</small>
                      </div>
                      <div className="wallet-history-payment">
                        <strong>{formatMoney(order.amount, order.currency_code)}</strong>
                        <span className={'wallet-history-state wallet-history-state-' + order.status}>
                          {topUpStatusLabel(order.status)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="wallet-history" aria-labelledby="wallet-ledger-title">
              <div className="wallet-history-heading">
                <strong id="wallet-ledger-title">Wallet transaction ledger</strong>
                <span>Latest 25</span>
              </div>
              {transactionsLoading && <p className="wallet-payment-status" role="status">Loading wallet transactions…</p>}
              {transactionsError && <p className="wallet-payment-error" role="alert">{transactionsError}</p>}
              {!transactionsLoading && !transactionsError && walletTransactions.length === 0 && (
                <p className="wallet-history-empty">No wallet transactions recorded yet.</p>
              )}
              {walletTransactions.length > 0 && <div className="wallet-history-list">
                {walletTransactions.map(transaction => (
                  <article className="wallet-history-row" key={transaction.id}>
                    <div className="wallet-history-details">
                      <strong>{(transaction.note || transaction.transaction_type.replaceAll('_', ' ')).slice(0, 90)}</strong>
                      <small>{formatHistoryDate(transaction.created_at)} · Ref {transaction.id.slice(0, 8).toUpperCase()}</small>
                    </div>
                    <div className="wallet-history-payment">
                      <strong><TikoraIcon3D name="coin" size={15} /> {transaction.amount > 0 ? '+' : ''}{transaction.amount.toLocaleString()} coins</strong>
                      <span className={'wallet-history-state ' + (transaction.amount >= 0 ? 'wallet-history-state-completed' : 'wallet-history-state-failed')}>
                        {transaction.transaction_type.replaceAll('_', ' ')}
                      </span>
                    </div>
                  </article>
                ))}
              </div>}
            </section>
            <div className="wallet-history-heading">
              <span>History visibility</span>
              <button type="button" className="button button-secondary" disabled={historyPreferenceLoading} onClick={() => void updatePaymentHistoryVisibility(true)}>{historyPreferenceLoading ? 'Updating…' : 'Hide payment history'}</button>
            </div>
            </>}
            </>}
          </div>
        ) : (
          <div className="wallet-signin-recharge" role="region" aria-label="Sign in to Tikora Recharge">
            <TikoraIcon3D name="shield" size={28} />
            <strong>Sign in to recharge.</strong>
            <p>Use your Tikora account to view your balance, select coin packages and complete secure checkout.</p>
            <button type="button" className="button button-primary" onClick={onAuthRequired}>Sign in to Tikora</button>
            <small>Offline preview balances and demo coin credits are disabled.</small>
          </div>
        )}
      </div>
    </div>
  );
}
