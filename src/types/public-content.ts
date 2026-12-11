import type { Database } from '@/types/database.types'

export type DisciplineId = 'uce-i' | 'uce-ii' | 'uce-iii'

export type PublicProject = {
  id: string
  title: string
  description: string
  discipline: DisciplineId
  topic: string
}

export type PublicProposal = {
  id: string
  title: string
  description: string
  kind: Database['public']['Enums']['proposal_kind']
  status: Database['public']['Enums']['proposal_stage']
}
