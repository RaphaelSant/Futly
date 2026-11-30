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
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          new_values: Json | null
          old_values: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
        }
        Relationships: []
      }
      cities: {
        Row: {
          country_code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          state_code: string
        }
        Insert: {
          country_code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          state_code: string
        }
        Update: {
          country_code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          state_code?: string
        }
        Relationships: []
      }
      match_invites: {
        Row: {
          created_at: string
          match_id: string
          token: string
        }
        Insert: {
          created_at?: string
          match_id: string
          token?: string
        }
        Update: {
          created_at?: string
          match_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_invites_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_invites_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_events: {
        Row: {
          created_at: string
          created_by: string | null
          event_type: Database["public"]["Enums"]["match_event_type"]
          id: string
          match_id: string
          minute: number | null
          player_id: string
          related_player_id: string | null
          status: string
          team_id: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          event_type: Database["public"]["Enums"]["match_event_type"]
          id?: string
          match_id: string
          minute?: number | null
          player_id: string
          related_player_id?: string | null
          status?: string
          team_id?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_type?: Database["public"]["Enums"]["match_event_type"]
          id?: string
          match_id?: string
          minute?: number | null
          player_id?: string
          related_player_id?: string | null
          status?: string
          team_id?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_events_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      match_results: {
        Row: {
          finalized_at: string
          finalized_by: string | null
          has_result: boolean
          match_id: string
          reopen_count: number
          team_a_id: string | null
          team_a_name: string | null
          team_a_score: number | null
          team_b_id: string | null
          team_b_name: string | null
          team_b_score: number | null
          winner_team_id: string | null
        }
        Insert: {
          finalized_at?: string
          finalized_by?: string | null
          has_result: boolean
          match_id: string
          reopen_count?: number
          team_a_id?: string | null
          team_a_name?: string | null
          team_a_score?: number | null
          team_b_id?: string | null
          team_b_name?: string | null
          team_b_score?: number | null
          winner_team_id?: string | null
        }
        Update: {
          finalized_at?: string
          finalized_by?: string | null
          has_result?: boolean
          match_id?: string
          reopen_count?: number
          team_a_id?: string | null
          team_a_name?: string | null
          team_a_score?: number | null
          team_b_id?: string | null
          team_b_name?: string | null
          team_b_score?: number | null
          winner_team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_results_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_results_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_participants: {
        Row: {
          cancelled_at: string | null
          check_in_at: string | null
          checked_in_by: string | null
          confirmed_at: string | null
          id: string
          match_id: string
          registered_at: string
          status: Database["public"]["Enums"]["registration_status"]
          updated_at: string
          user_id: string
          waitlisted_at: string | null
        }
        Insert: {
          cancelled_at?: string | null
          check_in_at?: string | null
          checked_in_by?: string | null
          confirmed_at?: string | null
          id?: string
          match_id: string
          registered_at?: string
          status: Database["public"]["Enums"]["registration_status"]
          updated_at?: string
          user_id: string
          waitlisted_at?: string | null
        }
        Update: {
          cancelled_at?: string | null
          check_in_at?: string | null
          checked_in_by?: string | null
          confirmed_at?: string | null
          id?: string
          match_id?: string
          registered_at?: string
          status?: Database["public"]["Enums"]["registration_status"]
          updated_at?: string
          user_id?: string
          waitlisted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_participants_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_participants_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          capacity: number
          created_at: string
          currency: string
          description: string | null
          ends_at: string
          id: string
          modality: Database["public"]["Enums"]["match_modality"]
          organizer_id: string
          price_cents: number | null
          rules: string | null
          skill_level: Database["public"]["Enums"]["skill_level"] | null
          starts_at: string
          status: Database["public"]["Enums"]["match_status"]
          team_formation_method: Database["public"]["Enums"]["team_formation_method"]
          title: string
          updated_at: string
          venue_id: string
          visibility: Database["public"]["Enums"]["match_visibility"]
        }
        Insert: {
          capacity: number
          created_at?: string
          currency?: string
          description?: string | null
          ends_at: string
          id?: string
          modality: Database["public"]["Enums"]["match_modality"]
          organizer_id?: string
          price_cents?: number | null
          rules?: string | null
          skill_level?: Database["public"]["Enums"]["skill_level"] | null
          starts_at: string
          status?: Database["public"]["Enums"]["match_status"]
          team_formation_method?: Database["public"]["Enums"]["team_formation_method"]
          title: string
          updated_at?: string
          venue_id: string
          visibility?: Database["public"]["Enums"]["match_visibility"]
        }
        Update: {
          capacity?: number
          created_at?: string
          currency?: string
          description?: string | null
          ends_at?: string
          id?: string
          modality?: Database["public"]["Enums"]["match_modality"]
          organizer_id?: string
          price_cents?: number | null
          rules?: string | null
          skill_level?: Database["public"]["Enums"]["skill_level"] | null
          starts_at?: string
          status?: Database["public"]["Enums"]["match_status"]
          team_formation_method?: Database["public"]["Enums"]["team_formation_method"]
          title?: string
          updated_at?: string
          venue_id?: string
          visibility?: Database["public"]["Enums"]["match_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "matches_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          match_id: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          match_id?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          match_id?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      player_match_stats: {
        Row: {
          assists: number
          goals: number
          match_id: string
          nutmegs: number
          nutmegs_suffered: number
          outcome: string | null
          own_goals: number
          points: number
          saves: number
          team_id: string | null
          user_id: string
        }
        Insert: {
          assists?: number
          goals?: number
          match_id: string
          nutmegs?: number
          nutmegs_suffered?: number
          outcome?: string | null
          own_goals?: number
          points?: number
          saves?: number
          team_id?: string | null
          user_id: string
        }
        Update: {
          assists?: number
          goals?: number
          match_id?: string
          nutmegs?: number
          nutmegs_suffered?: number
          outcome?: string | null
          own_goals?: number
          points?: number
          saves?: number
          team_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_match_stats_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_match_stats_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          bio: string | null
          city_id: string | null
          created_at: string
          display_name: string
          dominant_foot: Database["public"]["Enums"]["dominant_foot"] | null
          id: string
          neighborhood: string | null
          preferred_position:
            | Database["public"]["Enums"]["player_position"]
            | null
          skill_level: Database["public"]["Enums"]["skill_level"] | null
          updated_at: string
          username: string
          visibility: Database["public"]["Enums"]["profile_visibility"]
        }
        Insert: {
          avatar_path?: string | null
          bio?: string | null
          city_id?: string | null
          created_at?: string
          display_name: string
          dominant_foot?: Database["public"]["Enums"]["dominant_foot"] | null
          id: string
          neighborhood?: string | null
          preferred_position?:
            | Database["public"]["Enums"]["player_position"]
            | null
          skill_level?: Database["public"]["Enums"]["skill_level"] | null
          updated_at?: string
          username: string
          visibility?: Database["public"]["Enums"]["profile_visibility"]
        }
        Update: {
          avatar_path?: string | null
          bio?: string | null
          city_id?: string | null
          created_at?: string
          display_name?: string
          dominant_foot?: Database["public"]["Enums"]["dominant_foot"] | null
          id?: string
          neighborhood?: string | null
          preferred_position?:
            | Database["public"]["Enums"]["player_position"]
            | null
          skill_level?: Database["public"]["Enums"]["skill_level"] | null
          updated_at?: string
          username?: string
          visibility?: Database["public"]["Enums"]["profile_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          match_id: string
          team_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          match_id: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_fk"
            columns: ["team_id", "match_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "match_id"]
          },
        ]
      }
      teams: {
        Row: {
          color: string
          created_at: string
          id: string
          match_id: string
          name: string
          position: number
        }
        Insert: {
          color: string
          created_at?: string
          id?: string
          match_id: string
          name: string
          position: number
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          match_id?: string
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "teams_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: []
      }
      venues: {
        Row: {
          address: string
          city_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          latitude: number
          location: unknown
          longitude: number
          moderation_status: Database["public"]["Enums"]["moderation_status"]
          name: string
          neighborhood: string | null
          updated_at: string
          venue_type: Database["public"]["Enums"]["match_modality"]
        }
        Insert: {
          address: string
          city_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          latitude: number
          location?: unknown
          longitude: number
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          name: string
          neighborhood?: string | null
          updated_at?: string
          venue_type: Database["public"]["Enums"]["match_modality"]
        }
        Update: {
          address?: string
          city_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          latitude?: number
          location?: unknown
          longitude?: number
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          name?: string
          neighborhood?: string | null
          updated_at?: string
          venue_type?: Database["public"]["Enums"]["match_modality"]
        }
        Relationships: [
          {
            foreignKeyName: "venues_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      match_event_listings: {
        Row: {
          created_at: string | null
          event_type: Database["public"]["Enums"]["match_event_type"] | null
          id: string | null
          match_id: string | null
          minute: number | null
          player_id: string | null
          player_name: string | null
          related_player_id: string | null
          related_player_name: string | null
          status: string | null
          team_id: string | null
          void_reason: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_listings: {
        Row: {
          capacity: number | null
          city_id: string | null
          city_name: string | null
          confirmed_count: number | null
          created_at: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          modality: Database["public"]["Enums"]["match_modality"] | null
          my_status: Database["public"]["Enums"]["registration_status"] | null
          organizer_id: string | null
          organizer_name: string | null
          price_cents: number | null
          rules: string | null
          skill_level: Database["public"]["Enums"]["skill_level"] | null
          starts_at: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["match_status"] | null
          team_formation_method:
            | Database["public"]["Enums"]["team_formation_method"]
            | null
          title: string | null
          updated_at: string | null
          venue_address: string | null
          venue_id: string | null
          venue_latitude: number | null
          venue_longitude: number | null
          venue_name: string | null
          venue_neighborhood: string | null
          venue_type: Database["public"]["Enums"]["match_modality"] | null
          visibility: Database["public"]["Enums"]["match_visibility"] | null
          waitlist_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venues_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      match_participant_listings: {
        Row: {
          check_in_at: string | null
          confirmed_at: string | null
          display_name: string | null
          match_id: string | null
          registered_at: string | null
          status: Database["public"]["Enums"]["registration_status"] | null
          team_id: string | null
          user_id: string | null
          waitlist_position: number | null
          waitlisted_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_participants_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "match_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_participants_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      assign_team_member: {
        Args: { _match_id: string; _team_id?: string; _user_id: string }
        Returns: undefined
      }
      finalize_match: {
        Args: { _match_id: string; _team_a_score?: number; _team_b_score?: number }
        Returns: undefined
      }
      generate_teams: {
        Args: {
          _match_id: string
          _method?: Database["public"]["Enums"]["team_formation_method"]
          _team_count?: number
        }
        Returns: undefined
      }
      get_match_by_invite: {
        Args: { _token: string }
        Returns: {
          capacity: number | null
          city_id: string | null
          city_name: string | null
          confirmed_count: number | null
          created_at: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          modality: Database["public"]["Enums"]["match_modality"] | null
          my_status: Database["public"]["Enums"]["registration_status"] | null
          organizer_id: string | null
          organizer_name: string | null
          price_cents: number | null
          rules: string | null
          skill_level: Database["public"]["Enums"]["skill_level"] | null
          starts_at: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["match_status"] | null
          team_formation_method:
            | Database["public"]["Enums"]["team_formation_method"]
            | null
          title: string | null
          updated_at: string | null
          venue_address: string | null
          venue_id: string | null
          venue_latitude: number | null
          venue_longitude: number | null
          venue_name: string | null
          venue_neighborhood: string | null
          venue_type: Database["public"]["Enums"]["match_modality"] | null
          visibility: Database["public"]["Enums"]["match_visibility"] | null
          waitlist_count: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "match_listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_player_history: {
        Args: { _limit?: number; _user_id: string }
        Returns: {
          assists: number
          city_name: string
          goals: number
          match_id: string
          modality: Database["public"]["Enums"]["match_modality"]
          outcome: string
          saves: number
          starts_at: string
          team_a_name: string
          team_a_score: number
          team_b_name: string
          team_b_score: number
          team_name: string
          title: string
        }[]
      }
      get_player_stats: {
        Args: { _user_id: string }
        Returns: {
          assists: number
          draws: number
          goals: number
          losses: number
          matches_played: number
          matches_with_result: number
          nutmegs: number
          nutmegs_suffered: number
          own_goals: number
          points: number
          saves: number
          wins: number
        }[]
      }
      get_rankings: {
        Args: {
          _city_id?: string
          _from?: string
          _limit?: number
          _metric: string
          _min_matches?: number
          _modality?: Database["public"]["Enums"]["match_modality"]
          _to?: string
        }
        Returns: {
          display_name: string
          matches_played: number
          user_id: string
          value: number
        }[]
      }
      is_username_available: { Args: { _username: string }; Returns: boolean }
      join_match: {
        Args: { _invite_token?: string; _match_id: string }
        Returns: {
          result_status: Database["public"]["Enums"]["registration_status"]
          waitlist_position: number
        }[]
      }
      leave_match: { Args: { _match_id: string }; Returns: undefined }
      record_match_event: {
        Args: {
          _event_type: Database["public"]["Enums"]["match_event_type"]
          _match_id: string
          _minute?: number
          _player_id: string
          _related_player_id?: string
        }
        Returns: string
      }
      reopen_match: { Args: { _match_id: string; _reason: string }; Returns: undefined }
      search_matches: {
        Args: {
          _city_id?: string
          _from?: string
          _lat?: number
          _limit?: number
          _lng?: number
          _modality?: Database["public"]["Enums"]["match_modality"]
          _only_available?: boolean
          _radius_km?: number
          _skill_level?: Database["public"]["Enums"]["skill_level"]
          _to?: string
        }
        Returns: {
          capacity: number | null
          city_id: string | null
          city_name: string | null
          confirmed_count: number | null
          created_at: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          modality: Database["public"]["Enums"]["match_modality"] | null
          my_status: Database["public"]["Enums"]["registration_status"] | null
          organizer_id: string | null
          organizer_name: string | null
          price_cents: number | null
          rules: string | null
          skill_level: Database["public"]["Enums"]["skill_level"] | null
          starts_at: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["match_status"] | null
          team_formation_method:
            | Database["public"]["Enums"]["team_formation_method"]
            | null
          title: string | null
          updated_at: string | null
          venue_address: string | null
          venue_id: string | null
          venue_latitude: number | null
          venue_longitude: number | null
          venue_name: string | null
          venue_neighborhood: string | null
          venue_type: Database["public"]["Enums"]["match_modality"] | null
          visibility: Database["public"]["Enums"]["match_visibility"] | null
          waitlist_count: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "match_listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      set_participant_presence: {
        Args: {
          _match_id: string
          _presence: Database["public"]["Enums"]["registration_status"]
          _user_id: string
        }
        Returns: undefined
      }
      void_match_event: {
        Args: { _event_id: string; _reason: string }
        Returns: undefined
      }
    }
    Enums: {
      dominant_foot: "right" | "left" | "both"
      match_event_type:
        | "goal"
        | "assist"
        | "own_goal"
        | "nutmeg"
        | "nutmeg_suffered"
        | "save"
      match_modality: "society" | "futsal" | "field" | "beach"
      match_status: "scheduled" | "cancelled" | "finished"
      match_visibility: "public" | "private"
      moderation_status: "pending" | "approved" | "rejected"
      platform_role: "admin" | "moderator"
      player_position:
        | "goalkeeper"
        | "defender"
        | "midfielder"
        | "forward"
        | "any"
      profile_visibility: "public" | "authenticated" | "private"
      registration_status:
        | "confirmed"
        | "waitlisted"
        | "cancelled"
        | "checked_in"
        | "no_show"
      skill_level: "beginner" | "intermediate" | "advanced"
      team_formation_method: "draw" | "arrival_order" | "manual"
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
      dominant_foot: ["right", "left", "both"],
      match_event_type: [
        "goal",
        "assist",
        "own_goal",
        "nutmeg",
        "nutmeg_suffered",
        "save",
      ],
      match_modality: ["society", "futsal", "field", "beach"],
      match_status: ["scheduled", "cancelled", "finished"],
      match_visibility: ["public", "private"],
      moderation_status: ["pending", "approved", "rejected"],
      platform_role: ["admin", "moderator"],
      player_position: [
        "goalkeeper",
        "defender",
        "midfielder",
        "forward",
        "any",
      ],
      profile_visibility: ["public", "authenticated", "private"],
      registration_status: [
        "confirmed",
        "waitlisted",
        "cancelled",
        "checked_in",
        "no_show",
      ],
      skill_level: ["beginner", "intermediate", "advanced"],
      team_formation_method: ["draw", "arrival_order", "manual"],
    },
  },
} as const
