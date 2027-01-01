export interface AdminFeatureModuleDefinition {
  readonly id: string
  readonly responsibility: string
  readonly dependencies: readonly string[]
  readonly publicComponents: readonly string[]
}
