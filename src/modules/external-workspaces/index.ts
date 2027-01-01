/** Independently owned workspaces stay lazy-loaded through this integration boundary. */
export { setMarketplaceSupabaseClient } from '../../../modules/Marketplace/src/lib/supabase'
export const loadMarketplace = () => import('../../../modules/Marketplace/src/App')
export const loadMixWaveFeature = () => import('../../MixWaveFeature')
export const loadMixWaveChat = () => import('../../../modules/MixWave/modules/MixWave_Chat/src/MixWaveChat')
export const loadTikoraStudio = () => import('../../../modules/Tikora_Studio/src/TikoraStudioFeature')
export const loadLenseWave = () => import('../../../modules/LenseWave/src/App')
export const loadPixelWave = () => import('../../../modules/PixelWave/src/App')
