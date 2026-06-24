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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      crew_members: {
        Row: {
          created_at: string
          crew_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          crew_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          crew_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crew_members_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      crews: {
        Row: {
          active: boolean
          created_at: string
          current_lat: number | null
          current_lng: number | null
          id: string
          last_seen: string | null
          name: string
          zone: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          id?: string
          last_seen?: string | null
          name: string
          zone?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          id?: string
          last_seen?: string | null
          name?: string
          zone?: string | null
        }
        Relationships: []
      }
      eco_tips: {
        Row: {
          body: string
          category: string | null
          created_at: string
          id: string
          title: string
        }
        Insert: {
          body: string
          category?: string | null
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          body?: string
          category?: string | null
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      fleet: {
        Row: {
          created_at: string
          crew_id: string | null
          id: string
          plate: string
          status: string
          vehicle_name: string
        }
        Insert: {
          created_at?: string
          crew_id?: string | null
          id?: string
          plate: string
          status?: string
          vehicle_name: string
        }
        Update: {
          created_at?: string
          crew_id?: string | null
          id?: string
          plate?: string
          status?: string
          vehicle_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      pickup_schedule: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          pickup_time: string | null
          waste_type: string
          zone: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          pickup_time?: string | null
          waste_type: string
          zone: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          pickup_time?: string | null
          waste_type?: string
          zone?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          eco_points: number
          email: string
          id: string
          name: string
          reports_count: number
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          zone: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          eco_points?: number
          email: string
          id: string
          name?: string
          reports_count?: number
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          zone?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          eco_points?: number
          email?: string
          id?: string
          name?: string
          reports_count?: number
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          zone?: string | null
        }
        Relationships: []
      }
      report_audit_log: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          actor_name: string | null
          created_at: string
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          report_id: string
        }
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          actor_name?: string | null
          created_at?: string
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          report_id: string
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          actor_name?: string | null
          created_at?: string
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_audit_log_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "waste_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      waste_reports: {
        Row: {
          address: string | null
          ai_confidence: number | null
          ai_notes: string | null
          assigned_crew: string | null
          created_at: string
          description: string | null
          id: string
          lat: number
          lng: number
          photo_url: string
          photos: string[]
          priority: Database["public"]["Enums"]["report_priority"]
          rating: number | null
          resolution_photo_url: string | null
          resolution_photos: string[]
          resolved_at: string | null
          sla_deadline: string | null
          status: Database["public"]["Enums"]["report_status"]
          updated_at: string
          user_id: string
          waste_type: string
        }
        Insert: {
          address?: string | null
          ai_confidence?: number | null
          ai_notes?: string | null
          assigned_crew?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lat: number
          lng: number
          photo_url: string
          photos?: string[]
          priority?: Database["public"]["Enums"]["report_priority"]
          rating?: number | null
          resolution_photo_url?: string | null
          resolution_photos?: string[]
          resolved_at?: string | null
          sla_deadline?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          updated_at?: string
          user_id: string
          waste_type: string
        }
        Update: {
          address?: string | null
          ai_confidence?: number | null
          ai_notes?: string | null
          assigned_crew?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lat?: number
          lng?: number
          photo_url?: string
          photos?: string[]
          priority?: Database["public"]["Enums"]["report_priority"]
          rating?: number | null
          resolution_photo_url?: string | null
          resolution_photos?: string[]
          resolved_at?: string | null
          sla_deadline?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          updated_at?: string
          user_id?: string
          waste_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "waste_reports_assigned_crew_fkey"
            columns: ["assigned_crew"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_leaderboard: {
        Row: {
          eco_points: number | null
          id: string | null
          name: string | null
          reports_count: number | null
          zone: string | null
        }
        Insert: {
          eco_points?: number | null
          id?: string | null
          name?: string | null
          reports_count?: number | null
          zone?: string | null
        }
        Update: {
          eco_points?: number | null
          id?: string | null
          name?: string | null
          reports_count?: number | null
          zone?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "citizen" | "admin" | "worker"
      report_priority: "low" | "medium" | "high"
      report_status: "pending" | "assigned" | "in_progress" | "resolved"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["citizen", "admin", "worker"],
      report_priority: ["low", "medium", "high"],
      report_status: ["pending", "assigned", "in_progress", "resolved"],
    },
  },
} as const
