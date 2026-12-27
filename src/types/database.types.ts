export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      academy_assessment_attempts: {
        Row: {
          assessment_key: string
          attempt_number: number
          correct_count: number
          course_id: string
          id: string
          passed: boolean
          question_count: number
          question_indices: number[]
          score_percent: number
          submitted_answers: number[]
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_key: string
          attempt_number: number
          correct_count: number
          course_id: string
          id?: string
          passed: boolean
          question_count: number
          question_indices: number[]
          score_percent: number
          submitted_answers: number[]
          submitted_at?: string
          user_id: string
        }
        Update: {
          assessment_key?: string
          attempt_number?: number
          correct_count?: number
          course_id?: string
          id?: string
          passed?: boolean
          question_count?: number
          question_indices?: number[]
          score_percent?: number
          submitted_answers?: number[]
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_assessment_attempts_course_id_assessment_key_fkey"
            columns: ["course_id", "assessment_key"]
            isOneToOne: false
            referencedRelation: "academy_course_lesson_catalog"
            referencedColumns: ["course_id", "lesson_key"]
          },
          {
            foreignKeyName: "academy_assessment_attempts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_assessment_challenges: {
        Row: {
          assessment_key: string
          consumed_at: string | null
          course_id: string
          created_at: string
          expires_at: string
          id: string
          question_indices: number[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_key: string
          consumed_at?: string | null
          course_id: string
          created_at?: string
          expires_at?: string
          id?: string
          question_indices: number[]
          user_id: string
        }
        Update: {
          assessment_key?: string
          consumed_at?: string | null
          course_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          question_indices?: number[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_assessment_challenges_course_id_assessment_key_fkey"
            columns: ["course_id", "assessment_key"]
            isOneToOne: false
            referencedRelation: "academy_course_lesson_catalog"
            referencedColumns: ["course_id", "lesson_key"]
          },
          {
            foreignKeyName: "academy_assessment_challenges_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_assessment_question_bank: {
        Row: {
          correct_index: number
          course_id: string
          explanation: string
          options: NonNullable<Json>
          question_index: number
          question_text: string
        }
        ComputedFields: never
        Insert: {
          correct_index: number
          course_id: string
          explanation?: string
          options: NonNullable<Json>
          question_index: number
          question_text: string
        }
        Update: {
          correct_index?: number
          course_id?: string
          explanation?: string
          options?: NonNullable<Json>
          question_index?: number
          question_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_assessment_question_bank_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_certificates: {
        Row: {
          certificate_number: string
          completed_lessons: number
          course_id: string
          credential_title: string
          final_assessment_attempt_id: string
          id: string
          issued_at: string
          total_lessons: number
          user_id: string
          verification_code: string
        }
        ComputedFields: never
        Insert: {
          certificate_number: string
          completed_lessons: number
          course_id: string
          credential_title: string
          final_assessment_attempt_id: string
          id?: string
          issued_at?: string
          total_lessons: number
          user_id: string
          verification_code: string
        }
        Update: {
          certificate_number?: string
          completed_lessons?: number
          course_id?: string
          credential_title?: string
          final_assessment_attempt_id?: string
          id?: string
          issued_at?: string
          total_lessons?: number
          user_id?: string
          verification_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "academy_certificates_final_assessment_attempt_id_fkey"
            columns: ["final_assessment_attempt_id"]
            isOneToOne: false
            referencedRelation: "academy_assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_class_enrollments: {
        Row: {
          attendance_seconds: number
          joined_at: string | null
          left_at: string | null
          role: string
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_seconds?: number
          joined_at?: string | null
          left_at?: string | null
          role?: string
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attendance_seconds?: number
          joined_at?: string | null
          left_at?: string | null
          role?: string
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_class_enrollments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "academy_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_class_sessions: {
        Row: {
          course_id: string
          created_at: string
          description: string
          ends_at: string
          id: string
          instructor_id: string
          room_name: string
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string
          ends_at: string
          id?: string
          instructor_id: string
          room_name: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string
          ends_at?: string
          id?: string
          instructor_id?: string
          room_name?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_class_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_course_controls: {
        Row: {
          course_id: string
          enrollment_open: boolean
          is_published: boolean
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          enrollment_open?: boolean
          is_published?: boolean
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          course_id?: string
          enrollment_open?: boolean
          is_published?: boolean
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      academy_course_enrollments: {
        Row: {
          course_id: string
          enrolled_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          enrolled_at?: string
          status?: string
          user_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_course_lesson_catalog: {
        Row: {
          course_id: string
          is_final: boolean
          lesson_index: number
          lesson_key: string
          lesson_title: string
          lesson_type: string
          module_index: number
          module_title: string
          ordinal: number
        }
        ComputedFields: never
        Insert: {
          course_id: string
          is_final?: boolean
          lesson_index: number
          lesson_key: string
          lesson_title: string
          lesson_type: string
          module_index: number
          module_title: string
          ordinal: number
        }
        Update: {
          course_id?: string
          is_final?: boolean
          lesson_index?: number
          lesson_key?: string
          lesson_title?: string
          lesson_type?: string
          module_index?: number
          module_title?: string
          ordinal?: number
        }
        Relationships: [
          {
            foreignKeyName: "academy_course_lesson_catalog_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_course_staff: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          course_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          course_id: string
          role?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          course_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_course_staff_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_course_controls"
            referencedColumns: ["course_id"]
          },
        ]
      }
      academy_lesson_progress: {
        Row: {
          completed_at: string | null
          completion_source: string
          course_id: string
          last_position_seconds: number
          lesson_key: string
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completion_source?: string
          course_id: string
          last_position_seconds?: number
          lesson_key: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completion_source?: string
          course_id?: string
          last_position_seconds?: number
          lesson_key?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_lesson_progress_course_id_lesson_key_fkey"
            columns: ["course_id", "lesson_key"]
            isOneToOne: false
            referencedRelation: "academy_course_lesson_catalog"
            referencedColumns: ["course_id", "lesson_key"]
          },
        ]
      }
      academy_platform_settings: {
        Row: {
          academy_enabled: boolean
          enrollment_open: boolean
          live_classes_enabled: boolean
          maintenance_mode: boolean
          singleton: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          academy_enabled?: boolean
          enrollment_open?: boolean
          live_classes_enabled?: boolean
          maintenance_mode?: boolean
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          academy_enabled?: boolean
          enrollment_open?: boolean
          live_classes_enabled?: boolean
          maintenance_mode?: boolean
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      academy_user_preferences: {
        Row: {
          allow_messages: boolean
          profile_public: boolean
          share_progress_to_tikora: boolean
          show_name_in_class: boolean
          show_progress: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_messages?: boolean
          profile_public?: boolean
          share_progress_to_tikora?: boolean
          show_name_in_class?: boolean
          show_progress?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_messages?: boolean
          profile_public?: boolean
          share_progress_to_tikora?: boolean
          show_name_in_class?: boolean
          show_progress?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      account_legacy_contacts: {
        Row: {
          instructions: string
          legacy_contact_user_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          instructions?: string
          legacy_contact_user_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          instructions?: string
          legacy_contact_user_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_legacy_contacts_legacy_contact_user_id_fkey"
            columns: ["legacy_contact_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_legacy_contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_lifecycle: {
        Row: {
          banned_at: string | null
          deactivated_at: string | null
          moderation_reason: string | null
          pre_ban_status: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_at?: string | null
          deactivated_at?: string | null
          moderation_reason?: string | null
          pre_ban_status?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          banned_at?: string | null
          deactivated_at?: string | null
          moderation_reason?: string | null
          pre_ban_status?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_lifecycle_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_preferences: {
        Row: {
          activity_status_visible: boolean
          direct_message_policy: string
          home_layout: string
          home_theme: string
          home_wallpaper_id: string
          personalized_content: boolean
          profile_private: boolean
          push_notifications_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_status_visible?: boolean
          direct_message_policy?: string
          home_layout?: string
          home_theme?: string
          home_wallpaper_id?: string
          personalized_content?: boolean
          profile_private?: boolean
          push_notifications_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_status_visible?: boolean
          direct_message_policy?: string
          home_layout?: string
          home_theme?: string
          home_wallpaper_id?: string
          personalized_content?: boolean
          profile_private?: boolean
          push_notifications_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_verification_appeals: {
        Row: {
          application_id: string
          created_at: string
          id: string
          reason: string
          reviewed_at: string | null
          reviewer_note: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewer_note?: string
          status?: string
          user_id: string
        }
        Update: {
          application_id?: string
          created_at?: string
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewer_note?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_verification_appeals_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "account_verification_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_verification_appeals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_verification_applications: {
        Row: {
          category: string
          evidence_object_paths: string[]
          expires_at: string | null
          id: string
          legal_name: string | null
          public_name: string | null
          reviewed_at: string | null
          reviewer_note: string
          statement: string
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          evidence_object_paths?: string[]
          expires_at?: string | null
          id?: string
          legal_name?: string | null
          public_name?: string | null
          reviewed_at?: string | null
          reviewer_note?: string
          statement?: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          category?: string
          evidence_object_paths?: string[]
          expires_at?: string | null
          id?: string
          legal_name?: string | null
          public_name?: string | null
          reviewed_at?: string | null
          reviewer_note?: string
          statement?: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "account_verification_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_verification_badges: {
        Row: {
          application_id: string | null
          category: string
          expires_at: string | null
          public_label: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          category: string
          expires_at?: string | null
          public_label?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          application_id?: string | null
          category?: string
          expires_at?: string | null
          public_label?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_verification_badges_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "account_verification_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_verification_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_direct_gift_events: {
        Row: {
          admin_note: string | null
          coins_spent: number
          created_at: string
          gift_id: string
          id: string
          quantity: number
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          coins_spent: number
          created_at?: string
          gift_id: string
          id?: string
          quantity: number
          recipient_id: string
          sender_id: string
        }
        Update: {
          admin_note?: string | null
          coins_spent?: number
          created_at?: string
          gift_id?: string
          id?: string
          quantity?: number
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_direct_gift_events_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_direct_gift_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_direct_gift_events_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_promotional_coin_campaign_recipients: {
        Row: {
          campaign_id: string
          coins_credited: number
          created_at: string
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          coins_credited: number
          created_at?: string
          recipient_id: string
        }
        Update: {
          campaign_id?: string
          coins_credited?: number
          created_at?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_promotional_coin_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "admin_promotional_coin_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_promotional_coin_campaign_recipients_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_promotional_coin_campaigns: {
        Row: {
          admin_note: string | null
          coins_per_user: number
          created_at: string
          id: string
          recipient_count: number
          sender_id: string
          total_coins: number
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          coins_per_user: number
          created_at?: string
          id: string
          recipient_count: number
          sender_id: string
          total_coins: number
        }
        Update: {
          admin_note?: string | null
          coins_per_user?: number
          created_at?: string
          id?: string
          recipient_count?: number
          sender_id?: string
          total_coins?: number
        }
        Relationships: [
          {
            foreignKeyName: "admin_promotional_coin_campaigns_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_api_rate_limits: {
        Row: {
          action: string
          actor_id: string
          request_count: number
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          request_count: number
          window_started_at: string
        }
        Update: {
          action?: string
          actor_id?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      audio_asset_attributions: {
        Row: {
          asset_id: string
          asset_title: string
          created_at: string
          creator_name: string | null
          id: string
          licence_name: string
          licence_url: string
          modifications_description: string | null
          required_credit: string | null
          source_url: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          asset_title: string
          created_at?: string
          creator_name?: string | null
          id?: string
          licence_name: string
          licence_url: string
          modifications_description?: string | null
          required_credit?: string | null
          source_url: string
          version_id: string
        }
        Update: {
          asset_id?: string
          asset_title?: string
          created_at?: string
          creator_name?: string | null
          id?: string
          licence_name?: string
          licence_url?: string
          modifications_description?: string | null
          required_credit?: string | null
          source_url?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_attributions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_attributions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_categories: {
        Row: {
          category_id: string
          created_at: string
          description: string
          display_name: string
          is_enabled: boolean
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string
          display_name: string
          is_enabled?: boolean
          sort_order: number
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string
          display_name?: string
          is_enabled?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      audio_asset_category_links: {
        Row: {
          asset_id: string
          category_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          category_id: string
          created_at?: string
        }
        Update: {
          asset_id?: string
          category_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_category_links_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_category_links_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_categories"
            referencedColumns: ["category_id"]
          },
        ]
      }
      audio_asset_checksums: {
        Row: {
          algorithm: string
          created_at: string
          digest: string
          id: string
          verified_at: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          algorithm?: string
          created_at?: string
          digest: string
          id?: string
          verified_at?: string | null
          version_id: string
        }
        Update: {
          algorithm?: string
          created_at?: string
          digest?: string
          id?: string
          verified_at?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_checksums_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_download_events: {
        Row: {
          asset_id: string
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          outcome: string
          user_id: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          outcome?: string
          user_id?: string | null
          version_id: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          outcome?: string
          user_id?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_download_events_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_download_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_download_events_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_installations: {
        Row: {
          asset_id: string
          created_at: string
          health_checked_at: string | null
          health_checked_by: string | null
          health_note: string
          id: string
          install_target: string
          installed_at: string | null
          installed_by: string | null
          last_error: string | null
          operational_status: string
          platform: string
          status: string
          updated_at: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          health_checked_at?: string | null
          health_checked_by?: string | null
          health_note?: string
          id?: string
          install_target: string
          installed_at?: string | null
          installed_by?: string | null
          last_error?: string | null
          operational_status?: string
          platform: string
          status?: string
          updated_at?: string
          version_id: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          health_checked_at?: string | null
          health_checked_by?: string | null
          health_note?: string
          id?: string
          install_target?: string
          installed_at?: string | null
          installed_by?: string | null
          last_error?: string | null
          operational_status?: string
          platform?: string
          status?: string
          updated_at?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_installations_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_installations_health_checked_by_fkey"
            columns: ["health_checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_installations_installed_by_fkey"
            columns: ["installed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_installations_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_integrity_checks: {
        Row: {
          actual_sha256: string | null
          actual_size_bytes: number | null
          asset_id: string
          checked_by: string | null
          checksum_valid: boolean | null
          created_at: string
          details: string
          expected_sha256: string
          expected_size_bytes: number
          id: string
          outcome: string
          signature_valid: boolean | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          actual_sha256?: string | null
          actual_size_bytes?: number | null
          asset_id: string
          checked_by?: string | null
          checksum_valid?: boolean | null
          created_at?: string
          details?: string
          expected_sha256: string
          expected_size_bytes: number
          id?: string
          outcome: string
          signature_valid?: boolean | null
          version_id: string
        }
        Update: {
          actual_sha256?: string | null
          actual_size_bytes?: number | null
          asset_id?: string
          checked_by?: string | null
          checksum_valid?: boolean | null
          created_at?: string
          details?: string
          expected_sha256?: string
          expected_size_bytes?: number
          id?: string
          outcome?: string
          signature_valid?: boolean | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_integrity_checks_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_integrity_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_integrity_checks_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_licences: {
        Row: {
          asset_id: string
          attribution_required: boolean
          attribution_text: string | null
          commercial_use_allowed: boolean
          copyright_owner: string | null
          created_at: string
          evidence_path: string | null
          id: string
          licence_name: string
          licence_url: string
          licence_version: string | null
          modification_allowed: boolean
          redistribution_allowed: boolean
          review_status: string
          reviewed_by: string | null
          verified_at: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          attribution_required?: boolean
          attribution_text?: string | null
          commercial_use_allowed?: boolean
          copyright_owner?: string | null
          created_at?: string
          evidence_path?: string | null
          id?: string
          licence_name: string
          licence_url: string
          licence_version?: string | null
          modification_allowed?: boolean
          redistribution_allowed?: boolean
          review_status?: string
          reviewed_by?: string | null
          verified_at?: string | null
          version_id: string
        }
        Update: {
          asset_id?: string
          attribution_required?: boolean
          attribution_text?: string | null
          commercial_use_allowed?: boolean
          copyright_owner?: string | null
          created_at?: string
          evidence_path?: string | null
          id?: string
          licence_name?: string
          licence_url?: string
          licence_version?: string | null
          modification_allowed?: boolean
          redistribution_allowed?: boolean
          review_status?: string
          reviewed_by?: string | null
          verified_at?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_licences_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_licences_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_licences_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_malware_scans: {
        Row: {
          created_at: string
          id: string
          report_sha256: string | null
          scanner_name: string
          sha256: string
          status: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          report_sha256?: string | null
          scanner_name: string
          sha256: string
          status: string
          version_id: string
        }
        Update: {
          created_at?: string
          id?: string
          report_sha256?: string | null
          scanner_name?: string
          sha256?: string
          status?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_malware_scans_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_preferences: {
        Row: {
          asset_id: string | null
          category: string
          enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          category: string
          enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          asset_id?: string | null
          category?: string
          enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_preferences_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_preferences_category_fk"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "audio_asset_categories"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "audio_asset_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_upload_sessions: {
        Row: {
          asset_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          mime_type: string
          object_path: string
          upload_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          mime_type: string
          object_path: string
          upload_id: string
          version_number: number
        }
        Update: {
          asset_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          mime_type?: string
          object_path?: string
          upload_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_upload_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_verification_checks: {
        Row: {
          check_name: string
          created_at: string
          error_code: string | null
          id: string
          observed: NonNullable<Json>
          passed: boolean
          run_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          check_name: string
          created_at?: string
          error_code?: string | null
          id?: string
          observed?: NonNullable<Json>
          passed: boolean
          run_id: string
          version_id: string
        }
        Update: {
          check_name?: string
          created_at?: string
          error_code?: string | null
          id?: string
          observed?: NonNullable<Json>
          passed?: boolean
          run_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_verification_checks_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_verification_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_verification_checks_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_asset_verification_runs: {
        Row: {
          assets_examined: number
          assets_failed: number
          assets_passed: number
          completed_at: string | null
          created_at: string
          id: string
          report: NonNullable<Json>
          started_at: string
          status: string
          trigger_source: string
        }
        ComputedFields: never
        Insert: {
          assets_examined?: number
          assets_failed?: number
          assets_passed?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          report?: NonNullable<Json>
          started_at?: string
          status?: string
          trigger_source: string
        }
        Update: {
          assets_examined?: number
          assets_failed?: number
          assets_passed?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          report?: NonNullable<Json>
          started_at?: string
          status?: string
          trigger_source?: string
        }
        Relationships: []
      }
      audio_asset_versions: {
        Row: {
          acquired_at: string | null
          asset_id: string
          bit_depth: number | null
          channels: number
          created_at: string
          created_by: string | null
          duration_ms: number
          file_size_bytes: number
          id: string
          last_verification_at: string | null
          last_verification_run_id: string | null
          lifecycle_status: string
          mime_type: string
          original_filename: string
          parent_version_id: string | null
          sample_rate_hz: number
          sha256: string
          storage_path: string
          verification_status: string
          verified_at: string | null
          version_number: number
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string | null
          asset_id: string
          bit_depth?: number | null
          channels: number
          created_at?: string
          created_by?: string | null
          duration_ms: number
          file_size_bytes: number
          id?: string
          last_verification_at?: string | null
          last_verification_run_id?: string | null
          lifecycle_status?: string
          mime_type: string
          original_filename: string
          parent_version_id?: string | null
          sample_rate_hz: number
          sha256: string
          storage_path: string
          verification_status?: string
          verified_at?: string | null
          version_number: number
        }
        Update: {
          acquired_at?: string | null
          asset_id?: string
          bit_depth?: number | null
          channels?: number
          created_at?: string
          created_by?: string | null
          duration_ms?: number
          file_size_bytes?: number
          id?: string
          last_verification_at?: string | null
          last_verification_run_id?: string | null
          lifecycle_status?: string
          mime_type?: string
          original_filename?: string
          parent_version_id?: string | null
          sample_rate_hz?: number
          sha256?: string
          storage_path?: string
          verification_status?: string
          verified_at?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "audio_asset_versions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "audio_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audio_asset_versions_parent_version_id_fkey"
            columns: ["parent_version_id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_assets: {
        Row: {
          asset_version: number
          attribution_required: boolean
          attribution_text: string | null
          availability_status: string
          categories: string[]
          channels: number
          commercial_use_allowed: boolean
          copyright_owner: string | null
          created_at: string
          current_version_id: string | null
          description: string
          download_page_url: string
          downloaded_at: string | null
          duration_ms: number
          file_size_bytes: number
          id: string
          is_active: boolean
          licence_name: string
          licence_url: string
          licence_verified_at: string | null
          licence_version: string | null
          mime_type: string
          modification_allowed: boolean
          original_filename: string
          redistribution_allowed: boolean
          sample_rate_hz: number
          sha256: string
          source_name: string
          source_page_url: string
          storage_path: string
          tags: string[]
          title: string
          updated_at: string
          verification_status: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          asset_version?: number
          attribution_required?: boolean
          attribution_text?: string | null
          availability_status?: string
          categories?: string[]
          channels: number
          commercial_use_allowed?: boolean
          copyright_owner?: string | null
          created_at?: string
          current_version_id?: string | null
          description?: string
          download_page_url: string
          downloaded_at?: string | null
          duration_ms: number
          file_size_bytes: number
          id?: string
          is_active?: boolean
          licence_name: string
          licence_url: string
          licence_verified_at?: string | null
          licence_version?: string | null
          mime_type: string
          modification_allowed?: boolean
          original_filename: string
          redistribution_allowed?: boolean
          sample_rate_hz: number
          sha256: string
          source_name: string
          source_page_url: string
          storage_path: string
          tags?: string[]
          title: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
        }
        Update: {
          asset_version?: number
          attribution_required?: boolean
          attribution_text?: string | null
          availability_status?: string
          categories?: string[]
          channels?: number
          commercial_use_allowed?: boolean
          copyright_owner?: string | null
          created_at?: string
          current_version_id?: string | null
          description?: string
          download_page_url?: string
          downloaded_at?: string | null
          duration_ms?: number
          file_size_bytes?: number
          id?: string
          is_active?: boolean
          licence_name?: string
          licence_url?: string
          licence_verified_at?: string | null
          licence_version?: string | null
          mime_type?: string
          modification_allowed?: boolean
          original_filename?: string
          redistribution_allowed?: boolean
          sample_rate_hz?: number
          sha256?: string
          source_name?: string
          source_page_url?: string
          storage_path?: string
          tags?: string[]
          title?: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audio_assets_current_version_asset_fk"
            columns: ["current_version_id", "id"]
            isOneToOne: false
            referencedRelation: "audio_asset_versions"
            referencedColumns: ["id", "asset_id"]
          },
        ]
      }
      badges: {
        Row: {
          badge_type: string
          description: string
          id: string
          image_url: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          badge_type?: string
          description?: string
          id: string
          image_url?: string | null
          name: string
        }
        Update: {
          badge_type?: string
          description?: string
          id?: string
          image_url?: string | null
          name?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cohost_preferences: {
        Row: {
          creator_type: string
          preferred_region: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          creator_type?: string
          preferred_region?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          creator_type?: string
          preferred_region?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohost_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          media_path: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          media_path?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          media_path?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      company_departments: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          parent_department_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name: string
          parent_department_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name?: string
          parent_department_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_departments_parent_department_id_fkey"
            columns: ["parent_department_id"]
            isOneToOne: false
            referencedRelation: "company_departments"
            referencedColumns: ["id"]
          },
        ]
      }
      company_employee_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          department_id: string
          employment_status: string
          id: string
          job_title_id: string
          manager_user_id: string | null
          notes: string
          started_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          department_id: string
          employment_status?: string
          id?: string
          job_title_id: string
          manager_user_id?: string | null
          notes?: string
          started_on?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          department_id?: string
          employment_status?: string
          id?: string
          job_title_id?: string
          manager_user_id?: string | null
          notes?: string
          started_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_employee_assignments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "company_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_employee_assignments_job_title_id_fkey"
            columns: ["job_title_id"]
            isOneToOne: false
            referencedRelation: "company_job_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_employee_assignments_manager_user_id_fkey"
            columns: ["manager_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_employee_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_job_titles: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          department_id: string | null
          description: string
          id: string
          level: string
          permissions: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          description?: string
          id?: string
          level?: string
          permissions?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          description?: string
          id?: string
          level?: string
          permissions?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_job_titles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "company_departments"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_gift_earnings: {
        Row: {
          created_at: string
          creator_id: string
          currency_amount_minor: number | null
          currency_code: string | null
          gift_event_id: string
          gross_gift_coins: number
          id: string
          room_id: string
          settlement_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          currency_amount_minor?: number | null
          currency_code?: string | null
          gift_event_id: string
          gross_gift_coins: number
          id?: string
          room_id: string
          settlement_status?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          currency_amount_minor?: number | null
          currency_code?: string | null
          gift_event_id?: string
          gross_gift_coins?: number
          id?: string
          room_id?: string
          settlement_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_gift_earnings_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_gift_earnings_gift_event_id_fkey"
            columns: ["gift_event_id"]
            isOneToOne: true
            referencedRelation: "gift_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_gift_earnings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_playlist_items: {
        Row: {
          added_at: string
          id: string
          playlist_id: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          id?: string
          playlist_id: string
          position?: number
          post_id: string
        }
        Update: {
          added_at?: string
          id?: string
          playlist_id?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "creator_playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_playlist_items_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_playlists: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          owner_id: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          owner_id: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_playlists_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_stories: {
        Row: {
          audience: string
          caption: string
          created_at: string
          creator_id: string
          expires_at: string
          id: string
          media_path: string
          media_type: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          caption?: string
          created_at?: string
          creator_id: string
          expires_at?: string
          id?: string
          media_path: string
          media_type: string
        }
        Update: {
          audience?: string
          caption?: string
          created_at?: string
          creator_id?: string
          expires_at?: string
          id?: string
          media_path?: string
          media_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_stories_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_group_conversation_members: {
        Row: {
          conversation_id: string
          joined_at: string
          left_at: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          left_at?: string | null
          role?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          left_at?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_group_conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "dm_group_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_group_conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_group_conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_group_conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_group_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          media_path: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          id?: string
          media_path?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          media_path?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_group_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "dm_group_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_group_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          media_path: string | null
          media_type: string | null
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          media_path?: string | null
          media_type?: string | null
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          media_path?: string | null
          media_type?: string | null
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_heart_me: {
        Row: {
          created_at: string
          created_by: string
          description: string
          fan_club_id: string
          name: string
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          fan_club_id: string
          name?: string
          symbol?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          fan_club_id?: string
          name?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_heart_me_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fan_club_heart_me_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: true
            referencedRelation: "fan_clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_heart_me_votes: {
        Row: {
          created_at: string
          fan_club_id: string
          heart_symbol: string
          note: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fan_club_id: string
          heart_symbol: string
          note?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fan_club_id?: string
          heart_symbol?: string
          note?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_heart_me_votes_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: false
            referencedRelation: "fan_club_heart_me"
            referencedColumns: ["fan_club_id"]
          },
          {
            foreignKeyName: "fan_club_heart_me_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_memberships: {
        Row: {
          fan_club_id: string
          fan_level: number
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          fan_club_id: string
          fan_level?: number
          joined_at?: string
          user_id: string
        }
        Update: {
          fan_club_id?: string
          fan_level?: number
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_memberships_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: false
            referencedRelation: "fan_clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fan_club_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          fan_club_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          fan_club_id: string
          id?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          fan_club_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fan_club_messages_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: false
            referencedRelation: "fan_clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_perks: {
        Row: {
          created_at: string
          description: string
          enabled: boolean
          fan_club_id: string
          id: string
          min_level: number
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          enabled?: boolean
          fan_club_id: string
          id?: string
          min_level: number
          name: string
        }
        Update: {
          created_at?: string
          description?: string
          enabled?: boolean
          fan_club_id?: string
          id?: string
          min_level?: number
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_perks_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: false
            referencedRelation: "fan_clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          fan_club_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          fan_club_id: string
          id?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          fan_club_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fan_club_posts_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: false
            referencedRelation: "fan_clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_club_private_settings: {
        Row: {
          community_link: string | null
          fan_club_id: string
          highlight_top_supporters: boolean
          show_badges: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          community_link?: string | null
          fan_club_id: string
          highlight_top_supporters?: boolean
          show_badges?: boolean
          updated_at?: string
        }
        Update: {
          community_link?: string | null
          fan_club_id?: string
          highlight_top_supporters?: boolean
          show_badges?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_club_private_settings_fan_club_id_fkey"
            columns: ["fan_club_id"]
            isOneToOne: true
            referencedRelation: "fan_clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_clubs: {
        Row: {
          created_at: string
          creator_id: string
          description: string
          enabled: boolean
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          description?: string
          enabled?: boolean
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string
          enabled?: boolean
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fan_clubs_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_id_fkey"
            columns: ["followed_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_audit_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: number
          room_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: number
          room_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: number
          room_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_audit_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_broadcast_sessions: {
        Row: {
          created_at: string
          ended_at: string | null
          expires_at: string
          host_user_id: string
          id: string
          room_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          expires_at: string
          host_user_id: string
          id?: string
          room_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          host_user_id?: string
          id?: string
          room_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_broadcast_sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_input_rate_limits: {
        Row: {
          event_count: number
          session_id: string
          user_id: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          event_count?: number
          session_id: string
          user_id: string
          window_started_at?: string
        }
        Update: {
          event_count?: number
          session_id?: string
          user_id?: string
          window_started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_input_rate_limits_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "gamewave_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          max_uses: number
          revoked_at: string | null
          role: string
          room_id: string
          token_hash: string
          uses: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          max_uses?: number
          revoked_at?: string | null
          role?: string
          room_id: string
          token_hash: string
          uses?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          max_uses?: number
          revoked_at?: string | null
          role?: string
          room_id?: string
          token_hash?: string
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_invites_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          preferences: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gamewave_room_bans: {
        Row: {
          banned_by: string
          created_at: string
          expires_at: string | null
          id: string
          reason: string
          revoked_at: string | null
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by: string
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string
          revoked_at?: string | null
          room_id: string
          user_id: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string
          revoked_at?: string | null
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_room_bans_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_room_members: {
        Row: {
          joined_at: string
          last_seen_at: string
          role: string
          room_id: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          last_seen_at?: string
          role: string
          room_id: string
          state?: string
          user_id: string
        }
        Update: {
          joined_at?: string
          last_seen_at?: string
          role?: string
          room_id?: string
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_room_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_room_reports: {
        Row: {
          category: string
          created_at: string
          details: string
          id: string
          reported_user_id: string | null
          reporter_user_id: string
          resolved_at: string | null
          resolved_by: string | null
          room_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          details?: string
          id?: string
          reported_user_id?: string | null
          reporter_user_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          room_id: string
          status?: string
        }
        Update: {
          category?: string
          created_at?: string
          details?: string
          id?: string
          reported_user_id?: string | null
          reporter_user_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          room_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_room_reports_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_rooms: {
        Row: {
          closed_at: string | null
          created_at: string
          game_key: string
          host_user_id: string
          id: string
          max_players: number
          name: string
          settings: NonNullable<Json>
          spectator_limit: number
          status: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          game_key: string
          host_user_id: string
          id?: string
          max_players?: number
          name: string
          settings?: NonNullable<Json>
          spectator_limit?: number
          status?: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          game_key?: string
          host_user_id?: string
          id?: string
          max_players?: number
          name?: string
          settings?: NonNullable<Json>
          spectator_limit?: number
          status?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: []
      }
      gamewave_sessions: {
        Row: {
          created_at: string
          ended_at: string | null
          game_key: string
          host_user_id: string
          id: string
          room_id: string
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          game_key: string
          host_user_id: string
          id?: string
          room_id: string
          started_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          game_key?: string
          host_user_id?: string
          id?: string
          room_id?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "gamewave_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      gamewave_state_snapshots: {
        Row: {
          created_at: string
          id: number
          sequence: number
          session_id: string
          state: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          sequence: number
          session_id: string
          state: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: number
          sequence?: number
          session_id?: string
          state?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "gamewave_state_snapshots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "gamewave_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_assets: {
        Row: {
          animation_config: NonNullable<Json>
          asset_type: string
          asset_url: string
          created_at: string
          created_by: string | null
          gift_id: string
          id: string
          preview_url: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          animation_config?: NonNullable<Json>
          asset_type: string
          asset_url: string
          created_at?: string
          created_by?: string | null
          gift_id: string
          id?: string
          preview_url?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          animation_config?: NonNullable<Json>
          asset_type?: string
          asset_url?: string
          created_at?: string
          created_by?: string | null
          gift_id?: string
          id?: string
          preview_url?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gift_assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_assets_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_assets_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_combo_sessions: {
        Row: {
          combo_count: number
          combo_window_seconds: number
          gift_id: string
          last_sent_at: string
          recipient_id: string
          room_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          combo_count?: number
          combo_window_seconds?: number
          gift_id: string
          last_sent_at?: string
          recipient_id: string
          room_id: string
          sender_id: string
        }
        Update: {
          combo_count?: number
          combo_window_seconds?: number
          gift_id?: string
          last_sent_at?: string
          recipient_id?: string
          room_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_combo_sessions_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_combo_sessions_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_combo_sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_combo_sessions_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_events: {
        Row: {
          animation_key: string
          coins_spent: number
          combo_count: number
          created_at: string
          gift_id: string
          id: string
          quantity: number
          recipient_id: string
          room_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          animation_key?: string
          coins_spent: number
          combo_count?: number
          created_at?: string
          gift_id: string
          id?: string
          quantity: number
          recipient_id: string
          room_id: string
          sender_id: string
        }
        Update: {
          animation_key?: string
          coins_spent?: number
          combo_count?: number
          created_at?: string
          gift_id?: string
          id?: string
          quantity?: number
          recipient_id?: string
          room_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_events_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_events_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gifter_badge_admin_overrides: {
        Row: {
          level: number
          reason: string | null
          revoked_at: string
          revoked_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          level: number
          reason?: string | null
          revoked_at?: string
          revoked_by?: string | null
          user_id: string
        }
        Update: {
          level?: number
          reason?: string | null
          revoked_at?: string
          revoked_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gifter_badge_admin_overrides_level_fkey"
            columns: ["level"]
            isOneToOne: false
            referencedRelation: "gifter_level_catalog"
            referencedColumns: ["level"]
          },
          {
            foreignKeyName: "gifter_badge_admin_overrides_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gifter_badge_preferences: {
        Row: {
          selected_badge_level: number | null
          show_in_comments: boolean
          show_in_live: boolean
          show_on_profile: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          selected_badge_level?: number | null
          show_in_comments?: boolean
          show_in_live?: boolean
          show_on_profile?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          selected_badge_level?: number | null
          show_in_comments?: boolean
          show_in_live?: boolean
          show_on_profile?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gifter_badge_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gifter_level_catalog: {
        Row: {
          badge_sprite_column: number
          badge_sprite_path: string
          badge_sprite_row: number
          level: number
          xp_required: number
        }
        ComputedFields: never
        Insert: {
          badge_sprite_column: number
          badge_sprite_path: string
          badge_sprite_row: number
          level: number
          xp_required: number
        }
        Update: {
          badge_sprite_column?: number
          badge_sprite_path?: string
          badge_sprite_row?: number
          level?: number
          xp_required?: number
        }
        Relationships: []
      }
      gifter_program_memberships: {
        Row: {
          enrolled: boolean
          enrolled_at: string
          opted_out_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enrolled?: boolean
          enrolled_at?: string
          opted_out_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          enrolled?: boolean
          enrolled_at?: string
          opted_out_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gifter_program_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gifter_progress: {
        Row: {
          updated_at: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          updated_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          updated_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "gifter_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gifts: {
        Row: {
          active: boolean
          animation_key: string
          catalogue_source: string | null
          category: string
          coin_cost: number
          combo_window_seconds: number
          display_order: number
          emoji: string
          id: string
          image_url: string | null
          name: string
          sound_key: string | null
          source_updated_at: string | null
          source_url: string | null
          tier: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          animation_key?: string
          catalogue_source?: string | null
          category?: string
          coin_cost: number
          combo_window_seconds?: number
          display_order?: number
          emoji: string
          id: string
          image_url?: string | null
          name: string
          sound_key?: string | null
          source_updated_at?: string | null
          source_url?: string | null
          tier: string
        }
        Update: {
          active?: boolean
          animation_key?: string
          catalogue_source?: string | null
          category?: string
          coin_cost?: number
          combo_window_seconds?: number
          display_order?: number
          emoji?: string
          id?: string
          image_url?: string | null
          name?: string
          sound_key?: string | null
          source_updated_at?: string | null
          source_url?: string | null
          tier?: string
        }
        Relationships: []
      }
      league_memberships: {
        Row: {
          created_at: string
          division: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          division?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          division?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      league_scores: {
        Row: {
          cycle_start: string
          points: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cycle_start?: string
          points?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cycle_start?: string
          points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_scores_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      licensed_music_usage_jobs: {
        Row: {
          attempts: number
          created_at: string
          error_message: string | null
          id: string
          owner_id: string
          platform: string
          post_id: string
          status: string
          track_ids: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          owner_id: string
          platform?: string
          post_id: string
          status?: string
          track_ids: string[]
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          owner_id?: string
          platform?: string
          post_id?: string
          status?: string
          track_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "licensed_music_usage_jobs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licensed_music_usage_jobs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      live_assistant_preferences: {
        Row: {
          assistant_enabled: boolean
          pin_cards_on_mention: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assistant_enabled?: boolean
          pin_cards_on_mention?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          assistant_enabled?: boolean
          pin_cards_on_mention?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_assistant_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_achievements: {
        Row: {
          achievement_key: string
          battle_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_key: string
          battle_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          battle_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_achievements_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_achievements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_event_log: {
        Row: {
          actor_id: string | null
          battle_id: string
          created_at: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          sequence: number
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          battle_id: string
          created_at?: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          sequence: number
        }
        Update: {
          actor_id?: string | null
          battle_id?: string
          created_at?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          sequence?: number
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_event_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_event_log_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_invitations: {
        Row: {
          battle_id: string
          created_at: string
          expires_at: string
          id: string
          invitee_id: string
          inviter_id: string
          responded_at: string | null
          room_id: string
          status: string
          team: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          created_at?: string
          expires_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          responded_at?: string | null
          room_id: string
          status?: string
          team?: string
        }
        Update: {
          battle_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          responded_at?: string | null
          room_id?: string
          status?: string
          team?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_invitations_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_invitations_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_invitations_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_invitations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_participants: {
        Row: {
          battle_id: string
          individual_score: number
          is_captain: boolean
          joined_at: string
          room_id: string
          team: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          individual_score?: number
          is_captain?: boolean
          joined_at?: string
          room_id: string
          team?: string
          user_id: string
        }
        Update: {
          battle_id?: string
          individual_score?: number
          is_captain?: boolean
          joined_at?: string
          room_id?: string
          team?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_participants_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_powerup_effects: {
        Row: {
          activated_at: string
          actor_id: string
          battle_id: string
          consumed_at: string | null
          created_at: string
          effect_type: string
          expires_at: string
          id: string
          powerup_id: string
          target_team: string
          team: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          actor_id: string
          battle_id: string
          consumed_at?: string | null
          created_at?: string
          effect_type: string
          expires_at: string
          id?: string
          powerup_id: string
          target_team: string
          team: string
        }
        Update: {
          activated_at?: string
          actor_id?: string
          battle_id?: string
          consumed_at?: string | null
          created_at?: string
          effect_type?: string
          expires_at?: string
          id?: string
          powerup_id?: string
          target_team?: string
          team?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_powerup_effects_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_powerup_effects_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_powerup_effects_powerup_id_fkey"
            columns: ["powerup_id"]
            isOneToOne: false
            referencedRelation: "live_battle_powerups"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_powerup_uses: {
        Row: {
          actor_id: string
          battle_id: string
          created_at: string
          id: string
          points_awarded: number
          powerup_id: string
          team: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          battle_id: string
          created_at?: string
          id?: string
          points_awarded: number
          powerup_id: string
          team: string
        }
        Update: {
          actor_id?: string
          battle_id?: string
          created_at?: string
          id?: string
          points_awarded?: number
          powerup_id?: string
          team?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_powerup_uses_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_powerup_uses_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_powerup_uses_powerup_id_fkey"
            columns: ["powerup_id"]
            isOneToOne: false
            referencedRelation: "live_battle_powerups"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_powerups: {
        Row: {
          created_at: string
          description: string
          duration_seconds: number
          effect_type: string
          enabled: boolean
          id: string
          min_participant_level: number
          name: string
          points_bonus: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          duration_seconds?: number
          effect_type?: string
          enabled?: boolean
          id: string
          min_participant_level?: number
          name: string
          points_bonus: number
        }
        Update: {
          created_at?: string
          description?: string
          duration_seconds?: number
          effect_type?: string
          enabled?: boolean
          id?: string
          min_participant_level?: number
          name?: string
          points_bonus?: number
        }
        Relationships: []
      }
      live_battle_results: {
        Row: {
          battle_id: string
          battle_type: string
          completed_at: string
          participant_snapshot: NonNullable<Json>
          room_id: string
          team_a_score: number
          team_b_score: number
          winner_team: string | null
          winner_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          battle_type: string
          completed_at?: string
          participant_snapshot?: NonNullable<Json>
          room_id: string
          team_a_score: number
          team_b_score: number
          winner_team?: string | null
          winner_user_id?: string | null
        }
        Update: {
          battle_id?: string
          battle_type?: string
          completed_at?: string
          participant_snapshot?: NonNullable<Json>
          room_id?: string
          team_a_score?: number
          team_b_score?: number
          winner_team?: string | null
          winner_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_results_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: true
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_results_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_results_winner_user_id_fkey"
            columns: ["winner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_score_events: {
        Row: {
          battle_id: string
          created_at: string
          gift_event_id: string
          id: string
          points: number
          recipient_id: string
          room_id: string
          sender_id: string
          sequence: number
          team: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          created_at?: string
          gift_event_id: string
          id?: string
          points: number
          recipient_id: string
          room_id: string
          sender_id: string
          sequence: number
          team: string
        }
        Update: {
          battle_id?: string
          created_at?: string
          gift_event_id?: string
          id?: string
          points?: number
          recipient_id?: string
          room_id?: string
          sender_id?: string
          sequence?: number
          team?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_battle_score_events_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "live_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_score_events_gift_event_id_fkey"
            columns: ["gift_event_id"]
            isOneToOne: true
            referencedRelation: "gift_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_score_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_score_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battle_score_events_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battles: {
        Row: {
          battle_type: string
          best_streak: number
          combo_gift_count: number
          comeback_count: number
          duration_seconds: number
          ended_at: string | null
          ends_at: string | null
          final_snapshot: Json | null
          id: string
          last_event_sequence: number
          room_id: string
          rules_version: number
          scheduled_at: string | null
          score_rules: NonNullable<Json>
          started_at: string
          started_by: string
          status: string
          team_a_score: number
          team_b_score: number
          time_extensions_used: number
          winner_team: string | null
          winner_user_id: string | null
          winning_streak: number
        }
        ComputedFields: never
        Insert: {
          battle_type?: string
          best_streak?: number
          combo_gift_count?: number
          comeback_count?: number
          duration_seconds?: number
          ended_at?: string | null
          ends_at?: string | null
          final_snapshot?: Json | null
          id?: string
          last_event_sequence?: number
          room_id: string
          rules_version?: number
          scheduled_at?: string | null
          score_rules?: NonNullable<Json>
          started_at?: string
          started_by: string
          status?: string
          team_a_score?: number
          team_b_score?: number
          time_extensions_used?: number
          winner_team?: string | null
          winner_user_id?: string | null
          winning_streak?: number
        }
        Update: {
          battle_type?: string
          best_streak?: number
          combo_gift_count?: number
          comeback_count?: number
          duration_seconds?: number
          ended_at?: string | null
          ends_at?: string | null
          final_snapshot?: Json | null
          id?: string
          last_event_sequence?: number
          room_id?: string
          rules_version?: number
          scheduled_at?: string | null
          score_rules?: NonNullable<Json>
          started_at?: string
          started_by?: string
          status?: string
          team_a_score?: number
          team_b_score?: number
          time_extensions_used?: number
          winner_team?: string | null
          winner_user_id?: string | null
          winning_streak?: number
        }
        Relationships: [
          {
            foreignKeyName: "live_battles_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battles_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_battles_winner_user_id_fkey"
            columns: ["winner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_broadcast_analytics_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          room_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_broadcast_analytics_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_broadcast_analytics_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_broadcast_schedules: {
        Row: {
          audience: string
          category: string
          cover_path: string | null
          created_at: string
          description: string
          host_id: string
          id: string
          linked_room_id: string | null
          notify_followers: boolean
          reminder_notifications_sent_at: string | null
          scheduled_at: string
          started_notifications_sent_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          category?: string
          cover_path?: string | null
          created_at?: string
          description?: string
          host_id: string
          id?: string
          linked_room_id?: string | null
          notify_followers?: boolean
          reminder_notifications_sent_at?: string | null
          scheduled_at: string
          started_notifications_sent_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          category?: string
          cover_path?: string | null
          created_at?: string
          description?: string
          host_id?: string
          id?: string
          linked_room_id?: string | null
          notify_followers?: boolean
          reminder_notifications_sent_at?: string | null
          scheduled_at?: string
          started_notifications_sent_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_broadcast_schedules_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_broadcast_schedules_linked_room_id_fkey"
            columns: ["linked_room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_chat_messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          is_pinned: boolean
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_pinned?: boolean
          room_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_pinned?: boolean
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_chat_messages_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_chat_moderation_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          message_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          message_id: string
          room_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          message_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_chat_moderation_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_chat_moderation_events_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "live_chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_chat_moderation_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_goal_viewer_progress: {
        Row: {
          counted_at: string
          goal_id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counted_at?: string
          goal_id: string
          room_id: string
          user_id: string
        }
        Update: {
          counted_at?: string
          goal_id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_goal_viewer_progress_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "live_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_goal_viewer_progress_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_goal_viewer_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_goals: {
        Row: {
          completed_at: string | null
          created_at: string
          current_value: number
          goal_type: string
          host_id: string
          id: string
          is_public: boolean
          room_id: string | null
          status: string
          target_value: number
          title: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_value?: number
          goal_type: string
          host_id: string
          id?: string
          is_public?: boolean
          room_id?: string | null
          status?: string
          target_value: number
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_value?: number
          goal_type?: string
          host_id?: string
          id?: string
          is_public?: boolean
          room_id?: string | null
          status?: string
          target_value?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_goals_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_goals_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_guest_invitations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invited_by: string
          invited_user: string
          responded_at: string | null
          room_audience: string
          room_id: string
          room_mode: string
          room_name: string
          room_title: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          invited_by: string
          invited_user: string
          responded_at?: string | null
          room_audience: string
          room_id: string
          room_mode: string
          room_name: string
          room_title: string
          status?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invited_by?: string
          invited_user?: string
          responded_at?: string | null
          room_audience?: string
          room_id?: string
          room_mode?: string
          room_name?: string
          room_title?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_guest_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_guest_invitations_invited_user_fkey"
            columns: ["invited_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_guest_invitations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_guest_participants: {
        Row: {
          audio_only: boolean
          invitation_id: string
          invited_by: string
          joined_at: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_only?: boolean
          invitation_id: string
          invited_by: string
          joined_at?: string
          room_id: string
          user_id: string
        }
        Update: {
          audio_only?: boolean
          invitation_id?: string
          invited_by?: string
          joined_at?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_guest_participants_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: true
            referencedRelation: "live_guest_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_guest_participants_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_guest_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_guest_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_invitations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invited_by: string
          invited_user: string
          responded_at: string | null
          room_id: string
          status: string
          team: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          invited_by: string
          invited_user: string
          responded_at?: string | null
          room_id: string
          status?: string
          team?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invited_by?: string
          invited_user?: string
          responded_at?: string | null
          room_id?: string
          status?: string
          team?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_invitations_invited_user_fkey"
            columns: ["invited_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_invitations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_participants: {
        Row: {
          audio_only: boolean
          joined_at: string
          role: string
          room_id: string
          team: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_only?: boolean
          joined_at?: string
          role?: string
          room_id: string
          team?: string
          user_id: string
        }
        Update: {
          audio_only?: boolean
          joined_at?: string
          role?: string
          room_id?: string
          team?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_pro_appeals: {
        Row: {
          created_at: string
          id: string
          membership_id: string
          reason: string
          reviewed_at: string | null
          reviewer_note: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          membership_id: string
          reason: string
          reviewed_at?: string | null
          reviewer_note?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          membership_id?: string
          reason?: string
          reviewed_at?: string | null
          reviewer_note?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_pro_appeals_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "live_pro_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_pro_appeals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_pro_applications: {
        Row: {
          audience_size: number | null
          channel_url: string | null
          experience_summary: string
          id: string
          requested_tier: string
          reviewed_at: string | null
          reviewer_note: string
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience_size?: number | null
          channel_url?: string | null
          experience_summary?: string
          id?: string
          requested_tier: string
          reviewed_at?: string | null
          reviewer_note?: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          audience_size?: number | null
          channel_url?: string | null
          experience_summary?: string
          id?: string
          requested_tier?: string
          reviewed_at?: string | null
          reviewer_note?: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_pro_applications_requested_tier_fkey"
            columns: ["requested_tier"]
            isOneToOne: false
            referencedRelation: "live_pro_tiers"
            referencedColumns: ["tier_key"]
          },
          {
            foreignKeyName: "live_pro_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_pro_membership_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          membership_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          membership_id?: string | null
          user_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          membership_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_pro_membership_events_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "live_pro_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_pro_membership_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_pro_memberships: {
        Row: {
          application_id: string | null
          auto_renew: boolean
          created_at: string
          ends_at: string | null
          granted_by: string | null
          id: string
          starts_at: string
          status: string
          tier_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          auto_renew?: boolean
          created_at?: string
          ends_at?: string | null
          granted_by?: string | null
          id?: string
          starts_at?: string
          status?: string
          tier_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          application_id?: string | null
          auto_renew?: boolean
          created_at?: string
          ends_at?: string | null
          granted_by?: string | null
          id?: string
          starts_at?: string
          status?: string
          tier_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_pro_memberships_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "live_pro_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_pro_memberships_tier_key_fkey"
            columns: ["tier_key"]
            isOneToOne: false
            referencedRelation: "live_pro_tiers"
            referencedColumns: ["tier_key"]
          },
          {
            foreignKeyName: "live_pro_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_pro_tiers: {
        Row: {
          active: boolean
          description: string
          display_name: string
          entitlements: NonNullable<Json>
          sort_order: number
          tier_key: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          description?: string
          display_name: string
          entitlements?: NonNullable<Json>
          sort_order: number
          tier_key: string
        }
        Update: {
          active?: boolean
          description?: string
          display_name?: string
          entitlements?: NonNullable<Json>
          sort_order?: number
          tier_key?: string
        }
        Relationships: []
      }
      live_ranking_age_verification: {
        Row: {
          is_eligible: boolean
          region_code: string | null
          user_id: string
          verification_source: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          is_eligible?: boolean
          region_code?: string | null
          user_id: string
          verification_source?: string | null
          verified_at?: string | null
        }
        Update: {
          is_eligible?: boolean
          region_code?: string | null
          user_id?: string
          verification_source?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      live_ranking_preferences: {
        Row: {
          show_in_rankings: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          show_in_rankings?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          show_in_rankings?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      live_recordings: {
        Row: {
          created_at: string
          duration_seconds: number | null
          egress_id: string | null
          ended_at: string | null
          error_message: string | null
          file_size_bytes: number | null
          host_id: string
          id: string
          room_id: string | null
          status: string
          storage_path: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          egress_id?: string | null
          ended_at?: string | null
          error_message?: string | null
          file_size_bytes?: number | null
          host_id: string
          id?: string
          room_id?: string | null
          status?: string
          storage_path: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          egress_id?: string | null
          ended_at?: string | null
          error_message?: string | null
          file_size_bytes?: number | null
          host_id?: string
          id?: string
          room_id?: string | null
          status?: string
          storage_path?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_recordings_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_recordings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_reward_drops: {
        Row: {
          completed_at: string | null
          created_at: string
          creator_id: string
          drop_type: string
          ends_at: string
          funded_coins: number
          id: string
          refunded_coins: number
          reward_per_winner: number
          room_id: string
          status: string
          title: string
          winner_count: number
          winners_selected: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          creator_id: string
          drop_type: string
          ends_at: string
          funded_coins: number
          id?: string
          refunded_coins?: number
          reward_per_winner: number
          room_id: string
          status?: string
          title: string
          winner_count: number
          winners_selected?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          creator_id?: string
          drop_type?: string
          ends_at?: string
          funded_coins?: number
          id?: string
          refunded_coins?: number
          reward_per_winner?: number
          room_id?: string
          status?: string
          title?: string
          winner_count?: number
          winners_selected?: number
        }
        Relationships: [
          {
            foreignKeyName: "live_reward_drops_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_reward_drops_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_reward_entries: {
        Row: {
          created_at: string
          drop_id: string
          id: string
          paid_at: string | null
          reward_coins: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drop_id: string
          id?: string
          paid_at?: string | null
          reward_coins?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          drop_id?: string
          id?: string
          paid_at?: string | null
          reward_coins?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_reward_entries_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: false
            referencedRelation: "live_reward_drops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_reward_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_room_analytics_snapshots: {
        Row: {
          minute_started_at: string
          peak_concurrent_viewers: number
          room_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          minute_started_at: string
          peak_concurrent_viewers?: number
          room_id: string
          updated_at?: string
        }
        Update: {
          minute_started_at?: string
          peak_concurrent_viewers?: number
          room_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_room_analytics_snapshots_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_room_moderators: {
        Row: {
          created_at: string
          granted_by: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by: string
          room_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_room_moderators_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_room_moderators_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_room_moderators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_room_viewer_activity: {
        Row: {
          joined_at: string
          last_heartbeat_at: string
          room_id: string
          user_id: string
          watch_seconds: number
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          last_heartbeat_at?: string
          room_id: string
          user_id: string
          watch_seconds?: number
        }
        Update: {
          joined_at?: string
          last_heartbeat_at?: string
          room_id?: string
          user_id?: string
          watch_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "live_room_viewer_activity_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_room_viewer_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_room_viewer_bans: {
        Row: {
          banned_by: string
          created_at: string
          reason: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by: string
          created_at?: string
          reason?: string
          room_id: string
          user_id: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          reason?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_room_viewer_bans_banned_by_fkey"
            columns: ["banned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_room_viewer_bans_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_room_viewer_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_room_viewer_engagement_windows: {
        Row: {
          comments_awarded: number
          likes_awarded: number
          room_id: string
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          comments_awarded?: number
          likes_awarded?: number
          room_id: string
          user_id: string
          window_start: string
        }
        Update: {
          comments_awarded?: number
          likes_awarded?: number
          room_id?: string
          user_id?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_room_viewer_engagement_windows_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_room_viewer_engagement_windows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_rooms: {
        Row: {
          audience: string
          battle_enabled: boolean
          battle_score_a: number
          battle_score_b: number
          broadcast_schedule_id: string | null
          category: string
          chat_slow_mode_seconds: number
          chat_word_filter: string[]
          cohost_enabled: boolean
          cohost_format: string
          comments_enabled: boolean
          cover_path: string | null
          created_at: string
          description: string
          ended_at: string | null
          followers_only_chat: boolean
          gifts_enabled: boolean
          host_id: string
          id: string
          last_host_seen_at: string | null
          layout: string
          mode: string
          multi_guest_enabled: boolean
          multi_guest_layout: string
          multi_guest_layout_settings: NonNullable<Json>
          multi_guest_limit: number
          recording_active: boolean
          replay_enabled: boolean
          room_name: string
          started_at: string | null
          status: string
          title: string
          video_quality: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          battle_enabled?: boolean
          battle_score_a?: number
          battle_score_b?: number
          broadcast_schedule_id?: string | null
          category?: string
          chat_slow_mode_seconds?: number
          chat_word_filter?: string[]
          cohost_enabled?: boolean
          cohost_format?: string
          comments_enabled?: boolean
          cover_path?: string | null
          created_at?: string
          description?: string
          ended_at?: string | null
          followers_only_chat?: boolean
          gifts_enabled?: boolean
          host_id: string
          id?: string
          last_host_seen_at?: string | null
          layout?: string
          mode?: string
          multi_guest_enabled?: boolean
          multi_guest_layout?: string
          multi_guest_layout_settings?: NonNullable<Json>
          multi_guest_limit?: number
          recording_active?: boolean
          replay_enabled?: boolean
          room_name: string
          started_at?: string | null
          status?: string
          title?: string
          video_quality?: string
        }
        Update: {
          audience?: string
          battle_enabled?: boolean
          battle_score_a?: number
          battle_score_b?: number
          broadcast_schedule_id?: string | null
          category?: string
          chat_slow_mode_seconds?: number
          chat_word_filter?: string[]
          cohost_enabled?: boolean
          cohost_format?: string
          comments_enabled?: boolean
          cover_path?: string | null
          created_at?: string
          description?: string
          ended_at?: string | null
          followers_only_chat?: boolean
          gifts_enabled?: boolean
          host_id?: string
          id?: string
          last_host_seen_at?: string | null
          layout?: string
          mode?: string
          multi_guest_enabled?: boolean
          multi_guest_layout?: string
          multi_guest_layout_settings?: NonNullable<Json>
          multi_guest_limit?: number
          recording_active?: boolean
          replay_enabled?: boolean
          room_name?: string
          started_at?: string | null
          status?: string
          title?: string
          video_quality?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_rooms_broadcast_schedule_id_fkey"
            columns: ["broadcast_schedule_id"]
            isOneToOne: false
            referencedRelation: "live_broadcast_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_rooms_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_schedule_reminders: {
        Row: {
          created_at: string
          schedule_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          schedule_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          schedule_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_schedule_reminders_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "live_broadcast_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_schedule_reminders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_processing_jobs: {
        Row: {
          attempts: number
          created_at: string
          error_message: string | null
          id: string
          output_path: string | null
          owner_id: string
          post_id: string
          source_path: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          output_path?: string | null
          owner_id: string
          post_id: string
          source_path: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          output_path?: string | null
          owner_id?: string
          post_id?: string
          source_path?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_processing_jobs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_processing_jobs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size_bytes: number
          id: string
          meeting_id: string
          message_id: string | null
          mime_type: string
          storage_path: string
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size_bytes: number
          id?: string
          meeting_id: string
          message_id?: string | null
          mime_type: string
          storage_path: string
          uploader_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size_bytes?: number
          id?: string
          meeting_id?: string
          message_id?: string | null
          mime_type?: string
          storage_path?: string
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_attachments_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "meetwave_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_attachments_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_attendance: {
        Row: {
          duration_seconds: number | null
          id: string
          joined_at: string
          left_at: string | null
          meeting_id: string
          participant_id: string
        }
        ComputedFields: never
        Insert: {
          duration_seconds?: number | null
          id?: string
          joined_at?: string
          left_at?: string | null
          meeting_id: string
          participant_id: string
        }
        Update: {
          duration_seconds?: number | null
          id?: string
          joined_at?: string
          left_at?: string | null
          meeting_id?: string
          participant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_attendance_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_attendance_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "meetwave_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          meeting_id: string | null
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          meeting_id?: string | null
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          meeting_id?: string | null
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_audit_logs_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_breakout_assignments: {
        Row: {
          assigned_at: string
          breakout_room_id: string
          participant_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          breakout_room_id: string
          participant_id: string
        }
        Update: {
          assigned_at?: string
          breakout_room_id?: string
          participant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_breakout_assignments_breakout_room_id_fkey"
            columns: ["breakout_room_id"]
            isOneToOne: false
            referencedRelation: "meetwave_breakout_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_breakout_assignments_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "meetwave_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_breakout_rooms: {
        Row: {
          created_at: string
          id: string
          livekit_room_name: string
          meeting_id: string
          name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          livekit_room_name: string
          meeting_id: string
          name: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          livekit_room_name?: string
          meeting_id?: string
          name?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_breakout_rooms_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_invitations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invitee_id: string
          inviter_id: string
          meeting_id: string
          responded_at: string | null
          status: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          invitee_id: string
          inviter_id: string
          meeting_id: string
          responded_at?: string | null
          status?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          meeting_id?: string
          responded_at?: string | null
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_invitations_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_invitations_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_invitations_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_meetings: {
        Row: {
          created_at: string
          description: string
          ended_at: string | null
          host_id: string
          id: string
          livekit_room_name: string
          max_participants: number
          meeting_code: string
          recurrence_rule: NonNullable<Json>
          scheduled_at: string | null
          settings: NonNullable<Json>
          started_at: string | null
          status: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          ended_at?: string | null
          host_id: string
          id?: string
          livekit_room_name: string
          max_participants?: number
          meeting_code: string
          recurrence_rule?: NonNullable<Json>
          scheduled_at?: string | null
          settings?: NonNullable<Json>
          started_at?: string | null
          status?: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          description?: string
          ended_at?: string | null
          host_id?: string
          id?: string
          livekit_room_name?: string
          max_participants?: number
          meeting_code?: string
          recurrence_rule?: NonNullable<Json>
          scheduled_at?: string | null
          settings?: NonNullable<Json>
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_meetings_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_messages: {
        Row: {
          body: string
          created_at: string
          edited_at: string | null
          id: string
          meeting_id: string
          message_type: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          meeting_id: string
          message_type?: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          meeting_id?: string
          message_type?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_messages_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "meetwave_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_organizations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_participants: {
        Row: {
          created_at: string
          id: string
          invited_at: string | null
          joined_at: string | null
          left_at: string | null
          meeting_id: string
          permissions: NonNullable<Json>
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_at?: string | null
          joined_at?: string | null
          left_at?: string | null
          meeting_id: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_at?: string | null
          joined_at?: string | null
          left_at?: string | null
          meeting_id?: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_participants_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_poll_responses: {
        Row: {
          created_at: string
          option_index: number
          poll_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_poll_responses_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "meetwave_polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_poll_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_polls: {
        Row: {
          closed_at: string | null
          created_at: string
          creator_id: string
          id: string
          meeting_id: string
          options: NonNullable<Json>
          question: string
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          creator_id: string
          id?: string
          meeting_id: string
          options: NonNullable<Json>
          question: string
          status?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          creator_id?: string
          id?: string
          meeting_id?: string
          options?: NonNullable<Json>
          question?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_polls_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_polls_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_recordings: {
        Row: {
          consent_record: NonNullable<Json>
          created_at: string
          duration_seconds: number | null
          egress_id: string | null
          file_size_bytes: number | null
          host_id: string
          id: string
          meeting_id: string
          retention_until: string | null
          status: string
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent_record?: NonNullable<Json>
          created_at?: string
          duration_seconds?: number | null
          egress_id?: string | null
          file_size_bytes?: number | null
          host_id: string
          id?: string
          meeting_id: string
          retention_until?: string | null
          status?: string
          storage_path: string
          updated_at?: string
        }
        Update: {
          consent_record?: NonNullable<Json>
          created_at?: string
          duration_seconds?: number | null
          egress_id?: string | null
          file_size_bytes?: number | null
          host_id?: string
          id?: string
          meeting_id?: string
          retention_until?: string | null
          status?: string
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_recordings_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_recordings_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_teams: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_teams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "meetwave_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_transcripts: {
        Row: {
          action_items: NonNullable<Json>
          created_at: string
          id: string
          language_code: string
          meeting_id: string
          recording_id: string | null
          summary: string
          transcript: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action_items?: NonNullable<Json>
          created_at?: string
          id?: string
          language_code: string
          meeting_id: string
          recording_id?: string | null
          summary?: string
          transcript?: NonNullable<Json>
        }
        Update: {
          action_items?: NonNullable<Json>
          created_at?: string
          id?: string
          language_code?: string
          meeting_id?: string
          recording_id?: string | null
          summary?: string
          transcript?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_transcripts_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_transcripts_recording_id_fkey"
            columns: ["recording_id"]
            isOneToOne: false
            referencedRelation: "meetwave_recordings"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_user_settings: {
        Row: {
          preferences: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_webinar_registrations: {
        Row: {
          created_at: string
          id: string
          status: string
          user_id: string
          webinar_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: string
          user_id: string
          webinar_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          user_id?: string
          webinar_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_webinar_registrations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_webinar_registrations_webinar_id_fkey"
            columns: ["webinar_id"]
            isOneToOne: false
            referencedRelation: "meetwave_webinars"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_webinars: {
        Row: {
          capacity: number
          created_at: string
          id: string
          meeting_id: string
          organizer_id: string
          registration_required: boolean
          settings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          id?: string
          meeting_id: string
          organizer_id: string
          registration_required?: boolean
          settings?: NonNullable<Json>
        }
        Update: {
          capacity?: number
          created_at?: string
          id?: string
          meeting_id?: string
          organizer_id?: string
          registration_required?: boolean
          settings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_webinars_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: true
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_webinars_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetwave_whiteboards: {
        Row: {
          created_at: string
          document: NonNullable<Json>
          id: string
          meeting_id: string
          owner_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document?: NonNullable<Json>
          id?: string
          meeting_id: string
          owner_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          document?: NonNullable<Json>
          id?: string
          meeting_id?: string
          owner_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetwave_whiteboards_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetwave_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetwave_whiteboards_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_accounts: {
        Row: {
          account_status: string
          account_type: string
          created_at: string
          currency_code: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          account_type?: string
          created_at?: string
          currency_code: string
          id?: string
          user_id?: string | null
        }
        Update: {
          account_status?: string
          account_type?: string
          created_at?: string
          currency_code?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_destinations: {
        Row: {
          country_code: string | null
          created_at: string
          currency_code: string | null
          destination_type: string
          display_label: string
          id: string
          is_default: boolean
          provider_id: string
          provider_recipient_ref: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          currency_code?: string | null
          destination_type: string
          display_label: string
          id?: string
          is_default?: boolean
          provider_id: string
          provider_recipient_ref: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          country_code?: string | null
          created_at?: string
          currency_code?: string | null
          destination_type?: string
          display_label?: string
          id?: string
          is_default?: boolean
          provider_id?: string
          provider_recipient_ref?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_destinations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_activation"
            referencedColumns: ["provider_id"]
          },
          {
            foreignKeyName: "money_movement_destinations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_events: {
        Row: {
          environment: string
          event_type: string
          failure_code: string | null
          id: string
          payload_sha256: string
          processed_at: string | null
          processing_status: string
          provider_event_id: string
          provider_id: string
          received_at: string
          transfer_id: string | null
        }
        ComputedFields: never
        Insert: {
          environment?: string
          event_type: string
          failure_code?: string | null
          id?: string
          payload_sha256: string
          processed_at?: string | null
          processing_status?: string
          provider_event_id: string
          provider_id: string
          received_at?: string
          transfer_id?: string | null
        }
        Update: {
          environment?: string
          event_type?: string
          failure_code?: string | null
          id?: string
          payload_sha256?: string
          processed_at?: string | null
          processing_status?: string
          provider_event_id?: string
          provider_id?: string
          received_at?: string
          transfer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_events_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_activation"
            referencedColumns: ["provider_id"]
          },
          {
            foreignKeyName: "money_movement_events_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "money_movement_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_funding_intents: {
        Row: {
          amount: number
          approval_url: string | null
          created_at: string
          currency_code: string
          id: string
          idempotency_key: string
          provider_capture_ref: string | null
          provider_id: string
          provider_order_ref: string | null
          status: string
          transfer_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          approval_url?: string | null
          created_at?: string
          currency_code: string
          id?: string
          idempotency_key: string
          provider_capture_ref?: string | null
          provider_id: string
          provider_order_ref?: string | null
          status?: string
          transfer_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          approval_url?: string | null
          created_at?: string
          currency_code?: string
          id?: string
          idempotency_key?: string
          provider_capture_ref?: string | null
          provider_id?: string
          provider_order_ref?: string | null
          status?: string
          transfer_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_funding_intents_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_activation"
            referencedColumns: ["provider_id"]
          },
          {
            foreignKeyName: "money_movement_funding_intents_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: true
            referencedRelation: "money_movement_transfers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movement_funding_intents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_journals: {
        Row: {
          created_at: string
          currency_code: string
          id: string
          memo: string
          transfer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency_code: string
          id?: string
          memo: string
          transfer_id: string
        }
        Update: {
          created_at?: string
          currency_code?: string
          id?: string
          memo?: string
          transfer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_journals_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: true
            referencedRelation: "money_movement_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_ledger_entries: {
        Row: {
          account_id: string
          amount: number
          created_at: string
          entry_side: string
          id: number
          journal_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string
          entry_side: string
          id?: never
          journal_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string
          entry_side?: string
          id?: never
          journal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_ledger_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "money_movement_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movement_ledger_entries_journal_id_fkey"
            columns: ["journal_id"]
            isOneToOne: false
            referencedRelation: "money_movement_journals"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_payout_authorizations: {
        Row: {
          amount: number
          authorized_by: string
          consumed_transfer_id: string | null
          created_at: string
          currency_code: string
          expires_at: string
          id: string
          reason: string
          recipient_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          authorized_by: string
          consumed_transfer_id?: string | null
          created_at?: string
          currency_code: string
          expires_at: string
          id?: string
          reason: string
          recipient_hash: string
          user_id: string
        }
        Update: {
          amount?: number
          authorized_by?: string
          consumed_transfer_id?: string | null
          created_at?: string
          currency_code?: string
          expires_at?: string
          id?: string
          reason?: string
          recipient_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_payout_authorizations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_profiles: {
        Row: {
          compliance_status: string
          provider_customer_ref: string | null
          residence_country: string | null
          review_expires_at: string | null
          reviewed_at: string | null
          risk_tier: string
          transfer_restriction_reason: string | null
          updated_at: string
          user_id: string
          verification_provider: string | null
        }
        ComputedFields: never
        Insert: {
          compliance_status?: string
          provider_customer_ref?: string | null
          residence_country?: string | null
          review_expires_at?: string | null
          reviewed_at?: string | null
          risk_tier?: string
          transfer_restriction_reason?: string | null
          updated_at?: string
          user_id: string
          verification_provider?: string | null
        }
        Update: {
          compliance_status?: string
          provider_customer_ref?: string | null
          residence_country?: string | null
          review_expires_at?: string | null
          reviewed_at?: string | null
          risk_tier?: string
          transfer_restriction_reason?: string | null
          updated_at?: string
          user_id?: string
          verification_provider?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movement_transfers: {
        Row: {
          amount: number
          capability: string
          completed_at: string | null
          created_at: string
          currency_code: string
          destination_id: string | null
          direction: string
          failure_code: string | null
          failure_message_safe: string | null
          fee_amount: number
          id: string
          idempotency_key: string
          initiated_at: string | null
          payout_authorization_id: string | null
          provider_id: string
          provider_status: string | null
          provider_transfer_ref: string | null
          recipient_user_id: string | null
          sender_user_id: string | null
          status: string
          transfer_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          capability: string
          completed_at?: string | null
          created_at?: string
          currency_code: string
          destination_id?: string | null
          direction: string
          failure_code?: string | null
          failure_message_safe?: string | null
          fee_amount?: number
          id?: string
          idempotency_key: string
          initiated_at?: string | null
          payout_authorization_id?: string | null
          provider_id: string
          provider_status?: string | null
          provider_transfer_ref?: string | null
          recipient_user_id?: string | null
          sender_user_id?: string | null
          status?: string
          transfer_type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          capability?: string
          completed_at?: string | null
          created_at?: string
          currency_code?: string
          destination_id?: string | null
          direction?: string
          failure_code?: string | null
          failure_message_safe?: string | null
          fee_amount?: number
          id?: string
          idempotency_key?: string
          initiated_at?: string | null
          payout_authorization_id?: string | null
          provider_id?: string
          provider_status?: string | null
          provider_transfer_ref?: string | null
          recipient_user_id?: string | null
          sender_user_id?: string | null
          status?: string
          transfer_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_movement_transfers_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "money_movement_destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movement_transfers_payout_authorization_id_fkey"
            columns: ["payout_authorization_id"]
            isOneToOne: false
            referencedRelation: "money_movement_payout_authorizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movement_transfers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_activation"
            referencedColumns: ["provider_id"]
          },
          {
            foreignKeyName: "money_movement_transfers_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movement_transfers_sender_user_id_fkey"
            columns: ["sender_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_breakout_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          room_id: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          room_id: string
          user_subject: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          room_id?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_breakout_assignments_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "mw_breakout_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_breakout_rooms: {
        Row: {
          created_at: string
          id: string
          meeting_id: string
          name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meeting_id: string
          name: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          meeting_id?: string
          name?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_breakout_rooms_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_hand_raises: {
        Row: {
          is_raised: boolean
          meeting_id: string
          raised_at: string | null
          updated_at: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          is_raised?: boolean
          meeting_id: string
          raised_at?: string | null
          updated_at?: string
          user_subject: string
        }
        Update: {
          is_raised?: boolean
          meeting_id?: string
          raised_at?: string | null
          updated_at?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_hand_raises_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_access: {
        Row: {
          created_at: string
          meeting_id: string
          role: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          meeting_id: string
          role: string
          user_subject: string
        }
        Update: {
          created_at?: string
          meeting_id?: string
          role?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_access_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_audit: {
        Row: {
          actor_subject: string
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: number
          meeting_id: string
        }
        ComputedFields: never
        Insert: {
          actor_subject: string
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: number
          meeting_id: string
        }
        Update: {
          actor_subject?: string
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: number
          meeting_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_audit_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_invitations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invited_by: string
          invitee_email: string | null
          invitee_subject: string | null
          meeting_id: string
          status: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          invited_by: string
          invitee_email?: string | null
          invitee_subject?: string | null
          meeting_id: string
          status?: string
          token_hash?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invited_by?: string
          invitee_email?: string | null
          invitee_subject?: string | null
          meeting_id?: string
          status?: string
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_invitations_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_list_state: {
        Row: {
          hidden_at: string
          meeting_id: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          hidden_at?: string
          meeting_id: string
          user_subject: string
        }
        Update: {
          hidden_at?: string
          meeting_id?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_list_state_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_messages: {
        Row: {
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          meeting_id: string
          message: string
          message_type: string
          sender_subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          meeting_id: string
          message: string
          message_type?: string
          sender_subject: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          meeting_id?: string
          message?: string
          message_type?: string
          sender_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_messages_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_questions: {
        Row: {
          anonymous: boolean
          answered_at: string | null
          answered_by: string | null
          asker_subject: string
          created_at: string
          id: string
          meeting_id: string
          question: string
          status: string
          upvotes: number
        }
        ComputedFields: never
        Insert: {
          anonymous?: boolean
          answered_at?: string | null
          answered_by?: string | null
          asker_subject: string
          created_at?: string
          id?: string
          meeting_id: string
          question: string
          status?: string
          upvotes?: number
        }
        Update: {
          anonymous?: boolean
          answered_at?: string | null
          answered_by?: string | null
          asker_subject?: string
          created_at?: string
          id?: string
          meeting_id?: string
          question?: string
          status?: string
          upvotes?: number
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_questions_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_reactions: {
        Row: {
          created_at: string
          id: string
          meeting_id: string
          reaction: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meeting_id: string
          reaction: string
          user_subject: string
        }
        Update: {
          created_at?: string
          id?: string
          meeting_id?: string
          reaction?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_reactions_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meeting_settings: {
        Row: {
          captions_enabled: boolean
          created_at: string
          meeting_id: string
          meeting_locked: boolean
          mute_on_entry: boolean
          participant_chat: string
          participant_rename: boolean
          participant_screen_share: boolean
          recording_policy: string
          updated_at: string
          waiting_room_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          captions_enabled?: boolean
          created_at?: string
          meeting_id: string
          meeting_locked?: boolean
          mute_on_entry?: boolean
          participant_chat?: string
          participant_rename?: boolean
          participant_screen_share?: boolean
          recording_policy?: string
          updated_at?: string
          waiting_room_enabled?: boolean
        }
        Update: {
          captions_enabled?: boolean
          created_at?: string
          meeting_id?: string
          meeting_locked?: boolean
          mute_on_entry?: boolean
          participant_chat?: string
          participant_rename?: boolean
          participant_screen_share?: boolean
          recording_policy?: string
          updated_at?: string
          waiting_room_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "mw_meeting_settings_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: true
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_meetings: {
        Row: {
          created_at: string
          ended_at: string | null
          host_subject: string
          id: string
          idempotency_key: string
          max_participants: number
          meeting_code: string
          scheduled_at: string | null
          started_at: string | null
          status: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          host_subject: string
          id?: string
          idempotency_key: string
          max_participants?: number
          meeting_code: string
          scheduled_at?: string | null
          started_at?: string | null
          status: string
          title: string
          updated_at?: string
          visibility: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          host_subject?: string
          id?: string
          idempotency_key?: string
          max_participants?: number
          meeting_code?: string
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: []
      }
      mw_participants: {
        Row: {
          joined_at: string | null
          meeting_id: string
          role: string
          status: string
          updated_at: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string | null
          meeting_id: string
          role: string
          status: string
          updated_at?: string
          user_subject: string
        }
        Update: {
          joined_at?: string | null
          meeting_id?: string
          role?: string
          status?: string
          updated_at?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_participants_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_poll_votes: {
        Row: {
          created_at: string
          poll_id: string
          selected_options: NonNullable<Json>
          voter_subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          poll_id: string
          selected_options: NonNullable<Json>
          voter_subject: string
        }
        Update: {
          created_at?: string
          poll_id?: string
          selected_options?: NonNullable<Json>
          voter_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "mw_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_polls: {
        Row: {
          anonymous: boolean
          closes_at: string | null
          created_at: string
          created_by: string
          id: string
          meeting_id: string
          multiple_choice: boolean
          options: NonNullable<Json>
          question: string
          status: string
        }
        ComputedFields: never
        Insert: {
          anonymous?: boolean
          closes_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          meeting_id: string
          multiple_choice?: boolean
          options: NonNullable<Json>
          question: string
          status?: string
        }
        Update: {
          anonymous?: boolean
          closes_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          meeting_id?: string
          multiple_choice?: boolean
          options?: NonNullable<Json>
          question?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_polls_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_question_votes: {
        Row: {
          created_at: string
          question_id: string
          voter_subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          question_id: string
          voter_subject: string
        }
        Update: {
          created_at?: string
          question_id?: string
          voter_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_question_votes_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "mw_meeting_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_recordings: {
        Row: {
          created_at: string
          created_by: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          meeting_id: string
          provider: string
          provider_asset_id: string | null
          started_at: string | null
          status: string
          storage_key: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          meeting_id: string
          provider?: string
          provider_asset_id?: string | null
          started_at?: string | null
          status?: string
          storage_key?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          meeting_id?: string
          provider?: string
          provider_asset_id?: string | null
          started_at?: string | null
          status?: string
          storage_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mw_recordings_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_waiting_room: {
        Row: {
          meeting_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_subject: string
        }
        ComputedFields: never
        Insert: {
          meeting_id: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_subject: string
        }
        Update: {
          meeting_id?: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_waiting_room_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_webinar_registrations: {
        Row: {
          display_name: string
          email: string | null
          id: string
          registered_at: string
          status: string
          user_subject: string | null
          webinar_id: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          email?: string | null
          id?: string
          registered_at?: string
          status?: string
          user_subject?: string | null
          webinar_id: string
        }
        Update: {
          display_name?: string
          email?: string | null
          id?: string
          registered_at?: string
          status?: string
          user_subject?: string | null
          webinar_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mw_webinar_registrations_webinar_id_fkey"
            columns: ["webinar_id"]
            isOneToOne: false
            referencedRelation: "mw_webinars"
            referencedColumns: ["id"]
          },
        ]
      }
      mw_webinars: {
        Row: {
          approval_required: boolean
          attendee_chat_enabled: boolean
          attendee_limit: number | null
          created_at: string
          id: string
          meeting_id: string
          questions_enabled: boolean
          registration_required: boolean
        }
        ComputedFields: never
        Insert: {
          approval_required?: boolean
          attendee_chat_enabled?: boolean
          attendee_limit?: number | null
          created_at?: string
          id?: string
          meeting_id: string
          questions_enabled?: boolean
          registration_required?: boolean
        }
        Update: {
          approval_required?: boolean
          attendee_chat_enabled?: boolean
          attendee_limit?: number | null
          created_at?: string
          id?: string
          meeting_id?: string
          questions_enabled?: boolean
          registration_required?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "mw_webinars_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: true
            referencedRelation: "mw_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_merchant_settings: {
        Row: {
          backup_merchant: string
          checkout_behavior: string
          custom_merchant_name: string | null
          id: boolean
          primary_merchant: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          backup_merchant?: string
          checkout_behavior?: string
          custom_merchant_name?: string | null
          id?: boolean
          primary_merchant?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          backup_merchant?: string
          checkout_behavior?: string
          custom_merchant_name?: string | null
          id?: boolean
          primary_merchant?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payment_provider_activation: {
        Row: {
          activation_status: string
          adapter_available: boolean
          credentials_configured: boolean
          directory_enabled: boolean
          directory_updated_at: string | null
          directory_updated_by: string | null
          enabled: boolean
          last_test_at: string | null
          last_test_status: string
          provider_id: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          activation_status?: string
          adapter_available?: boolean
          credentials_configured?: boolean
          directory_enabled?: boolean
          directory_updated_at?: string | null
          directory_updated_by?: string | null
          enabled?: boolean
          last_test_at?: string | null
          last_test_status?: string
          provider_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          activation_status?: string
          adapter_available?: boolean
          credentials_configured?: boolean
          directory_enabled?: boolean
          directory_updated_at?: string | null
          directory_updated_by?: string | null
          enabled?: boolean
          last_test_at?: string | null
          last_test_status?: string
          provider_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      payment_provider_admin_events: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          details: NonNullable<Json>
          id: number
          provider_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          provider_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          provider_id?: string | null
        }
        Relationships: []
      }
      payment_provider_capabilities: {
        Row: {
          activation_status: string
          adapter_available: boolean
          capability: string
          enabled: boolean
          last_test_status: string
          provider_id: string
          updated_at: string
          verification_evidence_ref: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          activation_status?: string
          adapter_available?: boolean
          capability: string
          enabled?: boolean
          last_test_status?: string
          provider_id: string
          updated_at?: string
          verification_evidence_ref?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          activation_status?: string
          adapter_available?: boolean
          capability?: string
          enabled?: boolean
          last_test_status?: string
          provider_id?: string
          updated_at?: string
          verification_evidence_ref?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_provider_capabilities_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_activation"
            referencedColumns: ["provider_id"]
          },
        ]
      }
      post_bookmarks: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_draft_media_items: {
        Row: {
          created_at: string
          draft_id: string
          id: string
          media_type: string
          mime_type: string
          owner_id: string
          position: number
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_id: string
          id?: string
          media_type: string
          mime_type: string
          owner_id: string
          position: number
          size_bytes: number
          storage_path: string
        }
        Update: {
          created_at?: string
          draft_id?: string
          id?: string
          media_type?: string
          mime_type?: string
          owner_id?: string
          position?: number
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_draft_media_items_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "post_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_draft_media_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_drafts: {
        Row: {
          caption: string
          content_format: string
          created_at: string
          hashtags: string[]
          id: string
          licensed_music_track_ids: string[]
          mentioned_user_ids: string[]
          owner_id: string
          soundtrack_path: string | null
          subtitle_path: string | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          caption?: string
          content_format: string
          created_at?: string
          hashtags?: string[]
          id?: string
          licensed_music_track_ids?: string[]
          mentioned_user_ids?: string[]
          owner_id: string
          soundtrack_path?: string | null
          subtitle_path?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          caption?: string
          content_format?: string
          created_at?: string
          hashtags?: string[]
          id?: string
          licensed_music_track_ids?: string[]
          mentioned_user_ids?: string[]
          owner_id?: string
          soundtrack_path?: string | null
          subtitle_path?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_drafts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_media_items: {
        Row: {
          created_at: string
          id: string
          media_type: string
          mime_type: string
          owner_id: string
          position: number
          post_id: string
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          media_type: string
          mime_type: string
          owner_id: string
          position: number
          post_id: string
          size_bytes: number
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          media_type?: string
          mime_type?: string
          owner_id?: string
          position?: number
          post_id?: string
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_media_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_media_items_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_recommendation_feedback: {
        Row: {
          created_at: string
          feedback_type: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback_type: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          feedback_type?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_recommendation_feedback_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_recommendation_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reposts: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reposts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reposts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_view_events: {
        Row: {
          completed: boolean
          first_viewed_at: string
          last_viewed_at: string
          post_id: string
          user_id: string
          view_count: number
          view_date: string
          watch_ms: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          first_viewed_at?: string
          last_viewed_at?: string
          post_id: string
          user_id: string
          view_count?: number
          view_date?: string
          watch_ms?: number
        }
        Update: {
          completed?: boolean
          first_viewed_at?: string
          last_viewed_at?: string
          post_id?: string
          user_id?: string
          view_count?: number
          view_date?: string
          watch_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_view_events_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_view_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string
          content_format: string
          created_at: string
          hashtags: string[]
          id: string
          licensed_music_track_ids: string[]
          media_path: string | null
          media_type: string | null
          media_url: string | null
          mentioned_user_ids: string[]
          published_at: string | null
          scheduled_at: string | null
          soundtrack_path: string | null
          status: string
          subtitle_path: string | null
          topic: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          content_format?: string
          created_at?: string
          hashtags?: string[]
          id?: string
          licensed_music_track_ids?: string[]
          media_path?: string | null
          media_type?: string | null
          media_url?: string | null
          mentioned_user_ids?: string[]
          published_at?: string | null
          scheduled_at?: string | null
          soundtrack_path?: string | null
          status?: string
          subtitle_path?: string | null
          topic?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          body?: string
          content_format?: string
          created_at?: string
          hashtags?: string[]
          id?: string
          licensed_music_track_ids?: string[]
          media_path?: string | null
          media_type?: string | null
          media_url?: string | null
          mentioned_user_ids?: string[]
          published_at?: string | null
          scheduled_at?: string | null
          soundtrack_path?: string | null
          status?: string
          subtitle_path?: string | null
          topic?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          avatar_url: string | null
          bio: string
          cover_path: string | null
          cover_url: string | null
          created_at: string
          creator_level: number
          display_name: string
          gifter_xp: number
          id: string
          profile_layout: string
          profile_theme: string
          profile_wallpaper: string
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          avatar_url?: string | null
          bio?: string
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          creator_level?: number
          display_name?: string
          gifter_xp?: number
          id: string
          profile_layout?: string
          profile_theme?: string
          profile_wallpaper?: string
          updated_at?: string
          username: string
        }
        Update: {
          avatar_path?: string | null
          avatar_url?: string | null
          bio?: string
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          creator_level?: number
          display_name?: string
          gifter_xp?: number
          id?: string
          profile_layout?: string
          profile_theme?: string
          profile_wallpaper?: string
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      short_drama_episodes: {
        Row: {
          created_at: string
          creator_id: string
          description: string
          duration_seconds: number | null
          episode_number: number
          id: string
          published: boolean
          series_id: string
          thumbnail_url: string | null
          title: string
          video_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          description?: string
          duration_seconds?: number | null
          episode_number: number
          id?: string
          published?: boolean
          series_id: string
          thumbnail_url?: string | null
          title: string
          video_url: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string
          duration_seconds?: number | null
          episode_number?: number
          id?: string
          published?: boolean
          series_id?: string
          thumbnail_url?: string | null
          title?: string
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_drama_episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "short_drama_series"
            referencedColumns: ["id"]
          },
        ]
      }
      short_drama_series: {
        Row: {
          cover_url: string | null
          created_at: string
          creator_id: string
          genre: string
          id: string
          published: boolean
          synopsis: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          creator_id: string
          genre?: string
          id?: string
          published?: boolean
          synopsis?: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          creator_id?: string
          genre?: string
          id?: string
          published?: boolean
          synopsis?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      story_views: {
        Row: {
          story_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          story_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          story_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "creator_stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          category: string
          contact_email: string
          created_at: string
          id: string
          message: string
          page_or_feature: string | null
          request_type: string
          severity: string
          status: string
          steps_to_reproduce: string | null
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          contact_email: string
          created_at?: string
          id?: string
          message: string
          page_or_feature?: string | null
          request_type: string
          severity?: string
          status?: string
          steps_to_reproduce?: string | null
          subject: string
          user_id: string
        }
        Update: {
          category?: string
          contact_email?: string
          created_at?: string
          id?: string
          message?: string
          page_or_feature?: string | null
          request_type?: string
          severity?: string
          status?: string
          steps_to_reproduce?: string | null
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      team_gift_requests: {
        Row: {
          created_at: string
          idempotency_key: string
          payload_hash: string
          result: Json | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idempotency_key: string
          payload_hash: string
          result?: Json | null
          sender_id: string
        }
        Update: {
          created_at?: string
          idempotency_key?: string
          payload_hash?: string
          result?: Json | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_gift_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admin_audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: number
          target_record_id: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_record_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_record_id?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      tikora_admin_budgets: {
        Row: {
          active: boolean
          annual_budget: number
          created_at: string
          created_by: string | null
          currency: string
          department_key: string
          department_manager: string | null
          department_name: string
          id: string
          monthly_budget: number
          notes: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_budget?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          department_key: string
          department_manager?: string | null
          department_name: string
          id?: string
          monthly_budget?: number
          notes?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          annual_budget?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          department_key?: string
          department_manager?: string | null
          department_name?: string
          id?: string
          monthly_budget?: number
          notes?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      tikora_admin_expenses: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          department: string
          description: string
          exchange_rate_date: string | null
          exchange_rate_to_jmd: number | null
          exchange_rate_to_usd: number | null
          expense_date: string
          expense_reference: string | null
          id: string
          invoice_reference: string | null
          notes: string
          payment_status: string
          provider_id: string | null
          receipt_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          department: string
          description: string
          exchange_rate_date?: string | null
          exchange_rate_to_jmd?: number | null
          exchange_rate_to_usd?: number | null
          expense_date?: string
          expense_reference?: string | null
          id?: string
          invoice_reference?: string | null
          notes?: string
          payment_status?: string
          provider_id?: string | null
          receipt_reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          department?: string
          description?: string
          exchange_rate_date?: string | null
          exchange_rate_to_jmd?: number | null
          exchange_rate_to_usd?: number | null
          expense_date?: string
          expense_reference?: string | null
          id?: string
          invoice_reference?: string | null
          notes?: string
          payment_status?: string
          provider_id?: string | null
          receipt_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_expenses_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admin_finance_audit: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: never
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: never
        }
        Relationships: []
      }
      tikora_admin_gift_drafts: {
        Row: {
          animation_config: NonNullable<Json>
          animation_key: string | null
          asset_2d_url: string | null
          asset_3d_url: string | null
          category: string
          coin_cost: number
          combo_window_seconds: number
          created_at: string
          created_by: string
          display_order: number
          emoji: string
          gift_id: string | null
          id: string
          image_url: string | null
          name: string
          preview_url: string | null
          sound_key: string | null
          status: string
          tier: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          animation_config?: NonNullable<Json>
          animation_key?: string | null
          asset_2d_url?: string | null
          asset_3d_url?: string | null
          category?: string
          coin_cost: number
          combo_window_seconds?: number
          created_at?: string
          created_by: string
          display_order?: number
          emoji?: string
          gift_id?: string | null
          id?: string
          image_url?: string | null
          name: string
          preview_url?: string | null
          sound_key?: string | null
          status?: string
          tier?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          animation_config?: NonNullable<Json>
          animation_key?: string | null
          asset_2d_url?: string | null
          asset_3d_url?: string | null
          category?: string
          coin_cost?: number
          combo_window_seconds?: number
          created_at?: string
          created_by?: string
          display_order?: number
          emoji?: string
          gift_id?: string | null
          id?: string
          image_url?: string | null
          name?: string
          preview_url?: string | null
          sound_key?: string | null
          status?: string
          tier?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      tikora_admin_invoices: {
        Row: {
          actual_paid_amount: number
          amount: number
          approval_status: string
          created_at: string
          created_by: string | null
          currency: string
          department: string
          description: string
          due_date: string | null
          exchange_rate_date: string | null
          exchange_rate_to_jmd: number | null
          exchange_rate_to_usd: number | null
          id: string
          invoice_date: string | null
          invoice_file_path: string | null
          invoice_number: string
          notes: string
          paid_at: string | null
          payment_reference: string | null
          provider_id: string | null
          receipt_file_path: string | null
          status: string
          subscription_id: string | null
          tax: number
          total: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          actual_paid_amount?: number
          amount: number
          approval_status?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          department?: string
          description: string
          due_date?: string | null
          exchange_rate_date?: string | null
          exchange_rate_to_jmd?: number | null
          exchange_rate_to_usd?: number | null
          id?: string
          invoice_date?: string | null
          invoice_file_path?: string | null
          invoice_number: string
          notes?: string
          paid_at?: string | null
          payment_reference?: string | null
          provider_id?: string | null
          receipt_file_path?: string | null
          status?: string
          subscription_id?: string | null
          tax?: number
          total: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          actual_paid_amount?: number
          amount?: number
          approval_status?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          department?: string
          description?: string
          due_date?: string | null
          exchange_rate_date?: string | null
          exchange_rate_to_jmd?: number | null
          exchange_rate_to_usd?: number | null
          id?: string
          invoice_date?: string | null
          invoice_file_path?: string | null
          invoice_number?: string
          notes?: string
          paid_at?: string | null
          payment_reference?: string | null
          provider_id?: string | null
          receipt_file_path?: string | null
          status?: string
          subscription_id?: string | null
          tax?: number
          total?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_invoices_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_service_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_admin_invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admin_permission_catalog: {
        Row: {
          allowed_scope_types: string[]
          created_at: string
          department: string
          description: string
          permission_key: string
          scope_key: string
        }
        ComputedFields: never
        Insert: {
          allowed_scope_types?: string[]
          created_at?: string
          department: string
          description: string
          permission_key: string
          scope_key?: string
        }
        Update: {
          allowed_scope_types?: string[]
          created_at?: string
          department?: string
          description?: string
          permission_key?: string
          scope_key?: string
        }
        Relationships: []
      }
      tikora_admin_portal_action_requests: {
        Row: {
          action_type: string
          created_at: string
          id: string
          organization_id: string
          request_summary: string
          requester_user_id: string
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          organization_id: string
          request_summary: string
          requester_user_id: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_user_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          organization_id?: string
          request_summary?: string
          requester_user_id?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_portal_action_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_portal_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admin_portal_audit: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          details: NonNullable<Json>
          id: number
          organization_id: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          organization_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          organization_id?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_portal_audit_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_portal_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admin_portal_memberships: {
        Row: {
          created_at: string
          invited_by: string
          is_active: boolean
          organization_id: string
          permissions: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invited_by: string
          is_active?: boolean
          organization_id: string
          permissions?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string
          is_active?: boolean
          organization_id?: string
          permissions?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_portal_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_portal_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admin_portal_organizations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      tikora_admin_role_assignment_requests: {
        Row: {
          assignment_id: string | null
          id: string
          reason: string
          requested_at: string
          requested_by: string
          requested_expires_at: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role_key: string
          scope_id: string | null
          scope_key: string | null
          scope_type: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id?: string | null
          id?: string
          reason: string
          requested_at?: string
          requested_by: string
          requested_expires_at: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role_key: string
          scope_id?: string | null
          scope_key?: string | null
          scope_type: string
          status?: string
          user_id: string
        }
        Update: {
          assignment_id?: string | null
          id?: string
          reason?: string
          requested_at?: string
          requested_by?: string
          requested_expires_at?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role_key?: string
          scope_id?: string | null
          scope_key?: string | null
          scope_type?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_role_assignment_requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_role_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_admin_role_assignment_requests_role_key_fkey"
            columns: ["role_key"]
            isOneToOne: false
            referencedRelation: "tikora_admin_role_catalog"
            referencedColumns: ["role_key"]
          },
        ]
      }
      tikora_admin_role_assignments: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          reason: string
          revocation_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          role_key: string
          scope_id: string | null
          scope_key: string | null
          scope_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          reason: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role_key: string
          scope_id?: string | null
          scope_key?: string | null
          scope_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          reason?: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role_key?: string
          scope_id?: string | null
          scope_key?: string | null
          scope_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_role_assignments_role_key_fkey"
            columns: ["role_key"]
            isOneToOne: false
            referencedRelation: "tikora_admin_role_catalog"
            referencedColumns: ["role_key"]
          },
        ]
      }
      tikora_admin_role_catalog: {
        Row: {
          created_at: string
          description: string
          display_name: string
          is_active: boolean
          role_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          display_name: string
          is_active?: boolean
          role_key: string
        }
        Update: {
          created_at?: string
          description?: string
          display_name?: string
          is_active?: boolean
          role_key?: string
        }
        Relationships: []
      }
      tikora_admin_role_permissions: {
        Row: {
          created_at: string
          effect: string
          permission_key: string
          role_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effect?: string
          permission_key: string
          role_key: string
        }
        Update: {
          created_at?: string
          effect?: string
          permission_key?: string
          role_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_role_permissions_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "tikora_admin_permission_catalog"
            referencedColumns: ["permission_key"]
          },
          {
            foreignKeyName: "tikora_admin_role_permissions_role_key_fkey"
            columns: ["role_key"]
            isOneToOne: false
            referencedRelation: "tikora_admin_role_catalog"
            referencedColumns: ["role_key"]
          },
        ]
      }
      tikora_admin_service_providers: {
        Row: {
          account_identifier_masked: string | null
          account_owner: string | null
          annual_price: number
          annual_spending: number
          api_available: boolean
          api_connection_status: string
          billing_currency: string
          cancellation_policy: string | null
          connected_status: string
          created_at: string
          created_by: string | null
          department: string
          id: string
          integration_method: string | null
          invoice_location: string | null
          last_payment_date: string | null
          last_synchronized_at: string | null
          monthly_consumption: NonNullable<Json>
          monthly_price: number
          notes: string
          official_url: string | null
          package_limitations: NonNullable<Json>
          package_name: string | null
          payment_method_reference_masked: string | null
          provider_key: string
          provider_name: string
          renewal_date: string | null
          renewal_price: number
          service_category: string
          service_importance: string
          setup_fee: number
          subscription_name: string | null
          support_contact: string | null
          tax_amount: number
          transaction_fee: number
          updated_at: string
          updated_by: string | null
          usage_based_fee: number
        }
        ComputedFields: never
        Insert: {
          account_identifier_masked?: string | null
          account_owner?: string | null
          annual_price?: number
          annual_spending?: number
          api_available?: boolean
          api_connection_status?: string
          billing_currency?: string
          cancellation_policy?: string | null
          connected_status?: string
          created_at?: string
          created_by?: string | null
          department?: string
          id?: string
          integration_method?: string | null
          invoice_location?: string | null
          last_payment_date?: string | null
          last_synchronized_at?: string | null
          monthly_consumption?: NonNullable<Json>
          monthly_price?: number
          notes?: string
          official_url?: string | null
          package_limitations?: NonNullable<Json>
          package_name?: string | null
          payment_method_reference_masked?: string | null
          provider_key: string
          provider_name: string
          renewal_date?: string | null
          renewal_price?: number
          service_category: string
          service_importance?: string
          setup_fee?: number
          subscription_name?: string | null
          support_contact?: string | null
          tax_amount?: number
          transaction_fee?: number
          updated_at?: string
          updated_by?: string | null
          usage_based_fee?: number
        }
        Update: {
          account_identifier_masked?: string | null
          account_owner?: string | null
          annual_price?: number
          annual_spending?: number
          api_available?: boolean
          api_connection_status?: string
          billing_currency?: string
          cancellation_policy?: string | null
          connected_status?: string
          created_at?: string
          created_by?: string | null
          department?: string
          id?: string
          integration_method?: string | null
          invoice_location?: string | null
          last_payment_date?: string | null
          last_synchronized_at?: string | null
          monthly_consumption?: NonNullable<Json>
          monthly_price?: number
          notes?: string
          official_url?: string | null
          package_limitations?: NonNullable<Json>
          package_name?: string | null
          payment_method_reference_masked?: string | null
          provider_key?: string
          provider_name?: string
          renewal_date?: string | null
          renewal_price?: number
          service_category?: string
          service_importance?: string
          setup_fee?: number
          subscription_name?: string | null
          support_contact?: string | null
          tax_amount?: number
          transaction_fee?: number
          updated_at?: string
          updated_by?: string | null
          usage_based_fee?: number
        }
        Relationships: []
      }
      tikora_admin_subscriptions: {
        Row: {
          actual_usage: NonNullable<Json>
          annual_amount: number
          auto_renewal: boolean
          cancellation_terms: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          included_usage: NonNullable<Json>
          monthly_amount: number
          next_payment_date: string | null
          notes: string
          overage_amount: number
          plan_name: string
          plan_type: string
          provider_billing_url: string | null
          provider_id: string
          renewal_frequency: string
          start_date: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          actual_usage?: NonNullable<Json>
          annual_amount?: number
          auto_renewal?: boolean
          cancellation_terms?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          included_usage?: NonNullable<Json>
          monthly_amount?: number
          next_payment_date?: string | null
          notes?: string
          overage_amount?: number
          plan_name: string
          plan_type?: string
          provider_billing_url?: string | null
          provider_id: string
          renewal_frequency?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          actual_usage?: NonNullable<Json>
          annual_amount?: number
          auto_renewal?: boolean
          cancellation_terms?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          included_usage?: NonNullable<Json>
          monthly_amount?: number
          next_payment_date?: string | null
          notes?: string
          overage_amount?: number
          plan_name?: string
          plan_type?: string
          provider_billing_url?: string | null
          provider_id?: string
          renewal_frequency?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_admin_subscriptions_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "tikora_admin_service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_admins: {
        Row: {
          created_at: string
          created_by: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      tikora_calendar_events: {
        Row: {
          calendar_id: string
          category: string
          created_at: string
          created_by: string
          description: string
          ends_at: string
          id: string
          is_all_day: boolean
          location: string
          recurrence_frequency: string | null
          recurrence_interval: number
          recurrence_until: string | null
          reminder_minutes: number[]
          starts_at: string
          timezone_name: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          category?: string
          created_at?: string
          created_by: string
          description?: string
          ends_at: string
          id?: string
          is_all_day?: boolean
          location?: string
          recurrence_frequency?: string | null
          recurrence_interval?: number
          recurrence_until?: string | null
          reminder_minutes?: number[]
          starts_at: string
          timezone_name?: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          calendar_id?: string
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          ends_at?: string
          id?: string
          is_all_day?: boolean
          location?: string
          recurrence_frequency?: string | null
          recurrence_interval?: number
          recurrence_until?: string | null
          reminder_minutes?: number[]
          starts_at?: string
          timezone_name?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_calendar_events_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "tikora_calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_calendar_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_calendar_members: {
        Row: {
          calendar_id: string
          created_at: string
          id: string
          invited_by: string | null
          member_role: string
          responded_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          member_role?: string
          responded_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          calendar_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          member_role?: string
          responded_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_calendar_members_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "tikora_calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_calendar_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_calendar_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_calendars: {
        Row: {
          color: string
          created_at: string
          description: string
          id: string
          name: string
          owner_id: string
          sharing_mode: string
          timezone_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          name: string
          owner_id: string
          sharing_mode?: string
          timezone_name?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          owner_id?: string
          sharing_mode?: string
          timezone_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_calendars_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_calls: {
        Row: {
          answered_at: string | null
          call_type: string
          callee_id: string
          caller_id: string
          created_at: string
          ended_at: string | null
          ended_by: string | null
          id: string
          response_message: string | null
          room_name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          call_type: string
          callee_id: string
          caller_id: string
          created_at?: string
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          response_message?: string | null
          room_name?: string
          status?: string
        }
        Update: {
          answered_at?: string | null
          call_type?: string
          callee_id?: string
          caller_id?: string
          created_at?: string
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          response_message?: string | null
          room_name?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_calls_callee_id_fkey"
            columns: ["callee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_calls_caller_id_fkey"
            columns: ["caller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_calls_ended_by_fkey"
            columns: ["ended_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_contact_group_members: {
        Row: {
          contact_id: string
          created_at: string
          group_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          group_id: string
          owner_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          group_id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_contact_group_members_contact_fk"
            columns: ["owner_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "tikora_contacts"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "tikora_contact_group_members_group_fk"
            columns: ["owner_id", "group_id"]
            isOneToOne: false
            referencedRelation: "tikora_contact_groups"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "tikora_contact_group_members_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_contact_groups: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_contact_groups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_contacts: {
        Row: {
          additional_emails: NonNullable<Json>
          additional_phones: NonNullable<Json>
          addresses: NonNullable<Json>
          avatar_url: string | null
          company: string | null
          created_at: string
          custom_fields: NonNullable<Json>
          deleted_at: string | null
          display_name: string
          email: string | null
          field_visibility: NonNullable<Json>
          id: string
          important_dates: NonNullable<Json>
          is_favorite: boolean
          job_title: string | null
          last_synced_at: string | null
          normalized_email: string | null
          normalized_phone: string | null
          notes: string
          owner_id: string
          phone_number: string | null
          preferred_sim: string
          relationship: string | null
          source: string
          source_contact_id: string | null
          source_device_id: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          additional_emails?: NonNullable<Json>
          additional_phones?: NonNullable<Json>
          addresses?: NonNullable<Json>
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          custom_fields?: NonNullable<Json>
          deleted_at?: string | null
          display_name: string
          email?: string | null
          field_visibility?: NonNullable<Json>
          id?: string
          important_dates?: NonNullable<Json>
          is_favorite?: boolean
          job_title?: string | null
          last_synced_at?: string | null
          normalized_email?: never
          normalized_phone?: never
          notes?: string
          owner_id: string
          phone_number?: string | null
          preferred_sim?: string
          relationship?: string | null
          source?: string
          source_contact_id?: string | null
          source_device_id?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          additional_emails?: NonNullable<Json>
          additional_phones?: NonNullable<Json>
          addresses?: NonNullable<Json>
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          custom_fields?: NonNullable<Json>
          deleted_at?: string | null
          display_name?: string
          email?: string | null
          field_visibility?: NonNullable<Json>
          id?: string
          important_dates?: NonNullable<Json>
          is_favorite?: boolean
          job_title?: string | null
          last_synced_at?: string | null
          normalized_email?: never
          normalized_phone?: never
          notes?: string
          owner_id?: string
          phone_number?: string | null
          preferred_sim?: string
          relationship?: string | null
          source?: string
          source_contact_id?: string | null
          source_device_id?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_contacts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_feature_countdowns: {
        Row: {
          description: string
          ends_at: string | null
          feature_key: string
          is_visible: boolean
          starts_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          ends_at?: string | null
          feature_key: string
          is_visible?: boolean
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          description?: string
          ends_at?: string | null
          feature_key?: string
          is_visible?: boolean
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      tikora_follow_list_members: {
        Row: {
          added_at: string
          list_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          list_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          list_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_follow_list_members_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "tikora_follow_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_follow_list_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_follow_lists: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_follow_lists_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_follow_requests: {
        Row: {
          created_at: string
          id: string
          requester_id: string
          responded_at: string | null
          status: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          requester_id: string
          responded_at?: string | null
          status?: string
          target_id: string
        }
        Update: {
          created_at?: string
          id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_follow_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_follow_requests_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_friend_requests: {
        Row: {
          created_at: string
          id: string
          recipient_id: string
          responded_at: string | null
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recipient_id: string
          responded_at?: string | null
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          recipient_id?: string
          responded_at?: string | null
          sender_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_friend_requests_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_friend_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_gifting_preferences: {
        Row: {
          allow_gifts: boolean
          created_at: string
          sender_policy: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_gifts?: boolean
          created_at?: string
          sender_policy?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_gifts?: boolean
          created_at?: string
          sender_policy?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_gifting_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_group_call_participants: {
        Row: {
          call_id: string
          created_at: string
          id: string
          invited_by: string | null
          joined_at: string | null
          left_at: string | null
          participant_role: string
          responded_at: string | null
          response_message: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          left_at?: string | null
          participant_role?: string
          responded_at?: string | null
          response_message?: string | null
          status?: string
          user_id: string
        }
        Update: {
          call_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          left_at?: string | null
          participant_role?: string
          responded_at?: string | null
          response_message?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_group_call_participants_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "tikora_group_calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_group_call_participants_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_group_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_group_calls: {
        Row: {
          call_type: string
          created_at: string
          ended_at: string | null
          ended_by: string | null
          host_id: string
          id: string
          max_participants: number
          room_name: string
          started_at: string | null
          status: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          call_type: string
          created_at?: string
          ended_at?: string | null
          ended_by?: string | null
          host_id: string
          id?: string
          max_participants?: number
          room_name?: string
          started_at?: string | null
          status?: string
          title?: string | null
        }
        Update: {
          call_type?: string
          created_at?: string
          ended_at?: string | null
          ended_by?: string | null
          host_id?: string
          id?: string
          max_participants?: number
          room_name?: string
          started_at?: string | null
          status?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_group_calls_ended_by_fkey"
            columns: ["ended_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_group_calls_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_inbox_preferences: {
        Row: {
          alert_tone: string
          bubble_style: string
          muted_calls: boolean
          muted_messages: boolean
          peer_id: string
          pinned: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_tone?: string
          bubble_style?: string
          muted_calls?: boolean
          muted_messages?: boolean
          peer_id: string
          pinned?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_tone?: string
          bubble_style?: string
          muted_calls?: boolean
          muted_messages?: boolean
          peer_id?: string
          pinned?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_inbox_preferences_peer_id_fkey"
            columns: ["peer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_inbox_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_live_diagnostic_events: {
        Row: {
          actor_id: string
          client_session_id: string
          created_at: string
          details: NonNullable<Json>
          event_key: string
          id: string
          occurred_at: string
          room_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          client_session_id: string
          created_at?: string
          details?: NonNullable<Json>
          event_key: string
          id?: string
          occurred_at?: string
          room_id?: string | null
        }
        Update: {
          actor_id?: string
          client_session_id?: string
          created_at?: string
          details?: NonNullable<Json>
          event_key?: string
          id?: string
          occurred_at?: string
          room_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tikora_live_diagnostic_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_mode_routines: {
        Row: {
          created_at: string
          days_of_week: number[]
          end_time: string
          id: string
          is_enabled: boolean
          mode_id: string
          name: string
          owner_id: string
          priority: number
          start_time: string
          timezone_name: string
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_of_week?: number[]
          end_time?: string
          id?: string
          is_enabled?: boolean
          mode_id: string
          name: string
          owner_id: string
          priority?: number
          start_time?: string
          timezone_name?: string
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          days_of_week?: number[]
          end_time?: string
          id?: string
          is_enabled?: boolean
          mode_id?: string
          name?: string
          owner_id?: string
          priority?: number
          start_time?: string
          timezone_name?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_mode_routines_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_mode_routines_owner_mode_fk"
            columns: ["owner_id", "mode_id"]
            isOneToOne: false
            referencedRelation: "tikora_modes"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      tikora_modes: {
        Row: {
          activation_source: string
          color: string
          created_at: string
          description: string
          icon: string
          id: string
          is_active: boolean
          is_custom: boolean
          mode_key: string
          name: string
          owner_id: string
          settings: NonNullable<Json>
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activation_source?: string
          color?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_active?: boolean
          is_custom?: boolean
          mode_key: string
          name: string
          owner_id: string
          settings?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Update: {
          activation_source?: string
          color?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_active?: boolean
          is_custom?: boolean
          mode_key?: string
          name?: string
          owner_id?: string
          settings?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_modes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_network_audit_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_key: string
          gateway_id: string | null
          id: string
          target_id: string | null
          target_type: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_key: string
          gateway_id?: string | null
          id?: string
          target_id?: string | null
          target_type?: string | null
          workspace_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_key?: string
          gateway_id?: string | null
          id?: string
          target_id?: string | null
          target_type?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_audit_events_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_network_audit_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tikora_network_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_network_config_jobs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          completed_at: string | null
          created_at: string
          error_code: string | null
          gateway_id: string
          id: string
          idempotency_key: string
          operation_key: string
          outcome_payload: Json | null
          preview_payload: Json | null
          request_payload: NonNullable<Json>
          requested_by: string | null
          started_at: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          gateway_id: string
          id?: string
          idempotency_key: string
          operation_key: string
          outcome_payload?: Json | null
          preview_payload?: Json | null
          request_payload: NonNullable<Json>
          requested_by?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          gateway_id?: string
          id?: string
          idempotency_key?: string
          operation_key?: string
          outcome_payload?: Json | null
          preview_payload?: Json | null
          request_payload?: NonNullable<Json>
          requested_by?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_config_jobs_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_network_config_jobs_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_network_config_jobs_workspace_id_gateway_id_fkey"
            columns: ["workspace_id", "gateway_id"]
            isOneToOne: false
            referencedRelation: "tikora_network_gateways"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      tikora_network_devices: {
        Row: {
          connection_type: string
          created_at: string
          device_key: string
          first_seen_at: string
          gateway_id: string
          hostname: string | null
          id: string
          ipv4: unknown
          ipv6: unknown
          is_online: boolean
          last_seen_at: string | null
          mac_address: string | null
          metadata: NonNullable<Json>
          name: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          connection_type?: string
          created_at?: string
          device_key: string
          first_seen_at?: string
          gateway_id: string
          hostname?: string | null
          id?: string
          ipv4?: unknown
          ipv6?: unknown
          is_online?: boolean
          last_seen_at?: string | null
          mac_address?: string | null
          metadata?: NonNullable<Json>
          name?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          connection_type?: string
          created_at?: string
          device_key?: string
          first_seen_at?: string
          gateway_id?: string
          hostname?: string | null
          id?: string
          ipv4?: unknown
          ipv6?: unknown
          is_online?: boolean
          last_seen_at?: string | null
          mac_address?: string | null
          metadata?: NonNullable<Json>
          name?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_devices_workspace_id_gateway_id_fkey"
            columns: ["workspace_id", "gateway_id"]
            isOneToOne: false
            referencedRelation: "tikora_network_gateways"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      tikora_network_gateways: {
        Row: {
          agent_version: string | null
          capabilities: NonNullable<Json>
          created_at: string
          id: string
          last_seen_at: string | null
          name: string
          operating_system: string | null
          paired_at: string | null
          public_key_fingerprint: string | null
          revoked_at: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          agent_version?: string | null
          capabilities?: NonNullable<Json>
          created_at?: string
          id?: string
          last_seen_at?: string | null
          name: string
          operating_system?: string | null
          paired_at?: string | null
          public_key_fingerprint?: string | null
          revoked_at?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          agent_version?: string | null
          capabilities?: NonNullable<Json>
          created_at?: string
          id?: string
          last_seen_at?: string | null
          name?: string
          operating_system?: string | null
          paired_at?: string | null
          public_key_fingerprint?: string | null
          revoked_at?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_gateways_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tikora_network_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_network_telemetry: {
        Row: {
          captured_at: string
          created_at: string
          gateway_id: string
          id: string
          payload: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at: string
          created_at?: string
          gateway_id: string
          id?: string
          payload: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          captured_at?: string
          created_at?: string
          gateway_id?: string
          id?: string
          payload?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_telemetry_workspace_id_gateway_id_fkey"
            columns: ["workspace_id", "gateway_id"]
            isOneToOne: false
            referencedRelation: "tikora_network_gateways"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      tikora_network_workspace_members: {
        Row: {
          created_at: string
          invited_by: string | null
          joined_at: string | null
          role: string
          status: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invited_by?: string | null
          joined_at?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string | null
          joined_at?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_workspace_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_network_workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_network_workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tikora_network_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_network_workspaces: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_network_workspaces_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_ranking_integrity_events: {
        Row: {
          actor_user_id: string | null
          confidence: number
          created_at: string
          detector: string
          event_type: string
          evidence: NonNullable<Json>
          id: string
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          severity: string
          source_event_key: string | null
          subject_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          confidence?: number
          created_at?: string
          detector: string
          event_type: string
          evidence?: NonNullable<Json>
          id?: string
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string
          source_event_key?: string | null
          subject_user_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          confidence?: number
          created_at?: string
          detector?: string
          event_type?: string
          evidence?: NonNullable<Json>
          id?: string
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string
          source_event_key?: string | null
          subject_user_id?: string | null
        }
        Relationships: []
      }
      tikora_relationship_preferences: {
        Row: {
          allow_follow_requests: boolean
          allow_friend_requests: boolean
          allow_profile_suggestions: boolean
          show_followers: boolean
          show_following: boolean
          show_friends: boolean
          show_mutual_connections: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_follow_requests?: boolean
          allow_friend_requests?: boolean
          allow_profile_suggestions?: boolean
          show_followers?: boolean
          show_following?: boolean
          show_friends?: boolean
          show_mutual_connections?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_follow_requests?: boolean
          allow_friend_requests?: boolean
          allow_profile_suggestions?: boolean
          show_followers?: boolean
          show_following?: boolean
          show_friends?: boolean
          show_mutual_connections?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_relationship_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_system_diagnostic_checks: {
        Row: {
          check_key: string
          component: string
          created_at: string
          duration_ms: number
          evidence: NonNullable<Json>
          id: string
          message: string
          recommended_action: string | null
          run_id: string
          severity: string
          status: string
        }
        ComputedFields: never
        Insert: {
          check_key: string
          component: string
          created_at?: string
          duration_ms?: number
          evidence?: NonNullable<Json>
          id?: string
          message: string
          recommended_action?: string | null
          run_id: string
          severity: string
          status: string
        }
        Update: {
          check_key?: string
          component?: string
          created_at?: string
          duration_ms?: number
          evidence?: NonNullable<Json>
          id?: string
          message?: string
          recommended_action?: string | null
          run_id?: string
          severity?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_system_diagnostic_checks_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "tikora_system_diagnostic_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_system_diagnostic_runs: {
        Row: {
          check_count: number
          completed_at: string | null
          created_at: string
          failed_count: number
          id: string
          initiated_by: string | null
          passed_count: number
          started_at: string
          status: string
          summary: NonNullable<Json>
          trigger_type: string
          warning_count: number
        }
        ComputedFields: never
        Insert: {
          check_count?: number
          completed_at?: string | null
          created_at?: string
          failed_count?: number
          id?: string
          initiated_by?: string | null
          passed_count?: number
          started_at?: string
          status?: string
          summary?: NonNullable<Json>
          trigger_type?: string
          warning_count?: number
        }
        Update: {
          check_count?: number
          completed_at?: string | null
          created_at?: string
          failed_count?: number
          id?: string
          initiated_by?: string | null
          passed_count?: number
          started_at?: string
          status?: string
          summary?: NonNullable<Json>
          trigger_type?: string
          warning_count?: number
        }
        Relationships: []
      }
      tikora_system_incidents: {
        Row: {
          check_key: string
          component: string
          created_at: string
          fingerprint: string
          first_seen_at: string
          id: string
          last_run_id: string | null
          last_seen_at: string
          latest_message: string
          metadata: NonNullable<Json>
          occurrence_count: number
          resolution_summary: string | null
          resolved_at: string | null
          severity: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_key: string
          component: string
          created_at?: string
          fingerprint: string
          first_seen_at?: string
          id?: string
          last_run_id?: string | null
          last_seen_at?: string
          latest_message: string
          metadata?: NonNullable<Json>
          occurrence_count?: number
          resolution_summary?: string | null
          resolved_at?: string | null
          severity: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          check_key?: string
          component?: string
          created_at?: string
          fingerprint?: string
          first_seen_at?: string
          id?: string
          last_run_id?: string | null
          last_seen_at?: string
          latest_message?: string
          metadata?: NonNullable<Json>
          occurrence_count?: number
          resolution_summary?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_system_incidents_last_run_id_fkey"
            columns: ["last_run_id"]
            isOneToOne: false
            referencedRelation: "tikora_system_diagnostic_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_system_repair_events: {
        Row: {
          actor_id: string | null
          after_snapshot: NonNullable<Json>
          before_snapshot: NonNullable<Json>
          created_at: string
          event_type: string
          id: string
          notes: string
          plan_id: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          after_snapshot?: NonNullable<Json>
          before_snapshot?: NonNullable<Json>
          created_at?: string
          event_type: string
          id?: string
          notes: string
          plan_id: string
          result?: NonNullable<Json>
        }
        Update: {
          actor_id?: string | null
          after_snapshot?: NonNullable<Json>
          before_snapshot?: NonNullable<Json>
          created_at?: string
          event_type?: string
          id?: string
          notes?: string
          plan_id?: string
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "tikora_system_repair_events_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "tikora_system_repair_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_system_repair_plans: {
        Row: {
          action_key: string
          after_snapshot: NonNullable<Json>
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          before_snapshot: NonNullable<Json>
          created_at: string
          executed_at: string | null
          execution_result: NonNullable<Json>
          execution_status: string
          id: string
          idempotency_key: string | null
          incident_id: string
          proposed_by: string | null
          rationale: string
          requires_approval: boolean
          risk_level: string
          rollback_plan: string
          run_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_key: string
          after_snapshot?: NonNullable<Json>
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          before_snapshot?: NonNullable<Json>
          created_at?: string
          executed_at?: string | null
          execution_result?: NonNullable<Json>
          execution_status?: string
          id?: string
          idempotency_key?: string | null
          incident_id: string
          proposed_by?: string | null
          rationale: string
          requires_approval?: boolean
          risk_level: string
          rollback_plan: string
          run_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          action_key?: string
          after_snapshot?: NonNullable<Json>
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          before_snapshot?: NonNullable<Json>
          created_at?: string
          executed_at?: string | null
          execution_result?: NonNullable<Json>
          execution_status?: string
          id?: string
          idempotency_key?: string | null
          incident_id?: string
          proposed_by?: string | null
          rationale?: string
          requires_approval?: boolean
          risk_level?: string
          rollback_plan?: string
          run_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_system_repair_plans_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "tikora_system_incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_system_repair_plans_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "tikora_system_diagnostic_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      tikora_user_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reported_user_id: string
          reporter_id: string
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reported_user_id: string
          reporter_id: string
          source?: string
          status?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tikora_user_reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tikora_user_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          badge_id: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_gifter_level_badges: {
        Row: {
          earned_at: string
          level: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          earned_at?: string
          level: number
          user_id: string
        }
        Update: {
          earned_at?: string
          level?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_gifter_level_badges_level_fkey"
            columns: ["level"]
            isOneToOne: false
            referencedRelation: "gifter_level_catalog"
            referencedColumns: ["level"]
          },
          {
            foreignKeyName: "user_gifter_level_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          notification_type: string
          read_at: string | null
          reference_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          notification_type: string
          read_at?: string | null
          reference_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          notification_type?: string
          read_at?: string | null
          reference_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_recommendation_preferences: {
        Row: {
          interest_topics: string[]
          region_code: string | null
          regional_rankings_opt_in: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          interest_topics?: string[]
          region_code?: string | null
          regional_rankings_opt_in?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          interest_topics?: string[]
          region_code?: string | null
          regional_rankings_opt_in?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_recommendation_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_requests: {
        Row: {
          created_at: string
          evidence_url: string
          id: string
          review_note: string
          reviewed_at: string | null
          statement: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence_url: string
          id?: string
          review_note?: string
          reviewed_at?: string | null
          statement?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          evidence_url?: string
          id?: string
          review_note?: string
          reviewed_at?: string | null
          statement?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verified_creator_accounts: {
        Row: {
          public_note: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          public_note?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          public_note?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verified_creator_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      video_drafts: {
        Row: {
          cover_storage_path: string | null
          created_at: string
          id: string
          owner_id: string
          selected_effects: string[]
          selected_stickers: string[]
          soundtrack_id: string | null
          source_storage_path: string | null
          status: string
          title: string
          trim_end_ms: number | null
          trim_start_ms: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_storage_path?: string | null
          created_at?: string
          id?: string
          owner_id: string
          selected_effects?: string[]
          selected_stickers?: string[]
          soundtrack_id?: string | null
          source_storage_path?: string | null
          status?: string
          title?: string
          trim_end_ms?: number | null
          trim_start_ms?: number
          updated_at?: string
        }
        Update: {
          cover_storage_path?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          selected_effects?: string[]
          selected_stickers?: string[]
          soundtrack_id?: string | null
          source_storage_path?: string | null
          status?: string
          title?: string
          trim_end_ms?: number | null
          trim_start_ms?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_drafts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      video_gift_events: {
        Row: {
          coins_spent: number
          created_at: string
          gift_id: string
          id: string
          post_id: string
          quantity: number
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          coins_spent: number
          created_at?: string
          gift_id: string
          id?: string
          post_id: string
          quantity: number
          recipient_id: string
          sender_id: string
        }
        Update: {
          coins_spent?: number
          created_at?: string
          gift_id?: string
          id?: string
          post_id?: string
          quantity?: number
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_gift_events_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_gift_events_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_gift_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_gift_events_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_coin_reversal_debts: {
        Row: {
          outstanding_coins: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          outstanding_coins?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          outstanding_coins?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_coin_reversal_debts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_financial_audit: {
        Row: {
          action: string
          actor_user_id: string | null
          case_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          idempotency_key: string | null
          order_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          case_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          idempotency_key?: string | null
          order_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          case_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          idempotency_key?: string | null
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_financial_audit_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_financial_audit_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "wallet_financial_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_financial_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "wallet_topup_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_financial_cases: {
        Row: {
          amount: number | null
          case_type: string
          coins_affected: number
          created_at: string
          currency_code: string | null
          id: string
          metadata: NonNullable<Json>
          payment_environment: string
          provider: string
          provider_case_id: string
          provider_updated_at: string | null
          reason: string | null
          status: string
          topup_order_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          case_type: string
          coins_affected?: number
          created_at?: string
          currency_code?: string | null
          id?: string
          metadata?: NonNullable<Json>
          payment_environment?: string
          provider: string
          provider_case_id: string
          provider_updated_at?: string | null
          reason?: string | null
          status?: string
          topup_order_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          case_type?: string
          coins_affected?: number
          created_at?: string
          currency_code?: string | null
          id?: string
          metadata?: NonNullable<Json>
          payment_environment?: string
          provider?: string
          provider_case_id?: string
          provider_updated_at?: string | null
          reason?: string | null
          status?: string
          topup_order_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_financial_cases_topup_order_id_fkey"
            columns: ["topup_order_id"]
            isOneToOne: false
            referencedRelation: "wallet_topup_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_financial_cases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_gift_favorites: {
        Row: {
          created_at: string
          gift_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gift_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          gift_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_gift_favorites_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_gift_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_payment_events: {
        Row: {
          event_type: string
          failure_code: string | null
          id: string
          order_id: string | null
          payload_sha256: string
          payment_environment: string
          processed_at: string | null
          processing_started_at: string | null
          processing_status: string
          provider: string
          provider_event_id: string
          received_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          event_type: string
          failure_code?: string | null
          id?: string
          order_id?: string | null
          payload_sha256: string
          payment_environment?: string
          processed_at?: string | null
          processing_started_at?: string | null
          processing_status?: string
          provider: string
          provider_event_id: string
          received_at?: string
          user_id?: string | null
        }
        Update: {
          event_type?: string
          failure_code?: string | null
          id?: string
          order_id?: string | null
          payload_sha256?: string
          payment_environment?: string
          processed_at?: string | null
          processing_started_at?: string | null
          processing_status?: string
          provider?: string
          provider_event_id?: string
          received_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "wallet_topup_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_payment_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_payment_history_preferences: {
        Row: {
          hide_payment_history: boolean
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          hide_payment_history?: boolean
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          hide_payment_history?: boolean
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_payment_history_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_reversal_events: {
        Row: {
          case_id: string | null
          coins_requested: number
          coins_reversed: number
          created_at: string
          debt_added: number
          id: string
          order_id: string
          payment_environment: string
          provider: string
          provider_event_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          coins_requested: number
          coins_reversed?: number
          created_at?: string
          debt_added?: number
          id?: string
          order_id: string
          payment_environment: string
          provider: string
          provider_event_id: string
          user_id: string
        }
        Update: {
          case_id?: string | null
          coins_requested?: number
          coins_reversed?: number
          created_at?: string
          debt_added?: number
          id?: string
          order_id?: string
          payment_environment?: string
          provider?: string
          provider_event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_reversal_events_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: true
            referencedRelation: "wallet_financial_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_reversal_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "wallet_topup_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_reversal_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_sandbox_balances: {
        Row: {
          coins: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          coins?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_sandbox_balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_sandbox_transactions: {
        Row: {
          capture_id: string
          coins: number
          created_at: string
          id: string
          order_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          coins: number
          created_at?: string
          id?: string
          order_id: string
          user_id: string
        }
        Update: {
          capture_id?: string
          coins?: number
          created_at?: string
          id?: string
          order_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_sandbox_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "wallet_topup_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_sandbox_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_topup_orders: {
        Row: {
          amount: number
          approval_url: string | null
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          coins: number
          created_at: string
          credited_at: string | null
          currency_code: string
          id: string
          idempotency_key: string
          package_id: string | null
          payment_environment: string
          provider: string
          provider_capture_id: string | null
          provider_order_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          approval_url?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          coins: number
          created_at?: string
          credited_at?: string | null
          currency_code: string
          id?: string
          idempotency_key: string
          package_id?: string | null
          payment_environment?: string
          provider?: string
          provider_capture_id?: string | null
          provider_order_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          approval_url?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          coins?: number
          created_at?: string
          credited_at?: string | null
          currency_code?: string
          id?: string
          idempotency_key?: string
          package_id?: string | null
          payment_environment?: string
          provider?: string
          provider_capture_id?: string | null
          provider_order_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_topup_orders_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "wallet_topup_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_topup_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_topup_packages: {
        Row: {
          active: boolean
          amount: number
          coins: number
          created_at: string
          currency_code: string
          display_order: number
          id: string
          label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount: number
          coins: number
          created_at?: string
          currency_code: string
          display_order?: number
          id?: string
          label: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount?: number
          coins?: number
          created_at?: string
          currency_code?: string
          display_order?: number
          id?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      wallet_topup_settings: {
        Row: {
          currency_code: string
          custom_enabled: boolean
          id: boolean
          max_custom_coins: number
          min_custom_coins: number
          price_per_coin: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          currency_code?: string
          custom_enabled?: boolean
          id?: boolean
          max_custom_coins?: number
          min_custom_coins?: number
          price_per_coin?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          currency_code?: string
          custom_enabled?: boolean
          id?: boolean
          max_custom_coins?: number
          min_custom_coins?: number
          price_per_coin?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string | null
          note: string | null
          reference_id: string | null
          transaction_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          note?: string | null
          reference_id?: string | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          note?: string | null
          reference_id?: string | null
          transaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          coins: number
          promotional_coins: number
          purchased_coins: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins?: number
          promotional_coins?: number
          purchased_coins?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          coins?: number
          promotional_coins?: number
          purchased_coins?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      live_battle_leaderboard: {
        Row: {
          matches_played: number | null
          matches_won: number | null
          total_points: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "live_battle_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_battle_team_leaderboard: {
        Row: {
          matches_played: number | null
          matches_won: number | null
          team: string | null
          total_points: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      add_tikora_live_moderator: {
        Args: { p_room_id: string; p_username: string }
        Returns: string
      }
      admin_archive_recharge_history: {
        Args: { p_archive_stale_created?: boolean; p_user_id?: string }
        Returns: {
          archived_count: number
          protected_active_count: number
        }[]
      }
      admin_assign_academy_instructor_by_email: {
        Args: { p_active?: boolean; p_course_id: string; p_email: string }
        Returns: Json
      }
      admin_cancel_academy_class_session: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      admin_count_active_promotional_coin_recipients: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_create_academy_class_session: {
        Args: {
          p_course_id: string
          p_description: string
          p_ends_at: string
          p_instructor_id?: string
          p_starts_at: string
          p_title: string
        }
        Returns: Json
      }
      admin_finance_audit_events: { Args: { p_limit?: number }; Returns: Json }
      admin_finance_get: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_finance_save_budget: { Args: { p_payload: Json }; Returns: string }
      admin_finance_save_expense: { Args: { p_payload: Json }; Returns: string }
      admin_finance_save_invoice: { Args: { p_payload: Json }; Returns: string }
      admin_finance_save_provider: {
        Args: { p_payload: Json }
        Returns: string
      }
      admin_finance_save_subscription: {
        Args: { p_payload: Json }
        Returns: string
      }
      admin_get_academy_control_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_get_access_context: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_get_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_grant_live_pro_membership: {
        Args: {
          p_application_id?: string
          p_days?: number
          p_tier_key: string
          p_user_id: string
        }
        Returns: string
      }
      admin_list_account_profiles: {
        Args: { p_search?: string }
        Returns: {
          created_at: string
          display_name: string
          user_id: string
          username: string
        }[]
      }
      admin_list_accounts: {
        Args: { p_search?: string }
        Returns: {
          account_status: string
          admin_role: string
          created_at: string
          display_name: string
          email: string
          user_id: string
          username: string
          wallet_coins: number
        }[]
      }
      admin_list_assigned_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          details: string
          reason: string
          report_id: string
          reported_name: string
          reported_user_id: string
          reporter_id: string
          reporter_name: string
          source: string
          status: string
        }[]
      }
      admin_list_audit_log: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          actor_email: string
          created_at: string
          details: Json
          id: number
          target_user_id: string
        }[]
      }
      admin_list_gifter_accounts: {
        Args: { p_search?: string }
        Returns: {
          badge_levels: number[]
          created_at: string
          current_level: number
          display_name: string
          email: string
          enrolled: boolean
          user_id: string
          username: string
          xp: number
        }[]
      }
      admin_list_live_pro_accounts: {
        Args: { p_search?: string }
        Returns: {
          created_at: string
          display_name: string
          email: string
          has_live_pro: boolean
          user_id: string
          username: string
        }[]
      }
      admin_list_phase8_applications: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_recharge_history: {
        Args: {
          p_include_archived?: boolean
          p_limit?: number
          p_user_id?: string
        }
        Returns: {
          amount: number
          archive_reason: string
          archived_at: string
          coins: number
          created_at: string
          credited_at: string
          currency_code: string
          display_name: string
          id: string
          provider: string
          provider_capture_id: string
          provider_order_id: string
          status: string
          user_id: string
          username: string
        }[]
      }
      admin_list_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          details: string
          reason: string
          report_id: string
          reported_name: string
          reported_user_id: string
          reporter_id: string
          reporter_name: string
          source: string
          status: string
        }[]
      }
      admin_list_role_assignment_requests: {
        Args: { p_status?: string }
        Returns: {
          assignment_id: string
          expires_at: string
          reason: string
          request_id: string
          requested_at: string
          requested_by: string
          review_reason: string
          reviewed_at: string
          reviewed_by: string
          role_key: string
          scope_id: string
          scope_key: string
          scope_type: string
          status: string
          user_id: string
        }[]
      }
      admin_list_role_assignments: {
        Args: { p_user_id?: string }
        Returns: {
          assignment_id: string
          created_at: string
          expires_at: string
          granted_by: string
          reason: string
          revocation_reason: string
          revoked_at: string
          revoked_by: string
          role_key: string
          scope_id: string
          scope_key: string
          scope_type: string
          user_id: string
        }[]
      }
      admin_list_verification_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          display_name: string
          email: string
          evidence_url: string
          request_id: string
          review_note: string
          reviewed_at: string
          statement: string
          status: string
          user_id: string
          username: string
          verified_at: string
        }[]
      }
      admin_list_wallet_topup_packages: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          amount: number
          coins: number
          created_at: string
          currency_code: string
          display_order: number
          id: string
          label: string
          updated_at: string
        }[]
      }
      admin_manage_gifter_badges: {
        Args: {
          p_action: string
          p_level?: number
          p_reason?: string
          p_user_id: string
        }
        Returns: boolean
      }
      admin_manage_tikora_live_battle: {
        Args: { p_action: string; p_battle_id: string }
        Returns: Json
      }
      admin_portal_access_context: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_portal_authorize_payout: {
        Args: {
          p_amount: number
          p_currency_code: string
          p_expires_at: string
          p_reason: string
          p_recipient_hash: string
          p_user_id: string
        }
        Returns: string
      }
      admin_portal_console_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_portal_create_organization: {
        Args: { p_name: string }
        Returns: string
      }
      admin_portal_delete_gift_draft: {
        Args: { p_id: string }
        Returns: boolean
      }
      admin_portal_list_accounts: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: Json
      }
      admin_portal_list_action_requests: {
        Args: { p_status?: string }
        Returns: Json
      }
      admin_portal_list_appeals: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_portal_list_gift_drafts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_portal_list_members: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      admin_portal_list_merchants: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_portal_list_organizations: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_portal_publish_gift_draft: {
        Args: { p_id: string }
        Returns: string
      }
      admin_portal_record_provider_capability_test: {
        Args: {
          p_capability: string
          p_evidence_ref: string
          p_provider_id: string
          p_test_passed: boolean
          p_verification_notes?: string
        }
        Returns: boolean
      }
      admin_portal_review_action_request: {
        Args: {
          p_decision: string
          p_request_id: string
          p_review_note?: string
        }
        Returns: boolean
      }
      admin_portal_save_gift_draft: {
        Args: {
          p_animation_config: Json
          p_animation_key: string
          p_asset_2d_url: string
          p_asset_3d_url: string
          p_category: string
          p_coin_cost: number
          p_combo_window_seconds: number
          p_display_order: number
          p_emoji: string
          p_gift_id: string
          p_id: string
          p_image_url: string
          p_name: string
          p_preview_url: string
          p_sound_key: string
          p_tier: string
        }
        Returns: string
      }
      admin_portal_set_member: {
        Args: {
          p_email: string
          p_is_active?: boolean
          p_organization_id: string
          p_permissions: string[]
        }
        Returns: undefined
      }
      admin_portal_set_merchant_preferences: {
        Args: { p_backup: string; p_behavior: string; p_primary: string }
        Returns: boolean
      }
      admin_portal_set_merchant_preferences_v2: {
        Args: {
          p_backup: string
          p_behavior: string
          p_custom_name?: string
          p_primary: string
        }
        Returns: boolean
      }
      admin_portal_set_provider_capability_enabled: {
        Args: {
          p_capability: string
          p_enabled: boolean
          p_provider_id: string
        }
        Returns: boolean
      }
      admin_portal_set_provider_checkout_enabled: {
        Args: { p_enabled: boolean; p_provider_id: string }
        Returns: boolean
      }
      admin_portal_set_provider_directory_enabled: {
        Args: { p_enabled: boolean; p_provider_id: string }
        Returns: boolean
      }
      admin_portal_submit_action_request: {
        Args: {
          p_action_type: string
          p_organization_id: string
          p_request_summary: string
          p_target_user_id: string
        }
        Returns: string
      }
      admin_refill_promotional_coin_reserve: {
        Args: Record<PropertyKey, never>
        Returns: {
          coins: number
          credited: number
          promotional_coins: number
        }[]
      }
      admin_request_role_assignment: {
        Args: {
          p_expires_at: string
          p_reason: string
          p_role_key: string
          p_scope_id: string
          p_scope_key: string
          p_scope_type: string
          p_user_id: string
        }
        Returns: string
      }
      admin_review_account_verification: {
        Args: {
          p_application_id: string
          p_expiry?: string
          p_reviewer_note?: string
          p_status: string
        }
        Returns: boolean
      }
      admin_review_account_verification_appeal: {
        Args: {
          p_appeal_id: string
          p_decision: string
          p_reviewer_note?: string
        }
        Returns: boolean
      }
      admin_review_live_pro_appeal: {
        Args: {
          p_appeal_id: string
          p_decision: string
          p_reviewer_note?: string
        }
        Returns: boolean
      }
      admin_review_live_pro_application: {
        Args: {
          p_application_id: string
          p_membership_days?: number
          p_reviewer_note?: string
          p_status: string
        }
        Returns: boolean
      }
      admin_review_role_assignment_request: {
        Args: {
          p_decision: string
          p_request_id: string
          p_review_reason: string
        }
        Returns: Json
      }
      admin_review_verification_request: {
        Args: { p_request_id: string; p_review_note?: string; p_status: string }
        Returns: boolean
      }
      admin_revoke_account_verification: {
        Args: { p_category: string; p_reason?: string; p_user_id: string }
        Returns: boolean
      }
      admin_revoke_role_assignment: {
        Args: { p_assignment_id: string; p_reason: string }
        Returns: boolean
      }
      admin_save_gift_asset: {
        Args: {
          p_animation_config: Json
          p_asset_type: string
          p_asset_url: string
          p_gift_id: string
          p_id: string
          p_preview_url: string
          p_status: string
        }
        Returns: string
      }
      admin_save_wallet_topup_package: {
        Args: {
          p_active: boolean
          p_amount: number
          p_coins: number
          p_currency_code: string
          p_display_order: number
          p_id: string
          p_label: string
        }
        Returns: string
      }
      admin_save_wallet_topup_settings: {
        Args: {
          p_currency_code: string
          p_custom_enabled: boolean
          p_max_custom_coins: number
          p_min_custom_coins: number
          p_price_per_coin: number
        }
        Returns: boolean
      }
      admin_search_gift_recipients: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_status?: string
        }
        Returns: {
          account_status: string
          admin_role: string
          avatar_url: string
          created_at: string
          display_name: string
          user_id: string
          username: string
          wallet_coins: number
        }[]
      }
      admin_search_verification_accounts: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          display_name: string
          email: string
          user_id: string
          username: string
          verified_at: string
        }[]
      }
      admin_send_direct_gift: {
        Args: {
          p_gift_id: string
          p_note?: string
          p_quantity?: number
          p_recipient_id: string
        }
        Returns: Json
      }
      admin_send_promotional_coins_to_all: {
        Args: {
          p_campaign_id: string
          p_coins_per_user: number
          p_note?: string
        }
        Returns: Json
      }
      admin_set_account_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      admin_set_live_pro_badge: {
        Args: { p_grant: boolean; p_reason?: string; p_user_id: string }
        Returns: boolean
      }
      admin_set_live_pro_membership_status: {
        Args: { p_membership_id: string; p_reason?: string; p_status: string }
        Returns: boolean
      }
      admin_set_role: {
        Args: { p_email: string; p_role: string }
        Returns: boolean
      }
      admin_set_verified_account: {
        Args: { p_public_note?: string; p_user_id: string; p_verified: boolean }
        Returns: boolean
      }
      admin_update_academy_controls: {
        Args: {
          p_academy_enabled: boolean
          p_enrollment_open: boolean
          p_live_classes_enabled: boolean
          p_maintenance_mode: boolean
        }
        Returns: Json
      }
      admin_update_report: {
        Args: { p_report_id: string; p_status: string }
        Returns: boolean
      }
      admin_update_wallet_financial_case: {
        Args: { p_case_id: string; p_note?: string; p_status: string }
        Returns: boolean
      }
      admin_upsert_academy_course_control: {
        Args: {
          p_course_id: string
          p_enrollment_open: boolean
          p_is_published: boolean
          p_title: string
        }
        Returns: Json
      }
      advance_audio_asset_lifecycle: {
        Args: { p_run_id?: string; p_state: string; p_version_id: string }
        Returns: undefined
      }
      advance_tikora_live_goal: {
        Args: { p_goal_type: string; p_increment: number; p_room_id: string }
        Returns: undefined
      }
      block_tikora_user: { Args: { p_blocked_id: string }; Returns: boolean }
      can_manage_tikora_calendar: {
        Args: { p_calendar_id: string }
        Returns: boolean
      }
      can_read_tikora_calendar: {
        Args: { p_calendar_id: string }
        Returns: boolean
      }
      can_read_tikora_calendar_event: {
        Args: {
          p_calendar_id: string
          p_created_by: string
          p_visibility: string
        }
        Returns: boolean
      }
      can_read_tikora_group_call: {
        Args: { p_call_id: string }
        Returns: boolean
      }
      can_view_tikora_live_room: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      cancel_tikora_follow_request: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      cancel_tikora_friend_request: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      cancel_tikora_live_broadcast_schedule: {
        Args: { p_schedule_id: string }
        Returns: boolean
      }
      claim_next_tikora_media_job: {
        Args: Record<PropertyKey, never>
        Returns: {
          attempts: number
          created_at: string
          error_message: string | null
          id: string
          output_path: string | null
          owner_id: string
          post_id: string
          source_path: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "media_processing_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_next_tikora_music_usage_job: {
        Args: Record<PropertyKey, never>
        Returns: {
          attempts: number
          created_at: string
          error_message: string | null
          id: string
          owner_id: string
          platform: string
          post_id: string
          status: string
          track_ids: string[]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "licensed_music_usage_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_tikora_live_treasure_box: {
        Args: { p_drop_id: string }
        Returns: Json
      }
      company_assign_employee: {
        Args: {
          p_department_id: string
          p_employment_status?: string
          p_job_title_id: string
          p_manager_user_id?: string
          p_notes?: string
          p_started_on?: string
          p_user_id: string
        }
        Returns: string
      }
      company_list_departments: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          description: string
          employee_count: number
          id: string
          name: string
          parent_department_id: string
        }[]
      }
      company_list_employees: {
        Args: Record<PropertyKey, never>
        Returns: {
          assignment_id: string
          avatar_url: string
          department_id: string
          department_name: string
          display_name: string
          email: string
          employment_status: string
          job_level: string
          job_title: string
          job_title_id: string
          manager_name: string
          manager_user_id: string
          notes: string
          started_on: string
          updated_at: string
          user_id: string
          username: string
        }[]
      }
      company_list_job_titles: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          department_id: string
          department_name: string
          description: string
          id: string
          level: string
          permissions: string[]
          title: string
        }[]
      }
      company_remove_employee: {
        Args: { p_assignment_id: string }
        Returns: boolean
      }
      company_save_department: {
        Args: {
          p_description?: string
          p_id?: string
          p_name?: string
          p_parent_department_id?: string
        }
        Returns: string
      }
      company_save_job_title: {
        Args: {
          p_department_id?: string
          p_description?: string
          p_id?: string
          p_level?: string
          p_permissions?: string[]
          p_title?: string
        }
        Returns: string
      }
      company_search_users: {
        Args: { p_search: string }
        Returns: {
          avatar_url: string
          display_name: string
          email: string
          user_id: string
          username: string
        }[]
      }
      company_set_department_active: {
        Args: { p_active: boolean; p_id: string }
        Returns: boolean
      }
      complete_expired_tikora_live_battles: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      consume_audio_rate_limit: {
        Args: {
          p_action: string
          p_actor_id: string
          p_max_requests: number
          p_window_seconds: number
        }
        Returns: Json
      }
      create_tikora_group_conversation: {
        Args: { p_member_ids: string[]; p_title: string }
        Returns: string
      }
      create_tikora_live_match: {
        Args: {
          p_battle_type?: string
          p_duration_seconds?: number
          p_room_id: string
          p_scheduled_at?: string
        }
        Returns: string
      }
      create_tikora_live_reward_drop: {
        Args: {
          p_drop_type: string
          p_duration_seconds: number
          p_reward_per_winner: number
          p_room_id: string
          p_title: string
          p_winner_count: number
        }
        Returns: Json
      }
      credit_tikora_promotional_coins: {
        Args: {
          p_coins: number
          p_idempotency_key: string
          p_note?: string
          p_user_id: string
        }
        Returns: number
      }
      credit_tikora_wallet_topup: {
        Args: { p_capture_id: string; p_order_id: string }
        Returns: {
          already_credited: boolean
          coins_remaining: number
        }[]
      }
      deactivate_tikora_account: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      dispatch_tikora_live_schedule_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      draw_tikora_live_goody_bag_winners: {
        Args: { p_drop_id: string }
        Returns: Json
      }
      end_tikora_call: { Args: { p_call_id: string }; Returns: boolean }
      end_tikora_group_call: { Args: { p_call_id: string }; Returns: boolean }
      end_tikora_live_battle: { Args: { p_battle_id: string }; Returns: Json }
      enter_tikora_live_goody_bag: {
        Args: { p_drop_id: string }
        Returns: Json
      }
      expire_tikora_call: { Args: { p_call_id: string }; Returns: boolean }
      expire_tikora_live_treasure_box: {
        Args: { p_drop_id: string }
        Returns: Json
      }
      gamewave_commit_simulation_snapshot: {
        Args: {
          p_actor_user_id: string
          p_expected_sequence: number
          p_session_id: string
          p_state: Json
        }
        Returns: number
      }
      gamewave_create_invite: {
        Args: {
          p_expires_in_seconds?: number
          p_max_uses?: number
          p_role?: string
          p_room_id: string
        }
        Returns: string
      }
      gamewave_create_room: {
        Args: {
          p_game_key: string
          p_max_players?: number
          p_name: string
          p_spectator_limit?: number
          p_visibility?: string
        }
        Returns: string
      }
      gamewave_get_my_active_room: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      gamewave_is_room_member: { Args: { p_room_id: string }; Returns: boolean }
      gamewave_join_public_room: {
        Args: { p_role?: string; p_room_id: string }
        Returns: undefined
      }
      gamewave_leave_room: { Args: { p_room_id: string }; Returns: undefined }
      gamewave_list_room_bans: { Args: { p_room_id: string }; Returns: Json }
      gamewave_list_room_reports: { Args: { p_room_id: string }; Returns: Json }
      gamewave_moderate_room_member: {
        Args: {
          p_action: string
          p_duration_seconds?: number
          p_reason?: string
          p_room_id: string
          p_target_user_id: string
        }
        Returns: undefined
      }
      gamewave_redeem_invite: { Args: { p_token: string }; Returns: string }
      gamewave_report_room_member: {
        Args: {
          p_category: string
          p_details?: string
          p_reported_user_id: string
          p_room_id: string
        }
        Returns: string
      }
      gamewave_review_room_report: {
        Args: { p_report_id: string; p_status: string }
        Returns: undefined
      }
      gamewave_set_session_status: {
        Args: { p_session_id: string; p_status: string }
        Returns: undefined
      }
      gamewave_start_session: { Args: { p_room_id: string }; Returns: string }
      gamewave_update_member_presence: {
        Args: { p_room_id: string; p_state: string }
        Returns: undefined
      }
      gamewave_write_snapshot: {
        Args: {
          p_actor_user_id: string
          p_sequence: number
          p_session_id: string
          p_state: Json
        }
        Returns: number
      }
      get_my_live_pro_entitlements: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_phase8_status: { Args: Record<PropertyKey, never>; Returns: Json }
      get_tikora_app_url: { Args: Record<PropertyKey, never>; Returns: string }
      get_tikora_creator_gift_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          gift_count: number
          gross_gift_coins: number
        }[]
      }
      get_tikora_creator_live_analytics: {
        Args: { p_days?: number }
        Returns: {
          live_sessions: number
          live_watch_seconds: number
          report_date: string
          viewer_sessions: number
        }[]
      }
      get_tikora_creator_post_analytics: {
        Args: { p_days?: number }
        Returns: {
          comments: number
          likes: number
          posts_published: number
          report_date: string
          reposts: number
          unique_post_viewers: number
          view_events: number
          watch_seconds: number
        }[]
      }
      get_tikora_creator_rankings: {
        Args: { p_limit?: number; p_period?: string; p_region_code?: string }
        Returns: {
          avatar_url: string
          creator_id: string
          display_name: string
          period_start: string
          ranking_position: number
          ranking_score: number
          username: string
        }[]
      }
      get_tikora_daily_creator_ranking_history: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          avatar_url: string
          creator_id: string
          display_name: string
          gift_coins: number
          gift_count: number
          ranking_date: string
          ranking_position: number
          username: string
        }[]
      }
      get_tikora_daily_creator_rankings: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string
          creator_id: string
          display_name: string
          gift_coins: number
          gift_count: number
          next_update_at: string
          ranking_date: string
          ranking_position: number
          username: string
        }[]
      }
      get_tikora_discovery_feed: {
        Args: { p_feed?: string; p_limit?: number; p_offset?: number }
        Returns: {
          author_id: string
          avatar_url: string
          body: string
          comments_count: number
          content_format: string
          display_name: string
          hashtags: string[]
          likes_count: number
          media_path: string
          media_type: string
          post_id: string
          published_at: string
          rank_score: number
          reposts_count: number
          topic: string
          username: string
          views_count: number
        }[]
      }
      get_tikora_fan_club_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          creator_id: string
          creator_name: string
          description: string
          enabled: boolean
          id: string
          is_member: boolean
          member_count: number
          name: string
          username: string
        }[]
      }
      get_tikora_fan_club_top_supporters: {
        Args: { p_fan_club_id: string; p_limit?: number }
        Returns: {
          display_name: string
          total_coins: number
          total_gifts: number
          user_id: string
          username: string
        }[]
      }
      get_tikora_follower_growth: {
        Args: { p_days?: number }
        Returns: {
          cumulative_followers: number
          day: string
          new_followers: number
        }[]
      }
      get_tikora_friend_suggestions: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string
          display_name: string
          mutual_friends: number
          profile_id: string
          username: string
        }[]
      }
      get_tikora_gifter_badge_preferences: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_tikora_gifter_rankings: {
        Args: { p_limit?: number; p_period?: string }
        Returns: {
          avatar_url: string
          display_name: string
          gift_coins: number
          gift_count: number
          gifter_id: string
          ranking_position: number
          username: string
        }[]
      }
      get_tikora_host_rankings: {
        Args: { p_limit?: number; p_period?: string }
        Returns: {
          avatar_url: string
          display_name: string
          gift_coins: number
          host_id: string
          live_minutes: number
          ranking_position: number
          username: string
        }[]
      }
      get_tikora_live_analytics: { Args: { p_room_id: string }; Returns: Json }
      get_tikora_live_discovery: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string
          gift_coins: number
          host_display_name: string
          host_id: string
          host_username: string
          room_id: string
          room_mode: string
          room_title: string
          started_at: string
          viewer_count: number
        }[]
      }
      get_tikora_live_gift_leaderboard: {
        Args: { p_limit?: number; p_room_id: string }
        Returns: {
          display_name: string
          gifter_id: string
          total_coins: number
          total_gifts: number
          username: string
        }[]
      }
      get_tikora_live_guardian_leaderboard: {
        Args: { p_limit?: number; p_room_id: string }
        Returns: {
          creator_display_name: string
          creator_id: string
          gifter_display_name: string
          gifter_id: string
          gifter_username: string
          pledges_sent: number
          ranking_position: number
          week_end: string
          week_start: string
        }[]
      }
      get_tikora_live_moderators: {
        Args: { p_room_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          granted_at: string
          user_id: string
          username: string
        }[]
      }
      get_tikora_live_reward_drops: {
        Args: { p_room_id: string }
        Returns: {
          claimed_count: number
          created_at: string
          creator_id: string
          drop_type: string
          ends_at: string
          id: string
          participant_count: number
          reward_per_winner: number
          room_id: string
          status: string
          title: string
          winner_count: number
          winners_selected: number
        }[]
      }
      get_tikora_live_scheduled_broadcasts: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string
          category: string
          cover_path: string
          description: string
          display_name: string
          host_id: string
          reminder_set: boolean
          schedule_id: string
          scheduled_at: string
          title: string
          username: string
        }[]
      }
      get_tikora_live_top_viewers: {
        Args: { p_limit?: number; p_room_id: string }
        Returns: {
          avatar_path: string
          avatar_url: string
          comment_points: number
          display_name: string
          gift_coins: number
          like_points: number
          ranking_position: number
          total_points: number
          username: string
          viewer_id: string
          watch_seconds: number
        }[]
      }
      get_tikora_my_league_division: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_tikora_popular_live: {
        Args: { p_limit?: number }
        Returns: {
          gift_coins: number
          host_avatar_url: string
          host_id: string
          host_name: string
          host_username: string
          room_id: string
          room_mode: string
          room_title: string
          started_at: string
          viewer_count: number
        }[]
      }
      get_tikora_public_creator_like_counts: {
        Args: { p_profile_ids: string[] }
        Returns: {
          likes_count: number
          profile_id: string
        }[]
      }
      get_tikora_public_gifter_badges: {
        Args: { p_surface: string; p_user_ids: string[] }
        Returns: {
          level: number
          user_id: string
        }[]
      }
      get_tikora_public_profile_friend_count: {
        Args: { p_profile_id: string }
        Returns: number
      }
      get_tikora_public_profile_friends: {
        Args: { p_profile_id: string }
        Returns: {
          friend_id: string
        }[]
      }
      get_tikora_public_profile_relationship_counts: {
        Args: { p_profile_id: string }
        Returns: {
          followers_count: number
          following_count: number
          friends_count: number
        }[]
      }
      get_tikora_public_profile_relationships: {
        Args: { p_profile_id: string; p_relationship: string }
        Returns: {
          related_profile_id: string
        }[]
      }
      get_tikora_trending_hashtags: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          engagement_count: number
          hashtag: string
          post_count: number
        }[]
      }
      get_tikora_video_gift_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          gift_count: number
          gross_gift_coins: number
        }[]
      }
      get_tikora_weekly_league_rankings: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string
          creator_id: string
          cycle_start: string
          display_name: string
          league_points: number
          ranking_position: number
          username: string
        }[]
      }
      get_tikora_weekly_league_rankings_by_division: {
        Args: { p_division?: string; p_limit?: number }
        Returns: {
          avatar_url: string
          creator_id: string
          cycle_start: string
          display_name: string
          league_division: string
          league_points: number
          ranking_position: number
          username: string
        }[]
      }
      invite_tikora_calendar_member: {
        Args: {
          p_calendar_id: string
          p_member_role?: string
          p_user_id: string
        }
        Returns: string
      }
      invite_tikora_group_call_participants: {
        Args: { p_call_id: string; p_invited_user_ids: string[] }
        Returns: number
      }
      invite_tikora_live_match_participant: {
        Args: { p_battle_id: string; p_invitee_id: string; p_team?: string }
        Returns: string
      }
      is_clean_audio_asset_version: {
        Args: { p_asset_id: string; p_sha256: string; p_version_id: string }
        Returns: boolean
      }
      is_tikora_account_active: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      is_tikora_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_tikora_fan_club_member: {
        Args: { p_fan_club_id: string }
        Returns: boolean
      }
      is_tikora_friend: { Args: { p_peer_id: string }; Returns: boolean }
      is_tikora_live_moderator: {
        Args: { p_room_id: string; p_user_id?: string }
        Returns: boolean
      }
      is_tikora_live_pro: { Args: { p_user_id?: string }; Returns: boolean }
      is_tikora_live_room_member: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      is_tikora_profile_admin: { Args: { p_user_id: string }; Returns: boolean }
      is_tikora_profile_private: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      is_tikora_user_blocked: { Args: { p_peer_id: string }; Returns: boolean }
      leave_tikora_multi_guest_room: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      link_tikora_live_broadcast_schedule: {
        Args: { p_room_id: string; p_schedule_id: string }
        Returns: boolean
      }
      meetwave_is_member: { Args: { p_meeting_id: string }; Returns: boolean }
      meetwave_join_meeting: {
        Args: { p_meeting_code: string; p_user_id: string }
        Returns: {
          host_id: string
          livekit_room_name: string
          max_participants: number
          meeting_id: string
          meeting_title: string
          participant_id: string
          participant_role: string
        }[]
      }
      moderate_tikora_live_chat_message: {
        Args: { p_action: string; p_message_id: string }
        Returns: boolean
      }
      money_movement_account_balance: {
        Args: { p_currency_code: string; p_user_id: string }
        Returns: number
      }
      money_movement_finalize_payout: {
        Args: {
          p_provider_status: string
          p_success: boolean
          p_transfer_id: string
        }
        Returns: boolean
      }
      money_movement_my_balance: {
        Args: { p_currency_code: string }
        Returns: number
      }
      money_movement_post_confirmed_payin: {
        Args: { p_funding_intent_id: string; p_provider_capture_ref: string }
        Returns: string
      }
      money_movement_reserve_payout: {
        Args: {
          p_amount: number
          p_authorization_id: string
          p_currency_code: string
          p_destination_id: string
          p_recipient_hash: string
          p_request_id: string
          p_user_id: string
        }
        Returns: string
      }
      money_movement_send_internal: {
        Args: {
          p_amount: number
          p_currency_code: string
          p_idempotency_key: string
          p_note?: string
          p_recipient_user_id: string
        }
        Returns: string
      }
      mw_create_meeting: {
        Args: {
          p_host_subject: string
          p_idempotency_key: string
          p_max_participants: number
          p_meeting_code: string
          p_scheduled_at: string
          p_status: string
          p_title: string
          p_visibility: string
        }
        Returns: Json
      }
      mw_join_meeting: {
        Args: { p_meeting_id: string; p_user_subject: string }
        Returns: Json
      }
      mw_vote_question: {
        Args: {
          p_meeting_id: string
          p_question_id: string
          p_user_subject: string
        }
        Returns: boolean
      }
      reactivate_tikora_account: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      record_tikora_live_broadcast_share: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      record_tikora_live_viewer_heartbeat: {
        Args: { p_room_id: string }
        Returns: number
      }
      record_tikora_live_viewer_like: {
        Args: { p_room_id: string }
        Returns: number
      }
      record_tikora_post_view: {
        Args: { p_completed?: boolean; p_post_id: string; p_watch_ms?: number }
        Returns: boolean
      }
      record_tikora_ranking_integrity_event: {
        Args: {
          p_actor_user_id?: string
          p_confidence?: number
          p_detector: string
          p_event_type: string
          p_evidence?: Json
          p_severity?: string
          p_source_event_key?: string
          p_subject_user_id?: string
        }
        Returns: string
      }
      register_audio_asset_upload: { Args: { p_payload: Json }; Returns: Json }
      remove_tikora_calendar_member: {
        Args: { p_calendar_id: string; p_user_id: string }
        Returns: boolean
      }
      remove_tikora_follower: {
        Args: { p_follower_id: string }
        Returns: boolean
      }
      remove_tikora_live_guest: {
        Args: { p_guest_user: string; p_room_id: string }
        Returns: boolean
      }
      remove_tikora_live_moderator: {
        Args: { p_room_id: string; p_user_id: string }
        Returns: boolean
      }
      request_tikora_follow: { Args: { p_target_id: string }; Returns: string }
      require_tikora_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reset_tikora_recommendation_preferences: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      respond_tikora_calendar_invitation: {
        Args: { p_action: string; p_calendar_id: string }
        Returns: string
      }
      respond_tikora_call: {
        Args: { p_action: string; p_call_id: string }
        Returns: string
      }
      respond_tikora_call_with_message: {
        Args: {
          p_action: string
          p_call_id: string
          p_decline_message?: string
        }
        Returns: string
      }
      respond_tikora_follow_request: {
        Args: { p_accept: boolean; p_request_id: string }
        Returns: string
      }
      respond_tikora_friend_request: {
        Args: { p_accept: boolean; p_request_id: string }
        Returns: string
      }
      respond_tikora_group_call: {
        Args: {
          p_action: string
          p_call_id: string
          p_decline_message?: string
        }
        Returns: string
      }
      respond_tikora_live_match_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: Json
      }
      respond_to_tikora_cohost_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: Json
      }
      respond_to_tikora_guest_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: string
      }
      reverse_tikora_wallet_topup: {
        Args: {
          p_case_id: string
          p_coins: number
          p_order_id: string
          p_provider_event_id: string
          p_reason?: string
        }
        Returns: Json
      }
      schedule_tikora_live_broadcast: {
        Args: {
          p_audience?: string
          p_category?: string
          p_cover_path?: string
          p_description?: string
          p_notify_followers?: boolean
          p_scheduled_at?: string
          p_title: string
        }
        Returns: string
      }
      search_tikora_creators: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          avatar_url: string
          bio: string
          creator_id: string
          display_name: string
          followers_count: number
          is_live: boolean
          username: string
        }[]
      }
      search_tikora_posts: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          author_id: string
          avatar_url: string
          body: string
          comments_count: number
          content_format: string
          display_name: string
          hashtags: string[]
          likes_count: number
          media_path: string
          media_type: string
          post_id: string
          published_at: string
          rank_score: number
          reposts_count: number
          topic: string
          username: string
          views_count: number
        }[]
      }
      send_gift: {
        Args: {
          p_gift_id: string
          p_quantity?: number
          p_recipient_id: string
          p_room_id: string
        }
        Returns: Json
      }
      send_team_gift: {
        Args: {
          p_gift_id: string
          p_idempotency_key: string
          p_quantity: number
          p_recipient_ids: string[]
          p_room_id: string
        }
        Returns: Json
      }
      send_tikora_cohost_invitation: {
        Args: { p_invited_user: string; p_room_id: string; p_team?: string }
        Returns: string
      }
      send_tikora_friend_request: {
        Args: { p_recipient_id: string }
        Returns: string
      }
      send_tikora_guest_invitation: {
        Args: { p_invited_user: string; p_room_id: string }
        Returns: string
      }
      send_video_gift: {
        Args: { p_gift_id: string; p_post_id: string; p_quantity?: number }
        Returns: Json
      }
      set_current_audio_asset_version: {
        Args: { p_asset_id: string; p_version_id: string }
        Returns: undefined
      }
      set_tikora_account_legacy_contact: {
        Args: { p_contact_username: string; p_instructions?: string }
        Returns: boolean
      }
      set_tikora_account_moderation_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      set_tikora_active_mode: {
        Args: { p_activation_source?: string; p_mode_id?: string }
        Returns: boolean
      }
      set_tikora_cohost_format: {
        Args: { p_cohost_format: string; p_room_id: string }
        Returns: Json
      }
      set_tikora_gifter_badge_preferences: {
        Args: {
          p_selected_badge_level?: number
          p_show_in_comments: boolean
          p_show_in_live: boolean
          p_show_on_profile: boolean
        }
        Returns: Json
      }
      set_tikora_gifter_program_enrollment: {
        Args: { p_enrolled: boolean }
        Returns: Json
      }
      set_tikora_gifting_preferences: {
        Args: { p_allow_gifts: boolean; p_sender_policy: string }
        Returns: Json
      }
      set_tikora_inbox_preferences: {
        Args: {
          p_alert_tone: string
          p_bubble_style: string
          p_muted_calls: boolean
          p_muted_messages: boolean
          p_peer_id: string
          p_pinned: boolean
        }
        Returns: Json
      }
      set_tikora_live_gifting_enabled: {
        Args: { p_enabled: boolean; p_room_id: string }
        Returns: boolean
      }
      set_tikora_live_goal: {
        Args: {
          p_goal_type: string
          p_room_id: string
          p_target_value: number
          p_title: string
        }
        Returns: Json
      }
      set_tikora_live_participant_team: {
        Args: { p_room_id: string; p_team: string }
        Returns: boolean
      }
      set_tikora_live_schedule_reminder: {
        Args: { p_enabled?: boolean; p_schedule_id: string }
        Returns: boolean
      }
      set_tikora_multi_guest_layout: {
        Args: { p_layout: string; p_room_id: string }
        Returns: Json
      }
      set_tikora_multi_guest_layout_settings: {
        Args: { p_layout: string; p_room_id: string; p_settings: Json }
        Returns: Json
      }
      set_tikora_multi_guest_settings: {
        Args: { p_enabled: boolean; p_limit: number; p_room_id: string }
        Returns: Json
      }
      set_tikora_post_recommendation_feedback: {
        Args: { p_feedback_type: string; p_post_id: string }
        Returns: boolean
      }
      set_tikora_recommendation_preferences: {
        Args: {
          p_interest_topics?: string[]
          p_personalized_content?: boolean
          p_region_code?: string
          p_regional_rankings_opt_in?: boolean
        }
        Returns: Json
      }
      set_wallet_payment_history_visibility: {
        Args: { p_hidden: boolean; p_user_id: string }
        Returns: boolean
      }
      start_tikora_call: {
        Args: { p_call_type?: string; p_callee_id: string }
        Returns: string
      }
      start_tikora_group_call: {
        Args: {
          p_call_type?: string
          p_invited_user_ids: string[]
          p_title?: string
        }
        Returns: string
      }
      start_tikora_live_battle: { Args: { p_room_id: string }; Returns: string }
      submit_account_verification_appeal: {
        Args: { p_application_id: string; p_reason: string }
        Returns: string
      }
      submit_account_verification_application: {
        Args: {
          p_category: string
          p_evidence_object_paths?: string[]
          p_legal_name?: string
          p_public_name?: string
          p_statement?: string
          p_website_url?: string
        }
        Returns: string
      }
      submit_live_pro_appeal: {
        Args: { p_membership_id: string; p_reason: string }
        Returns: string
      }
      submit_live_pro_application: {
        Args: {
          p_audience_size?: number
          p_channel_url?: string
          p_experience_summary?: string
          p_requested_tier: string
        }
        Returns: string
      }
      submit_tikora_user_report: {
        Args: {
          p_details?: string
          p_reason: string
          p_reported_user_id: string
          p_source?: string
        }
        Returns: string
      }
      submit_tikora_verification_request: {
        Args: { p_evidence_url: string; p_statement?: string }
        Returns: string
      }
      tikora_admin_has_permission: {
        Args: {
          p_permission_key: string
          p_scope_id?: string
          p_scope_type?: string
        }
        Returns: boolean
      }
      tikora_admin_portal_is_owner: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tikora_network_create_workspace: {
        Args: { p_name: string }
        Returns: string
      }
      touch_tikora_live_room_host: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      unblock_tikora_user: { Args: { p_blocked_id: string }; Returns: boolean }
      update_tikora_live_broadcast_metadata: {
        Args: {
          p_category: string
          p_cover_path?: string
          p_description: string
          p_room_id: string
          p_title: string
        }
        Returns: boolean
      }
      update_tikora_live_chat_controls: {
        Args: {
          p_followers_only?: boolean
          p_room_id: string
          p_slow_mode_seconds?: number
          p_word_filter?: string[]
        }
        Returns: Json
      }
      use_tikora_live_battle_powerup: {
        Args: { p_battle_id: string; p_powerup_id: string }
        Returns: Json
      }
      verify_tikora_live_room_cleanup_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
      verify_tikora_stories_cleanup_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
