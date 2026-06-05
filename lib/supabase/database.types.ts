export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      attendance: {
        Row: {
          check_in_lat: number | null
          check_in_lng: number | null
          check_in_photo: string | null
          check_in_time: string | null
          check_out_lat: number | null
          check_out_lng: number | null
          check_out_photo: string | null
          check_out_time: string | null
          created_at: string | null
          date: string
          id: string
          reason: string | null
          status: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          check_in_lat?: number | null
          check_in_lng?: number | null
          check_in_photo?: string | null
          check_in_time?: string | null
          check_out_lat?: number | null
          check_out_lng?: number | null
          check_out_photo?: string | null
          check_out_time?: string | null
          created_at?: string | null
          date: string
          id?: string
          reason?: string | null
          status?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          check_in_lat?: number | null
          check_in_lng?: number | null
          check_in_photo?: string | null
          check_in_time?: string | null
          check_out_lat?: number | null
          check_out_lng?: number | null
          check_out_photo?: string | null
          check_out_time?: string | null
          created_at?: string | null
          date?: string
          id?: string
          reason?: string | null
          status?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      locations: {
        Row: {
          created_at: string | null
          id: string
          latitude: number
          longitude: number
          map_url: string | null
          name: string
          radius: number
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          latitude: number
          longitude: number
          map_url?: string | null
          name: string
          radius?: number
          type?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          latitude?: number
          longitude?: number
          map_url?: string | null
          name?: string
          radius?: number
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          created_at: string | null
          id: string
          key: string
          updated_at: string | null
          value: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          key: string
          updated_at?: string | null
          value?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          value?: string | null
        }
        Relationships: []
      }
      users: {
        Row: {
          class: string | null
          created_at: string | null
          email: string
          face_descriptor: number[] | number[][] | null
          full_name: string
          id: string
          location_id: string | null
          nis: string | null
          role: string
          supervisor_id: string | null
          updated_at: string | null
        }
        Insert: {
          class?: string | null
          created_at?: string | null
          email: string
          face_descriptor?: number[] | number[][] | null
          full_name: string
          id: string
          location_id?: string | null
          nis?: string | null
          role?: string
          supervisor_id?: string | null
          updated_at?: string | null
        }
        Update: {
          class?: string | null
          created_at?: string | null
          email?: string
          face_descriptor?: number[] | number[][] | null
          full_name?: string
          id?: string
          location_id?: string | null
          nis?: string | null
          role?: string
          supervisor_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
