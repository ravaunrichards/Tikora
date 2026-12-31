import { useEffect, useState } from 'react'
import { TikoraIcon3D } from './TikoraIcon3D'
import './navigation-accordion.css'

export type NavigationAccordionItem = {
  id: string
  icon: string
  label: string
  description?: string
}

export type NavigationAccordionCategory = {
  id: string
  title: string
  icon: string
  items: NavigationAccordionItem[]
}

type NavigationAccordionProps = {
  category: NavigationAccordionCategory
  activeScreen: string
  variant: 'sidebar' | 'directory'
  onSelect: (id: string) => void
  defaultOpen?: boolean
}

export default function NavigationAccordion({
  category,
  activeScreen,
  variant,
  onSelect,
  defaultOpen = false,
}: NavigationAccordionProps) {
  const hasActiveItem = category.items.some((item) => item.id === activeScreen)
  const [expanded, setExpanded] = useState(defaultOpen || hasActiveItem || category.id === 'music' || category.id === 'creator')
  const contentId = 'tikora-navigation-' + variant + '-' + category.id

  useEffect(() => {
    if (hasActiveItem) setExpanded(true)
  }, [hasActiveItem])

  return (
    <section className={'menu-accordion menu-accordion-' + variant + (expanded ? ' is-expanded' : '') + (hasActiveItem ? ' has-active-item' : '')}>
      <button
        type="button"
        className="menu-accordion-trigger"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((current) => !current)}
      >
        <span className="menu-accordion-category-icon"><TikoraIcon3D name={category.icon} size={variant === 'sidebar' ? 21 : 25} /></span>
        <span className="menu-accordion-category-title">{category.title}</span>
        <span className="menu-accordion-count">{category.items.length}</span>
        <span className={'menu-accordion-chevron' + (expanded ? ' is-open' : '')} aria-hidden="true">⌄</span>
      </button>
      {expanded && (
        <div className="menu-accordion-items" id={contentId}>
          {category.items.map((item) => {
            const active = item.id === activeScreen
            return (
              <button
                key={item.id}
                type="button"
                className={'menu-destination' + (active ? ' active' : '')}
                onClick={() => onSelect(item.id)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="menu-destination-icon"><TikoraIcon3D name={item.icon} size={variant === 'sidebar' ? 19 : 23} /></span>
                <span className="menu-destination-copy">
                  <strong>{item.label}</strong>
                  {variant === 'directory' && item.description && <small>{item.description}</small>}
                </span>
                {item.id === 'inbox' && <i className="nav-unread" aria-label="Unread messages" />}
                <span className="menu-destination-arrow" aria-hidden="true">›</span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
