import { useEffect, useRef, useState } from 'react'
import './tikora-3d-model-viewer.css'

const MODEL_VIEWER_LIBRARY = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js'

type ViewerState = 'loading' | 'ready' | 'failed'

type Props = {
  src: string
  posterUrl?: string | null
  alt: string
  className?: string
  autoRotate?: boolean
}

let modelViewerLibraryPromise: Promise<void> | null = null

function loadModelViewerLibrary(): Promise<void> {
  if (typeof window === 'undefined' || !window.customElements) {
    return Promise.reject(new Error('Interactive 3D previews require a browser with custom element support.'))
  }
  if (window.customElements.get('model-viewer')) return Promise.resolve()
  if (modelViewerLibraryPromise) return modelViewerLibraryPromise

  modelViewerLibraryPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.type = 'module'
    script.src = MODEL_VIEWER_LIBRARY
    script.crossOrigin = 'anonymous'
    script.referrerPolicy = 'no-referrer'
    script.dataset.tikoraModelViewer = 'true'
    script.addEventListener('load', () => {
      void window.customElements.whenDefined('model-viewer').then(() => resolve()).catch(reject)
    }, { once: true })
    script.addEventListener('error', () => {
      modelViewerLibraryPromise = null
      reject(new Error('The interactive 3D viewer library could not be loaded.'))
    }, { once: true })
    document.head.append(script)
  })

  return modelViewerLibraryPromise
}

function safeGlbUrl(value: string): string | null {
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:' || !parsed.pathname.toLowerCase().endsWith('.glb')) return null
    return parsed.toString()
  } catch {
    return null
  }
}

function safePosterUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export default function Tikora3DModelViewer({
  src,
  posterUrl,
  alt,
  className = '',
  autoRotate = true,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<ViewerState>('loading')
  const modelUrl = safeGlbUrl(src)
  const poster = safePosterUrl(posterUrl)

  useEffect(() => {
    let disposed = false
    let modelElement: HTMLElement | null = null
    setState('loading')

    if (!modelUrl || !mountRef.current) {
      setState('failed')
      return
    }

    void loadModelViewerLibrary().then(() => {
      if (disposed || !mountRef.current) return

      const element = document.createElement('model-viewer')
      element.className = 'tikora-3d-viewer-model'
      element.setAttribute('src', modelUrl)
      element.setAttribute('alt', alt)
      element.setAttribute('loading', 'lazy')
      element.setAttribute('reveal', 'auto')
      element.setAttribute('camera-controls', '')
      element.setAttribute('interaction-prompt', 'none')
      element.setAttribute('shadow-intensity', '0.85')
      element.setAttribute('exposure', '1.05')
      element.setAttribute('environment-image', 'neutral')
      element.setAttribute('rotation-per-second', '14deg')
      if (poster) element.setAttribute('poster', poster)

      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      if (autoRotate && !reduceMotion) element.setAttribute('auto-rotate', '')

      element.addEventListener('load', () => {
        if (!disposed) setState('ready')
      })
      element.addEventListener('error', () => {
        if (!disposed) setState('failed')
      })
      mountRef.current.replaceChildren(element)
      modelElement = element
    }).catch(() => {
      if (!disposed) setState('failed')
    })

    return () => {
      disposed = true
      modelElement?.remove()
      mountRef.current?.replaceChildren()
    }
  }, [modelUrl, poster, alt, autoRotate])

  return (
    <div
      className={['tikora-3d-viewer', className].filter(Boolean).join(' ')}
      data-state={state}
      role="group"
      aria-label={alt + ' interactive 3D preview'}
    >
      <div ref={mountRef} className="tikora-3d-viewer-canvas" aria-hidden="true" />
      {poster && state !== 'ready' && (
        <img className="tikora-3d-viewer-poster" src={poster} alt="" aria-hidden="true" loading="lazy" />
      )}
      {state === 'loading' && <span className="tikora-3d-viewer-status">Preparing 3D preview…</span>}
      {state === 'failed' && (
        <span className="tikora-3d-viewer-status" role="status">
          3D preview unavailable{poster ? ' · showing artwork preview' : ''}
        </span>
      )}
      {state === 'ready' && <span className="tikora-3d-viewer-hint">Drag to rotate · pinch or scroll to zoom</span>}
    </div>
  )
}
