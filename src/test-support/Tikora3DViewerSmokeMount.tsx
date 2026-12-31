import { createRoot } from 'react-dom/client'
import Tikora3DModelViewer from '../Tikora3DModelViewer'

type ViewerProps = {
  src: string
  posterUrl?: string
  alt: string
  autoRotate?: boolean
}

export function mountTikora3DViewer(
  container: HTMLElement,
  props: ViewerProps,
): () => void {
  const root = createRoot(container)
  root.render(<Tikora3DModelViewer {...props} />)
  return () => root.unmount()
}
