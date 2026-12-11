import { BookOpen, Compass, Handshake } from 'lucide-react'
import type { DisciplineId } from '@/types/public-content'

export const disciplines = {
  'uce-i': { name: 'UCE I', icon: BookOpen },
  'uce-ii': { name: 'UCE II', icon: Compass },
  'uce-iii': { name: 'UCE III', icon: Handshake },
} satisfies Record<DisciplineId, { name: string; icon: typeof BookOpen }>

export function isDiscipline(value: string | null): value is DisciplineId {
  return value !== null && Object.hasOwn(disciplines, value)
}
