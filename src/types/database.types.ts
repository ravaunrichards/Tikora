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
        Relationships: []
      }
      live_pro_tiers: {
        Row: { active: boolean; description: string; display_name: string; entitlements: Json; sort_order: number; tier_key: string }
        Insert: { active?: boolean; description?: string; display_name: string; entitlements?: Json; sort_order: number; tier_key: string }
        Update: { active?: boolean; description?: string; display_name?: string; entitlements?: Json; sort_order?: number; tier_key?: string }
        Relationships: []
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
          advanced_settings: Json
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
          advanced_settings?: Json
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
          audience_list_id: string | null
          caption: string
          created_at: string
          creator_id: string
          expires_at: string
          expires_in_hours: number
          id: string
          media_path: string
          media_type: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          audience_list_id?: string | null
          caption?: string
          created_at?: string
          creator_id: string
          expires_at?: string
          expires_in_hours?: number
          id?: string
          media_path: string
          media_type: string
        }
        Update: {
          audience?: string
          audience_list_id?: string | null
          caption?: string
          created_at?: string
          creator_id?: string
          expires_at?: string
          expires_in_hours?: number
          id?: string
          media_path?: string
          media_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_stories_audience_list_id_fkey"
            columns: ["audience_list_id"]
            isOneToOne: false
            referencedRelation: "tikora_follow_lists"
            referencedColumns: ["id"]
          },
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
      live_battle_participants: {
        Row: {
          battle_id: string
          individual_score: number
          joined_at: string
          room_id: string
          team: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          individual_score?: number
          joined_at?: string
          room_id: string
          team?: string
          user_id: string
        }
        Update: {
          battle_id?: string
          individual_score?: number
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
      live_battles: {
        Row: {
          battle_type: string
          ended_at: string | null
          ends_at: string | null
          id: string
          room_id: string
          started_at: string
          started_by: string
          status: string
          team_a_score: number
          team_b_score: number
          winner_team: string | null
          winner_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          battle_type?: string
          ended_at?: string | null
          ends_at?: string | null
          id?: string
          room_id: string
          started_at?: string
          started_by: string
          status?: string
          team_a_score?: number
          team_b_score?: number
          winner_team?: string | null
          winner_user_id?: string | null
        }
        Update: {
          battle_type?: string
          ended_at?: string | null
          ends_at?: string | null
          id?: string
          room_id?: string
          started_at?: string
          started_by?: string
          status?: string
          team_a_score?: number
          team_b_score?: number
          winner_team?: string | null
          winner_user_id?: string | null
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
      live_chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          room_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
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
          cohost_enabled: boolean
          cohost_format: string
          comments_enabled: boolean
          created_at: string
          ended_at: string | null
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
          cohost_enabled?: boolean
          cohost_format?: string
          comments_enabled?: boolean
          created_at?: string
          ended_at?: string | null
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
          cohost_enabled?: boolean
          cohost_format?: string
          comments_enabled?: boolean
          created_at?: string
          ended_at?: string | null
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
            foreignKeyName: "live_rooms_host_id_fkey"
            columns: ["host_id"]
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
          settings: Json
          sort_order: number
          updated_at: string
        }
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
          settings?: Json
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
          settings?: Json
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
            foreignKeyName: "tikora_mode_routines_mode_fk"
            columns: ["owner_id", "mode_id"]
            isOneToOne: false
            referencedRelation: "tikora_modes"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "tikora_mode_routines_owner_id_fkey"
            columns: ["owner_id"]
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
      tikora_contacts: {
        Row: {
          additional_emails: Json
          additional_phones: Json
          addresses: Json
          avatar_url: string | null
          company: string | null
          created_at: string
          custom_fields: Json
          deleted_at: string | null
          display_name: string
          email: string | null
          field_visibility: Json
          id: string
          important_dates: Json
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
        Insert: {
          additional_emails?: Json
          additional_phones?: Json
          addresses?: Json
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          display_name: string
          email?: string | null
          field_visibility?: Json
          id?: string
          important_dates?: Json
          is_favorite?: boolean
          job_title?: string | null
          last_synced_at?: string | null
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
          additional_emails?: Json
          additional_phones?: Json
          addresses?: Json
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          display_name?: string
          email?: string | null
          field_visibility?: Json
          id?: string
          important_dates?: Json
          is_favorite?: boolean
          job_title?: string | null
          last_synced_at?: string | null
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
      tikora_contact_groups: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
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
      tikora_contact_group_members: {
        Row: {
          contact_id: string
          created_at: string
          group_id: string
          owner_id: string
        }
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
          content_vibes: string[]
          interest_topics: string[]
          region_code: string | null
          regional_rankings_opt_in: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_vibes?: string[]
          interest_topics?: string[]
          region_code?: string | null
          regional_rankings_opt_in?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          content_vibes?: string[]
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
      wallet_payment_history_preferences: {
        Row: { hide_payment_history: boolean; updated_at: string; updated_by: string | null; user_id: string }
        Insert: { hide_payment_history?: boolean; updated_at?: string; updated_by?: string | null; user_id: string }
        Update: { hide_payment_history?: boolean; updated_at?: string; updated_by?: string | null; user_id?: string }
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
          note?: string | null
          reference_id?: string | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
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
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      short_drama_series: {
        Row: { id: string; creator_id: string; title: string; synopsis: string; genre: string; cover_url: string | null; published: boolean; created_at: string; updated_at: string }
        Insert: { id?: string; creator_id: string; title: string; synopsis?: string; genre?: string; cover_url?: string | null; published?: boolean; created_at?: string; updated_at?: string }
        Update: { id?: string; creator_id?: string; title?: string; synopsis?: string; genre?: string; cover_url?: string | null; published?: boolean; created_at?: string; updated_at?: string }
        Relationships: []
      }
      short_drama_episodes: {
        Row: { id: string; series_id: string; creator_id: string; title: string; description: string; episode_number: number; video_url: string; thumbnail_url: string | null; duration_seconds: number | null; published: boolean; created_at: string }
        Insert: { id?: string; series_id: string; creator_id: string; title: string; description?: string; episode_number: number; video_url: string; thumbnail_url?: string | null; duration_seconds?: number | null; published?: boolean; created_at?: string }
        Update: { id?: string; series_id?: string; creator_id?: string; title?: string; description?: string; episode_number?: number; video_url?: string; thumbnail_url?: string | null; duration_seconds?: number | null; published?: boolean; created_at?: string }
        Relationships: [
          { foreignKeyName: "short_drama_episodes_series_id_fkey"; columns: ["series_id"]; isOneToOne: false; referencedRelation: "short_drama_series"; referencedColumns: ["id"] },
        ]
      }
      tikora_relationship_preferences: {
        Row: { user_id: string; allow_friend_requests: boolean; allow_follow_requests: boolean; show_friends: boolean; show_followers: boolean; show_following: boolean; show_mutual_connections: boolean; allow_profile_suggestions: boolean; updated_at: string }
        Insert: { user_id: string; allow_friend_requests?: boolean; allow_follow_requests?: boolean; show_friends?: boolean; show_followers?: boolean; show_following?: boolean; show_mutual_connections?: boolean; allow_profile_suggestions?: boolean; updated_at?: string }
        Update: { user_id?: string; allow_friend_requests?: boolean; allow_follow_requests?: boolean; show_friends?: boolean; show_followers?: boolean; show_following?: boolean; show_mutual_connections?: boolean; allow_profile_suggestions?: boolean; updated_at?: string }
        Relationships: []
      }
      tikora_friend_requests: {
        Row: { id: string; sender_id: string; recipient_id: string; status: string; created_at: string; responded_at: string | null }
        Insert: { id?: string; sender_id: string; recipient_id: string; status?: string; created_at?: string; responded_at?: string | null }
        Update: { id?: string; sender_id?: string; recipient_id?: string; status?: string; created_at?: string; responded_at?: string | null }
        Relationships: []
      }
      tikora_follow_requests: {
        Row: { id: string; requester_id: string; target_id: string; status: string; created_at: string; responded_at: string | null }
        Insert: { id?: string; requester_id: string; target_id: string; status?: string; created_at?: string; responded_at?: string | null }
        Update: { id?: string; requester_id?: string; target_id?: string; status?: string; created_at?: string; responded_at?: string | null }
        Relationships: []
      }
      tikora_status_bookmarks: {
        Row: { owner_id: string; story_id: string; created_at: string }
        Insert: { owner_id: string; story_id: string; created_at?: string }
        Update: { owner_id?: string; story_id?: string; created_at?: string }
        Relationships: [
          { foreignKeyName: "tikora_status_bookmarks_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "tikora_status_bookmarks_story_id_fkey"; columns: ["story_id"]; isOneToOne: false; referencedRelation: "creator_stories"; referencedColumns: ["id"] },
        ]
      }
      tikora_status_mutes: {
        Row: { owner_id: string; creator_id: string; created_at: string }
        Insert: { owner_id: string; creator_id: string; created_at?: string }
        Update: { owner_id?: string; creator_id?: string; created_at?: string }
        Relationships: [
          { foreignKeyName: "tikora_status_mutes_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "tikora_status_mutes_creator_id_fkey"; columns: ["creator_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      tikora_follow_lists: {
        Row: { id: string; owner_id: string; name: string; created_at: string; updated_at: string }
        Insert: { id?: string; owner_id: string; name: string; created_at?: string; updated_at?: string }
        Update: { id?: string; owner_id?: string; name?: string; created_at?: string; updated_at?: string }
        Relationships: []
      }
      tikora_follow_list_members: {
        Row: { list_id: string; user_id: string; added_at: string }
        Insert: { list_id: string; user_id: string; added_at?: string }
        Update: { list_id?: string; user_id?: string; added_at?: string }
        Relationships: []
      }
      gift_assets: {
        Row: {
          id: string
          gift_id: string
          asset_type: string
          asset_url: string
          preview_url: string | null
          animation_config: Json
          status: string
          created_by: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          gift_id: string
          asset_type: string
          asset_url: string
          preview_url?: string | null
          animation_config?: Json
          status?: string
          created_by?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          gift_id?: string
          asset_type?: string
          asset_url?: string
          preview_url?: string | null
          animation_config?: Json
          status?: string
          created_by?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_assets_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          }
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_archive_recharge_history: {
        Args: { p_archive_stale_created?: boolean; p_user_id?: string | null }
        Returns: { archived_count: number; protected_active_count: number }[]
      }
      admin_list_recharge_history: {
        Args: { p_include_archived?: boolean; p_limit?: number; p_user_id?: string | null }
        Returns: {
          archived_at: string | null
          archive_reason: string | null
          amount: number
          coins: number
          created_at: string
          credited_at: string | null
          currency_code: string
          display_name: string | null
          id: string
          provider: string
          provider_capture_id: string | null
          provider_order_id: string | null
          status: string
          user_id: string
          username: string | null
        }[]
      }
      set_wallet_payment_history_visibility: {
        Args: { p_hidden: boolean; p_user_id: string }
        Returns: boolean
      }
      admin_save_gift_asset: {
        Args: {
          p_id: string | null
          p_gift_id: string
          p_asset_type: string
          p_asset_url: string
          p_preview_url: string | null
          p_animation_config: Json
          p_status: string
        }
        Returns: string
      }
      create_tikora_live_match: { Args: { p_battle_type?: string; p_duration_seconds?: number; p_room_id: string; p_scheduled_at?: string | null }; Returns: string }
      invite_tikora_live_match_participant: { Args: { p_battle_id: string; p_invitee_id: string; p_team?: string }; Returns: string }
      respond_tikora_live_match_invitation: { Args: { p_accept: boolean; p_invitation_id: string }; Returns: Json }
      use_tikora_live_battle_powerup: { Args: { p_battle_id: string; p_powerup_id: string }; Returns: Json }

      admin_get_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_get_access_context: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_list_account_profiles: {
        Args: { p_search?: string | null }
        Returns: { created_at: string; display_name: string | null; user_id: string; username: string | null }[]
      }
      admin_list_role_assignment_requests: {
        Args: { p_status?: string }
        Returns: {
          assignment_id: string | null
          expires_at: string
          reason: string
          request_id: string
          requested_at: string
          requested_by: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role_key: string
          scope_id: string | null
          scope_key: string | null
          scope_type: string
          status: string
          user_id: string
        }[]
      }
      admin_list_role_assignments: {
        Args: { p_user_id?: string | null }
        Returns: {
          assignment_id: string
          created_at: string
          expires_at: string | null
          granted_by: string | null
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          revocation_reason: string | null
          role_key: string
          scope_id: string | null
          scope_key: string | null
          scope_type: string
          user_id: string
        }[]
      }
      admin_request_role_assignment: {
        Args: { p_expires_at: string; p_reason: string; p_role_key: string; p_scope_id: string | null; p_scope_key: string | null; p_scope_type: string; p_user_id: string }
        Returns: string
      }
      admin_review_role_assignment_request: {
        Args: { p_decision: string; p_request_id: string; p_review_reason: string }
        Returns: Json
      }
      admin_revoke_role_assignment: {
        Args: { p_assignment_id: string; p_reason: string }
        Returns: boolean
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
      admin_review_verification_request: {
        Args: { p_request_id: string; p_review_note?: string; p_status: string }
        Returns: boolean
      }
      admin_save_wallet_topup_package: {
        Args: {
          p_active: boolean
          p_amount: number
          p_coins: number
          p_currency_code: string
          p_display_order: number
          p_id: string | null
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
          p_price_per_coin: number | null
        }
        Returns: boolean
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
      admin_set_account_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      admin_set_live_pro_badge: {
        Args: { p_grant: boolean; p_reason?: string; p_user_id: string }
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
      admin_update_report: {
        Args: { p_report_id: string; p_status: string }
        Returns: boolean
      }
      advance_tikora_live_goal: {
        Args: { p_goal_type: string; p_increment: number; p_room_id: string }
        Returns: undefined
      }
      block_tikora_user: { Args: { p_blocked_id: string }; Returns: boolean }
      can_view_tikora_live_room: {
        Args: { p_room_id: string }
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
      create_tikora_group_conversation: {
        Args: { p_member_ids: string[]; p_title: string }
        Returns: string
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
      end_tikora_call: { Args: { p_call_id: string }; Returns: boolean }
      end_tikora_live_battle: { Args: { p_battle_id: string }; Returns: Json }
      get_tikora_app_url: { Args: Record<PropertyKey, never>; Returns: string }
      get_tikora_creator_gift_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          gift_count: number
          gross_gift_coins: number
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
      get_tikora_live_scheduled_broadcasts: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string | null
          category: string
          cover_path: string | null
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
      get_tikora_creator_post_analytics: {
        Args: { p_days?: number }
        Returns: {
          report_date: string
          posts_published: number
          view_events: number
          unique_post_viewers: number
          watch_seconds: number
          likes: number
          comments: number
          reposts: number
        }[]
      }
      get_tikora_creator_live_analytics: {
        Args: { p_days?: number }
        Returns: {
          report_date: string
          live_sessions: number
          viewer_sessions: number
          live_watch_seconds: number
        }[]
      }
      get_tikora_my_league_division: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_tikora_weekly_league_rankings_by_division: {
        Args: { p_division?: string; p_limit?: number }
        Returns: {
          avatar_url: string | null
          creator_id: string
          cycle_start: string
          display_name: string
          league_division: string
          league_points: number
          ranking_position: number
          username: string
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
      is_tikora_account_active: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      get_tikora_public_profile_friend_count: { Args: { p_profile_id: string }; Returns: number }
      get_tikora_public_profile_friends: { Args: { p_profile_id: string }; Returns: { friend_id: string }[] }
      is_tikora_profile_admin: { Args: { p_user_id: string }; Returns: boolean }
      is_tikora_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_tikora_fan_club_member: {
        Args: { p_fan_club_id: string }
        Returns: boolean
      }
      is_tikora_live_room_member: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      is_tikora_user_blocked: { Args: { p_peer_id: string }; Returns: boolean }
      leave_tikora_multi_guest_room: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      reactivate_tikora_account: {
        Args: Record<PropertyKey, never>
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
      remove_tikora_live_guest: {
        Args: { p_guest_user: string; p_room_id: string }
        Returns: boolean
      }
      require_tikora_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reset_tikora_recommendation_preferences: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      set_tikora_adaptive_feed_preferences: {
        Args: {
          p_content_vibes?: string[] | null
          p_interest_topics?: string[] | null
          p_personalized_content?: boolean | null
          p_region_code?: string | null
          p_regional_rankings_opt_in?: boolean | null
        }
        Returns: Json
      }
      respond_tikora_call: {
        Args: { p_action: string; p_call_id: string }
        Returns: string
      }
      respond_tikora_call_with_message: {
        Args: { p_action: string; p_call_id: string; p_decline_message?: string | null }
        Returns: string
      }
      expire_tikora_call: {
        Args: { p_call_id: string }
        Returns: boolean
      }
      respond_to_tikora_cohost_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: Json
      }
      respond_to_tikora_guest_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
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
      send_tikora_guest_invitation: {
        Args: { p_invited_user: string; p_room_id: string }
        Returns: string
      }
      send_video_gift: {
        Args: { p_gift_id: string; p_post_id: string; p_quantity?: number }
        Returns: Json
      }
      set_tikora_account_legacy_contact: {
        Args: { p_contact_username: string; p_instructions?: string }
        Returns: boolean
      }
      set_tikora_account_moderation_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      set_tikora_cohost_format: {
        Args: { p_cohost_format: string; p_room_id: string }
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
      set_tikora_active_mode: {
        Args: { p_activation_source?: string; p_mode_id?: string | null }
        Returns: boolean
      }
      invite_tikora_calendar_member: {
        Args: { p_calendar_id: string; p_member_role?: string; p_user_id: string }
        Returns: string
      }
      remove_tikora_calendar_member: {
        Args: { p_calendar_id: string; p_user_id: string }
        Returns: boolean
      }
      respond_tikora_calendar_invitation: {
        Args: { p_action: string; p_calendar_id: string }
        Returns: string
      }
      start_tikora_group_call: {
        Args: { p_call_type?: string; p_invited_user_ids: string[]; p_title?: string | null }
        Returns: string
      }
      invite_tikora_group_call_participants: {
        Args: { p_call_id: string; p_invited_user_ids: string[] }
        Returns: number
      }
      respond_tikora_group_call: {
        Args: { p_action: string; p_call_id: string; p_decline_message?: string | null }
        Returns: string
      }
      end_tikora_group_call: {
        Args: { p_call_id: string }
        Returns: boolean
      }
      start_tikora_call: {
        Args: { p_call_type?: string; p_callee_id: string }
        Returns: string
      }
      start_tikora_live_battle: { Args: { p_room_id: string }; Returns: string }
      submit_tikora_user_report: {
        Args: {
          p_details?: string
          p_reason: string
          p_reported_user_id: string
          p_source?: string
        }
        Returns: string
      }
      submit_account_verification_application: { Args: { p_category: string; p_statement?: string; p_legal_name?: string | null; p_public_name?: string | null; p_website_url?: string | null; p_evidence_object_paths?: string[] }; Returns: string }
      submit_live_pro_application: { Args: { p_requested_tier: string; p_experience_summary?: string; p_channel_url?: string | null; p_audience_size?: number | null }; Returns: string }
      submit_account_verification_appeal: { Args: { p_application_id: string; p_reason: string }; Returns: string }
      submit_live_pro_appeal: { Args: { p_membership_id: string; p_reason: string }; Returns: string }
      admin_review_account_verification: { Args: { p_application_id: string; p_status: string; p_reviewer_note?: string; p_expiry?: string | null }; Returns: boolean }
      admin_review_live_pro_application: { Args: { p_application_id: string; p_status: string; p_reviewer_note?: string; p_membership_days?: number }; Returns: boolean }
      admin_review_account_verification_appeal: { Args: { p_appeal_id: string; p_decision: string; p_reviewer_note?: string }; Returns: boolean }
      admin_review_live_pro_appeal: { Args: { p_appeal_id: string; p_decision: string; p_reviewer_note?: string }; Returns: boolean }
      admin_revoke_account_verification: { Args: { p_user_id: string; p_category: string; p_reason?: string }; Returns: boolean }
      admin_grant_live_pro_membership: { Args: { p_user_id: string; p_tier_key: string; p_days?: number; p_application_id?: string | null }; Returns: string }
      admin_set_live_pro_membership_status: { Args: { p_membership_id: string; p_status: string; p_reason?: string }; Returns: boolean }
      get_my_live_pro_entitlements: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_phase8_status: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_list_phase8_applications: { Args: Record<PropertyKey, never>; Returns: Json }
      submit_tikora_verification_request: {
        Args: { p_evidence_url: string; p_statement?: string }
        Returns: string
      }
      unblock_tikora_user: { Args: { p_blocked_id: string }; Returns: boolean }
      verify_tikora_live_room_cleanup_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
      verify_tikora_stories_cleanup_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
      admin_search_gift_recipients: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string | null; p_status?: string }
        Returns: {
          account_status: string
          admin_role: string | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          user_id: string
          username: string | null
          wallet_coins: number
        }[]
      }
      admin_refill_promotional_coin_reserve: {
        Args: Record<PropertyKey, never>
        Returns: { coins: number; credited: number; promotional_coins: number }[]
      }
      admin_send_direct_gift: {
        Args: { p_note?: string | null; p_quantity?: number; p_recipient_id: string; p_gift_id: string }
        Returns: Json
      }
      admin_count_active_promotional_coin_recipients: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_send_promotional_coins_to_all: {
        Args: { p_campaign_id: string; p_coins_per_user: number; p_note?: string | null }
        Returns: Json
      }
      get_tikora_follower_growth: {
        Args: { p_days?: number }
        Returns: { day: string; new_followers: number; cumulative_followers: number }[]
      }
      get_tikora_friend_suggestions: {
        Args: { p_limit?: number }
        Returns: { profile_id: string; username: string; display_name: string | null; avatar_url: string | null; mutual_friends: number }[]
      }
      get_tikora_public_profile_relationship_counts: {
        Args: { p_profile_id: string }
        Returns: { followers_count: number; following_count: number; friends_count: number }[]
      }
      get_tikora_public_profile_relationships: {
        Args: { p_profile_id: string; p_relationship: string }
        Returns: { related_profile_id: string }[]
      }
      cancel_tikora_follow_request: { Args: { p_request_id: string }; Returns: boolean }
      request_tikora_follow: { Args: { p_target_id: string }; Returns: string }
      send_tikora_friend_request: { Args: { p_recipient_id: string }; Returns: string }
      cancel_tikora_friend_request: { Args: { p_request_id: string }; Returns: boolean }
      respond_tikora_friend_request: { Args: { p_accept: boolean; p_request_id: string }; Returns: string }
      respond_tikora_follow_request: { Args: { p_accept: boolean; p_request_id: string }; Returns: string }
      remove_tikora_follower: { Args: { p_follower_id: string }; Returns: boolean }
      get_tikora_gifter_badge_preferences: { Args: Record<PropertyKey, never>; Returns: Json }
      get_tikora_public_gifter_badges: { Args: { p_surface: string; p_user_ids: string[] }; Returns: { level: number; user_id: string }[] }
      set_tikora_gifter_badge_preferences: { Args: { p_selected_badge_level?: number | null; p_show_in_comments: boolean; p_show_in_live: boolean; p_show_on_profile: boolean }; Returns: Json }
      tikora_network_create_workspace: {
        Args: { p_name: string }
        Returns: string
      }
      tikora_network_revoke_gateway: {
        Args: { p_gateway_id: string; p_reason?: string | null; p_workspace_id: string }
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