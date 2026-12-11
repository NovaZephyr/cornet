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
      announcement_poll_options: {
        Row: {
          announcement_id: string
          id: string
          label: string
          position: number
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          id?: string
          label: string
          position?: number
        }
        Update: {
          announcement_id?: string
          id?: string
          label?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "announcement_poll_options_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_poll_votes: {
        Row: {
          announcement_id: string
          created_at: string
          id: string
          option_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          id?: string
          option_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          id?: string
          option_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_poll_votes_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "announcement_poll_options"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string
          body: string | null
          created_at: string
          id: string
          image_path: string | null
          post_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          post_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          post_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      comments: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id: string
          video_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      community_files: {
        Row: {
          created_at: string
          downloads: number
          id: string
          is_public: boolean
          mime_type: string | null
          original_name: string
          public_url: string | null
          share_token: string
          size_bytes: number
          storage_path: string
          storage_provider: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          downloads?: number
          id?: string
          is_public?: boolean
          mime_type?: string | null
          original_name: string
          public_url?: string | null
          share_token?: string
          size_bytes: number
          storage_path: string
          storage_provider?: string
          user_id: string
        }
        Update: {
          created_at?: string
          downloads?: number
          id?: string
          is_public?: boolean
          mime_type?: string | null
          original_name?: string
          public_url?: string | null
          share_token?: string
          size_bytes?: number
          storage_path?: string
          storage_provider?: string
          user_id?: string
        }
        Relationships: []
      }
      community_post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_hashtags: {
        Row: {
          hashtag_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          hashtag_id: string
          post_id: string
        }
        Update: {
          hashtag_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_hashtags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          content: string
          created_at: string
          id: string
          image_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          image_path?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          image_path?: string | null
          user_id?: string
        }
        Relationships: []
      }
      community_temp_files: {
        Row: {
          created_at: string
          downloads: number
          expires_at: string
          id: string
          mime_type: string | null
          original_name: string
          size_bytes: number
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          downloads?: number
          expires_at: string
          id?: string
          mime_type?: string | null
          original_name: string
          size_bytes: number
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          downloads?: number
          expires_at?: string
          id?: string
          mime_type?: string | null
          original_name?: string
          size_bytes?: number
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          channel_id: string | null
          created_at: string
          details: string
          id: string
          reason: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_type: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          created_at?: string
          details?: string
          id?: string
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_type: string
          video_id?: string | null
        }
        Update: {
          channel_id?: string | null
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_type?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_reports_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reports_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_requests: {
        Row: {
          created_at: string
          id: string
          recipient_id: string
          requester_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recipient_id: string
          requester_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          recipient_id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          created_at: string
          id: string
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          user_a?: string
          user_b?: string
        }
        Relationships: []
      }
      hashtags: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          normalized_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          normalized_name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          normalized_name?: string
        }
        Relationships: []
      }
      home_spotlight: {
        Row: {
          channel_id: string
          custom_text: string
          enabled: boolean
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          custom_text?: string
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Update: {
          channel_id?: string
          custom_text?: string
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "home_spotlight_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_stream_secrets: {
        Row: {
          live_stream_id: string
          rtmp_url: string
          stream_key: string
        }
        ComputedFields: never
        Insert: {
          live_stream_id: string
          rtmp_url: string
          stream_key: string
        }
        Update: {
          live_stream_id?: string
          rtmp_url?: string
          stream_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_stream_secrets_live_stream_id_fkey"
            columns: ["live_stream_id"]
            isOneToOne: true
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      live_streams: {
        Row: {
          cf_live_input_uid: string | null
          cf_playback_uid: string | null
          created_at: string
          description: string | null
          ended_at: string | null
          id: string
          started_at: string | null
          status: string
          thumbnail_path: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cf_live_input_uid?: string | null
          cf_playback_uid?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          started_at?: string | null
          status?: string
          thumbnail_path?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cf_live_input_uid?: string | null
          cf_playback_uid?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          started_at?: string | null
          status?: string
          thumbnail_path?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      message_conversation_members: {
        Row: {
          conversation_id: string
          joined_at: string
          last_read_at: string | null
          nickname: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          last_read_at?: string | null
          nickname?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          last_read_at?: string | null
          nickname?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "message_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      message_conversations: {
        Row: {
          created_at: string
          id: string
          kind: string
          last_message_at: string | null
          name: string | null
          owner_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          last_message_at?: string | null
          name?: string | null
          owner_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          last_message_at?: string | null
          name?: string | null
          owner_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "message_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string
          created_at: string
          id: string
          link: string | null
          metadata: NonNullable<Json>
          read_at: string | null
          title: string
          type: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          metadata?: NonNullable<Json>
          read_at?: string | null
          title: string
          type: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          metadata?: NonNullable<Json>
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_applications: {
        Row: {
          created_at: string
          id: string
          message: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      playlist_items: {
        Row: {
          created_at: string
          id: string
          playlist_id: string
          position: number
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          playlist_id: string
          position?: number
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          playlist_id?: string
          position?: number
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playlist_items_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          created_at: string
          description: string
          id: string
          is_series: boolean
          kind: string
          title: string
          updated_at: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_series?: boolean
          kind?: string
          title: string
          updated_at?: string
          user_id: string
          visibility?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_series?: boolean
          kind?: string
          title?: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: []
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
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          accent_color: string
          account_status: string
          avatar_path: string | null
          background_path: string | null
          banner_path: string | null
          channel_info_layout: string
          channel_primary_color: string
          channel_secondary_color: string
          channel_style: string
          channel_surface_color: string
          channel_text_color: string
          created_at: string
          description: string
          display_name: string
          gif_path: string | null
          id: string
          is_banned: boolean
          moderation_status: string
          moderation_reason: string | null
          moderation_suspended_until: string | null
          moderation_banned_until: string | null
          moderation_updated_at: string | null
          moderation_updated_by: string | null
          is_music_channel: boolean
          is_verified: boolean
          moderation_banned_until: string | null
          moderation_reason: string | null
          moderation_status: string
          moderation_suspended_until: string | null
          moderation_updated_at: string | null
          moderation_updated_by: string | null
          preferred_language: string
          social_links: NonNullable<Json>
          subscriber_count: number
          updated_at: string
          username: string
          warnings_count: number
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          account_status?: string
          avatar_path?: string | null
          background_path?: string | null
          banner_path?: string | null
          channel_info_layout?: string
          channel_primary_color?: string
          channel_secondary_color?: string
          channel_style?: string
          channel_surface_color?: string
          channel_text_color?: string
          created_at?: string
          description?: string
          display_name?: string
          gif_path?: string | null
          id: string
          is_banned?: boolean
          moderation_status?: string
          moderation_reason?: string | null
          moderation_suspended_until?: string | null
          moderation_banned_until?: string | null
          moderation_updated_at?: string | null
          moderation_updated_by?: string | null
          is_music_channel?: boolean
          is_verified?: boolean
          moderation_banned_until?: string | null
          moderation_reason?: string | null
          moderation_status?: string
          moderation_suspended_until?: string | null
          moderation_updated_at?: string | null
          moderation_updated_by?: string | null
          preferred_language?: string
          social_links?: NonNullable<Json>
          subscriber_count?: number
          updated_at?: string
          username: string
          warnings_count?: number
        }
        Update: {
          accent_color?: string
          account_status?: string
          avatar_path?: string | null
          background_path?: string | null
          banner_path?: string | null
          channel_info_layout?: string
          channel_primary_color?: string
          channel_secondary_color?: string
          channel_style?: string
          channel_surface_color?: string
          channel_text_color?: string
          created_at?: string
          description?: string
          display_name?: string
          gif_path?: string | null
          id?: string
          is_banned?: boolean
          moderation_status?: string
          moderation_reason?: string | null
          moderation_suspended_until?: string | null
          moderation_banned_until?: string | null
          moderation_updated_at?: string | null
          moderation_updated_by?: string | null
          is_music_channel?: boolean
          is_verified?: boolean
          moderation_banned_until?: string | null
          moderation_reason?: string | null
          moderation_status?: string
          moderation_suspended_until?: string | null
          moderation_updated_at?: string | null
          moderation_updated_by?: string | null
          preferred_language?: string
          social_links?: NonNullable<Json>
          subscriber_count?: number
          updated_at?: string
          username?: string
          warnings_count?: number
        }
        Relationships: []
      }
      site_banner: {
        Row: {
          color: string
          dismissible: boolean
          icon: string | null
          id: boolean
          is_active: boolean
          link_label: string | null
          link_url: string | null
          message: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          dismissible?: boolean
          icon?: string | null
          id?: boolean
          is_active?: boolean
          link_label?: string | null
          link_url?: string | null
          message?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          color?: string
          dismissible?: boolean
          icon?: string | null
          id?: boolean
          is_active?: boolean
          link_label?: string | null
          link_url?: string | null
          message?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: boolean
          maintenance_message: string
          maintenance_mode: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          maintenance_message?: string
          maintenance_mode?: boolean
          updated_at?: string
        }
        Update: {
          id?: boolean
          maintenance_message?: string
          maintenance_mode?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          channel_id: string
          created_at: string
          subscriber_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          subscriber_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          subscriber_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_warnings: {
        Row: {
          created_at: string
          id: string
          issued_by: string | null
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          issued_by?: string | null
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          issued_by?: string | null
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      user_watch_history: {
        Row: {
          completed: boolean
          id: string
          progress_seconds: number
          user_id: string
          video_id: string
          watched_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          id?: string
          progress_seconds?: number
          user_id: string
          video_id: string
          watched_at?: string
        }
        Update: {
          completed?: boolean
          id?: string
          progress_seconds?: number
          user_id?: string
          video_id?: string
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_watch_history_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_captions: {
        Row: {
          caption_path: string
          created_at: string
          id: string
          is_default: boolean
          label: string
          language_code: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          caption_path: string
          created_at?: string
          id?: string
          is_default?: boolean
          label: string
          language_code: string
          user_id: string
          video_id: string
        }
        Update: {
          caption_path?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          language_code?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_captions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_chapters: {
        Row: {
          created_at: string
          end_seconds: number | null
          id: string
          sort_order: number
          start_seconds: number
          title: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_seconds?: number | null
          id?: string
          sort_order?: number
          start_seconds: number
          title: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          end_seconds?: number | null
          id?: string
          sort_order?: number
          start_seconds?: number
          title?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_chapters_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_hashtags: {
        Row: {
          hashtag_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          hashtag_id: string
          video_id: string
        }
        Update: {
          hashtag_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_hashtags_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_likes: {
        Row: {
          created_at: string
          is_like: boolean
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_like?: boolean
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          is_like?: boolean
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_likes_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          age_restricted: boolean
          category: string
          code: string
          created_at: string
          description: string
          duration_seconds: number
          id: string
          is_shorts_enabled: boolean
          thumbnail_path: string | null
          title: string
          user_id: string
          video_height: number | null
          video_path: string
          video_storage_key: string | null
          video_storage_provider: string
          video_width: number | null
          views: number
          visibility: string
        }
        ComputedFields: never
        Insert: {
          age_restricted?: boolean
          category?: string
          code?: string
          created_at?: string
          description?: string
          duration_seconds?: number
          id?: string
          is_shorts_enabled?: boolean
          thumbnail_path?: string | null
          title: string
          user_id: string
          video_height?: number | null
          video_path: string
          video_storage_key?: string | null
          video_storage_provider?: string
          video_width?: number | null
          views?: number
          visibility?: string
        }
        Update: {
          age_restricted?: boolean
          category?: string
          code?: string
          created_at?: string
          description?: string
          duration_seconds?: number
          id?: string
          is_shorts_enabled?: boolean
          thumbnail_path?: string | null
          title?: string
          user_id?: string
          video_height?: number | null
          video_path?: string
          video_storage_key?: string | null
          video_storage_provider?: string
          video_width?: number | null
          views?: number
          visibility?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      channel_subscriber_count: {
        Args: { p_channel_id: string }
        Returns: number
      }
      community_post_like_counts: {
        Args: { p_post_ids: string[] }
        Returns: {
          likes: number
          post_id: string
        }[]
      }
      create_cornet_dm: { Args: { p_other_user: string }; Returns: string }
      create_cornet_group: {
        Args: { p_member_ids: string[]; p_name: string }
        Returns: string
      }
      create_notification: {
        Args: {
          _actor_id?: string
          _body?: string
          _link?: string
          _metadata?: Json
          _title: string
          _type: string
          _user_id: string
          _video_id?: string
        }
        Returns: string
      }
      generate_video_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_poll_vote: { Args: { _announcement_id: string }; Returns: string }
      get_poll_results: {
        Args: { _announcement_id: string }
        Returns: {
          label: string
          option_id: string
          votes: number
        }[]
      }
      get_public_badges: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      get_public_community_file: {
        Args: { _token: string }
        Returns: {
          downloads: number
          id: string
          mime_type: string
          original_name: string
          size_bytes: number
          storage_path: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_community_file_download: {
        Args: { _id: string }
        Returns: undefined
      }
      increment_community_temp_download: {
        Args: { _id: string }
        Returns: undefined
      }
      increment_views: { Args: { _video_id: string }; Returns: undefined }
      is_banned: { Args: { _user_id: string }; Returns: boolean }
      is_message_member: {
        Args: { p_conversation_id: string; p_user_id: string }
        Returns: boolean
      }
      moderate_account: {
        Args: {
          _banned_until?: string
          _reason?: string
          _status: string
          _suspended_until?: string
          _user_id: string
        }
        Returns: boolean
      }
      notify_mentions: {
        Args: {
          _body?: string
          _content: string
          _link?: string
          _notification_type?: string
          _title?: string
        }
        Returns: number
      }
      notify_mentions_as_user: {
        Args: {
          actor_id: string
          body: string
          content: string
          link: string
          title: string
        }
        Returns: number
      }
      reactivate_my_account: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      record_watch_history: {
        Args: {
          _completed?: boolean
          _progress_seconds?: number
          _video_id: string
        }
        Returns: string
      }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      set_user_role: {
        Args: {
          _enabled: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      submit_content_report: {
        Args: {
          _channel_id?: string
          _details?: string
          _reason?: string
          _target_type: string
          _video_id?: string
        }
        Returns: string
      }
      video_like_totals: {
        Args: { p_video_ids: string[] }
        Returns: {
          likes: number
          video_id: string
        }[]
      }
      video_reaction_counts: {
        Args: { p_video_id: string }
        Returns: {
          dislikes: number
          likes: number
        }[]
      }
      vote_on_announcement_poll: {
        Args: { _announcement_id: string; _option_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "partner" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "partner", "user"],
    },
  },
} as const
