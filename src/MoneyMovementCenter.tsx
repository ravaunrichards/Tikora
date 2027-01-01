import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import FinancialProductsHub from './FinancialProductsHub';
import './money-movement-center.css';

type TransferRow = {
  id: string;
  sender_user_id: string | null;
  recipient_user_id: string | null;
  amount: number;
  fee_amount: number;
  currency_code: string;
  status: string;
  created_at: string;
  completed_at: string | null;
  transfer_type: string;
  provider_id: string;
};

type CashAccountRow = {
  id: string;
  currency_code: string;
  account_status: string;
  account_type: string;
  created_at: string;
  balance: number | null;
};

type PayHarborTab = 'products' | 'overview' | 'accounts' | 'transfers' | 'statements' | 'cards' | 'services';
type Props = { session: Session | null; onClose: () => void; onNavigate?: (screen: string) => void };

function money(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value); }
  catch { return currency + ' ' + value.toFixed(2); }
}

function csvCell(value: string | number | null | undefined) {
  const raw = value === null || value === undefined ? '' : String(value);
  return '"' + raw.replace(/"/g, '""') + '"';
}

function downloadTransferCsv(rows: TransferRow[], fileName: string, currentUserId: string) {
  const headers = ['Reference', 'Created at', 'Completed at', 'Direction', 'Transfer type', 'Provider', 'Amount', 'Fee', 'Currency', 'Status'];
  const lines = rows.map((item) => [
    item.id,
    item.created_at,
    item.completed_at ?? '',
    item.sender_user_id === currentUserId ? 'Sent' : 'Received',
    item.transfer_type,
    item.provider_id,
    Number(item.amount).toFixed(2),
    Number(item.fee_amount ?? 0).toFixed(2),
    item.currency_code,
    item.status,
  ].map(csvCell).join(','));
  const csv = [headers.map(csvCell).join(','), ...lines].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function shortDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
}

const navigation: { id: PayHarborTab; label: string; description: string }[] = [
  { id: 'products', label: 'Financial Hub', description: 'Payments, products and services' },
  { id: 'overview', label: 'Overview', description: 'Your financial snapshot' },

  { id: 'accounts', label: 'Accounts', description: 'Cash ledger accounts' },
  { id: 'transfers', label: 'Transfers', description: 'Fund and move settled cash' },
  { id: 'statements', label: 'Statements', description: 'Filter and export activity' },
  { id: 'cards', label: 'Cards', description: 'Card issuer services' },
  { id: 'services', label: 'Services', description: 'Financial partner products' },
];

export default function MoneyMovementCenter({ session, onClose, onNavigate }: Props) {
  const db = supabase as any;
  const [tab, setTab] = useState<PayHarborTab>('products');
  const [showCardBack, setShowCardBack] = useState(false);
  const [currency, setCurrency] = useState('JMD');
  const [balance, setBalance] = useState<number | null>(null);
  const [accounts, setAccounts] = useState<CashAccountRow[]>([]);
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [fundingAmount, setFundingAmount] = useState('');
  const [fundingBusy, setFundingBusy] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [payoutEmail, setPayoutEmail] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutAuthorizationId, setPayoutAuthorizationId] = useState('');
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [approvalUserId, setApprovalUserId] = useState('');
  const [approvalEmail, setApprovalEmail] = useState('');
  const [approvalAmount, setApprovalAmount] = useState('');
  const [approvalReason, setApprovalReason] = useState('');
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [history, setHistory] = useState<TransferRow[]>([]);
  const [historyStatus, setHistoryStatus] = useState('all');
  const [historyCurrency, setHistoryCurrency] = useState('all');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!db || !session) { setLoading(false); return; }
    setLoading(true);
    const [balanceResult, historyResult, accountsResult] = await Promise.all([
      db.rpc('money_movement_my_balance', { p_currency_code: currency }),
      db.from('money_movement_transfers')
        .select('id,sender_user_id,recipient_user_id,amount,fee_amount,currency_code,status,created_at,completed_at,transfer_type,provider_id')
        .or('sender_user_id.eq.' + session.user.id + ',recipient_user_id.eq.' + session.user.id)
        .order('created_at', { ascending: false }).limit(100),
      db.from('money_movement_accounts')
        .select('id,currency_code,account_status,account_type,created_at')
        .order('created_at', { ascending: false }).limit(50),
    ]);
    if (!balanceResult.error) setBalance(Number(balanceResult.data ?? 0));
    else setError('Cash balance is not available yet. Complete the account setup first.');
    if (!historyResult.error) setHistory((historyResult.data ?? []) as TransferRow[]);
    else setError('Transfer history is temporarily unavailable.');
    if (!accountsResult.error) {
      const rows = (accountsResult.data ?? []) as Omit<CashAccountRow, 'balance'>[];
      const activeCurrencies = Array.from(new Set(rows.filter((row) => row.account_status === 'open').map((row) => row.currency_code)));
      const balanceResults = await Promise.all(activeCurrencies.map((code) => db.rpc('money_movement_my_balance', { p_currency_code: code })));
      const balanceByCurrency = new Map<string, number>();
      activeCurrencies.forEach((code, index) => {
        const result = balanceResults[index];
        if (!result?.error) balanceByCurrency.set(code, Number(result?.data ?? 0));
      });
      setAccounts(rows.map((row) => ({
        ...row,
        balance: row.account_status === 'open' ? (balanceByCurrency.get(row.currency_code) ?? null) : null,
      })));
    } else {
      setAccounts([]);
      setError('Account information is temporarily unavailable.');
    }
    setLoading(false);
  }, [currency, session?.user.id]);

  useEffect(() => { if (tab !== 'products') void refresh(); }, [refresh, tab]);
  useEffect(() => {
    if (!supabase || !session) return;
    void db.rpc('tikora_admin_portal_is_owner').then(({ data, error }: { data: any; error: any }) => setIsOwner(!error && data === true));
  }, [session?.user.id]);

  useEffect(() => {
    if (!supabase || !session) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('moneyMovement');
    const fundingIntentId = params.get('fundingIntentId');
    if (result === 'success' && fundingIntentId) {
      setMessage('Confirming your PayPal cash-in with the provider…');
      void db.functions.invoke('paypal-money-in-capture', {
        body: { fundingIntentId, environment: 'live' },
      }).then(async ({ data, error }: { data: any; error: any }) => {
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
    const { data, error: createError } = await db.functions.invoke('paypal-money-in-create', {
      body: { amount: numericAmount, currency, requestId: crypto.randomUUID(), environment: 'live' },
    });
    if (createError || typeof data?.approvalUrl !== 'string') {
      setError(data?.error || createError?.message || 'PayPal cash-in could not be started.');
      setFundingBusy(false);
      return;
    }
    window.location.assign(data.approvalUrl);
  }

  async function requestPayout(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session) return;
    const numericAmount = Number(payoutAmount);
    if (!payoutEmail.includes('@') || !payoutAuthorizationId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter the approved PayPal recipient, amount and authorization ID.');
      return;
    }
    setPayoutBusy(true); setError(''); setMessage('');
    const { data, error: payoutError } = await db.functions.invoke('paypal-payout', {
      body: { recipientEmail: payoutEmail, amount: numericAmount, currency, requestId: crypto.randomUUID(), authorizationId: payoutAuthorizationId, paymentEnvironment: 'live' },
    });
    if (payoutError || !data?.transferId) setError(data?.error || payoutError?.message || 'Payout request could not be submitted.');
    else {
      setMessage('Payout request recorded: ' + data.transferId + ' — status: ' + data.status);
      setPayoutEmail(''); setPayoutAmount(''); setPayoutAuthorizationId('');
      await refresh();
    }
    setPayoutBusy(false);
  }

  async function createPayoutApproval(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !isOwner) return;
    const numericAmount = Number(approvalAmount);
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(approvalUserId) || !approvalEmail.includes('@') ||
        !Number.isFinite(numericAmount) || numericAmount <= 0 || approvalReason.trim().length < 5) {
      setError('Enter a valid user ID, recipient email, amount and approval reason.');
      return;
    }
    setApprovalBusy(true); setError(''); setMessage('');
    const { data, error: approvalError } = await db.functions.invoke('admin-authorize-payout', {
      body: {
        userId: approvalUserId, recipientEmail: approvalEmail, amount: numericAmount, currency,
        reason: approvalReason, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      },
    });
    if (approvalError || !data?.authorizationId) setError(data?.error || approvalError?.message || 'Payout approval could not be created.');
    else {
      setMessage('One-use payout authorization created: ' + data.authorizationId);
      setApprovalUserId(''); setApprovalEmail(''); setApprovalAmount(''); setApprovalReason('');
    }
    setApprovalBusy(false);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session) return;
    setSending(true); setError(''); setMessage('');
    const numericAmount = Number(amount);
    if (!/^[a-zA-Z0-9._]{2,30}$/.test(recipientId.replace(/^@/,'')) ||
        !Number.isFinite(numericAmount) || numericAmount <= 0 || Math.round(numericAmount * 100) / 100 !== numericAmount) {
      setError('Enter a valid recipient TIKORA username and amount.');
      setSending(false); return;
    }
    const { data: recipient, error: recipientError } = await db.from('profiles')
      .select('id').eq('username', recipientId.replace(/^@/, '')).maybeSingle();
    if (recipientError || !recipient?.id || recipient.id === session.user.id) {
      setError('That TIKORA username could not be found. Check the spelling and try again.');
      setSending(false); return;
    }
    const { data, error: transferError } = await db.rpc('money_movement_send_internal', {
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

  const filteredHistory = useMemo(() => history.filter((item) => {
    const date = item.created_at.slice(0, 10);
    const query = historySearch.trim().toLowerCase();
    const matchesSearch = !query || [item.id, item.transfer_type, item.provider_id, item.status].some((value) => String(value ?? '').toLowerCase().includes(query));
    return matchesSearch &&
      (historyStatus === 'all' || item.status === historyStatus) &&
      (historyCurrency === 'all' || item.currency_code === historyCurrency) &&
      (!historyFrom || date >= historyFrom) &&
      (!historyTo || date <= historyTo);
  }), [history, historySearch, historyStatus, historyCurrency, historyFrom, historyTo]);

  function exportFilteredStatement() {
    if (!filteredHistory.length) {
      setError('There are no transfers in the selected statement period.');
      return;
    }
    downloadTransferCsv(filteredHistory, 'payharbor-statement-' + new Date().toISOString().slice(0, 10) + '.csv', session?.user.id ?? '');
    setError('');
    setMessage('Your filtered PayHarbor statement has been prepared.');
  }

  function exportSingleTransfer(item: TransferRow) {
    downloadTransferCsv([item], 'payharbor-transfer-' + item.id.slice(0, 8) + '.csv', session?.user.id ?? '');
  }

  const completedCount = history.filter((item) => item.status === 'completed').length;
  const openAccountCount = accounts.filter((item) => item.account_status === 'open').length;

  return (
    <section className="money-movement-page">
      <header className="money-movement-header">
        <div className="money-movement-brand">
          <span className="money-movement-eyebrow">TIKORA FINANCIAL SERVICES</span>
          <h1>TIKORA Financial</h1>
          <p>One secure place for payments, protection, savings, credit and everyday financial services.</p>
          <p className="money-movement-tagline">Your money. Your lifestyle. Your future.</p>
          <span className="money-movement-category">Jamaica first · Built for global expansion</span>
        </div>
        <button type="button" className="money-movement-close" onClick={onClose}>Back to Tikora</button>
      </header>

      <nav className="payharbor-tabs" aria-label="TIKORA Financial sections">
        {navigation.map((item) => (
          <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>
            <strong>{item.label}</strong><small>{item.description}</small>
          </button>
        ))}
      </nav>

      {error && <p className="money-movement-error payharbor-feedback" role="alert">{error}</p>}
      {message && <p className="money-movement-success payharbor-feedback" role="status">{message}</p>}

      {tab === 'products' && <FinancialProductsHub session={session} onOpenTransfers={() => setTab('transfers')} onNavigate={(screen) => onNavigate ? onNavigate(screen) : onClose()} />}

      {tab === 'overview' && <>
        <div className="money-movement-grid">
          <article className="money-movement-card money-movement-balance">
            <span>Available settled cash</span>
            <strong>{loading || balance === null ? '—' : money(balance, currency)}</strong>
            <label htmlFor="money-currency">Display currency</label>
            <select id="money-currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
              <option value="JMD">JMD — Jamaican Dollar</option>
              <option value="USD">USD — US Dollar</option>
              <option value="GBP">GBP — Pound Sterling</option>
              <option value="EUR">EUR — Euro</option>
            </select>
            <small>Calculated only from settled double-entry ledger entries. This is not your Tikora coin balance or a bank deposit.</small>
          </article>
          <article className="money-movement-card payharbor-overview-card">
            <span className="money-movement-eyebrow">YOUR FINANCIAL SNAPSHOT</span>
            <div className="payharbor-snapshot-stat"><strong>{loading ? '—' : openAccountCount}</strong><span>Open cash ledger accounts</span></div>
            <div className="payharbor-snapshot-stat"><strong>{loading ? '—' : completedCount}</strong><span>Completed transfers</span></div>
            <p>Only real accounts and transactions returned by your authenticated TIKORA session are shown here.</p>
            <button type="button" onClick={() => setTab('accounts')}>View accounts</button>
          </article>
        </div>

        <div className="payharbor-quick-actions">
          <button type="button" onClick={() => setTab('transfers')}><span>↗</span><strong>Transfer money</strong><small>View supported funding and transfers</small></button>
          <button type="button" onClick={() => setTab('statements')}><span>▤</span><strong>Statements</strong><small>Filter and export your activity</small></button>
          <button type="button" onClick={() => setTab('cards')}><span>▰</span><strong>Cards</strong><small>See card-service readiness</small></button>
          <button type="button" onClick={() => setTab('services')}><span>⌂</span><strong>Financial services</strong><small>See available partner services</small></button>
        </div>

        <article className="money-movement-card money-movement-history">
          <div className="money-movement-history-heading">
            <div><h2>Recent activity</h2><p>Latest posted transfers visible to your account.</p></div>
            <button type="button" onClick={() => void refresh()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
          </div>
          {loading ? <p>Loading transfer history…</p> : history.length === 0 ? <p>No settled cash transfers yet. Coin purchases and creator gifts remain separate in your Tikora coin wallet.</p> : (
            <div className="money-movement-table-wrap"><table><thead><tr><th>Reference</th><th>Direction</th><th>Amount</th><th>Status</th><th>Date</th><th>Receipt</th></tr></thead><tbody>
              {history.slice(0, 6).map((item) => <tr key={item.id}>
                <td>{item.id.slice(0, 8).toUpperCase()}</td>
                <td>{item.sender_user_id === session?.user.id ? 'Sent' : 'Received'}</td>
                <td>{money(Number(item.amount), item.currency_code)}</td>
                <td><span className="payharbor-status">{item.status.replace(/_/g, ' ')}</span></td>
                <td>{shortDate(item.created_at)}</td>
                <td><button type="button" className="payharbor-text-button" onClick={() => exportSingleTransfer(item)}>Download</button></td>
              </tr>)}
            </tbody></table></div>
          )}
          {history.length > 6 && <button type="button" className="payharbor-text-button" onClick={() => setTab('statements')}>View all activity and filters</button>}
        </article>
      </>}

      {tab === 'accounts' && <article className="money-movement-card payharbor-section-card">
        <div className="money-movement-history-heading">
          <div><h2>Accounts</h2><p>Cash accounts are created only by verified funding and approved account workflows.</p></div>
          <button type="button" onClick={() => void refresh()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        </div>
        {loading ? <p>Loading accounts…</p> : accounts.length === 0 ? (
          <div className="payharbor-empty-state">
            <strong>No cash accounts yet</strong>
            <p>Your PayHarbor cash ledger does not currently contain an open or closed account. A display card is not a bank account; accounts will appear after an approved account-opening or settled funding workflow creates them.</p>
            <button type="button" onClick={() => setTab('transfers')}>View supported funding</button>
          </div>
        ) : <div className="payharbor-account-grid">
          {accounts.map((account) => <article className="payharbor-account-card" key={account.id}>
            <span className="money-movement-eyebrow">{String(account.account_type || 'cash').replace(/_/g, ' ')}</span>
            <strong>{account.balance === null ? '—' : money(account.balance, account.currency_code)}</strong>
            <span>{account.currency_code} · {account.account_status.replace(/_/g, ' ')}</span>
            <small>Opened {shortDate(account.created_at)}</small>
            <small>Account reference · {account.id.slice(0, 8).toUpperCase()}</small>
          </article>)}
        </div>}
        <p className="payharbor-compliance-note">Balances are derived from the append-only cash ledger. Tikora virtual coins, gift earnings and unverified payment intents are not shown as withdrawable cash.</p>
      </article>}

      {tab === 'transfers' && <>
        <div className="money-movement-grid">
          <article className="money-movement-card money-movement-balance">
            <span>Available settled cash</span>
            <strong>{loading || balance === null ? '—' : money(balance, currency)}</strong>
            <label htmlFor="money-transfer-currency">Currency</label>
            <select id="money-transfer-currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
              <option value="JMD">JMD — Jamaican Dollar</option>
              <option value="USD">USD — US Dollar</option>
              <option value="GBP">GBP — Pound Sterling</option>
              <option value="EUR">EUR — Euro</option>
            </select>
            <small>Transfers use settled cash only. Coin balances cannot fund cash transfers.</small>
            <form onSubmit={addCash} className="money-movement-funding-form">
              <label htmlFor="money-funding-amount">Add cash with PayPal ({currency})</label>
              <input id="money-funding-amount" type="number" min="1" step="0.01" value={fundingAmount} onChange={(event) => setFundingAmount(event.target.value)} placeholder="Amount to add" />
              <button type="submit" disabled={fundingBusy}>{fundingBusy ? 'Connecting to PayPal…' : 'Add cash with PayPal'}</button>
            </form>
          </article>
          <article className="money-movement-card">
            <h2>Send money to a TIKORA user</h2>
            <p>Internal transfers require an enabled transfer capability, verified sender and recipient profiles, and sufficient settled funds.</p>
            <form onSubmit={send}>
              <label htmlFor="money-recipient">Recipient TIKORA username</label>
              <input id="money-recipient" value={recipientId} onChange={(event) => setRecipientId(event.target.value)} placeholder="@username" autoComplete="off" />
              <label htmlFor="money-amount">Amount ({currency})</label>
              <input id="money-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
              <label htmlFor="money-note">Note (optional)</label>
              <input id="money-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={240} placeholder="What is this transfer for?" />
              <button type="submit" disabled={sending || loading || balance === null || balance <= 0}>{sending ? 'Processing…' : 'Send money'}</button>
            </form>
            <div className="money-movement-divider"><span>External payout</span></div>
            <form onSubmit={requestPayout} className="money-movement-funding-form">
              <p>PayPal payouts require a separate one-use owner authorization. A payout remains subject to provider availability, eligibility and compliance checks.</p>
              <label htmlFor="money-payout-email">PayPal recipient email</label>
              <input id="money-payout-email" type="email" value={payoutEmail} onChange={(event) => setPayoutEmail(event.target.value)} placeholder="recipient@example.com" />
              <label htmlFor="money-payout-amount">Payout amount ({currency})</label>
              <input id="money-payout-amount" type="number" min="0.01" step="0.01" value={payoutAmount} onChange={(event) => setPayoutAmount(event.target.value)} placeholder="0.00" />
              <label htmlFor="money-payout-approval">One-use owner authorization ID</label>
              <input id="money-payout-approval" value={payoutAuthorizationId} onChange={(event) => setPayoutAuthorizationId(event.target.value)} placeholder="Approval ID from TIKORA Admin" />
              <button type="submit" disabled={payoutBusy}>{payoutBusy ? 'Submitting…' : 'Request PayPal payout'}</button>
            </form>
            {isOwner && <section className="money-movement-owner-approval">
              <h3>Admin Centre · Approve a payout</h3>
              <p>Owner-only, one-use approval. Confirm the funding source and payout obligation before authorizing.</p>
              <form onSubmit={createPayoutApproval}>
                <label htmlFor="approval-user">Recipient TIKORA user ID</label><input id="approval-user" value={approvalUserId} onChange={(event) => setApprovalUserId(event.target.value)} placeholder="User UUID" />
                <label htmlFor="approval-email">PayPal recipient email</label><input id="approval-email" type="email" value={approvalEmail} onChange={(event) => setApprovalEmail(event.target.value)} placeholder="recipient@example.com" />
                <label htmlFor="approval-amount">Approved amount ({currency})</label><input id="approval-amount" type="number" min="0.01" step="0.01" value={approvalAmount} onChange={(event) => setApprovalAmount(event.target.value)} placeholder="0.00" />
                <label htmlFor="approval-reason">Approval reason</label><input id="approval-reason" value={approvalReason} onChange={(event) => setApprovalReason(event.target.value)} maxLength={500} placeholder="Document the payable obligation" />
                <button type="submit" disabled={approvalBusy}>{approvalBusy ? 'Authorizing…' : 'Create one-use authorization'}</button>
              </form>
            </section>}
          </article>
        </div>
      </>}

      {tab === 'statements' && <article className="money-movement-card payharbor-section-card">
        <div className="money-movement-history-heading">
          <div><h2>Statements &amp; transaction history</h2><p>Filter your own transfer records and export individual receipts or the selected statement as CSV.</p></div>
          <button type="button" onClick={() => void refresh()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        </div>
        <div className="payharbor-filters">
          <label>Search<input type="search" value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="Reference, provider or status" /></label>
          <label>Status<select value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}><option value="all">All statuses</option>{['created','awaiting_compliance','awaiting_funding','funded','processing','completed','failed','cancelled','reversed','under_review'].map((status) => <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>)}</select></label>
          <label>Currency<select value={historyCurrency} onChange={(event) => setHistoryCurrency(event.target.value)}><option value="all">All currencies</option>{Array.from(new Set(history.map((item) => item.currency_code))).sort().map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
          <label>From<input type="date" value={historyFrom} onChange={(event) => setHistoryFrom(event.target.value)} /></label>
          <label>To<input type="date" value={historyTo} min={historyFrom || undefined} onChange={(event) => setHistoryTo(event.target.value)} /></label>
        </div>
        <div className="payharbor-statement-actions">
          <span>{filteredHistory.length} matching transfer{filteredHistory.length === 1 ? '' : 's'}</span>
          <button type="button" onClick={exportFilteredStatement} disabled={loading || filteredHistory.length === 0}>Download filtered statement (CSV)</button>
          <button type="button" className="secondary" onClick={() => { setHistorySearch(''); setHistoryStatus('all'); setHistoryCurrency('all'); setHistoryFrom(''); setHistoryTo(''); }}>Clear filters</button>
        </div>
        {loading ? <p>Loading your statement activity…</p> : filteredHistory.length === 0 ? <div className="payharbor-empty-state"><strong>No matching transfers</strong><p>Try another date range or remove one of the filters. Only settled or recorded PayHarbor cash-transfer records are included; coin-wallet history is separate.</p></div> : (
          <div className="money-movement-table-wrap"><table><thead><tr><th>Reference</th><th>Direction</th><th>Amount</th><th>Fee</th><th>Status</th><th>Date</th><th>Receipt</th></tr></thead><tbody>
            {filteredHistory.map((item) => <tr key={item.id}>
              <td>{item.id.slice(0, 8).toUpperCase()}</td>
              <td>{item.sender_user_id === session?.user.id ? 'Sent' : 'Received'}</td>
              <td>{money(Number(item.amount), item.currency_code)}</td>
              <td>{money(Number(item.fee_amount ?? 0), item.currency_code)}</td>
              <td><span className="payharbor-status">{item.status.replace(/_/g, ' ')}</span></td>
              <td>{shortDate(item.created_at)}</td>
              <td><button type="button" className="payharbor-text-button" onClick={() => exportSingleTransfer(item)}>Download</button></td>
            </tr>)}
          </tbody></table></div>
        )}
        <p className="payharbor-compliance-note">CSV exports contain only records returned under your authenticated account permissions. They are informational exports, not bank-issued or tax-certified statements.</p>
      </article>}

      {tab === 'cards' && <article className="money-movement-card payharbor-section-card payharbor-card-centre">
        <div className="payharbor-card-centre-heading">
          <div><span className="money-movement-eyebrow">PAYHARBOR · CARD CENTRE</span><h2>Your cards</h2>
            <p>Premium front-and-back card preview. Your actual card details will appear here only after an approved issuer securely links a card to your account.</p></div>
          <span className="payharbor-card-status"><i aria-hidden="true" /> Issuer not connected</span>
        </div>
        <div className="payharbor-card-stage">
          <div className={`payharbor-card-3d ${showCardBack ? 'is-back' : ''}`} aria-label={showCardBack ? 'Back of PayHarbor card preview' : 'Front of PayHarbor card preview'}>
            <div className="payharbor-card-face payharbor-card-front" aria-hidden={showCardBack}>
              <div className="payharbor-card-top"><span className="payharbor-card-brand">PAY<span>HARBOR</span></span><span className="payharbor-card-network">CARD PREVIEW</span></div>
              <div className="payharbor-card-chip-row"><span className="payharbor-card-chip" aria-label="Chip"> <i /><i /><i /><i /></span><span className="payharbor-contactless" aria-label="Contactless">)))</span></div>
              <div className="payharbor-card-number">•••• &nbsp; •••• &nbsp; •••• &nbsp; ••••</div>
              <div className="payharbor-card-bottom"><div><small>CARDHOLDER</small><strong>NAME NOT AVAILABLE</strong></div><div><small>VALID THRU</small><strong>•• / ••</strong></div><div className="payharbor-card-network-mark">◉</div></div>
              <span className="payharbor-card-watermark">PREVIEW</span>
            </div>
            <div className="payharbor-card-face payharbor-card-back" aria-hidden={!showCardBack}>
              <div className="payharbor-card-back-brand">PAYHARBOR</div>
              <div className="payharbor-card-magnetic"></div>
              <div className="payharbor-card-signature-row"><div><small>AUTHORIZED SIGNATURE</small><span></span></div><div><small>SECURITY CODE</small><strong>•••</strong></div></div>
              <div className="payharbor-card-back-copy">This is a visual preview. No payment credentials are stored or displayed here.</div>
              <div className="payharbor-card-back-bottom"><span>payharbor</span><span>PREVIEW ONLY</span></div>
            </div>
          </div>
        </div>
        <div className="payharbor-card-actions">
          <button type="button" className="payharbor-card-flip" onClick={() => setShowCardBack(value => !value)} aria-pressed={showCardBack}>{showCardBack ? 'View front' : 'View back'} <span aria-hidden="true">↻</span></button>
          <span>Tap to inspect both sides</span>
        </div>
        <div className="payharbor-card-details">
          <div><span>Cardholder</span><strong>Awaiting issuer link</strong></div>
          <div><span>Card number</span><strong>•••• •••• •••• ••••</strong></div>
          <div><span>Expiry date</span><strong>•• / ••</strong></div>
          <div><span>Card status</span><strong className="is-pending">No active card linked</strong></div>
          <div><span>Issuer / network</span><strong>Not provided</strong></div>
          <div><span>Security code</span><strong>Never displayed or stored</strong></div>
        </div>
        <div className="payharbor-card-unavailable"><strong>No payment card is linked to this account yet.</strong><p>The current PayHarbor database has no customer card-issuing or PCI token-vault connection. This preview does not represent an issued card and does not invent cardholder, PAN, expiry, issuer or CVV data.</p></div>
        <div className="payharbor-feature-list">
          <div><strong>Virtual debit cards</strong><span>Unavailable · Issuer partner required</span></div>
          <div><strong>Physical debit cards</strong><span>Unavailable · Issuer and delivery programme required</span></div>
          <div><strong>Saved external cards</strong><span>Unavailable · PCI-compliant token vault required</span></div>
          <div><strong>Lock / unlock and spending controls</strong><span>Unavailable · Issuer authorization API required</span></div>
        </div>
        <p className="payharbor-compliance-note">Never enter or send full card numbers, expiry dates or CVV/CVC in PayHarbor support messages. Security codes must never be stored after authorization. Existing hosted PayPal and WiPay checkout flows remain unchanged and separate from PayHarbor-issued cards.</p>
      </article>}

      {tab === 'services' && <article className="money-movement-card payharbor-section-card">
        <span className="money-movement-eyebrow">FINANCIAL SERVICES DIRECTORY</span>
        <h2>Services &amp; applications</h2>
        <p>These service areas are reserved for approved institution and provider integrations. The status below reflects the current verified PayHarbor customer-facing scope, not a promise of live availability.</p>
        <div className="payharbor-services-grid">
          <div><strong>Jamaican bank transfers</strong><span>Partner API / clearing access required</span></div>
          <div><strong>International transfers</strong><span>Licensed remittance / correspondent partner required</span></div>
          <div><strong>Bill payments</strong><span>Approved biller aggregator required</span></div>
          <div><strong>Business treasury</strong><span>Banking and settlement partner required</span></div>
          <div><strong>Personal and business loans</strong><span>Licensed lender and underwriting workflow required</span></div>
          <div><strong>Mortgages and auto loans</strong><span>Licensed lender and product agreement required</span></div>
          <div><strong>Insurance</strong><span>Authorized insurer / broker integration required</span></div>
          <div><strong>Investments and capital markets</strong><span>Authorized securities dealer / investment provider required</span></div>
        </div>
        <p className="payharbor-compliance-note">PayHarbor will show applications, balances and transactions only after the relevant provider integration, regulatory authorization, eligibility checks and end-to-end verification are complete.</p>
      </article>}

      <p className="money-movement-disclaimer">PayHarbor currently provides TIKORA cash-ledger activity and configured payment workflows, not a licensed bank account. External bank deposits, bank-account opening, mobile-money receiving, bill payments and cash withdrawals remain unavailable until the relevant providers and regulatory approvals are in place.</p>
    </section>
  );
}
