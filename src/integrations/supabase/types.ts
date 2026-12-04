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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      app_server_keys: {
        Row: {
          id: number
          key_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          key_hash: string
          updated_at?: string
        }
        Update: {
          id?: number
          key_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      badges: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      church_settings: {
        Row: {
          annual_goal: number
          best_group_id: string | null
          best_group_name: string | null
          best_group_percentage: number | null
          created_at: string
          id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          annual_goal?: number
          best_group_id?: string | null
          best_group_name?: string | null
          best_group_percentage?: number | null
          created_at?: string
          id?: string
          year: number
        }
        Update: {
          annual_goal?: number
          best_group_id?: string | null
          best_group_name?: string | null
          best_group_percentage?: number | null
          created_at?: string
          id?: string
          year?: number
        }
        Relationships: []
      }
      contributions: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: string | null
          project_id: string | null
          reference: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method?: string | null
          project_id?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: string | null
          project_id?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contributions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string
          description: string | null
          id: string
          leader_id: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          leader_id?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          leader_id?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      members: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_registered: boolean
          member_code: string
          phone_number: string
          zone_or_group: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          is_registered?: boolean
          member_code?: string
          phone_number: string
          zone_or_group?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_registered?: boolean
          member_code?: string
          phone_number?: string
          zone_or_group?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string | null
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      offering_categories: {
        Row: {
          code: string
          conference_share: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          local_church_share: number
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          conference_share: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          local_church_share: number
          name: string
        }
        Update: {
          code?: string
          conference_share?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          local_church_share?: number
          name?: string
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          claimed_at: string | null
          created_at: string
          expires_at: string
          id: string
          otp: string
          phone: string
          used_by: string | null
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          otp: string
          phone: string
          used_by?: string | null
          verified?: boolean
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          otp?: string
          phone?: string
          used_by?: string | null
          verified?: boolean
        }
        Relationships: []
      }
      pledges: {
        Row: {
          created_at: string
          id: string
          pledge_amount: number
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pledge_amount?: number
          user_id: string
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          pledge_amount?: number
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          annual_goal: number | null
          created_at: string
          full_name: string
          group_id: string | null
          id: string
          level: string | null
          member_status: string
          phone: string | null
          role: string | null
          total_contributed: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_goal?: number | null
          created_at?: string
          full_name?: string
          group_id?: string | null
          id: string
          level?: string | null
          member_status?: string
          phone?: string | null
          role?: string | null
          total_contributed?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          annual_goal?: number | null
          created_at?: string
          full_name?: string
          group_id?: string | null
          id?: string
          level?: string | null
          member_status?: string
          phone?: string | null
          role?: string | null
          total_contributed?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          collected_amount: number
          created_at: string
          description: string | null
          id: string
          name: string
          owner_id: string | null
          status: string
          target_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collected_amount?: number
          created_at?: string
          description?: string | null
          id?: string
          name: string
          owner_id?: string | null
          status?: string
          target_amount?: number
          updated_at?: string
        }
        Update: {
          collected_amount?: number
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          owner_id?: string | null
          status?: string
          target_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      rbac_user_roles: {
        Row: {
          created_at: string
          id: string
          role_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role_key?: string
          user_id?: string
        }
        Relationships: []
      }
      receipt_counters: {
        Row: {
          last_value: number
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          year: number
        }
        Update: {
          last_value?: number
          year?: number
        }
        Relationships: []
      }
      transaction_items: {
        Row: {
          amount: number
          category_id: string
          conference_amount: number
          id: string
          local_church_amount: number
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id: string
          conference_amount: number
          id?: string
          local_church_amount: number
          transaction_id: string
        }
        Update: {
          amount?: number
          category_id?: string
          conference_amount?: number
          id?: string
          local_church_amount?: number
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "offering_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          created_at: string
          id: string
          member_id: string
          notes: string | null
          payment_method: string
          receipt_number: string
          recorded_by: string | null
          sms_response: string | null
          sms_status: string
          status: string
          total_amount: number
          transaction_date: string
          void_reason: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          notes?: string | null
          payment_method: string
          receipt_number: string
          recorded_by?: string | null
          sms_response?: string | null
          sms_status?: string
          status?: string
          total_amount: number
          transaction_date?: string
          void_reason?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          notes?: string | null
          payment_method?: string
          receipt_number?: string
          recorded_by?: string | null
          sms_response?: string | null
          sms_status?: string
          status?: string
          total_amount?: number
          transaction_date?: string
          void_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          created_at?: string
          id?: string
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
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          id: string
          phone: string
          roles: string[]
        }[]
      }
      admin_set_role: {
        Args: { _grant: boolean; _role: string; _user: string }
        Returns: undefined
      }
      decide_void: {
        Args: { _approve: boolean; _tx: string }
        Returns: undefined
      }
      get_public_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      has_any_role: {
        Args: { _roles: string[]; _user_id: string }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_resource_manager: { Args: { _user_id: string }; Returns: boolean }
      record_offering: {
        Args: {
          _date: string
          _items: Json
          _member_id: string
          _method: string
          _notes?: string
        }
        Returns: string
      }
      request_void: {
        Args: { _reason: string; _tx: string }
        Returns: undefined
      }
      srv_check_key: { Args: { _key: string }; Returns: undefined }
      srv_lookup_member_name: {
        Args: { _key: string; _phone: string }
        Returns: string
      }
      srv_online_offering: {
        Args: {
          _full_name: string
          _items: Json
          _key: string
          _network: string
          _phone: string
        }
        Returns: Json
      }
      srv_otp_check: {
        Args: { _key: string; _otp: string; _phone: string }
        Returns: boolean
      }
      srv_otp_claim: {
        Args: { _key: string; _otp: string; _phone: string }
        Returns: string
      }
      srv_otp_issue: { Args: { _key: string; _phone: string }; Returns: Json }
      srv_otp_release: {
        Args: { _id: string; _key: string }
        Returns: undefined
      }
      srv_otp_void: { Args: { _id: string; _key: string }; Returns: undefined }
      srv_receipt_data: { Args: { _key: string; _tx: string }; Returns: Json }
      srv_set_sms_status: {
        Args: { _key: string; _response: string; _status: string; _tx: string }
        Returns: undefined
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
