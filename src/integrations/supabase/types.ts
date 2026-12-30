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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_generations: {
        Row: {
          action: string
          actor_id: string | null
          completed_at: string | null
          created_at: string
          error_message: string | null
          guide_id: string | null
          http_status: number | null
          id: string
          input: Json | null
          model: string
          provider: string
          status: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          actor_id?: string | null
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          guide_id?: string | null
          http_status?: number | null
          id?: string
          input?: Json | null
          model: string
          provider: string
          status: string
          topic?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          guide_id?: string | null
          http_status?: number | null
          id?: string
          input?: Json | null
          model?: string
          provider?: string
          status?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generations_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generations_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "guides"
            referencedColumns: ["id"]
          },
        ]
      }
      article_notes: {
        Row: {
          guide_id: string
          notes: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          guide_id: string
          notes?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          guide_id?: string
          notes?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_notes_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: true
            referencedRelation: "guides"
            referencedColumns: ["id"]
          },
        ]
      }
      article_revisions: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          fields: string[]
          guide_id: string
          id: string
          previous: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          fields?: string[]
          guide_id: string
          id?: string
          previous?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          fields?: string[]
          guide_id?: string
          id?: string
          previous?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "article_revisions_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "guides"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      cart_recovery_consents: {
        Row: {
          consented_at: string
          product_ids: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          product_ids?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          consented_at?: string
          product_ids?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_recovery_consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          is_handled: boolean
          message: string
          name: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_handled?: boolean
          message: string
          name: string
          topic: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_handled?: boolean
          message?: string
          name?: string
          topic?: string
        }
        Relationships: []
      }
      coupons: {
        Row: {
          amount_off_cents: number | null
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          max_redemptions: number | null
          percent_off: number | null
          redemption_count: number
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_off_cents?: number | null
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          percent_off?: number | null
          redemption_count?: number
          starts_at?: string | null
        }
        Update: {
          amount_off_cents?: number | null
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          percent_off?: number | null
          redemption_count?: number
          starts_at?: string | null
        }
        Relationships: []
      }
      cv_generations: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cv_generations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      download_entitlements: {
        Row: {
          created_at: string
          download_count: number
          expires_at: string | null
          id: string
          max_downloads: number
          order_item_id: string
          product_id: string
          revoked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          download_count?: number
          expires_at?: string | null
          id?: string
          max_downloads?: number
          order_item_id: string
          product_id: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          download_count?: number
          expires_at?: string | null
          id?: string
          max_downloads?: number
          order_item_id?: string
          product_id?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "download_entitlements_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: true
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_entitlements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_entitlements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      download_logs: {
        Row: {
          created_at: string
          entitlement_id: string
          file_id: string | null
          id: string
          outcome: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entitlement_id: string
          file_id?: string | null
          id?: string
          outcome: string
          user_id: string
        }
        Update: {
          created_at?: string
          entitlement_id?: string
          file_id?: string | null
          id?: string
          outcome?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "download_logs_entitlement_id_fkey"
            columns: ["entitlement_id"]
            isOneToOne: false
            referencedRelation: "download_entitlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_logs_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "product_files"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          order_id: string | null
          recipient: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          order_id?: string | null
          recipient: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          order_id?: string | null
          recipient?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      guides: {
        Row: {
          ai_generated: boolean
          ai_model: string | null
          ai_provider: string | null
          author_name: string
          body: string
          content_updated_at: string
          cover_caption: string
          cover_credit: string
          cover_image_alt: string
          cover_image_url: string
          cover_license: string
          cover_path: string | null
          cover_source_url: string
          created_at: string
          created_by: string | null
          excerpt: string
          faq: NonNullable<Json>
          id: string
          internal_links: NonNullable<Json>
          is_published: boolean
          key_facts: NonNullable<Json>
          meta_description: string
          meta_title: string
          noindex: boolean
          primary_keyword: string
          published_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          secondary_keywords: string[]
          section: string
          slug: string
          sources: NonNullable<Json>
          timeline: NonNullable<Json>
          title: string
          topic_id: string | null
          updated_at: string
          workflow_status: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_model?: string | null
          ai_provider?: string | null
          author_name?: string
          body?: string
          content_updated_at?: string
          cover_caption?: string
          cover_credit?: string
          cover_image_alt?: string
          cover_image_url?: string
          cover_license?: string
          cover_path?: string | null
          cover_source_url?: string
          created_at?: string
          created_by?: string | null
          excerpt?: string
          faq?: NonNullable<Json>
          id?: string
          internal_links?: NonNullable<Json>
          is_published?: boolean
          key_facts?: NonNullable<Json>
          meta_description?: string
          meta_title?: string
          noindex?: boolean
          primary_keyword?: string
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          secondary_keywords?: string[]
          section?: string
          slug: string
          sources?: NonNullable<Json>
          timeline?: NonNullable<Json>
          title: string
          topic_id?: string | null
          updated_at?: string
          workflow_status?: string
        }
        Update: {
          ai_generated?: boolean
          ai_model?: string | null
          ai_provider?: string | null
          author_name?: string
          body?: string
          content_updated_at?: string
          cover_caption?: string
          cover_credit?: string
          cover_image_alt?: string
          cover_image_url?: string
          cover_license?: string
          cover_path?: string | null
          cover_source_url?: string
          created_at?: string
          created_by?: string | null
          excerpt?: string
          faq?: NonNullable<Json>
          id?: string
          internal_links?: NonNullable<Json>
          is_published?: boolean
          key_facts?: NonNullable<Json>
          meta_description?: string
          meta_title?: string
          noindex?: boolean
          primary_keyword?: string
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          secondary_keywords?: string[]
          section?: string
          slug?: string
          sources?: NonNullable<Json>
          timeline?: NonNullable<Json>
          title?: string
          topic_id?: string | null
          updated_at?: string
          workflow_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "guides_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guides_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guides_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "news_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      news_topics: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      order_items: {
        Row: {
          format: string
          id: string
          order_id: string
          product_id: string
          seller_id: string | null
          title: string
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          format: string
          id?: string
          order_id: string
          product_id: string
          seller_id?: string | null
          title: string
          unit_price_cents: number
        }
        Update: {
          format?: string
          id?: string
          order_id?: string
          product_id?: string
          seller_id?: string | null
          title?: string
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          billing_country: string
          client_token: string
          coupon_id: string | null
          created_at: string
          currency: string
          discount_cents: number
          email: string
          id: string
          immediate_supply_consent_at: string
          is_test: boolean
          order_number: number
          paid_at: string | null
          provider: string | null
          provider_payment_id: string | null
          provider_session_id: string | null
          refunded_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal_cents: number
          terms_accepted_at: string
          total_cents: number
          user_id: string | null
          withdrawal_waiver_ack_at: string
        }
        ComputedFields: never
        Insert: {
          billing_country: string
          client_token: string
          coupon_id?: string | null
          created_at?: string
          currency?: string
          discount_cents?: number
          email: string
          id?: string
          immediate_supply_consent_at: string
          is_test?: boolean
          order_number?: never
          paid_at?: string | null
          provider?: string | null
          provider_payment_id?: string | null
          provider_session_id?: string | null
          refunded_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_cents: number
          terms_accepted_at: string
          total_cents: number
          user_id?: string | null
          withdrawal_waiver_ack_at: string
        }
        Update: {
          billing_country?: string
          client_token?: string
          coupon_id?: string | null
          created_at?: string
          currency?: string
          discount_cents?: number
          email?: string
          id?: string
          immediate_supply_consent_at?: string
          is_test?: boolean
          order_number?: never
          paid_at?: string | null
          provider?: string | null
          provider_payment_id?: string | null
          provider_session_id?: string | null
          refunded_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_cents?: number
          terms_accepted_at?: string
          total_cents?: number
          user_id?: string | null
          withdrawal_waiver_ack_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          amount_cents: number | null
          created_at: string
          event_type: string
          id: string
          order_id: string | null
          provider: string
          provider_event_id: string
          result: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at?: string
          event_type: string
          id?: string
          order_id?: string | null
          provider: string
          provider_event_id: string
          result?: string
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          event_type?: string
          id?: string
          order_id?: string | null
          provider?: string
          provider_event_id?: string
          result?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      product_files: {
        Row: {
          created_at: string
          file_name: string
          id: string
          is_active: boolean
          product_id: string
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          is_active?: boolean
          product_id: string
          size_bytes: number
          storage_path: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          is_active?: boolean
          product_id?: string
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_files_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string
          cover_path: string | null
          created_at: string
          currency: string
          description: string
          ebook: NonNullable<Json>
          format: string
          highlights: string[]
          id: string
          is_demo: boolean
          is_featured: boolean
          preview_path: string | null
          price_cents: number
          published_at: string | null
          review_note: string
          seller_id: string | null
          short_description: string
          slug: string
          status: Database["public"]["Enums"]["product_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          cover_path?: string | null
          created_at?: string
          currency?: string
          description: string
          ebook?: NonNullable<Json>
          format: string
          highlights?: string[]
          id?: string
          is_demo?: boolean
          is_featured?: boolean
          preview_path?: string | null
          price_cents: number
          published_at?: string | null
          review_note?: string
          seller_id?: string | null
          short_description: string
          slug: string
          status?: Database["public"]["Enums"]["product_status"]
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          cover_path?: string | null
          created_at?: string
          currency?: string
          description?: string
          ebook?: NonNullable<Json>
          format?: string
          highlights?: string[]
          id?: string
          is_demo?: boolean
          is_featured?: boolean
          preview_path?: string | null
          price_cents?: number
          published_at?: string | null
          review_note?: string
          seller_id?: string | null
          short_description?: string
          slug?: string
          status?: Database["public"]["Enums"]["product_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          country: string | null
          created_at: string
          display_name: string
          email: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id: string
          updated_at?: string
        }
        Update: {
          country?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      seller_applications: {
        Row: {
          admin_note: string
          country: string
          created_at: string
          description: string
          id: string
          legal_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          shop_name: string
          status: Database["public"]["Enums"]["application_status"]
          user_id: string
          vat_number: string
          website: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          country: string
          created_at?: string
          description: string
          id?: string
          legal_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shop_name: string
          status?: Database["public"]["Enums"]["application_status"]
          user_id: string
          vat_number?: string
          website?: string
        }
        Update: {
          admin_note?: string
          country?: string
          created_at?: string
          description?: string
          id?: string
          legal_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shop_name?: string
          status?: Database["public"]["Enums"]["application_status"]
          user_id?: string
          vat_number?: string
          website?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sellers: {
        Row: {
          bio: string
          country: string
          created_at: string
          display_name: string
          id: string
          payout_account_ref: string | null
          payouts_enabled: boolean
          status: Database["public"]["Enums"]["seller_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string
          country: string
          created_at?: string
          display_name: string
          id?: string
          payout_account_ref?: string | null
          payouts_enabled?: boolean
          status?: Database["public"]["Enums"]["seller_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string
          country?: string
          created_at?: string
          display_name?: string
          id?: string
          payout_account_ref?: string | null
          payouts_enabled?: boolean
          status?: Database["public"]["Enums"]["seller_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sellers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_audits: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          error: string | null
          id: string
          issues: number
          origin: string
          pages: number
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          error?: string | null
          id?: string
          issues: number
          origin?: string
          pages: number
          score: number
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          error?: string | null
          id?: string
          issues?: number
          origin?: string
          pages?: number
          score?: number
        }
        Relationships: []
      }
      seo_calendar: {
        Row: {
          audience: string
          created_at: string
          guide_id: string | null
          id: string
          intent: string
          objective: string
          outline: string
          planned_on: string | null
          primary_keyword: string
          priority: string
          secondary_keywords: string[]
          section: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          guide_id?: string | null
          id?: string
          intent?: string
          objective?: string
          outline?: string
          planned_on?: string | null
          primary_keyword?: string
          priority?: string
          secondary_keywords?: string[]
          section?: string
          status?: string
          title: string
        }
        Update: {
          audience?: string
          created_at?: string
          guide_id?: string | null
          id?: string
          intent?: string
          objective?: string
          outline?: string
          planned_on?: string | null
          primary_keyword?: string
          priority?: string
          secondary_keywords?: string[]
          section?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_calendar_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "guides"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_keyword_assignments: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          keyword_id: string
          page_id: string
          page_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          keyword_id: string
          page_id: string
          page_type: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          keyword_id?: string
          page_id?: string
          page_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_keyword_assignments_keyword_id_fkey"
            columns: ["keyword_id"]
            isOneToOne: false
            referencedRelation: "seo_keywords"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_keywords: {
        Row: {
          category: string
          created_at: string
          expression: string
          id: string
          intent: string
          norm: string | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          expression: string
          id?: string
          intent?: string
          norm?: never
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          expression?: string
          id?: string
          intent?: string
          norm?: never
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      seo_metadata: {
        Row: {
          description: string
          id: string
          image_url: string
          noindex: boolean
          page_id: string
          page_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          id?: string
          image_url?: string
          noindex?: boolean
          page_id: string
          page_type: string
          title?: string
          updated_at?: string
        }
        Update: {
          description?: string
          id?: string
          image_url?: string
          noindex?: boolean
          page_id?: string
          page_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      seo_redirects: {
        Row: {
          created_at: string
          from_path: string
          id: string
          note: string
          to_path: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_path: string
          id?: string
          note?: string
          to_path?: string | null
        }
        Update: {
          created_at?: string
          from_path?: string
          id?: string
          note?: string
          to_path?: string | null
        }
        Relationships: []
      }
      seo_search_metrics: {
        Row: {
          clicks: number
          ctr: number
          dimension: string
          id: string
          impressions: number
          label: string
          position: number
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          clicks: number
          ctr: number
          dimension: string
          id?: string
          impressions: number
          label: string
          position: number
          synced_at?: string
        }
        Update: {
          clicks?: number
          ctr?: number
          dimension?: string
          id?: string
          impressions?: number
          label?: string
          position?: number
          synced_at?: string
        }
        Relationships: []
      }
      seo_suggestions: {
        Row: {
          content_hash: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          page_id: string
          page_label: string
          page_path: string
          page_type: string
          payload: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          content_hash?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          page_id: string
          page_label?: string
          page_path?: string
          page_type: string
          payload: NonNullable<Json>
          status?: string
        }
        Update: {
          content_hash?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          page_id?: string
          page_label?: string
          page_path?: string
          page_type?: string
          payload?: NonNullable<Json>
          status?: string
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      apply_payment_event: {
        Args: {
          _amount_cents: number
          _currency: string
          _event_id: string
          _event_type: string
          _order_id: string
          _outcome: string
          _payment_ref: string
          _provider: string
        }
        Returns: string
      }
      assert_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
      can_edit_content: { Args: { _user_id: string }; Returns: boolean }
      can_edit_product_files: {
        Args: { _product_id: string }
        Returns: boolean
      }
      claim_cv_generation: { Args: { _user_id: string }; Returns: string }
      close_pending_order: { Args: { _order_id: string }; Returns: undefined }
      consume_download: {
        Args: { _entitlement_id: string; _file_id: string; _user_id: string }
        Returns: string
      }
      create_order: {
        Args: {
          _accept_terms: boolean
          _client_token: string
          _country: string
          _coupon_code: string
          _immediate_supply: boolean
          _product_ids: string[]
          _waiver_ack: boolean
        }
        Returns: Json
      }
      cv_ai_quota: { Args: { _user_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_seller_id: { Args: Record<PropertyKey, never>; Returns: string }
      quote_order: {
        Args: { _coupon_code?: string; _product_ids: string[] }
        Returns: Json
      }
      reset_downloads: { Args: { _entitlement_id: string }; Returns: undefined }
      review_product: {
        Args: { _approve: boolean; _note?: string; _product_id: string }
        Returns: undefined
      }
      review_seller_application: {
        Args: { _application_id: string; _approve: boolean; _note?: string }
        Returns: undefined
      }
      seller_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      set_admin_role: {
        Args: { _grant: boolean; _user_id: string }
        Returns: undefined
      }
      set_editor_role: {
        Args: { _grant: boolean; _user_id: string }
        Returns: undefined
      }
      set_payment_mode: { Args: { _mode: string }; Returns: undefined }
      set_seller_status: {
        Args: {
          _seller_id: string
          _status: Database["public"]["Enums"]["seller_status"]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "seller" | "customer" | "editor"
      application_status: "pending" | "approved" | "rejected"
      order_status: "pending" | "paid" | "failed" | "refunded"
      product_status: "draft" | "pending" | "approved" | "rejected" | "archived"
      seller_status: "active" | "suspended"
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
      app_role: ["admin", "seller", "customer", "editor"],
      application_status: ["pending", "approved", "rejected"],
      order_status: ["pending", "paid", "failed", "refunded"],
      product_status: ["draft", "pending", "approved", "rejected", "archived"],
      seller_status: ["active", "suspended"],
    },
  },
} as const
