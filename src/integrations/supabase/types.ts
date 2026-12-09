export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      goals: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          progress: number;
          target_date: string | null;
          title: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          progress?: number;
          target_date?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          progress?: number;
          target_date?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      links: {
        Row: {
          category: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          title: string;
          url: string;
        };
        Insert: {
          category?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          title: string;
          url: string;
        };
        Update: {
          category?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          title?: string;
          url?: string;
        };
        Relationships: [];
      };
      points_ledger: {
        Row: {
          created_at: string;
          id: string;
          points: number;
          reason: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          points: number;
          reason?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          points?: number;
          reason?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          department: string | null;
          designation: string | null;
          email: string | null;
          employee_id: string | null;
          full_name: string;
          id: string;
          joining_date: string | null;
          phone: string | null;
          skills: string[];
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          department?: string | null;
          designation?: string | null;
          email?: string | null;
          employee_id?: string | null;
          full_name?: string;
          id: string;
          joining_date?: string | null;
          phone?: string | null;
          skills?: string[];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          department?: string | null;
          designation?: string | null;
          email?: string | null;
          employee_id?: string | null;
          full_name?: string;
          id?: string;
          joining_date?: string | null;
          phone?: string | null;
          skills?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      sessions: {
        Row: {
          duration_seconds: number | null;
          id: string;
          login_time: string;
          logout_reason: string | null;
          logout_time: string | null;
          user_id: string;
        };
        Insert: {
          duration_seconds?: number | null;
          id?: string;
          login_time?: string;
          logout_reason?: string | null;
          logout_time?: string | null;
          user_id: string;
        };
        Update: {
          duration_seconds?: number | null;
          id?: string;
          login_time?: string;
          logout_reason?: string | null;
          logout_time?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      task_submissions: {
        Row: {
          content: string | null;
          id: string;
          score: number | null;
          status: string;
          submitted_at: string;
          task_id: string;
          user_id: string;
        };
        Insert: {
          content?: string | null;
          id?: string;
          score?: number | null;
          status?: string;
          submitted_at?: string;
          task_id: string;
          user_id: string;
        };
        Update: {
          content?: string | null;
          id?: string;
          score?: number | null;
          status?: string;
          submitted_at?: string;
          task_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_submissions_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          assigned_to: string | null;
          code: string;
          created_at: string;
          created_by: string | null;
          deadline: string | null;
          description: string | null;
          id: string;
          points: number;
          title: string;
        };
        Insert: {
          assigned_to?: string | null;
          code: string;
          created_at?: string;
          created_by?: string | null;
          deadline?: string | null;
          description?: string | null;
          id?: string;
          points?: number;
          title: string;
        };
        Update: {
          assigned_to?: string | null;
          code?: string;
          created_at?: string;
          created_by?: string | null;
          deadline?: string | null;
          description?: string | null;
          id?: string;
          points?: number;
          title?: string;
        };
        Relationships: [];
      };
      time_logs: {
        Row: {
          created_at: string;
          hours: number;
          id: string;
          log_date: string;
          note: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          hours?: number;
          id?: string;
          log_date?: string;
          note?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          hours?: number;
          id?: string;
          log_date?: string;
          note?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      performer_of_month: {
        Args: never;
        Returns: {
          avatar_url: string;
          designation: string;
          full_name: string;
          points: number;
          user_id: string;
        }[];
      };
    };
    Enums: {
      app_role: "admin" | "employee";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "employee"],
    },
  },
} as const;
