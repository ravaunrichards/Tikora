import { useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import './financial-products-hub.css';

type Product = {
  id: string; category: string; title: string; description: string; status: string;
  features: string[]; details: string; action?: 'transfers' | 'marketplace' | 'faq' | 'settings';
};

const products: Product[] = [
  { id:'send-receive', category:'Payments', title:'Send & Receive', description:'Move money between eligible TIKORA users and view incoming transfers.', status:'Existing cash-ledger foundation · provider activation required', features:['Send money to a TIKORA username','View received transfers','Track transfer references and statements'], details:'TIKORA internal transfers use settled cash only. The current provider capability and account verification checks remain in force.', action:'transfers' },
  { id:'tap-to-pay', category:'Payments', title:'Tap to Pay', description:'Contactless payments on supported devices and certified payment terminals.', status:'Payment provider and certification required', features:['Contactless NFC payment experience','Merchant terminal acceptance','Transaction confirmation and receipts'], details:'Tap to Pay cannot be enabled by a screen control alone. A certified payment provider, supported device, merchant acquiring approval and security testing are required.' },
  { id:'bill-payments', category:'Payments', title:'Bill Payments', description:'Pay supported Jamaican utility, internet, telephone, cable and school bills.', status:'Jamaican biller aggregator required', features:['Save biller accounts','Pay and receive receipts','Payment reminders and history'], details:'Only billers connected through an authorized aggregator will be offered for payment. No bill is charged from this enquiry screen.' },
  { id:'jamaica-mobile-topup', category:'Payments', title:'Jamaica Prepaid Mobile Top-up', description:'Select a Jamaican prepaid top-up amount or data plan and pay.', status:'Local mobile top-up provider required', features:['Choose supported local carrier','Enter and confirm mobile number','Select a top-up or data plan','Review and pay securely'], details:'The production top-up flow will be activated only after a Jamaican mobile-recharge provider and its live API credentials are connected and tested.' },
  { id:'motor-insurance', category:'Insurance', title:'Motor Insurance', description:'Explore motor insurance quotes and policy management.', status:'Authorized insurer or broker required', features:['New quote','Add or renew policy','View policies and documents','Claims and frequently asked questions'], details:'Insurance quotations, policy issuance, renewals and claims must be provided by an authorized insurer or broker. TIKORA will display only confirmed partner products.' },
  { id:'accident-medical-coverage', category:'Insurance', title:'Accident Medical Coverage', description:'Proposed accident medical reimbursement and accidental death benefit cover.', status:'Insurer underwriting and written product approval required', features:['Annual benefits','One-time premium payment','Reimbursement of eligible medical expenses','Accidental death benefit','Target: no sign-up fees'], details:'Requested product design: anyone living in Jamaica can apply, with TRN as the only required application identifier, no medical history or examination, and no age limit. These eligibility terms, exclusions, benefit limits, premium and claims rules must be confirmed in writing by the insurer before the product can be offered. This interest form does not apply for coverage.' },
  { id:'savings-account', category:'Savings & Investments', title:'Savings Account', description:'Explore savings products from participating licensed institutions.', status:'Licensed deposit-taking partner required', features:['Savings goals and balances','Statements and transaction history','Automatic savings where supported'], details:'Account opening, deposits and interest are supplied by the partner institution. TIKORA will not represent its internal cash ledger as a bank deposit.' },
  { id:'investment-market', category:'Savings & Investments', title:'Investment Market', description:'Discover savings and investment products through authorized partners.', status:'Licensed investment provider and product approval required', features:['Fixed deposits and money-market products','Government securities and bonds','Mutual funds, stocks and ETFs','Portfolio and performance views','Encourage healthy financial habits from a young age'], details:'Requested target offer: JMD $1,500 minimum opening deposit, attractive interest and no monthly account maintenance fee. These are target product terms, not a live rate or guarantee; each provider must confirm minimums, rates, fees, risk disclosures and eligibility.' },
  { id:'personal-loan', category:'Loans & Credit', title:'Personal Loans', description:'Compare eligible secured and unsecured personal loan products.', status:'Authorized lender and credit underwriting required', features:['Loan comparison','Repayment calculator','Application tracking','Repayment reminders'], details:'Loan approval, rates, fees, affordability checks and disbursement remain the responsibility of the authorized lender.' },
  { id:'auto-loan', category:'Loans & Credit', title:'Auto Loans', description:'Explore vehicle financing and track your application.', status:'Authorized lender required', features:['Driver licence','Job letter','TRN where required','Last three months payslips','Proof of address','Vehicle quotation and lender-specific documents'], details:'The final checklist depends on the selected lender and applicant. Uploads and credit decisions will be handled through a secure partner application flow.' },
  { id:'mortgage', category:'Loans & Credit', title:'Mortgage', description:'Explore home purchase, land purchase and construction financing.', status:'Authorized mortgage lender required', features:['First-time homebuyer options','Purchase and construction financing','Mortgage calculator','Document checklist and application tracking'], details:'Mortgage eligibility, rates, affordability and approval are determined by the participating lender.' },
  { id:'credit-card', category:'Loans & Credit', title:'Credit Cards', description:'Compare eligible credit cards and track applications.', status:'Card issuer and credit underwriting required', features:['Explore card products','Apply for a card','Track application','View limit, statements and transactions when issuer-connected'], details:'Credit-card applications and account servicing require an approved card issuer integration.' },
  { id:'bank-accounts', category:'Accounts & Cards', title:'Savings & Chequing Accounts', description:'Explore account-opening options from licensed partner institutions.', status:'Licensed banking partner required', features:['Savings account','Chequing account','Account statements','Transfers and account activity'], details:'TIKORA will not describe a cash ledger as a chequing or savings bank account. Only partner-issued accounts will be represented as bank accounts.' },
  { id:'physical-digital-cards', category:'Accounts & Cards', title:'Physical & Digital Cards', description:'Explore physical and virtual debit and credit cards issued by approved partners.', status:'Issuer, card programme and tokenization integration required', features:['Apply for physical or digital card','Add another eligible card','View card activity','Transaction notifications','Request replacement: damaged, lost, stolen or expired'], details:'Card data must be tokenized by a PCI-compliant provider. TIKORA will never store full card numbers or CVV/CVC. Add, edit, remove, freeze and transaction-alert controls become available only when the issuer vault API is connected.' },
  { id:'card-replacement', category:'Accounts & Cards', title:'Card Replacement', description:'Request help replacing an issuer card that is damaged, lost, stolen or expired.', status:'Issuer replacement API required', features:['Damaged','Lost','Stolen','Expired'], details:'Choose the replacement reason and provide a contact number. The request is recorded for administrator follow-up; card blocking, replacement fees and issuance are controlled by the card issuer.' },
  { id:'rewards-points', category:'Rewards & Loyalty', title:'TIKORA Rewards', description:'Track points earned from eligible activities and redeem rewards.', status:'Programme rules and reward catalogue configuration required', features:['Points balance and history','Track eligible activities','Redeem available rewards','View reward levels'], details:'Reward earning and redemption values will be published before activation. Promotional coins and virtual wallet coins remain separate from loyalty points.' },
  { id:'refer-earn', category:'Rewards & Loyalty', title:'Refer & Earn', description:'Invite family and friends and earn points for eligible referrals.', status:'Referral attribution and anti-fraud rules required', features:['Unique referral code and link','Share through WhatsApp and SMS','Track pending and approved referrals','Earn points after qualifying sign-up milestones'], details:'Referral points will be awarded only after the published eligibility milestone is met. Self-referrals, duplicate accounts and abusive sign-ups must be blocked. Reward amounts will be configured and disclosed before launch.' },
  { id:'tikora-loyalty', category:'Rewards & Loyalty', title:'TIKORA Loyalty', description:'Build loyalty status and unlock benefits over time.', status:'Tier rules and partner benefits required', features:['Bronze, Silver, Gold, Platinum and Diamond tiers','Progress tracking','Partner discounts and special offers'], details:'Tier thresholds, qualifying activities and benefits will be transparent and administrator-configurable.' },
  { id:'shopping-destination', category:'Shopping & Lifestyle', title:'TIKORA Shopping Destination', description:'Discover external websites and apps for shopping, travel, tickets, groceries and gift cards.', status:'Marketplace directory', features:['Amazon and SHEIN','Finance market','Gift cards and event tickets','Travel and groceries','Courier and loyalty destinations'], details:'Shopping Destination opens external merchant websites and applications. Orders, payments, delivery, returns and merchant terms remain with the external provider.', action:'marketplace' },
  { id:'personal-details', category:'More', title:'Personal Details', description:'Review your TIKORA profile and account information.', status:'Existing TIKORA account settings', features:['Personal information','Contact details','Privacy and security','Notification preferences'], details:'Your TIKORA profile remains the shared identity across integrated modules.', action:'settings' },
  { id:'customer-feedback', category:'More', title:'Give Us Your Opinion', description:'Share feedback, ideas and suggestions about TIKORA Financial.', status:'Customer feedback', features:['Share your experience','Suggest a feature','Tell us what should improve'], details:'Your feedback will be saved for the authorized TIKORA team. Contact details are collected only with your consent.' },
  { id:'help-terms', category:'More', title:'Terms, Privacy & FAQs', description:'Review service information, terms, privacy notices and support.', status:'Help centre', features:['Terms of Service','Privacy Policy','Frequently Asked Questions','Give us your opinion and submit feedback'], details:'Financial products will have product-specific terms and disclosures before application or payment.', action:'faq' },
];

const categories = ['All', 'Payments', 'Insurance', 'Savings & Investments', 'Loans & Credit', 'Accounts & Cards', 'Rewards & Loyalty', 'Shopping & Lifestyle', 'More'];

type Props = { session: Session | null; onOpenTransfers: () => void; onNavigate: (screen: string) => void };

export default function FinancialProductsHub({ session, onOpenTransfers, onNavigate }: Props) {
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<Product | null>(null);
  const [customerName, setCustomerName] = useState(String(session?.user.user_metadata?.display_name ?? session?.user.user_metadata?.full_name ?? ''));
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('JM');
  const [message, setMessage] = useState('');
  const [replacementReason, setReplacementReason] = useState('Damaged');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const visibleProducts = useMemo(() => products.filter((item) => category === 'All' || item.category === category), [category]);

  function openProduct(item: Product) {
    setError(''); setNotice('');
    if (item.action === 'transfers') { onOpenTransfers(); return; }
    if (item.action) { onNavigate(item.action); return; }
    setSelected(item);
  }

  async function submitInterest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !supabase) { setError('Sign in to your TIKORA account before submitting an enquiry.'); return; }
    if (!consent) { setError('Please consent to TIKORA contacting you about this product.'); return; }
    setBusy(true); setError(''); setNotice('');
    const { error: submitError } = await (supabase as any).from('tikora_financial_interest_leads').insert({
      user_id: session.user.id,
      product_key: selected?.id,
      product_category: selected?.category,
      product_name: selected?.title,
      customer_name: customerName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      country_code: countryCode,
      message: selected?.id === 'card-replacement' ? ('Replacement reason: ' + replacementReason + (message.trim() ? '. ' + message.trim() : '')) : message.trim(),
      consent_to_contact: true,
      privacy_notice_version: '2026-12-31',
      source: 'financial_hub',
    });
    if (submitError) {
      setError(submitError.code === '23505'
        ? 'You already have an open enquiry for this product. TIKORA will keep it in your enquiry history.'
        : 'Your enquiry could not be submitted. Please check your details and try again.');
    } else {
      setNotice('Your interest has been submitted. An authorized TIKORA team member may contact you using the details you provided.');
      setSelected(null); setMessage(''); setConsent(false);
    }
    setBusy(false);
  }

  return <section className="financial-products-hub">
    <div className="financial-hub-hero">
      <div><span className="financial-hub-eyebrow">TIKORA FINANCIAL</span><h2>Your money. Your lifestyle. Your future.</h2><p>Payments, financial products, protection, savings, shopping and rewards in one connected experience.</p></div>
      <div className="financial-hub-hero-mark" aria-hidden="true">T<span>F</span></div>
    </div>
    <div className="financial-hub-actions">
      <button type="button" onClick={onOpenTransfers}><span>↗</span><b>Send & Receive</b><small>Cash transfers and activity</small></button>
      <button type="button" onClick={() => onNavigate('marketplace')}><span>⌕</span><b>Shopping Destination</b><small>Explore external stores and apps</small></button>
      <button type="button" onClick={() => onNavigate('faq')}><span>?</span><b>Help & FAQs</b><small>Terms, privacy and support</small></button>
    </div>
    {notice && <p className="financial-hub-notice" role="status">{notice}</p>}
    {error && <p className="financial-hub-error" role="alert">{error}</p>}
    <div className="financial-hub-heading"><div><span className="financial-hub-eyebrow">EXPLORE THE ECOSYSTEM</span><h3>Financial services & lifestyle</h3><p>Partner-dependent products are clearly marked until their providers and approvals are verified.</p></div></div>
    <div className="financial-hub-categories" role="group" aria-label="Filter financial services">
      {categories.map((item) => <button key={item} type="button" className={category === item ? 'active' : ''} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
    </div>
    <div className="financial-hub-grid">
      {visibleProducts.map((item) => <article className="financial-hub-card" key={item.id}>
        <div className="financial-hub-card-top"><span>{item.category}</span><span className="financial-hub-status">{item.status}</span></div>
        <h4>{item.title}</h4><p>{item.description}</p>
        <ul>{item.features.slice(0,4).map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <button type="button" onClick={() => openProduct(item)}>{item.action === 'transfers' ? 'Open transfers' : item.action === 'marketplace' ? 'Explore destination' : item.action ? 'Open' : item.id === 'card-replacement' ? 'Request replacement' : item.id === 'customer-feedback' ? 'Give feedback' : "I'm Interested"} <span>→</span></button>
      </article>)}
    </div>
    {selected && <div className="financial-hub-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <section className="financial-hub-modal" role="dialog" aria-modal="true" aria-labelledby="financial-interest-title">
        <button type="button" className="financial-hub-modal-close" onClick={() => setSelected(null)} aria-label="Close enquiry form">×</button>
        <span className="financial-hub-eyebrow">CUSTOMER REQUEST</span><h3 id="financial-interest-title">{selected.id === 'card-replacement' ? 'Request a card replacement' : selected.id === 'customer-feedback' ? 'Give us your opinion' : "I'm interested in " + selected.title}</h3><p>{selected.details}</p>
        <form onSubmit={(event) => void submitInterest(event)}>
          <label>Full name<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} required minLength={2} maxLength={120} autoComplete="name"/></label>
          <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} autoComplete="email"/></label>
          <label>Mobile number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required minLength={7} maxLength={32} autoComplete="tel"/></label>
          <label>Country<select value={countryCode} onChange={(event) => setCountryCode(event.target.value)}><option value="JM">Jamaica</option><option value="US">United States</option><option value="CA">Canada</option><option value="GB">United Kingdom</option><option value="ZZ">Other</option></select></label>
          {selected.id === 'card-replacement' && <label>Please select an option<select value={replacementReason} onChange={(event) => setReplacementReason(event.target.value)}><option>Damaged</option><option>Lost</option><option>Stolen</option><option>Expired</option></select></label>}
          <label>Additional information (optional)<textarea rows={3} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="Tell us what you would like to know."/></label>
          <label className="financial-hub-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required/><span>I agree that TIKORA may use these details to contact me about this selected product. I have read the applicable privacy notice.</span></label>
          <div className="financial-hub-form-actions"><button type="button" className="secondary" onClick={() => setSelected(null)}>Cancel</button><button type="submit" disabled={busy || !consent}>{busy ? 'Submitting…' : selected.id === 'card-replacement' ? 'Submit replacement request' : selected.id === 'customer-feedback' ? 'Send feedback' : 'Submit interest'}</button></div>
        </form>
        <small className="financial-hub-privacy-note">This is an enquiry only, not a financial, insurance, loan or investment application. Do not submit TRN, bank account details, card numbers, CVV/CVC, medical records or identity documents here.</small>
      </section>
    </div>}
    <div className="financial-hub-disclaimer"><b>Availability & regulatory notice</b><p>Financial products and payment features are offered only when an authorized provider, required approvals, contracts and secure integrations are in place. Rates, premiums, limits, fees and eligibility are determined by the provider. TIKORA does not guarantee approval, returns or coverage.</p></div>
  </section>;
}
