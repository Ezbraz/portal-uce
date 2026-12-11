export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      academic_terms: {
        Row: {
          code: string
          created_at: string
          ends_on: string
          id: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          ends_on: string
          id?: string
          starts_on: string
        }
        Update: {
          code?: string
          created_at?: string
          ends_on?: string
          id?: string
          starts_on?: string
        }
        Relationships: []
      }
      comments: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          moderated_at: string | null
          moderated_by: string | null
          moderation_status: Database['public']['Enums']['moderation_status']
          project_id: string
        }
        ComputedFields: never
        Insert: {
          author_name: string
          body: string
          created_at?: string
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_status?: Database['public']['Enums']['moderation_status']
          project_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_status?: Database['public']['Enums']['moderation_status']
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'comments_moderated_by_fkey'
            columns: ['moderated_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_moderated_by_fkey'
            columns: ['moderated_by']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'comments_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
        ]
      }
      disciplines: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      interests: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          proposal_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id?: string
          proposal_id: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          proposal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'interests_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'interests_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'interests_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: false
            referencedRelation: 'approved_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'interests_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: false
            referencedRelation: 'proposals'
            referencedColumns: ['id']
          },
        ]
      }
      profile_academic_data: {
        Row: {
          academic_program: string | null
          created_at: string
          enrollment_number: string | null
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_program?: string | null
          created_at?: string
          enrollment_number?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          academic_program?: string | null
          created_at?: string
          enrollment_number?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_academic_data_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_academic_data_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: true
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          catalog_id: string
          created_at: string
          display_name: string
          id: string
          role: Database['public']['Enums']['account_role']
          status: Database['public']['Enums']['account_status']
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_id?: string
          created_at?: string
          display_name: string
          id: string
          role?: Database['public']['Enums']['account_role']
          status?: Database['public']['Enums']['account_status']
          updated_at?: string
        }
        Update: {
          catalog_id?: string
          created_at?: string
          display_name?: string
          id?: string
          role?: Database['public']['Enums']['account_role']
          status?: Database['public']['Enums']['account_status']
          updated_at?: string
        }
        Relationships: []
      }
      project_assets: {
        Row: {
          created_at: string
          external_url: string | null
          id: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          storage_origin_version_id: string | null
          storage_path: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_url?: string | null
          id?: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          storage_origin_version_id?: string | null
          storage_path?: string | null
          version_id: string
        }
        Update: {
          created_at?: string
          external_url?: string | null
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          label?: string
          storage_origin_version_id?: string | null
          storage_path?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'project_assets_storage_origin_version_id_fkey'
            columns: ['storage_origin_version_id']
            isOneToOne: false
            referencedRelation: 'project_versions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_assets_storage_origin_version_id_fkey'
            columns: ['storage_origin_version_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['version_id']
          },
          {
            foreignKeyName: 'project_assets_version_id_fkey'
            columns: ['version_id']
            isOneToOne: false
            referencedRelation: 'project_versions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_assets_version_id_fkey'
            columns: ['version_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['version_id']
          },
        ]
      }
      project_members: {
        Row: {
          can_edit: boolean
          created_at: string
          profile_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          can_edit?: boolean
          created_at?: string
          profile_id: string
          project_id: string
        }
        Update: {
          can_edit?: boolean
          created_at?: string
          profile_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'project_members_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_members_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_members_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_members_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'project_members_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_versions: {
        Row: {
          activities: string | null
          created_at: string
          description: string | null
          ends_on: string | null
          id: string
          methodology: string | null
          objectives: string | null
          partners: string | null
          project_id: string
          project_stage: string | null
          results: string | null
          review_notes: string | null
          review_token: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          starts_on: string | null
          status: Database['public']['Enums']['version_status']
          submitted_at: string | null
          target_audience: string | null
          title: string | null
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          activities?: string | null
          created_at?: string
          description?: string | null
          ends_on?: string | null
          id?: string
          methodology?: string | null
          objectives?: string | null
          partners?: string | null
          project_id: string
          project_stage?: string | null
          results?: string | null
          review_notes?: string | null
          review_token?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_on?: string | null
          status?: Database['public']['Enums']['version_status']
          submitted_at?: string | null
          target_audience?: string | null
          title?: string | null
          updated_at?: string
          version_number: number
        }
        Update: {
          activities?: string | null
          created_at?: string
          description?: string | null
          ends_on?: string | null
          id?: string
          methodology?: string | null
          objectives?: string | null
          partners?: string | null
          project_id?: string
          project_stage?: string | null
          results?: string | null
          review_notes?: string | null
          review_token?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_on?: string | null
          status?: Database['public']['Enums']['version_status']
          submitted_at?: string | null
          target_audience?: string | null
          title?: string | null
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: 'project_versions_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_versions_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'project_versions_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_versions_reviewed_by_fkey'
            columns: ['reviewed_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_versions_reviewed_by_fkey'
            columns: ['reviewed_by']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
        ]
      }
      projects: {
        Row: {
          academic_term_id: string
          created_at: string
          created_by: string
          discipline_id: string
          id: string
          published_version_id: string | null
          responsible_professor_id: string
          updated_at: string
          working_version_id: string | null
        }
        ComputedFields: never
        Insert: {
          academic_term_id: string
          created_at?: string
          created_by: string
          discipline_id: string
          id?: string
          published_version_id?: string | null
          responsible_professor_id: string
          updated_at?: string
          working_version_id?: string | null
        }
        Update: {
          academic_term_id?: string
          created_at?: string
          created_by?: string
          discipline_id?: string
          id?: string
          published_version_id?: string | null
          responsible_professor_id?: string
          updated_at?: string
          working_version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'projects_academic_term_id_fkey'
            columns: ['academic_term_id']
            isOneToOne: false
            referencedRelation: 'academic_terms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_discipline_id_fkey'
            columns: ['discipline_id']
            isOneToOne: false
            referencedRelation: 'disciplines'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_published_version_fk'
            columns: ['id', 'published_version_id']
            isOneToOne: false
            referencedRelation: 'project_versions'
            referencedColumns: ['project_id', 'id']
          },
          {
            foreignKeyName: 'projects_responsible_professor_id_fkey'
            columns: ['responsible_professor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_responsible_professor_id_fkey'
            columns: ['responsible_professor_id']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_working_version_fk'
            columns: ['id', 'working_version_id']
            isOneToOne: false
            referencedRelation: 'project_versions'
            referencedColumns: ['project_id', 'id']
          },
        ]
      }
      proposal_contacts: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          created_at: string
          proposal_id: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          proposal_id: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          proposal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'proposal_contacts_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'approved_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_contacts_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'proposals'
            referencedColumns: ['id']
          },
        ]
      }
      proposal_projects: {
        Row: {
          created_at: string
          project_id: string
          proposal_id: string
          selected_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          proposal_id: string
          selected_by: string
        }
        Update: {
          created_at?: string
          project_id?: string
          proposal_id?: string
          selected_by?: string
        }
        Relationships: [
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'approved_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_selected_by_fkey'
            columns: ['selected_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_selected_by_fkey'
            columns: ['selected_by']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
        ]
      }
      proposals: {
        Row: {
          created_at: string
          description: string
          development_stage: Database['public']['Enums']['proposal_stage']
          id: string
          kind: Database['public']['Enums']['proposal_kind']
          moderated_at: string | null
          moderated_by: string | null
          moderation_status: Database['public']['Enums']['moderation_status']
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          development_stage?: Database['public']['Enums']['proposal_stage']
          id?: string
          kind: Database['public']['Enums']['proposal_kind']
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_status?: Database['public']['Enums']['moderation_status']
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          development_stage?: Database['public']['Enums']['proposal_stage']
          id?: string
          kind?: Database['public']['Enums']['proposal_kind']
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_status?: Database['public']['Enums']['moderation_status']
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'proposals_moderated_by_fkey'
            columns: ['moderated_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposals_moderated_by_fkey'
            columns: ['moderated_by']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      approved_proposals: {
        Row: {
          created_at: string | null
          description: string | null
          development_stage:
            Database['public']['Enums']['proposal_stage'] | null
          id: string | null
          kind: Database['public']['Enums']['proposal_kind'] | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          development_stage?:
            Database['public']['Enums']['proposal_stage'] | null
          id?: string | null
          kind?: Database['public']['Enums']['proposal_kind'] | null
          title?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          development_stage?:
            Database['public']['Enums']['proposal_stage'] | null
          id?: string | null
          kind?: Database['public']['Enums']['proposal_kind'] | null
          title?: string | null
        }
        Relationships: []
      }
      project_people: {
        Row: {
          display_name: string | null
          id: string | null
          role: Database['public']['Enums']['account_role'] | null
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          id?: string | null
          role?: Database['public']['Enums']['account_role'] | null
        }
        Update: {
          display_name?: string | null
          id?: string | null
          role?: Database['public']['Enums']['account_role'] | null
        }
        Relationships: []
      }
      project_proposal_details: {
        Row: {
          development_stage:
            Database['public']['Enums']['proposal_stage'] | null
          kind: Database['public']['Enums']['proposal_kind'] | null
          project_id: string | null
          proposal_id: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'approved_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'proposals'
            referencedColumns: ['id']
          },
        ]
      }
      proposal_interest_details: {
        Row: {
          created_at: string | null
          description: string | null
          development_stage:
            Database['public']['Enums']['proposal_stage'] | null
          display_name: string | null
          id: string | null
          kind: Database['public']['Enums']['proposal_kind'] | null
          profile_id: string | null
          proposal_id: string | null
          role: Database['public']['Enums']['account_role'] | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'interests_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'interests_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'project_people'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'interests_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: false
            referencedRelation: 'approved_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'interests_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: false
            referencedRelation: 'proposals'
            referencedColumns: ['id']
          },
        ]
      }
      published_project_assets: {
        Row: {
          created_at: string | null
          external_url: string | null
          id: string | null
          kind: Database['public']['Enums']['asset_kind'] | null
          label: string | null
          project_id: string | null
          storage_path: string | null
          version_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'project_assets_version_id_fkey'
            columns: ['version_id']
            isOneToOne: false
            referencedRelation: 'project_versions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_assets_version_id_fkey'
            columns: ['version_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['version_id']
          },
        ]
      }
      published_project_comments: {
        Row: {
          author_name: string | null
          body: string | null
          created_at: string | null
          id: string | null
          project_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'comments_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'comments_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
        ]
      }
      published_project_professors: {
        Row: {
          professor_catalog_id: string | null
          professor_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      published_projects: {
        Row: {
          academic_term_id: string | null
          activities: string | null
          created_at: string | null
          description: string | null
          discipline_id: string | null
          ends_on: string | null
          id: string | null
          methodology: string | null
          objectives: string | null
          partners: string | null
          professor_catalog_id: string | null
          professor_name: string | null
          project_stage: string | null
          published_at: string | null
          results: string | null
          search_text: string | null
          starts_on: string | null
          student_names: string[] | null
          target_audience: string | null
          title: string | null
          version_id: string | null
          version_number: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'projects_academic_term_id_fkey'
            columns: ['academic_term_id']
            isOneToOne: false
            referencedRelation: 'academic_terms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_discipline_id_fkey'
            columns: ['discipline_id']
            isOneToOne: false
            referencedRelation: 'disciplines'
            referencedColumns: ['id']
          },
        ]
      }
      published_proposal_projects: {
        Row: {
          project_id: string | null
          proposal_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_project_assets'
            referencedColumns: ['project_id']
          },
          {
            foreignKeyName: 'proposal_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'published_projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'approved_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'proposal_projects_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'proposals'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      add_project_asset: {
        Args: {
          material_kind: Database['public']['Enums']['asset_kind']
          material_label: string
          object_path?: string
          target_project_id: string
          target_version_id: string
          url?: string
        }
        Returns: string
      }
      advance_proposal: {
        Args: {
          next_stage: Database['public']['Enums']['proposal_stage']
          target_proposal_id: string
        }
        Returns: undefined
      }
      assign_responsible_professor: {
        Args: { professor_id: string; target_project_id: string }
        Returns: undefined
      }
      complete_material_upload: {
        Args: { actor: string; operation_id: string }
        Returns: {
          created_at: string
          external_url: string | null
          id: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          storage_origin_version_id: string | null
          storage_path: string | null
          version_id: string
        }
        SetofOptions: {
          from: '*'
          to: 'project_assets'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_project: {
        Args: {
          professor_id: string
          target_discipline_id: string
          target_term_id: string
        }
        Returns: string
      }
      ingest_public_comment: {
        Args: {
          comment_text: string
          target_project_id: string
          visitor_name: string
        }
        Returns: string
      }
      ingest_public_proposal: {
        Args: {
          proposal_description: string
          proposal_title: string
          proposal_type: Database['public']['Enums']['proposal_kind']
          visitor_email?: string
          visitor_name?: string
        }
        Returns: string
      }
      moderate_comment: {
        Args: { approve: boolean; target_comment_id: string }
        Returns: undefined
      }
      moderate_proposal: {
        Args: { approve: boolean; target_proposal_id: string }
        Returns: undefined
      }
      open_project_revision: {
        Args: { target_project_id: string }
        Returns: string
      }
      prepare_material_upload: {
        Args: {
          actor: string
          content_size: number
          content_type: string
          material_label: string
          replacement_id?: string
          target_project_id: string
          target_version_id: string
        }
        Returns: string
      }
      read_project_team: {
        Args: { target_project_id: string }
        Returns: {
          approved: boolean
          can_edit: boolean
          display_name: string
          profile_id: string
          role: Database['public']['Enums']['account_role']
        }[]
      }
      receive_comment: {
        Args: {
          comment_text: string
          target_project_id: string
          visitor_name: string
        }
        Returns: string
      }
      receive_proposal: {
        Args: {
          proposal_description: string
          proposal_title: string
          proposal_type: Database['public']['Enums']['proposal_kind']
          visitor_email?: string
          visitor_name?: string
        }
        Returns: string
      }
      remove_project_asset: {
        Args: {
          target_asset_id: string
          target_project_id: string
          target_version_id: string
        }
        Returns: undefined
      }
      review_project_version: {
        Args: {
          approve: boolean
          notes?: string
          submission_token: string
          target_project_id: string
          target_version_id: string
        }
        Returns: undefined
      }
      save_academic_term: {
        Args: {
          target_term_id?: string
          term_code: string
          term_end: string
          term_start: string
        }
        Returns: string
      }
      save_project_details: {
        Args: {
          new_activities?: string
          new_ends_on?: string
          new_partners?: string
          new_project_stage?: string
          new_starts_on?: string
          new_target_audience?: string
          target_project_id: string
          target_version_id: string
        }
        Returns: undefined
      }
      save_project_version: {
        Args: {
          new_description: string
          new_methodology?: string
          new_objectives: string
          new_results?: string
          new_title: string
          target_project_id: string
          target_version_id: string
        }
        Returns: undefined
      }
      save_project_work: {
        Args: {
          expected_updated_at: string
          new_activities: string
          new_description: string
          new_ends_on?: string
          new_methodology: string
          new_objectives: string
          new_partners: string
          new_project_stage: string
          new_results: string
          new_starts_on?: string
          new_target_audience: string
          new_title: string
          submit_for_review?: boolean
          target_project_id: string
          target_version_id: string
        }
        Returns: string
      }
      search_project_students: {
        Args: { search_name: string; target_project_id: string }
        Returns: {
          display_name: string
          profile_id: string
        }[]
      }
      select_proposal: {
        Args: { target_project_id: string; target_proposal_id: string }
        Returns: undefined
      }
      set_account_access: {
        Args: {
          new_role: Database['public']['Enums']['account_role']
          new_status: Database['public']['Enums']['account_status']
          target_profile_id: string
        }
        Returns: undefined
      }
      set_project_member: {
        Args: {
          allow_edit?: boolean
          remove_member?: boolean
          target_profile_id: string
          target_project_id: string
        }
        Returns: undefined
      }
      submit_project_version: {
        Args: { target_project_id: string; target_version_id: string }
        Returns: string
      }
    }
    Enums: {
      account_role: 'student' | 'professor' | 'admin'
      account_status: 'pending' | 'approved' | 'disabled'
      asset_kind: 'image' | 'document' | 'link'
      moderation_status: 'pending' | 'approved' | 'rejected'
      proposal_kind: 'topic_suggestion' | 'project_service_request'
      proposal_stage:
        'available' | 'under_evaluation' | 'in_development' | 'completed'
      version_status: 'draft' | 'in_review' | 'changes_requested' | 'approved'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_role: ['student', 'professor', 'admin'],
      account_status: ['pending', 'approved', 'disabled'],
      asset_kind: ['image', 'document', 'link'],
      moderation_status: ['pending', 'approved', 'rejected'],
      proposal_kind: ['topic_suggestion', 'project_service_request'],
      proposal_stage: [
        'available',
        'under_evaluation',
        'in_development',
        'completed',
      ],
      version_status: ['draft', 'in_review', 'changes_requested', 'approved'],
    },
  },
} as const
