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
      match_listings: {
        Row: {
          capacity: number | null
          city_id: string | null
          city_name: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          modality: Database["public"]["Enums"]["match_modality"] | null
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
    }
    Functions: {
      get_match_by_invite: {
        Args: { _token: string }
        Returns: {
          capacity: number | null
          city_id: string | null
          city_name: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          modality: Database["public"]["Enums"]["match_modality"] | null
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
        }[]
        SetofOptions: {
          from: "*"
          to: "match_listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      is_username_available: { Args: { _username: string }; Returns: boolean }
      search_matches: {
        Args: {
          _city_id?: string
          _from?: string
          _lat?: number
          _limit?: number
          _lng?: number
          _modality?: Database["public"]["Enums"]["match_modality"]
          _radius_km?: number
          _skill_level?: Database["public"]["Enums"]["skill_level"]
          _to?: string
        }
        Returns: {
          capacity: number | null
          city_id: string | null
          city_name: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          modality: Database["public"]["Enums"]["match_modality"] | null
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
        }[]
        SetofOptions: {
          from: "*"
          to: "match_listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      dominant_foot: "right" | "left" | "both"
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
      skill_level: ["beginner", "intermediate", "advanced"],
      team_formation_method: ["draw", "arrival_order", "manual"],
    },
  },
} as const
