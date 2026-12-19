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
          home_layout: string
          home_theme: string
          home_wallpaper_id: string
          activity_status_visible: boolean
          direct_message_policy: string
          personalized_content: boolean
          profile_private: boolean
          push_notifications_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          home_layout?: string
          home_theme?: string
          home_wallpaper_id?: string
          activity_status_visible?: boolean
          direct_message_policy?: string
          personalized_content?: boolean
          profile_private?: boolean
          push_notifications_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          home_layout?: string
          home_theme?: string
          home_wallpaper_id?: string
          activity_status_visible?: boolean
          direct_message_policy?: string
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
      dm_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          media_path: string | null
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
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          media_path?: string | null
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
          joined_at: string
          room_id: string
          team: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          joined_at?: string
          room_id: string
          team?: string
          user_id: string
        }
        Update: {
          battle_id?: string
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
          ended_at: string | null
          id: string
          room_id: string
          started_at: string
          started_by: string
          status: string
          team_a_score: number
          team_b_score: number
          winner_team: string | null
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          room_id: string
          started_at?: string
          started_by: string
          status?: string
          team_a_score?: number
          team_b_score?: number
          winner_team?: string | null
        }
        Update: {
          ended_at?: string | null
          id?: string
          room_id?: string
          started_at?: string
          started_by?: string
          status?: string
          team_a_score?: number
          team_b_score?: number
          winner_team?: string | null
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
          egress_id: string | null
          ended_at: string | null
          error_message: string | null
          file_size_bytes: number | null
          updated_at: string
          duration_seconds: number | null
          host_id: string
          id: string
          room_id: string | null
          status: string
          storage_path: string
          title: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          egress_id?: string | null
          ended_at?: string | null
          error_message?: string | null
          file_size_bytes?: number | null
          updated_at?: string
          duration_seconds?: number | null
          host_id: string
          id?: string
          room_id?: string | null
          status?: string
          storage_path: string
          title?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          egress_id?: string | null
          ended_at?: string | null
          error_message?: string | null
          file_size_bytes?: number | null
          updated_at?: string
          duration_seconds?: number | null
          host_id?: string
          id?: string
          room_id?: string | null
          status?: string
          storage_path?: string
          title?: string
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
          layout: string
          mode: string
          multi_guest_enabled: boolean
          multi_guest_layout: string
          multi_guest_layout_settings: Json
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
          layout?: string
          mode?: string
          multi_guest_enabled?: boolean
          multi_guest_layout?: string
          multi_guest_layout_settings?: Json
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
          layout?: string
          mode?: string
          multi_guest_enabled?: boolean
          multi_guest_layout?: string
          multi_guest_layout_settings?: Json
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
      posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          media_path: string | null
          media_type: string | null
          media_url: string | null
          soundtrack_path: string | null
          topic: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          media_path?: string | null
          media_type?: string | null
          media_url?: string | null
          soundtrack_path?: string | null
          topic?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          media_path?: string | null
          media_type?: string | null
          media_url?: string | null
          soundtrack_path?: string | null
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
          id: string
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
          id?: string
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
          id?: string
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
      live_pro_accounts: {
        Row: {
          granted_at: string
          granted_by: string | null
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_pro_accounts_user_id_fkey"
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
          package_id: string | null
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
      wallet_topup_settings: {
        Row: {
          id: boolean
          currency_code: string
          price_per_coin: number | null
          min_custom_coins: number
          max_custom_coins: number
          custom_enabled: boolean
          updated_by: string | null
          updated_at: string
        }
        Insert: {
          id?: boolean
          currency_code?: string
          price_per_coin?: number | null
          min_custom_coins?: number
          max_custom_coins?: number
          custom_enabled?: boolean
          updated_by?: string | null
          updated_at?: string
        }
        Update: {
          id?: boolean
          currency_code?: string
          price_per_coin?: number | null
          min_custom_coins?: number
          max_custom_coins?: number
          custom_enabled?: boolean
          updated_by?: string | null
          updated_at?: string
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_gifter_accounts: {
        Args: { p_search?: string }
        Returns: {
          user_id: string
          email: string | null
          display_name: string | null
          username: string | null
          created_at: string
          xp: number
          current_level: number
          enrolled: boolean
          badge_levels: number[]
        }[]
      }
      admin_manage_gifter_badges: {
        Args: { p_user_id: string; p_action: string; p_level?: number; p_reason?: string }
        Returns: boolean
      }
      admin_list_wallet_topup_packages: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          label: string
          coins: number
          amount: number
          currency_code: string
          display_order: number
          active: boolean
          created_at: string
          updated_at: string
        }[]
      }
      admin_save_wallet_topup_package: {
        Args: {
          p_id: string | null
          p_label: string
          p_coins: number
          p_amount: number
          p_currency_code: string
          p_display_order: number
          p_active: boolean
        }
        Returns: string
      }
      admin_save_wallet_topup_settings: {
        Args: {
          p_currency_code: string
          p_price_per_coin: number | null
          p_min_custom_coins: number
          p_max_custom_coins: number
          p_custom_enabled: boolean
        }
        Returns: boolean
      }
      admin_get_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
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
      admin_list_live_pro_accounts: {
        Args: { p_search?: string }
        Returns: {
          user_id: string
          email: string
          display_name: string
          username: string
          created_at: string
          has_live_pro: boolean
        }[]
      }
      admin_set_live_pro_badge: {
        Args: { p_user_id: string; p_grant: boolean; p_reason?: string }
        Returns: boolean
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
      admin_set_account_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      admin_set_role: {
        Args: { p_email: string; p_role: string }
        Returns: boolean
      }
      admin_list_verification_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          request_id: string
          user_id: string
          email: string
          display_name: string
          username: string
          evidence_url: string
          statement: string
          status: string
          review_note: string
          created_at: string
          reviewed_at: string
          verified_at: string
        }[]
      }
      admin_review_verification_request: {
        Args: { p_request_id: string; p_status: string; p_review_note?: string }
        Returns: boolean
      }
      admin_search_verification_accounts: {
        Args: { p_search?: string; p_limit?: number; p_offset?: number }
        Returns: {
          user_id: string
          email: string
          display_name: string
          username: string
          verified_at: string
        }[]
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
      is_tikora_account_active: {
        Args: { p_user_id: string }
        Returns: boolean
      }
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
      remove_tikora_live_guest: {
        Args: { p_guest_user: string; p_room_id: string }
        Returns: boolean
      }
      require_tikora_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      respond_tikora_call: {
        Args: { p_action: string; p_call_id: string }
        Returns: string
      }
      respond_to_tikora_cohost_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: Json
      }
      respond_to_tikora_guest_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: string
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
      set_tikora_multi_guest_layout_settings: {
        Args: { p_layout: string; p_room_id: string; p_settings: Json }
        Returns: Json
      }
      set_tikora_multi_guest_layout: {
        Args: { p_layout: string; p_room_id: string }
        Returns: Json
      }
      set_tikora_multi_guest_settings: {
        Args: { p_enabled: boolean; p_limit: number; p_room_id: string }
        Returns: Json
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
      submit_tikora_verification_request: {
        Args: { p_evidence_url: string; p_statement?: string }
        Returns: string
      }
      unblock_tikora_user: { Args: { p_blocked_id: string }; Returns: boolean }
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
