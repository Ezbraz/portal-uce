import { Download, ExternalLink } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  downloadMaterial,
  type PublishedAsset,
} from '@/features/projects/catalog'

type FileAsset = PublishedAsset & { storage_path: string }

function ProjectImage({ asset }: { asset: FileAsset }) {
  const [source, setSource] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined
    void downloadMaterial(asset.storage_path, controller.signal).then(
      (file) => {
        if (controller.signal.aborted) return
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          setFailed(true)
          return
        }
        objectUrl = URL.createObjectURL(file)
        setSource(objectUrl)
      },
      () => {
        if (!controller.signal.aborted) setFailed(true)
      },
    )
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [asset.storage_path, attempt])
  return (
    <figure className="overflow-hidden rounded-xl border bg-card">
      {failed ? (
        <div className="grid gap-2 p-4 text-sm">
          <p role="alert">Imagem indisponível.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSource(undefined)
              setFailed(false)
              setAttempt((value) => value + 1)
            }}
          >
            Tentar novamente
          </Button>
        </div>
      ) : source ? (
        <img
          src={source}
          onError={() => setFailed(true)}
          alt={asset.label ?? 'Imagem do projeto'}
          className="aspect-video w-full object-contain"
        />
      ) : (
        <p
          role="status"
          className="grid aspect-video place-items-center text-sm text-muted-foreground"
        >
          Carregando imagem…
        </p>
      )}
      {asset.label && (
        <figcaption className="border-t p-3 text-sm wrap-anywhere text-muted-foreground">
          {asset.label}
        </figcaption>
      )}
    </figure>
  )
}

function DocumentDownload({ asset }: { asset: FileAsset }) {
  const request = useRef<AbortController>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  useEffect(() => () => request.current?.abort(), [])
  async function download() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setStatus('loading')
    try {
      const file = await downloadMaterial(asset.storage_path, controller.signal)
      if (controller.signal.aborted) return
      const url = URL.createObjectURL(file)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download =
        (asset.label ?? 'Documento do projeto')
          .replace(/[^\p{L}\p{N} ._-]/gu, '_')
          .replace(/\.pdf$/i, '') + '.pdf'
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 10000)
      setStatus('idle')
    } catch {
      if (!controller.signal.aborted) setStatus('error')
    } finally {
      request.current = null
    }
  }
  return (
    <li className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={status === 'loading'}
        className="h-auto min-h-11 justify-start px-3 py-2 text-left whitespace-normal"
        onClick={() => void download()}
      >
        <Download aria-hidden="true" />{' '}
        {status === 'loading'
          ? 'Preparando download…'
          : (asset.label ?? 'Baixar documento')}
      </Button>
      {status === 'error' && (
        <p role="alert" className="text-sm text-destructive">
          Download indisponível. Tente novamente.
        </p>
      )}
    </li>
  )
}

function secureLink(value: string | null) {
  try {
    const url = new URL(value ?? '')
    return url.protocol === 'https:' && !url.username && !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}

export function ProjectMaterials({ assets }: { assets: PublishedAsset[] }) {
  const files = assets.filter((asset): asset is FileAsset =>
    Boolean(asset.storage_path),
  )
  const images = files.filter(({ kind }) => kind === 'image')
  const documents = files.filter(({ kind }) => kind === 'document')
  const links = assets
    .filter(({ kind }) => kind === 'link')
    .flatMap((asset) => {
      const href = secureLink(asset.external_url)
      return href ? [{ ...asset, href }] : []
    })
  return (
    <>
      {images.length > 0 && (
        <section aria-labelledby="galeria" className="grid gap-4">
          <h2 id="galeria" className="text-xl font-semibold text-primary">
            Galeria de imagens
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {images.map((asset) => (
              <ProjectImage key={asset.id} asset={asset} />
            ))}
          </div>
        </section>
      )}
      {documents.length > 0 && (
        <section aria-labelledby="documentos" className="grid gap-4">
          <h2 id="documentos" className="text-xl font-semibold text-primary">
            Documentos
          </h2>
          <ul className="grid gap-2">
            {documents.map((asset) => (
              <DocumentDownload key={asset.id} asset={asset} />
            ))}
          </ul>
        </section>
      )}
      {links.length > 0 && (
        <section aria-labelledby="links" className="grid gap-4">
          <h2 id="links" className="text-xl font-semibold text-primary">
            Links externos
          </h2>
          <ul className="grid gap-3">
            {links.map((asset) => (
              <li key={asset.id}>
                <a
                  href={asset.href}
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-sm font-semibold text-secondary underline"
                >
                  <ExternalLink
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />{' '}
                  {asset.label ?? 'Acessar material externo'}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
