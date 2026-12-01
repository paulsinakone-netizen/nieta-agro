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
      annonces: {
        Row: {
          age: Database["public"]["Enums"]["age_type"] | null
          categorie: string
          client_local_id: string | null
          cooperative_id: string | null
          created_at: string
          description: string | null
          description_vocale_url: string | null
          expire_at: string
          id: string
          negociable: boolean
          photos: string[]
          prix: number
          quantite: string | null
          race: string | null
          region: string
          sexe: Database["public"]["Enums"]["sexe_type"] | null
          status: Database["public"]["Enums"]["annonce_status"]
          titre: string
          top: boolean
          top_until: string | null
          updated_at: string
          urgent: boolean
          vendeur_id: string
          ville: string
        }
        Insert: {
          age?: Database["public"]["Enums"]["age_type"] | null
          categorie: string
          client_local_id?: string | null
          cooperative_id?: string | null
          created_at?: string
          description?: string | null
          description_vocale_url?: string | null
          expire_at?: string
          id?: string
          negociable?: boolean
          photos?: string[]
          prix: number
          quantite?: string | null
          race?: string | null
          region: string
          sexe?: Database["public"]["Enums"]["sexe_type"] | null
          status?: Database["public"]["Enums"]["annonce_status"]
          titre: string
          top?: boolean
          top_until?: string | null
          updated_at?: string
          urgent?: boolean
          vendeur_id: string
          ville: string
        }
        Update: {
          age?: Database["public"]["Enums"]["age_type"] | null
          categorie?: string
          client_local_id?: string | null
          cooperative_id?: string | null
          created_at?: string
          description?: string | null
          description_vocale_url?: string | null
          expire_at?: string
          id?: string
          negociable?: boolean
          photos?: string[]
          prix?: number
          quantite?: string | null
          race?: string | null
          region?: string
          sexe?: Database["public"]["Enums"]["sexe_type"] | null
          status?: Database["public"]["Enums"]["annonce_status"]
          titre?: string
          top?: boolean
          top_until?: string | null
          updated_at?: string
          urgent?: boolean
          vendeur_id?: string
          ville?: string
        }
        Relationships: []
      }
      commande_items: {
        Row: {
          annonce_id: string | null
          commande_id: string
          id: string
          lot_id: string | null
          prix_unitaire_fcfa: number
          quantite: number
        }
        Insert: {
          annonce_id?: string | null
          commande_id: string
          id?: string
          lot_id?: string | null
          prix_unitaire_fcfa: number
          quantite: number
        }
        Update: {
          annonce_id?: string | null
          commande_id?: string
          id?: string
          lot_id?: string | null
          prix_unitaire_fcfa?: number
          quantite?: number
        }
        Relationships: []
      }
      commandes: {
        Row: {
          annonce_id: string | null
          buyer_id: string
          cooperative_id: string | null
          created_at: string
          id: string
          montant_total_fcfa: number
          platform_commission_fcfa: number
          statut: string
          updated_at: string
        }
        Insert: {
          annonce_id?: string | null
          buyer_id: string
          cooperative_id?: string | null
          created_at?: string
          id?: string
          montant_total_fcfa: number
          platform_commission_fcfa?: number
          statut?: string
          updated_at?: string
        }
        Update: {
          annonce_id?: string | null
          buyer_id?: string
          cooperative_id?: string | null
          created_at?: string
          id?: string
          montant_total_fcfa?: number
          platform_commission_fcfa?: number
          statut?: string
          updated_at?: string
        }
        Relationships: []
      }
      cooperative_members: {
        Row: {
          cooperative_id: string
          created_at: string
          date_adhesion: string
          id: string
          member_id: string
          statut: string
        }
        Insert: {
          cooperative_id: string
          created_at?: string
          date_adhesion?: string
          id?: string
          member_id: string
          statut?: string
        }
        Update: {
          cooperative_id?: string
          created_at?: string
          date_adhesion?: string
          id?: string
          member_id?: string
          statut?: string
        }
        Relationships: []
      }
      cooperatives: {
        Row: {
          created_at: string
          id: string
          nom: string
          region: string | null
          responsable_id: string
          statut_verification: string
          updated_at: string
          ville: string | null
          zone_geographique: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          nom: string
          region?: string | null
          responsable_id: string
          statut_verification?: string
          updated_at?: string
          ville?: string | null
          zone_geographique?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          nom?: string
          region?: string | null
          responsable_id?: string
          statut_verification?: string
          updated_at?: string
          ville?: string | null
          zone_geographique?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          annonce_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          annonce_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          annonce_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_annonce_id_fkey"
            columns: ["annonce_id"]
            isOneToOne: false
            referencedRelation: "annonces"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_reports: {
        Row: {
          annonce_id: string
          created_at: string
          id: string
          motif: string
          reporter_id: string
          status: string
        }
        Insert: {
          annonce_id: string
          created_at?: string
          id?: string
          motif: string
          reporter_id: string
          status?: string
        }
        Update: {
          annonce_id?: string
          created_at?: string
          id?: string
          motif?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_reports_annonce_id_fkey"
            columns: ["annonce_id"]
            isOneToOne: false
            referencedRelation: "annonces"
            referencedColumns: ["id"]
          },
        ]
      }
      lots: {
        Row: {
          cooperative_id: string
          created_at: string
          id: string
          nom: string
          produit: string
          quantite_totale_tonnes: number
          statut: string
          updated_at: string
        }
        Insert: {
          cooperative_id: string
          created_at?: string
          id?: string
          nom: string
          produit: string
          quantite_totale_tonnes?: number
          statut?: string
          updated_at?: string
        }
        Update: {
          cooperative_id?: string
          created_at?: string
          id?: string
          nom?: string
          produit?: string
          quantite_totale_tonnes?: number
          statut?: string
          updated_at?: string
        }
        Relationships: []
      }
      lot_contributors: {
        Row: {
          created_at: string
          id: string
          lot_id: string
          producteur_id: string
          volume_tonnes: number
        }
        Insert: {
          created_at?: string
          id?: string
          lot_id: string
          producteur_id: string
          volume_tonnes: number
        }
        Update: {
          created_at?: string
          id?: string
          lot_id?: string
          producteur_id?: string
          volume_tonnes?: number
        }
        Relationships: []
      }
      messages: {
        Row: {
          annonce_id: string | null
          audio_url: string | null
          contenu: string
          created_at: string
          id: string
          lu: boolean
          lu_at: string | null
          offer_amount: number | null
          recipient_id: string
          sender_id: string
          type: Database["public"]["Enums"]["message_type"]
        }
        Insert: {
          annonce_id?: string | null
          audio_url?: string | null
          contenu: string
          created_at?: string
          id?: string
          lu?: boolean
          lu_at?: string | null
          offer_amount?: number | null
          recipient_id: string
          sender_id: string
          type?: Database["public"]["Enums"]["message_type"]
        }
        Update: {
          annonce_id?: string | null
          audio_url?: string | null
          contenu?: string
          created_at?: string
          id?: string
          lu?: boolean
          lu_at?: string | null
          offer_amount?: number | null
          recipient_id?: string
          sender_id?: string
          type?: Database["public"]["Enums"]["message_type"]
        }
        Relationships: [
          {
            foreignKeyName: "messages_annonce_id_fkey"
            columns: ["annonce_id"]
            isOneToOne: false
            referencedRelation: "annonces"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          annonce_id: string | null
          corps: string | null
          created_at: string
          id: string
          lien: string | null
          lu: boolean
          sender_id: string | null
          titre: string
          type: string
          user_id: string
        }
        Insert: {
          annonce_id?: string | null
          corps?: string | null
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          sender_id?: string | null
          titre: string
          type?: string
          user_id: string
        }
        Update: {
          annonce_id?: string | null
          corps?: string | null
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          sender_id?: string | null
          titre?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          activite: string | null
          age: number | null
          cover_url: string | null
          created_at: string
          id: string
          is_pro: boolean
          nom: string
          notif_annonces: boolean
          notif_messages: boolean
          notif_offers: boolean
          photo_url: string | null
          prenom: string | null
          region: string | null
          statut: string
          statut_at: string | null
          statut_motif: string | null
          telephone: string | null
          updated_at: string
          verified: boolean
          verified_at: string | null
          verified_phone: string | null
          kyc_doc_path: string | null
          ville: string | null
          ville_exacte: string | null
          whatsapp: string | null
        }
        Insert: {
          activite?: string | null
          age?: number | null
          cover_url?: string | null
          created_at?: string
          id: string
          is_pro?: boolean
          nom?: string
          notif_annonces?: boolean
          notif_messages?: boolean
          notif_offers?: boolean
          photo_url?: string | null
          prenom?: string | null
          region?: string | null
          statut?: string
          statut_at?: string | null
          statut_motif?: string | null
          telephone?: string | null
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_phone?: string | null
          kyc_doc_path?: string | null
          ville?: string | null
          ville_exacte?: string | null
          whatsapp?: string | null
        }
        Update: {
          activite?: string | null
          age?: number | null
          cover_url?: string | null
          created_at?: string
          id?: string
          is_pro?: boolean
          nom?: string
          notif_annonces?: boolean
          notif_messages?: boolean
          notif_offers?: boolean
          photo_url?: string | null
          prenom?: string | null
          region?: string | null
          statut?: string
          statut_at?: string | null
          statut_motif?: string | null
          telephone?: string | null
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_phone?: string | null
          kyc_doc_path?: string | null
          ville?: string | null
          ville_exacte?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      reels: {
        Row: {
          created_at: string
          description: string | null
          id: string
          region: string | null
          storage_path: string
          thumbnail_path: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          region?: string | null
          storage_path: string
          thumbnail_path?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          region?: string | null
          storage_path?: string
          thumbnail_path?: string | null
          user_id?: string
        }
        Relationships: []
      }
      stocks: {
        Row: {
          cooperative_id: string
          created_at: string
          id: string
          lot_id: string | null
          point_collecte: string | null
          produit: string
          quantite: number
          unite: string
          updated_at: string
        }
        Insert: {
          cooperative_id: string
          created_at?: string
          id?: string
          lot_id?: string | null
          point_collecte?: string | null
          produit: string
          quantite?: number
          unite?: string
          updated_at?: string
        }
        Update: {
          cooperative_id?: string
          created_at?: string
          id?: string
          lot_id?: string | null
          point_collecte?: string | null
          produit?: string
          quantite?: number
          unite?: string
          updated_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount_xof: number
          annonce_id: string | null
          created_at: string
          id: string
          offer_type: string | null
          order_id: string | null
          provider: string
          provider_ref: string
          status: string
          user_id: string
        }
        Insert: {
          amount_xof: number
          annonce_id?: string | null
          created_at?: string
          id?: string
          offer_type?: string | null
          order_id?: string | null
          provider: string
          provider_ref: string
          status?: string
          user_id: string
        }
        Update: {
          amount_xof?: number
          annonce_id?: string | null
          created_at?: string
          id?: string
          offer_type?: string | null
          order_id?: string | null
          provider?: string
          provider_ref?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          created_at: string
          id: string
          motif: string
          reported_id: string
          reporter_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          motif: string
          reported_id: string
          reporter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          motif?: string
          reported_id?: string
          reporter_id?: string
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
      market_prices: {
        Row: {
          created_at: string
          date: string
          evolution: number | null
          id: string
          prix: number
          produit: string
          region: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          date?: string
          evolution?: number | null
          id?: string
          prix: number
          produit: string
          region: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          evolution?: number | null
          id?: string
          prix?: number
          produit?: string
          region?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      profiles_public: {
        Row: {
          id: string | null
          nom: string | null
          photo_url: string | null
          region: string | null
          ville: string | null
        }
        Insert: {
          id?: string | null
          nom?: string | null
          photo_url?: string | null
          region?: string | null
          ville?: string | null
        }
        Update: {
          id?: string | null
          nom?: string | null
          photo_url?: string | null
          region?: string | null
          ville?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_set_user_role: {
        Args: { _user_id: string; _role: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      my_admin_role: {
        Args: never
        Returns: Database["public"]["Enums"]["app_role"]
      }
      my_plan_status: {
        Args: never
        Returns: Record<string, unknown>
      }
      set_my_pro: {
        Args: { p_enabled: boolean }
        Returns: undefined
      }
      apply_boost_urgent: {
        Args: { p_annonce_id: string }
        Returns: undefined
      }
      apply_boost_top: {
        Args: { p_annonce_id: string; p_days: number }
        Returns: undefined
      }
      expire_top_annonces: { Args: never; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      add_cooperative_member: {
        Args: { p_cooperative_id: string; p_member_id: string }
        Returns: undefined
      }
      create_commande: {
        Args: { p_cooperative_id: string; p_annonce_id: string; p_montant_total_fcfa: number; p_items: Json }
        Returns: {
          annonce_id: string | null
          buyer_id: string
          cooperative_id: string | null
          created_at: string
          id: string
          montant_total_fcfa: number
          platform_commission_fcfa: number
          statut: string
          updated_at: string
        }
      }
      create_cooperative: {
        Args: { p_nom: string; p_region?: string; p_ville?: string; p_zone_geographique?: string }
        Returns: {
          created_at: string
          id: string
          nom: string
          region: string | null
          responsable_id: string
          statut_verification: string
          updated_at: string
          ville: string | null
          zone_geographique: string | null
        }
      }
      create_lot: {
        Args: { p_cooperative_id: string; p_nom: string; p_produit: string; p_contributions: Json }
        Returns: {
          cooperative_id: string
          created_at: string
          id: string
          nom: string
          produit: string
          quantite_totale_tonnes: number
          statut: string
          updated_at: string
        }
      }
      is_cooperative_member: {
        Args: { _user_id: string; _cooperative_id: string }
        Returns: boolean
      }
      is_cooperative_responsable: {
        Args: { _user_id: string; _cooperative_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      my_cooperative: { Args: never; Returns: undefined }
      prune_expired_annonces: { Args: never; Returns: undefined }
      remove_cooperative_member: {
        Args: { p_cooperative_id: string; p_member_id: string }
        Returns: undefined
      }
      set_my_profile_media: {
        Args: { p_kind: string; p_path: string }
        Returns: undefined
      }
    }
    Enums: {
      age_type: "jeune" | "adulte"
      annonce_status: "active" | "vendu" | "masque" | "reserve"
      app_role: "admin" | "moderator" | "user" | "cooperative"
      message_type: "text" | "audio" | "offer" | "availability" | "system"
      sexe_type: "male" | "femelle" | "couple"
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
      age_type: ["jeune", "adulte"],
      annonce_status: ["active", "vendu", "masque", "reserve"],
      app_role: ["admin", "moderator", "user", "cooperative"],
      message_type: ["text", "audio", "offer", "availability", "system"],
      sexe_type: ["male", "femelle", "couple"],
    },
  },
} as const
