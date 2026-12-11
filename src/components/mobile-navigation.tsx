import { Menu, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Navigation, type NavigationItem } from '@/components/navigation'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

type MobileNavigationProps = {
  items: readonly NavigationItem[]
  title?: string
  children?: (close: () => void) => ReactNode
}

export function MobileNavigation({
  items,
  title = 'Menu do portal',
  children,
}: MobileNavigationProps) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false)
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 bg-card lg:hidden"
          aria-label="Abrir menu"
        >
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        showCloseButton={false}
        className="gap-5 overflow-y-auto p-5 data-[side=right]:w-[calc(100%_-_1.5rem)] data-[side=right]:max-w-xs"
      >
        <SheetHeader className="p-0 pr-12">
          <SheetTitle className="text-lg font-semibold text-primary">
            {title}
          </SheetTitle>
          <SheetDescription>Escolha uma seção para continuar.</SheetDescription>
        </SheetHeader>
        <SheetClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-3 right-3 size-11"
            aria-label="Fechar menu"
          >
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
        <Navigation items={items} label={title} vertical onNavigate={close} />
        {children?.(close)}
      </SheetContent>
    </Sheet>
  )
}
