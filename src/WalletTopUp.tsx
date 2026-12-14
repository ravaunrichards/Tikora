import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type WalletPackage = {
  id: string;
  label: string;
  coins: number;
  amount: number;
  currency_code: string;
};

type Props = {
  open: boolean;
  session: Session | null;
  coinBalance: number;
  walletSynced: boolean;
  onClose: () => void;
  onBalanceUpdated: (balance: number) => void;
  onPaymentReturn: () => void;
  onAddPreviewCoins: () => void;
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

function removePayPalReturnParameters() {
  const url = new URL(window.location.href);
  url.searchParams.delete('paypal');
  url.searchParams.delete('token');
  url.searchParams.delete('PayerID');
  window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
}

export default function WalletTopUp({
  open,
  session,
  coinBalance,
  walletSynced,
  onClose,
  onBalanceUpdated,
  onPaymentReturn,
  onAddPreviewCoins,
}: Props) {
  const [packages, setPackages] = useState<WalletPackage[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [packageError, setPackageError] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [checkoutError, setCheckoutError] = useState(false);

  const selectedPackage = useMemo(
    () => packages.find((item) => item.id === selectedPackageId) ?? packages[0] ?? null,
    [packages, selectedPackageId],
  );

  useEffect(() => {
    if (!open || !session || !supabase) return;
    let cancelled = false;
    setLoadingPackages(true);
    setPackageError('');

    async function loadPackages() {
      const { data, error } = await supabase!
        .from('wallet_topup_packages')
        .select('id, label, coins, amount, currency_code')
        .eq('active', true)
        .order('display_order', { ascending: true });
      if (cancelled) return;
      if (error) {
        setPackages([]);
        setPackageError('Coin packages could not be loaded. Please try again later.');
      } else {
        const rows = (data ?? []).map((row) => ({
          id: row.id,
          label: row.label,
          coins: Number(row.coins),
          amount: Number(row.amount),
          currency_code: String(row.currency_code).toUpperCase(),
        })).filter((row) => Number.isFinite(row.coins) && row.coins > 0 &&
          Number.isFinite(row.amount) && row.amount > 0 && /^[A-Z]{3}$/.test(row.currency_code));
        setPackages(rows);
        setSelectedPackageId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? '');
      }
      setLoadingPackages(false);
    }

    void loadPackages();
    return () => { cancelled = true; };
  }, [open, session?.user.id]);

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
      const { data, error } = await supabase!.functions.invoke('paypal-capture-order', {
        body: { providerOrderId },
      });
      if (cancelled) return;
      if (error || !data?.success || !Number.isFinite(Number(data.coins))) {
        setCheckoutMessage(data?.error ?? error?.message ??
          'Payment status could not be confirmed. Do not pay again; contact Tikora support.');
        setCheckoutError(true);
      } else {
        onBalanceUpdated(Number(data.coins));
        setCheckoutMessage(data.alreadyCredited
          ? 'This payment was already added to your wallet.'
          : 'Payment confirmed. Your Tikora coins are now available.');
        setCheckoutError(false);
      }
      setCheckoutBusy(false);
    }

    void capturePayment();
    return () => { cancelled = true; };
  }, [session?.user.id]);

  async function startCheckout() {
    if (!session || !supabase || !selectedPackage || !walletSynced || checkoutBusy) return;
    setCheckoutBusy(true);
    setCheckoutMessage('Creating your secure checkout…');
    setCheckoutError(false);
    try {
      const { data, error } = await supabase.functions.invoke('paypal-create-order', {
        body: {
          packageId: selectedPackage.id,
          requestId: crypto.randomUUID(),
        },
      });
      if (error || !data?.approvalUrl || typeof data.approvalUrl !== 'string') {
        throw new Error(data?.error ?? error?.message ?? 'Secure checkout could not be started.');
      }
      const approvalUrl = new URL(data.approvalUrl);
      if (approvalUrl.protocol !== 'https:' ||
          !['www.paypal.com', 'www.sandbox.paypal.com'].includes(approvalUrl.hostname)) {
        throw new Error('The checkout provider returned an invalid approval link.');
      }
      window.location.assign(approvalUrl.toString());
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : 'Secure checkout could not be started.');
      setCheckoutError(true);
      setCheckoutBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !checkoutBusy) onClose();
    }}>
      <div className="modal-card wallet-modal">
        <div className="modal-heading">
          <div>
            <div className="eyebrow">TIKORA WALLET</div>
            <h2>Your coins.</h2>
            <p>Celebrate the creators who make your day.</p>
          </div>
          <button className="modal-close" type="button" onClick={onClose} disabled={checkoutBusy}>×</button>
        </div>

        <div className="wallet-balance-panel">
          <span>◈</span>
          <div><small>AVAILABLE BALANCE</small><strong>{coinBalance.toLocaleString()} <em>coins</em></strong></div>
        </div>

        {session ? (
          <div className="wallet-checkout">
            <div className="wallet-secure-heading">
              <span className="wallet-secure-icon">⌑</span>
              <div><strong>Pay with credit or debit card</strong><small>Secure payment hosted by PayPal</small></div>
            </div>

            {!walletSynced && <p className="wallet-demo-note" role="status">Your wallet is still synchronizing. Checkout will be available when your balance is verified.</p>}
            {loadingPackages && <p className="wallet-payment-status" role="status">Loading available coin packages…</p>}
            {packageError && <p className="wallet-payment-error" role="alert">{packageError}</p>}

            {!loadingPackages && !packageError && packages.length === 0 && (
              <p className="wallet-demo-note">
                Coin purchases are not available yet. Tikora must configure and activate its coin packages and PayPal merchant checkout before accepting payments.
              </p>
            )}

            {packages.length > 0 && (
              <>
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
                      <span><strong>{item.coins.toLocaleString()} coins</strong><small>{item.label}</small></span>
                      <b>{formatMoney(item.amount, item.currency_code)}</b>
                    </label>
                  ))}
                </div>

                <div className="wallet-payment-method">
                  <span className="wallet-card-symbol">▰</span>
                  <div><strong>Debit / credit card</strong><small>Enter card details only on PayPal’s secure checkout page.</small></div>
                  <span className="wallet-redirect-mark">↗</span>
                </div>

                <label className="wallet-save-card" aria-disabled="true">
                  <input type="checkbox" disabled />
                  <span>Save this card for next time</span>
                  <small>Not available in this hosted checkout.</small>
                </label>

                <div className="wallet-total">
                  <span>Total</span>
                  <strong>{selectedPackage ? formatMoney(selectedPackage.amount, selectedPackage.currency_code) : '—'}</strong>
                </div>

                <button
                  className="button button-primary full-button wallet-pay-button"
                  type="button"
                  onClick={() => void startCheckout()}
                  disabled={!selectedPackage || !walletSynced || checkoutBusy || !isSupabaseConfigured}
                >
                  {checkoutBusy ? 'Please wait…' : 'Secure payment →'}
                </button>
              </>
            )}

            <p className="wallet-card-safety">
              Tikora never collects or stores your card number, expiration date or security code. PayPal handles card entry and payment authorization on its hosted page. Card checkout availability depends on PayPal eligibility for the merchant and buyer accounts.
            </p>
            {checkoutMessage && <p className={checkoutError ? 'wallet-payment-error' : 'wallet-payment-status'} role="status">{checkoutMessage}</p>}
          </div>
        ) : (
          <>
            <div className="wallet-demo-note">Offline preview wallet. Preview coins have no cash value and cannot be transferred or withdrawn.</div>
            <button className="button button-primary full-button" type="button" onClick={onAddPreviewCoins}>＋ Add 1,000 preview coins</button>
            <p className="demo-caption">No real payment is taken.</p>
          </>
        )}
      </div>
    </div>
  );
}
