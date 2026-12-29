import { useMemo } from 'react'
import './commerce-workspace.css'

export type CommerceScreen =
  | 'marketplace'
  | 'buyer-centre'
  | 'seller-centre'
  | 'business-commerce'
  | 'services-marketplace'
  | 'commerce-orders'
  | 'tikpoint-pos'
  | 'pos-checkout'
  | 'pos-inventory'
  | 'pos-sales'
  | 'pos-customers'
  | 'pos-reports'

type CommerceWorkspaceProps = {
  kind: 'marketplace' | 'pos'
  activeView: CommerceScreen
  onNavigate: (screen: CommerceScreen) => void
  onClose: () => void
}

const marketplaceViews = [
  { id: 'marketplace', label: 'Marketplace Home', description: 'Discover products, stores and offers.', icon: '⌂' },
  { id: 'buyer-centre', label: 'Buyer Centre', description: 'Shopping profile, saved items and purchases.', icon: '♡' },
  { id: 'seller-centre', label: 'Seller Centre', description: 'Listings, storefront and seller operations.', icon: '▤' },
  { id: 'business-commerce', label: 'Business Centre', description: 'Business accounts, teams and locations.', icon: '▦' },
  { id: 'services-marketplace', label: 'Services Marketplace', description: 'Book and offer professional services.', icon: '✳' },
  { id: 'commerce-orders', label: 'Orders & Returns', description: 'Order lifecycle, returns and disputes.', icon: '⇄' },
] as const

const posViews = [
  { id: 'tikpoint-pos', label: 'POS Overview', description: 'Business operations at a glance.', icon: '⌂' },
  { id: 'pos-checkout', label: 'Checkout', description: 'Sales workspace and payment tendering.', icon: '▣' },
  { id: 'pos-inventory', label: 'Products & Inventory', description: 'Catalog, stock and stock movements.', icon: '▤' },
  { id: 'pos-sales', label: 'Sales & Transactions', description: 'Receipts, refunds and reconciliation.', icon: '⇄' },
  { id: 'pos-customers', label: 'Customers', description: 'Customer profiles and purchase history.', icon: '♙' },
  { id: 'pos-reports', label: 'Reports', description: 'Sales, inventory and business reporting.', icon: '▥' },
] as const

const copy: Record<CommerceScreen, { eyebrow: string; title: string; description: string; cards: { title: string; detail: string }[] }> = {
  marketplace: { eyebrow: 'GLOBAL COMMERCE', title: 'Marketplace', description: 'A unified destination for shopping, independent sellers, businesses and services.', cards: [{ title: 'Explore categories', detail: 'Browse a structured global product catalog.' }, { title: 'Find trusted stores', detail: 'Discover sellers and verified businesses.' }, { title: 'Shop across borders', detail: 'Prepare for localized checkout and delivery options.' }] },
  'buyer-centre': { eyebrow: 'YOUR SHOPPING', title: 'Buyer Centre', description: 'A dedicated home for buyer identity, shopping preferences and purchase activity.', cards: [{ title: 'Shopping profile', detail: 'Addresses and buyer preferences.' }, { title: 'Saved items', detail: 'Wishlist and product comparisons.' }, { title: 'Purchase history', detail: 'Orders, returns and receipts.' }] },
  'seller-centre': { eyebrow: 'SELLER OPERATIONS', title: 'Seller Centre', description: 'Tools for individuals and businesses that list and sell on TIKORA.', cards: [{ title: 'Product listings', detail: 'Catalog, variants, media and pricing.' }, { title: 'Storefront', detail: 'Brand identity, policies and promotions.' }, { title: 'Seller performance', detail: 'Orders, service levels and analytics.' }] },
  'business-commerce': { eyebrow: 'BUSINESS MANAGEMENT', title: 'Business Centre', description: 'Manage commerce organizations, staff and multiple business locations.', cards: [{ title: 'Business profile', detail: 'Business identity and verification.' }, { title: 'Team access', detail: 'Staff roles and permissions.' }, { title: 'Locations', detail: 'Stores, branches and warehouses.' }] },
  'services-marketplace': { eyebrow: 'SERVICES & BOOKINGS', title: 'Services Marketplace', description: 'A service-specific marketplace for appointments, projects and professional work.', cards: [{ title: 'Service discovery', detail: 'Find remote and in-person providers.' }, { title: 'Bookings', detail: 'Appointments, availability and deposits.' }, { title: 'Projects', detail: 'Quotes, milestones and service agreements.' }] },
  'commerce-orders': { eyebrow: 'ORDER MANAGEMENT', title: 'Orders & Returns', description: 'A consistent order lifecycle across sellers, carriers and customer support.', cards: [{ title: 'Order tracking', detail: 'Order status and shipment events.' }, { title: 'Returns', detail: 'Return requests and exchange workflows.' }, { title: 'Disputes', detail: 'Buyer and seller resolution records.' }] },
  'tikpoint-pos': { eyebrow: 'BUSINESS OPERATIONS', title: 'TikPoint POS', description: 'A standalone-capable point-of-sale and business operations workspace.', cards: [{ title: 'Sales workspace', detail: 'Checkout, tenders and transaction records.' }, { title: 'Stock control', detail: 'Shared product catalog and inventory.' }, { title: 'Business operations', detail: 'Customers, staff, suppliers and reporting.' }] },
  'pos-checkout': { eyebrow: 'POINT OF SALE', title: 'Checkout', description: 'A dedicated checkout surface for in-person and assisted sales.', cards: [{ title: 'Sale composition', detail: 'Scan or select catalog items.' }, { title: 'Tender types', detail: 'Cash and configured payment methods.' }, { title: 'Receipt options', detail: 'Digital and supported print receipts.' }] },
  'pos-inventory': { eyebrow: 'STOCK MANAGEMENT', title: 'Products & Inventory', description: 'Coordinate products, stock counts and inventory movement.', cards: [{ title: 'Product catalog', detail: 'SKUs, barcodes and variants.' }, { title: 'Stock levels', detail: 'Available, reserved and low-stock quantities.' }, { title: 'Locations', detail: 'Branch and warehouse stock.' }] },
  'pos-sales': { eyebrow: 'TRANSACTION MANAGEMENT', title: 'Sales & Transactions', description: 'Review transaction records and manage post-sale operations.', cards: [{ title: 'Sales history', detail: 'Search and review completed sales.' }, { title: 'Returns & refunds', detail: 'Controlled return and refund workflow.' }, { title: 'Reconciliation', detail: 'Cash drawer and payment reconciliation.' }] },
  'pos-customers': { eyebrow: 'CUSTOMER MANAGEMENT', title: 'Customers', description: 'Customer records shared with authorized commerce workflows.', cards: [{ title: 'Customer directory', detail: 'Search and maintain customer profiles.' }, { title: 'Purchase history', detail: 'Review customer transactions.' }, { title: 'Preferences', detail: 'Contact and communication preferences.' }] },
  'pos-reports': { eyebrow: 'BUSINESS INTELLIGENCE', title: 'Reports', description: 'Operational reporting for sales, inventory and store performance.', cards: [{ title: 'Sales reports', detail: 'Revenue, refunds and tender summaries.' }, { title: 'Inventory reports', detail: 'Stock movement and valuation.' }, { title: 'Store performance', detail: 'Compare branches and operating periods.' }] },
}

export default function CommerceWorkspace({ kind, activeView, onNavigate, onClose }: CommerceWorkspaceProps) {
  const views = kind === 'marketplace' ? marketplaceViews : posViews
  const current = copy[activeView]
  const isCorrectProduct = kind === 'marketplace' ? activeView in copy && !activeView.startsWith('pos-') && activeView !== 'tikpoint-pos' : activeView === 'tikpoint-pos' || activeView.startsWith('pos-')
  const selected = isCorrectProduct ? current : copy[kind === 'marketplace' ? 'marketplace' : 'tikpoint-pos']
  const status = useMemo(() => 'Integration foundation · service connections pending', [])
  return (
    <main className="commerce-workspace">
      <header className="commerce-header">
        <div><span className="commerce-eyebrow">{kind === 'marketplace' ? 'TIKORA COMMERCE' : 'TIKORA BUSINESS TOOLS'}</span><h1>{kind === 'marketplace' ? 'Marketplace' : 'TikPoint POS'}</h1><p>{kind === 'marketplace' ? 'A global destination for products, services and businesses.' : 'Point of sale and business operations.'}</p></div>
        <button type="button" className="commerce-back" onClick={onClose}>Back to TIKORA</button>
      </header>
      <div className="commerce-status" role="status"><span className="commerce-status-dot" />{status}</div>
      <div className="commerce-layout">
        <nav className="commerce-nav" aria-label={kind === 'marketplace' ? 'Marketplace navigation' : 'TikPoint POS navigation'}>
          {views.map((view) => <button type="button" key={view.id} className={activeView === view.id ? 'commerce-nav-item active' : 'commerce-nav-item'} onClick={() => onNavigate(view.id as CommerceScreen)} aria-current={activeView === view.id ? 'page' : undefined}><span className="commerce-nav-icon">{view.icon}</span><span><strong>{view.label}</strong><small>{view.description}</small></span><span className="commerce-nav-arrow">›</span></button>)}
        </nav>
        <section className="commerce-content">
          <span className="commerce-eyebrow">{selected.eyebrow}</span><h2>{selected.title}</h2><p className="commerce-description">{selected.description}</p>
          <div className="commerce-card-grid">{selected.cards.map((card) => <article className="commerce-card" key={card.title}><span className="commerce-card-mark">✦</span><h3>{card.title}</h3><p>{card.detail}</p></article>)}</div>
          <div className="commerce-foundation-note"><strong>Implementation status</strong><p>This navigation and screen foundation is in place. Live catalog, inventory, payment, order and POS operations must be connected to verified backend services before this workspace can process real transactions.</p></div>
        </section>
      </div>
    </main>
  )
}
