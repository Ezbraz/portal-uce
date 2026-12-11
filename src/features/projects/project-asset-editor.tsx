import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { AuthInput, FormMessage } from '@/features/auth/auth-input'
import { listVersionMaterials, materialFile, uploadMaterial } from './materials'
import { linkSchema } from './workflow-schemas'
import { WorkspaceSection } from './workflow-ui'
import {
  addProjectAsset,
  removeProjectAsset,
  workflowError,
  type Version,
  type Workspace,
} from './workspace'

function SelectedImage({ file, label }: { file: File; label: string }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return (
    <img
      ref={image}
      alt={label || 'Prévia da imagem selecionada'}
      className="max-h-56 max-w-full rounded-lg border object-contain"
    />
  )
}

export function ProjectAssetEditor({
  workspace,
  version,
  disabled,
  onBusyChange,
}: {
  workspace: Workspace
  version: Version
  disabled: boolean
  onBusyChange: (value: boolean) => void
}) {
  const project = workspace.project.id
  const args = { target_project_id: project, target_version_id: version.id }
  const [assets, setAssets] = useState(() =>
    workspace.assets.filter(({ version_id }) => version_id === version.id),
  )
  const [selected, setSelected] = useState<{ file: File; mime: string }>()
  const [replacement, setReplacement] = useState<string>()
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState<'upload' | 'update'>()
  const lock = useRef(false)
  const [feedback, setFeedback] = useState<{ notice?: string; error?: string }>(
    {},
  )
  const fileInput = useRef<HTMLInputElement>(null)
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(linkSchema),
    defaultValues: { label: '', url: '' },
  })

  async function run(
    task: () => Promise<string>,
    mode: 'upload' | 'update' = 'update',
  ) {
    if (lock.current || disabled) return
    lock.current = true
    onBusyChange(true)
    setBusy(mode)
    setFeedback({})
    try {
      const notice = await task()
      setFeedback({ notice })
    } catch (error) {
      setFeedback({
        error:
          mode === 'upload' && error instanceof Error
            ? error.message
            : workflowError(error),
      })
    } finally {
      lock.current = false
      setBusy(undefined)
      onBusyChange(false)
    }
  }

  function choose(files: FileList | null) {
    if (busy || disabled || !files?.length) return
    try {
      if (files.length !== 1) throw new Error('Selecione um arquivo por envio.')
      const file = files[0]
      setSelected({ file, mime: materialFile(file).mime })
      setFeedback({})
    } catch (error) {
      setSelected(undefined)
      setFeedback({
        error:
          error instanceof Error
            ? error.message
            : 'Não foi possível selecionar o arquivo.',
      })
    }
  }

  function clearSelection() {
    setSelected(undefined)
    setReplacement(undefined)
    setLabel('')
    if (fileInput.current) fileInput.current.value = ''
  }

  function submitFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || busy || disabled) return
    const clean = label.trim()
    if (
      !clean ||
      [...clean].length > 160 ||
      /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(clean)
    ) {
      setFeedback({
        error: 'Informe uma legenda de até 160 caracteres em uma única linha.',
      })
      return
    }
    if (
      replacement &&
      !window.confirm('Substituir este arquivo na versão em trabalho?')
    )
      return
    void run(async () => {
      const asset = await uploadMaterial({
        project,
        version: version.id,
        file: selected.file,
        label: clean,
        replacement,
      })
      setAssets((current) => [
        ...current.filter(({ id }) => id !== replacement),
        asset,
      ])
      clearSelection()
      return replacement
        ? 'Arquivo substituído na versão em trabalho.'
        : 'Arquivo incluído na versão em trabalho.'
    }, 'upload')
  }

  return (
    <WorkspaceSection title="Materiais">
      <p className="text-sm text-muted-foreground">
        Envie JPEG, PNG, WebP ou PDF de até 5 MB (5.242.880 bytes). Cada versão
        pode ter até 12 arquivos, além de links HTTPS. Materiais públicos devem
        estar livres de dados pessoais e imagens de terceiros sem autorização
        adequada.
      </p>
      {assets.length > 0 && (
        <ul className="grid gap-3" aria-label="Materiais da versão em trabalho">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
            >
              <div className="min-w-0 wrap-anywhere">
                <p>{asset.label}</p>
                <p className="text-sm text-muted-foreground">
                  {asset.kind === 'link'
                    ? 'Link HTTPS'
                    : asset.kind === 'image'
                      ? 'Imagem'
                      : 'Documento PDF'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {asset.storage_path && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={Boolean(busy || disabled)}
                    aria-label={`Substituir ${asset.label}`}
                    onClick={() => {
                      clearSelection()
                      setReplacement(asset.id)
                      setLabel(asset.label)
                      fileInput.current?.focus()
                    }}
                  >
                    Substituir
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={Boolean(busy || disabled)}
                  aria-label={`Remover ${asset.label}`}
                  onClick={() => {
                    if (
                      !window.confirm(
                        'Remover a associação deste material da versão em trabalho?',
                      )
                    )
                      return
                    void run(async () => {
                      await removeProjectAsset({
                        ...args,
                        target_asset_id: asset.id,
                      })
                      setAssets((current) =>
                        current.filter(({ id }) => id !== asset.id),
                      )
                      if (replacement === asset.id) clearSelection()
                      return 'Material removido da versão em trabalho.'
                    })
                  }}
                >
                  Remover
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={submitFile}
        noValidate
        className="grid min-w-0 grid-cols-1 gap-3 rounded-lg border p-4"
      >
        <fieldset
          className="grid min-w-0 grid-cols-1 gap-3"
          disabled={Boolean(busy || disabled)}
        >
          <legend className="mb-2 font-semibold text-primary">
            {replacement ? 'Substituir arquivo' : 'Adicionar arquivo'}
          </legend>
          <div
            className="grid min-w-0 grid-cols-1 gap-2 rounded-lg border border-dashed p-3"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              choose(event.dataTransfer.files)
            }}
          >
            <FormField
              label="Arquivo"
              description="Arraste um arquivo para esta área ou escolha pelo campo."
            >
              {(props) => (
                <input
                  {...props}
                  ref={fileInput}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  className="w-full min-w-0 text-sm file:mr-2 file:rounded-md file:border file:px-2 file:py-1"
                  onChange={(event) => {
                    choose(event.currentTarget.files)
                    event.currentTarget.value = ''
                  }}
                />
              )}
            </FormField>
            {selected && (
              <div className="grid gap-2">
                <p className="text-sm wrap-anywhere">
                  {selected.mime === 'application/pdf'
                    ? 'Documento PDF'
                    : 'Imagem'}{' '}
                  · {selected.file.name}
                </p>
                {selected.mime.startsWith('image/') && (
                  <SelectedImage
                    key={`${selected.file.name}:${selected.file.lastModified}`}
                    file={selected.file}
                    label={label}
                  />
                )}
              </div>
            )}
          </div>
          <AuthInput
            label="Legenda ou descrição do arquivo"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            maxLength={320}
            required
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!selected} className="h-11">
              {replacement ? 'Enviar substituição' : 'Enviar arquivo'}
            </Button>
            {(replacement || selected) && (
              <Button type="button" variant="outline" onClick={clearSelection}>
                Cancelar seleção
              </Button>
            )}
          </div>
        </fieldset>
        {busy === 'upload' && (
          <p role="status" className="text-sm text-muted-foreground">
            Enviando e verificando o arquivo…
          </p>
        )}
      </form>
      <form
        noValidate
        onSubmit={(event) =>
          void handleSubmit((data) =>
            run(async () => {
              const id = await addProjectAsset({
                ...args,
                material_kind: 'link',
                material_label: data.label,
                url: data.url,
              })
              setAssets((current) => [
                ...current,
                {
                  id,
                  label: data.label,
                  version_id: version.id,
                  kind: 'link',
                  external_url: data.url,
                  storage_path: null,
                  storage_origin_version_id: null,
                  created_at: new Date().toISOString(),
                },
              ])
              reset()
              return 'Link incluído na versão em trabalho.'
            }),
          )(event)
        }
      >
        <fieldset disabled={Boolean(busy || disabled)} className="grid gap-3">
          <AuthInput
            label="Rótulo do link"
            error={errors.label?.message}
            {...register('label')}
          />
          <AuthInput
            label="URL HTTPS"
            type="url"
            error={errors.url?.message}
            {...register('url')}
          />
          <Button type="submit" variant="outline" className="h-11 w-fit">
            Adicionar link
          </Button>
        </fieldset>
      </form>
      <FormMessage {...feedback} />
      <Button
        type="button"
        variant="outline"
        disabled={Boolean(busy || disabled)}
        className="w-fit"
        onClick={() =>
          void run(async () => {
            setAssets(await listVersionMaterials(version.id))
            clearSelection()
            return 'Lista de materiais atualizada.'
          })
        }
      >
        Atualizar lista de materiais
      </Button>
    </WorkspaceSection>
  )
}
