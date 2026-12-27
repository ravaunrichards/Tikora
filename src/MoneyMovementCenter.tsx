import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import './money-movement-center.css';

type TransferRow = {
  id: string;
  sender_user_id: string | null;
  recipient_user_id: string | null;
  amount: number;
  currency_code: string;
  status: string;
  created_at: string;
  transfer_type: string;
};

type Props = { session: Session | null; onClose: () => void };

function money(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value); }
  catch { return currency + ' ' + value.toFixed(2); }
}

export default function MoneyMovementCenter({ session, onClose }: Props) {
  const [currency, setCurrency] = useState('JMD');
  const [balance, setBalance] = useState<number | null>(null);
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [fundingAmount, setFundingAmount] = useState('');
  const [fundingBusy, setFundingBusy] = useState(false);
  const [history, setHistory] = useState<TransferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!supabase || !session) { setLoading(false); return; }
    setLoading(true);
    const [balanceResult, historyResult] = await Promise.all([
      supabase.rpc('money_movement_my_balance', { p_currency_code: currency }),
      supabase.from('money_movement_transfers')
        .select('id,sender_user_id,recipient_user_id,amount,currency_code,status,created_at,transfer_type')
        .or('sender_user_id.eq.' + session.user.id + ',recipient_user_id.eq.' + session.user.id)
        .order('created_at', { ascending: false }).limit(30),
    ]);
    if (!balanceResult.error) setBalance(Number(balanceResult.data ?? 0));
    else setError('Cash balance is not available yet. Complete the account setup first.');
    if (!historyResult.error) setHistory((historyResult.data ?? []) as TransferRow[]);
    else setError('Transfer history is temporarily unavailable.');
    setLoading(false);
  }, [currency, session?.user.id]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!supabase || !session) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('moneyMovement');
    const fundingIntentId = params.get('fundingIntentId');
    if (result === 'success' && fundingIntentId) {
      setMessage('Confirming your PayPal cash-in with the provider…');
      void supabase.functions.invoke('paypal-money-in-capture', {
        body: { fundingIntentId, environment: 'live' },
      }).then(async ({ data, error }) => {
        if (error || data?.status !== 'completed') {
          setError(data?.error || 'Payment confirmation is pending. Do not pay again; refresh shortly.');
          setMessage('');
        } else {
          setMessage('Cash-in completed and posted to your TIKORA cash ledger.');
          setError('');
        }
        const next = new URL(window.location.href);
        ['moneyMovement','fundingIntentId','tikoraFeature'].forEach((key) => next.searchParams.delete(key));
        window.history.replaceState({}, document.title, next.pathname + next.search + next.hash);
        await refresh();
      }).catch(() => setError('Payment confirmation is pending. Do not pay again; refresh shortly.'));
    } else if (result === 'cancel') {
      setMessage('PayPal checkout was cancelled. No cash was credited.');
      const next = new URL(window.location.href);
      ['moneyMovement','fundingIntentId','tikoraFeature'].forEach((key) => next.searchParams.delete(key));
      window.history.replaceState({}, document.title, next.pathname + next.search + next.hash);
    }
  }, [session?.user.id]);



  async function addCash(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session) return;
    const numericAmount = Number(fundingAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1 || Math.round(numericAmount * 100) / 100 !== numericAmount) {
      setError('Enter a valid funding amount.');
      return;
    }
    setFundingBusy(true); setError(''); setMessage('');
    const { data, error: createError } = await supabase.functions.invoke('paypal-money-in-create', {
      body: { amount: numericAmount, currency, requestId: crypto.randomUUID(), environment: 'live' },
    });
    if (createError || typeof data?.approvalUrl !== 'string') {
      setError(data?.error || createError?.message || 'PayPal cash-in could not be started.');
      setFundingBusy(false);
      return;
    }
    window.location.assign(data.approvalUrl);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session) return;
    setSending(true); setError(''); setMessage('');
    const numericAmount = Number(amount);
    if (!/^[a-zA-Z0-9._]{2,30}$/.test(recipientId.replace(/^@/,'')) ||
        !Number.isFinite(numericAmount) || numericAmount <= 0 || Math.round(numericAmount * 100) / 100 !== numericAmount) {
      setError('Enter a valid recipient TIKORA account ID and amount.');
      setSending(false); return;
    }
    const { data: recipient, error: recipientError } = await supabase.from('profiles')
      .select('id').eq('username', recipientId.replace(/^@/, '')).maybeSingle();
    if (recipientError || !recipient?.id || recipient.id === session.user.id) {
      setError('That TIKORA username could not be found. Check the spelling and try again.');
      setSending(false); return;
    }
    const { data, error: transferError } = await supabase.rpc('money_movement_send_internal', {
      p_recipient_user_id: recipient.id,
      p_amount: numericAmount,
      p_currency_code: currency,
      p_idempotency_key: crypto.randomUUID(),
      p_note: note.trim() || null,
    });
    if (transferError) setError(transferError.message.includes('Insufficient settled funds')
      ? 'Insufficient settled cash funds. Tikora coins cannot be used for cash transfers.'
      : transferError.message);
    else {
      setMessage('Transfer recorded. Reference: ' + String(data));
      setRecipientId(''); setAmount(''); setNote('');
      await refresh();
    }
    setSending(false);
  }

  return (
    <section className="money-movement-page">
      <header className="money-movement-header">
        <div><span className="money-movement-eyebrow">TIKORA COMMERCE</span><h1>Money &amp; Transfers</h1><p>Manage cash transfers separately from your Tikora coin wallet.</p></div>
        <button type="button" className="money-movement-close" onClick={onClose}>Back to Tikora</button>
      </header>
      <div className="money-movement-grid">
        <article className="money-movement-card money-movement-balance">
          <span>Available settled cash</span>
          <strong>{loading || balance === null ? '—' : money(balance, currency)}</strong>
          <label htmlFor="money-currency">Currency</label>
          <select id="money-currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
            <option value="JMD">JMD — Jamaican Dollar</option>
            <option value="USD">USD — US Dollar</option>
            <option value="GBP">GBP — Pound Sterling</option>
            <option value="EUR">EUR — Euro</option>
          </select>
          <small>This balance is calculated from settled ledger entries. It is not your coin balance.</small>
        </article>
        <article className="money-movement-card">
          <h2>Send to another TIKORA user</h2>
          <p>Transfers are available only after cash funding, identity checks and internal transfer activation are complete.</p>
          <form onSubmit={addCash} className="money-movement-funding-form">
            <label htmlFor="money-funding-amount">Add cash with PayPal ({currency})</label>
            <input id="money-funding-amount" type="number" min="1" step="0.01" value={fundingAmount} onChange={(event) => setFundingAmount(event.target.value)} placeholder="Amount to add" />
            <button type="submit" disabled={fundingBusy}>{fundingBusy ? 'Connecting to PayPal…' : 'Add cash with PayPal'}</button>
          </form>
          <div className="money-movement-divider"><span>or send cash to a member</span></div>
          <form onSubmit={send}>
            <label htmlFor="money-recipient">Recipient TIKORA username</label>
            <input id="money-recipient" value={recipientId} onChange={(event) => setRecipientId(event.target.value)} placeholder="@username" autoComplete="off" />
            <label htmlFor="money-amount">Amount ({currency})</label>
            <input id="money-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
            <label htmlFor="money-note">Note (optional)</label>
            <input id="money-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={240} placeholder="What is this transfer for?" />
            <button type="submit" disabled={sending || loading || balance === null || balance <= 0}>{sending ? 'Processing…' : 'Send money'}</button>
          </form>
          {error && <p className="money-movement-error" role="alert">{error}</p>}
          {message && <p className="money-movement-success" role="status">{message}</p>}
        </article>
      </div>
      <article className="money-movement-card money-movement-history">
        <div className="money-movement-history-heading"><h2>Recent transfers</h2><button type="button" onClick={() => void refresh()}>Refresh</button></div>
        {loading ? <p>Loading transfer history…</p> : history.length === 0 ? <p>No cash transfers yet. Your existing coin purchases and gifts are shown in the coin wallet, not here.</p> : (
          <div className="money-movement-table-wrap"><table><thead><tr><th>Reference</th><th>Direction</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
            {history.map((item) => <tr key={item.id}><td>{item.id.slice(0, 8).toUpperCase()}</td><td>{item.sender_user_id === session?.user.id ? 'Sent' : 'Received'}</td><td>{money(Number(item.amount), item.currency_code)}</td><td>{item.status.replace(/_/g, ' ')}</td><td>{new Date(item.created_at).toLocaleString()}</td></tr>)}
          </tbody></table></div>
        )}
      </article>
      <p className="money-movement-disclaimer">Bank deposits, mobile-money receiving and cash withdrawals are not available until the relevant provider integrations and regulatory approvals are completed. Never send money to anyone outside TIKORA based on an unverified request.</p>
    </section>
  );
}
