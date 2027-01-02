import type { AdminFeatureModuleDefinition } from './contracts'

/** Single ownership map for administrator portal feature modules. */
export const ADMIN_FEATURE_MODULES = [
  { id: 'finance', responsibility: 'Recharge history, financial operations, provider readiness and financial interest leads.', dependencies: [], publicComponents: ['RechargeHistoryAdmin','FinancialControlCenter','FinancialInterestLeads','PayHarborOperations'] },
  { id: 'identity', responsibility: 'Shared TIKORA profile view tooling exposed through an explicit cross-application adapter.', dependencies: [], publicComponents: ['ProfileViewsCenter'] },
  { id: 'operations', responsibility: 'Platform architecture, service inventory and infrastructure diagnostics.', dependencies: [], publicComponents: ['HybridArchitectureCenter'] },
  { id: 'safety', responsibility: 'Trust and safety reports, financial cases and moderation operations.', dependencies: ['finance'], publicComponents: ['TrustSafetyCentre'] },
  { id: 'shell', responsibility: 'Administrator authentication, authorization, navigation and workspace composition.', dependencies: ['finance','identity','operations','safety'], publicComponents: ['UnifiedAdminPortal'] },
] as const satisfies readonly AdminFeatureModuleDefinition[]

export type AdminFeatureModuleId = (typeof ADMIN_FEATURE_MODULES)[number]['id']
const ids = new Set(ADMIN_FEATURE_MODULES.map((module) => module.id))
if (ids.size !== ADMIN_FEATURE_MODULES.length) throw new Error('Duplicate administrator feature module ID')
for (const module of ADMIN_FEATURE_MODULES) {
  for (const dependency of module.dependencies) {
    if (!ids.has(dependency)) throw new Error(`${module.id} depends on unknown administrator module ${dependency}`)
  }
}
export const getAdminFeatureModule = (id: AdminFeatureModuleId) => ADMIN_FEATURE_MODULES.find((module) => module.id === id)
