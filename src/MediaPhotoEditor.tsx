import { useEffect, useState } from 'react'

type Aspect = 'original' | 'square' | 'portrait' | 'landscape'
type Filter = 'normal' | 'warm' | 'mono' | 'vivid' | 'soft'
type Props = {
  files: File[]
  onExport: (index: number, file: File) => void
  onNotice: (message: string) => void
}
const FILTERS: Record<Filter, string> = {
  normal: 'none',
  warm: 'sepia(.2) saturate(1.2) contrast(1.03)',
  mono: 'grayscale(1) contrast(1.08)',
  vivid: 'saturate(1.4) contrast(1.08)',
  soft: 'brightness(1.06) saturate(.82)',
}
const ASPECTS: Record<Aspect, number> = { original: 0, square: 1, portrait: 4 / 5, landscape: 16 / 9 }

export default function MediaPhotoEditor({ files, onExport, onNotice }: Props) {
  const [aspect, setAspect] = useState<Aspect>('original')
  const [filter, setFilter] = useState<Filter>('normal')
  const [busyIndex, setBusyIndex] = useState(-1)
  const [urls, setUrls] = useState<string[]>([])

  useEffect(() => {
    const next = files.map((file) => URL.createObjectURL(file))
    setUrls(next)
    return () => next.forEach((url) => URL.revokeObjectURL(url))
  }, [files])

  async function renderPhoto(file: File, index: number) {
    if (file.type === 'image/gif') {
      onNotice('Animated GIFs are kept original so their animation is not flattened.')
      return
    }
    setBusyIndex(index)
    try {
      const url = URL.createObjectURL(file)
      try {
        const image = new Image()
        image.src = url
        await image.decode()
        const sourceRatio = image.naturalWidth / image.naturalHeight
        const targetRatio = ASPECTS[aspect] || sourceRatio
        const maxDimension = Math.min(2048, Math.max(image.naturalWidth, image.naturalHeight))
        const width = targetRatio >= 1 ? maxDimension : Math.round(maxDimension * targetRatio)
        const height = targetRatio >= 1 ? Math.round(maxDimension / targetRatio) : maxDimension
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Image editing canvas is unavailable.')
        let sx = 0, sy = 0, sw = image.naturalWidth, sh = image.naturalHeight
        if (sourceRatio > targetRatio) { sw = image.naturalHeight * targetRatio; sx = (image.naturalWidth - sw) / 2 }
        else { sh = image.naturalWidth / targetRatio; sy = (image.naturalHeight - sh) / 2 }
        context.filter = FILTERS[filter]
        context.drawImage(image, sx, sy, sw, sh, 0, 0, width, height)
        const outputType = file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Photo export failed.')), outputType, .92))
        const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
        onExport(index, new File([blob], file.name.replace(/\.[^.]+$/, '') + '-edited.' + extension, { type: blob.type }))
        onNotice('Edited photo exported and selected for publishing.')
      } finally { URL.revokeObjectURL(url) }
    } catch (error) {
      onNotice('Photo editing failed: ' + (error instanceof Error ? error.message : 'Please try another image.'))
    } finally { setBusyIndex(-1) }
  }

  if (!files.length) return null
  return (
    <section className="media-photo-editor" aria-label="Photo editor">
      <div><div className="eyebrow">PHOTO EDITING</div><h3>Crop, resize and apply a look</h3></div>
      <div className="media-photo-editor-controls">
        <label>Crop / aspect ratio<select value={aspect} onChange={(event) => setAspect(event.target.value as Aspect)}><option value="original">Original</option><option value="square">Square 1:1</option><option value="portrait">Portrait 4:5</option><option value="landscape">Landscape 16:9</option></select></label>
        <label>Filter<select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}><option value="normal">Original</option><option value="warm">Warm</option><option value="mono">Black & white</option><option value="vivid">Vivid</option><option value="soft">Soft</option></select></label>
      </div>
      {files.map((file, index) => <div className="media-photo-editor-item" key={file.name + ':' + file.size + ':' + index}>
        {urls[index] && <img src={urls[index]} alt={'Photo ' + (index + 1) + ' editing preview'} />}
        <div><strong>{file.name}</strong><small>{file.type === 'image/gif' ? 'Animated GIF · original retained' : 'Up to 2048 px export · ' + file.type}</small></div>
        <button type="button" className="button button-outline" disabled={busyIndex >= 0 || file.type === 'image/gif'} onClick={() => void renderPhoto(file, index)}>{busyIndex === index ? 'Rendering…' : 'Apply edits'}</button>
      </div>)}
    </section>
  )
}
