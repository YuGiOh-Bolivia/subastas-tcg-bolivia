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
      auctions: {
        Row: {
          anti_sniper: boolean
          bid_count: number
          bid_increment: number
          card_name: string
          city: Database["public"]["Enums"]["bo_city"]
          created_at: string
          current_bidder_id: string | null
          current_price: number
          delivery_in_person: boolean
          delivery_shipping: boolean
          description: string | null
          ends_at: string
          id: string
          image_paths: string[]
          image_url: string | null
          images: string[]
          images_purged: boolean
          paused: boolean
          seller_id: string
          starting_price: number
          status: Database["public"]["Enums"]["auction_status"]
          tiered: boolean
        }
        ComputedFields: never
        Insert: {
          anti_sniper?: boolean
          bid_count?: number
          bid_increment?: number
          card_name: string
          city: Database["public"]["Enums"]["bo_city"]
          created_at?: string
          current_bidder_id?: string | null
          current_price: number
          delivery_in_person?: boolean
          delivery_shipping?: boolean
          description?: string | null
          ends_at: string
          id?: string
          image_paths?: string[]
          image_url?: string | null
          images?: string[]
          images_purged?: boolean
          paused?: boolean
          seller_id: string
          starting_price: number
          status?: Database["public"]["Enums"]["auction_status"]
          tiered?: boolean
        }
        Update: {
          anti_sniper?: boolean
          bid_count?: number
          bid_increment?: number
          card_name?: string
          city?: Database["public"]["Enums"]["bo_city"]
          created_at?: string
          current_bidder_id?: string | null
          current_price?: number
          delivery_in_person?: boolean
          delivery_shipping?: boolean
          description?: string | null
          ends_at?: string
          id?: string
          image_paths?: string[]
          image_url?: string | null
          images?: string[]
          images_purged?: boolean
          paused?: boolean
          seller_id?: string
          starting_price?: number
          status?: Database["public"]["Enums"]["auction_status"]
          tiered?: boolean
        }
        Relationships: []
      }
      bids: {
        Row: {
          amount: number
          auction_id: string
          bidder_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auction_id: string
          bidder_id: string
          created_at?: string
          id?: string
        }
        Update: {
          amount?: number
          auction_id?: string
          bidder_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "auctions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          banned: boolean
          city: Database["public"]["Enums"]["bo_city"] | null
          created_at: string
          full_name: string | null
          id: string
          rating_avg: number
          rating_count: number
          updated_at: string
          username: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          banned?: boolean
          city?: Database["public"]["Enums"]["bo_city"] | null
          created_at?: string
          full_name?: string | null
          id: string
          rating_avg?: number
          rating_count?: number
          updated_at?: string
          username?: string | null
          whatsapp?: string | null
        }
        Update: {
          banned?: boolean
          city?: Database["public"]["Enums"]["bo_city"] | null
          created_at?: string
          full_name?: string | null
          id?: string
          rating_avg?: number
          rating_count?: number
          updated_at?: string
          username?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          auction_id: string | null
          created_at: string
          id: string
          reason: string
          reported_user_id: string | null
          reporter_id: string
          status: string
          topic: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          auction_id?: string | null
          created_at?: string
          id?: string
          reason: string
          reported_user_id?: string | null
          reporter_id: string
          status?: string
          topic?: string
          transaction_id?: string | null
        }
        Update: {
          auction_id?: string | null
          created_at?: string
          id?: string
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string
          status?: string
          topic?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "auctions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      search_offers: {
        Row: {
          amount: number
          created_at: string
          id: string
          offerer_id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          offerer_id: string
          request_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          offerer_id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "search_offers_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "search_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      search_requests: {
        Row: {
          anti_sniper: boolean
          card_name: string
          city: Database["public"]["Enums"]["bo_city"]
          created_at: string
          delivery_in_person: boolean
          delivery_shipping: boolean
          description: string | null
          ends_at: string
          id: string
          image_url: string | null
          lowest_offer: number | null
          lowest_offer_user_id: string | null
          max_price: number
          offer_count: number
          requester_id: string
          status: Database["public"]["Enums"]["auction_status"]
        }
        ComputedFields: never
        Insert: {
          anti_sniper?: boolean
          card_name: string
          city: Database["public"]["Enums"]["bo_city"]
          created_at?: string
          delivery_in_person?: boolean
          delivery_shipping?: boolean
          description?: string | null
          ends_at: string
          id?: string
          image_url?: string | null
          lowest_offer?: number | null
          lowest_offer_user_id?: string | null
          max_price: number
          offer_count?: number
          requester_id: string
          status?: Database["public"]["Enums"]["auction_status"]
        }
        Update: {
          anti_sniper?: boolean
          card_name?: string
          city?: Database["public"]["Enums"]["bo_city"]
          created_at?: string
          delivery_in_person?: boolean
          delivery_shipping?: boolean
          description?: string | null
          ends_at?: string
          id?: string
          image_url?: string | null
          lowest_offer?: number | null
          lowest_offer_user_id?: string | null
          max_price?: number
          offer_count?: number
          requester_id?: string
          status?: Database["public"]["Enums"]["auction_status"]
        }
        Relationships: []
      }
      transactions: {
        Row: {
          auction_id: string | null
          buyer_id: string
          card_name: string
          completed_at: string
          delivered_at: string | null
          delivered_by: string | null
          final_price: number
          id: string
          request_id: string | null
          seller_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          auction_id?: string | null
          buyer_id: string
          card_name: string
          completed_at?: string
          delivered_at?: string | null
          delivered_by?: string | null
          final_price: number
          id?: string
          request_id?: string | null
          seller_id: string
          status?: string
        }
        Update: {
          auction_id?: string | null
          buyer_id?: string
          card_name?: string
          completed_at?: string
          delivered_at?: string | null
          delivered_by?: string | null
          final_price?: number
          id?: string
          request_id?: string | null
          seller_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "auctions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "search_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      user_hidden_transactions: {
        Row: {
          created_at: string
          id: string
          transaction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          transaction_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_hidden_transactions_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_get_seller_contact: {
        Args: { _auction_id: string }
        Returns: {
          city: string
          email: string
          full_name: string
          seller_id: string
          username: string
          whatsapp: string
        }[]
      }
      admin_list_bids: {
        Args: { _auction_id: string }
        Returns: {
          amount: number
          bidder_email: string
          bidder_full_name: string
          bidder_id: string
          bidder_username: string
          bidder_whatsapp: string
          created_at: string
          id: string
        }[]
      }
      admin_list_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          auction_id: string
          created_at: string
          id: string
          reason: string
          reported_user_id: string
          reporter_city: string
          reporter_email: string
          reporter_full_name: string
          reporter_id: string
          reporter_username: string
          reporter_whatsapp: string
          status: string
          topic: string
          transaction_id: string
        }[]
      }
      admin_list_users: {
        Args: { _search?: string }
        Returns: {
          banned: boolean
          city: string
          email: string
          full_name: string
          id: string
          rating_avg: number
          rating_count: number
          roles: string[]
          username: string
          whatsapp: string
        }[]
      }
      admin_purge_auction_images: {
        Args: { _auction_id: string }
        Returns: {
          path: string
        }[]
      }
      close_auction_if_expired: { Args: { _id: string }; Returns: undefined }
      close_expired: { Args: Record<PropertyKey, never>; Returns: number }
      close_request_if_expired: { Args: { _id: string }; Returns: undefined }
      get_contact_for_transaction: {
        Args: { _tx_id: string }
        Returns: {
          counterpart_id: string
          counterpart_username: string
          counterpart_whatsapp: string
          is_seller: boolean
        }[]
      }
      get_transaction_details: {
        Args: { _tx_id: string }
        Returns: {
          counterpart_full_name: string
          counterpart_id: string
          counterpart_username: string
          counterpart_whatsapp: string
          is_seller: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      place_bid: {
        Args: { _amount: number; _auction_id: string }
        Returns: {
          anti_sniper: boolean
          bid_count: number
          bid_increment: number
          card_name: string
          city: Database["public"]["Enums"]["bo_city"]
          created_at: string
          current_bidder_id: string | null
          current_price: number
          delivery_in_person: boolean
          delivery_shipping: boolean
          description: string | null
          ends_at: string
          id: string
          image_paths: string[]
          image_url: string | null
          images: string[]
          images_purged: boolean
          paused: boolean
          seller_id: string
          starting_price: number
          status: Database["public"]["Enums"]["auction_status"]
          tiered: boolean
        }
        SetofOptions: {
          from: "*"
          to: "auctions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      place_offer: {
        Args: { _amount: number; _request_id: string }
        Returns: {
          anti_sniper: boolean
          card_name: string
          city: Database["public"]["Enums"]["bo_city"]
          created_at: string
          delivery_in_person: boolean
          delivery_shipping: boolean
          description: string | null
          ends_at: string
          id: string
          image_url: string | null
          lowest_offer: number | null
          lowest_offer_user_id: string | null
          max_price: number
          offer_count: number
          requester_id: string
          status: Database["public"]["Enums"]["auction_status"]
        }
        SetofOptions: {
          from: "*"
          to: "search_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "user" | "supervisor"
      auction_status: "active" | "ended" | "cancelled"
      bo_city:
        | "La Paz"
        | "Cochabamba"
        | "Santa Cruz"
        | "Tarija"
        | "Oruro"
        | "Sucre"
        | "Beni"
        | "Pando"
        | "Potosí"
        | "El Alto"
        | "Quillacollo"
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
      app_role: ["admin", "user", "supervisor"],
      auction_status: ["active", "ended", "cancelled"],
      bo_city: [
        "La Paz",
        "Cochabamba",
        "Santa Cruz",
        "Tarija",
        "Oruro",
        "Sucre",
        "Beni",
        "Pando",
        "Potosí",
        "El Alto",
        "Quillacollo",
      ],
    },
  },
} as const
