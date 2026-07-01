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
          custom_status_in: string | null
          custom_status_out: string | null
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
          custom_status_in?: string | null
          custom_status_out?: string | null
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
          custom_status_in?: string | null
          custom_status_out?: string | null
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
          custom_check_in_time: string | null
          custom_check_out_time: string | null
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
          custom_check_in_time?: string | null
          custom_check_out_time?: string | null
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
          custom_check_in_time?: string | null
          custom_check_out_time?: string | null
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
          is_flexible: boolean
          custom_check_in_time: string | null
          custom_check_out_time: string | null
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
          is_flexible?: boolean
          custom_check_in_time?: string | null
          custom_check_out_time?: string | null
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
          is_flexible?: boolean
          custom_check_in_time?: string | null
          custom_check_out_time?: string | null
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
      departments: {
        Row: {
          id: string
          name: string
          created_at: string | null
        }
        Insert: {
          id?: string
          name: string
          created_at?: string | null
        }
        Update: {
          id?: string
          name?: string
          created_at?: string | null
        }
        Relationships: []
      }
      teachers: {
        Row: {
          id: string
          user_id: string
          department_id: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          department_id?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          department_id?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teachers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teachers_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          }
        ]
      }
      students: {
        Row: {
          id: string
          user_id: string
          department_id: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          department_id?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          department_id?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          }
        ]
      }
      teacher_students: {
        Row: {
          id: string
          teacher_id: string
          student_id: string
          created_at: string | null
        }
        Insert: {
          id?: string
          teacher_id: string
          student_id: string
          created_at?: string | null
        }
        Update: {
          id?: string
          teacher_id?: string
          student_id?: string
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_students_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          }
        ]
      }
      pkl_assignments: {
        Row: {
          id: string
          student_id: string
          teacher_id: string
          company_name: string
          start_date: string
          end_date: string
          status: string
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          student_id: string
          teacher_id: string
          company_name: string
          start_date: string
          end_date: string
          status?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          student_id?: string
          teacher_id?: string
          company_name?: string
          start_date?: string
          end_date?: string
          status?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pkl_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pkl_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          }
        ]
      }
      journal_templates: {
        Row: {
          id: string
          teacher_id: string
          location_id: string | null
          title: string
          description: string | null
          version: number
          is_active: boolean
          created_at: string | null
        }
        Insert: {
          id?: string
          teacher_id: string
          location_id?: string | null
          title: string
          description?: string | null
          version?: number
          is_active?: boolean
          created_at?: string | null
        }
        Update: {
          id?: string
          teacher_id?: string
          location_id?: string | null
          title?: string
          description?: string | null
          version?: number
          is_active?: boolean
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_templates_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          }
        ]
      }
      journal_template_fields: {
        Row: {
          id: string
          template_id: string
          label: string
          field_type: string
          required: boolean
          position: number
          timeline_title: boolean
          options: string[] | null
        }
        Insert: {
          id?: string
          template_id: string
          label: string
          field_type: string
          required?: boolean
          position?: number
          timeline_title?: boolean
          options?: string[] | null
        }
        Update: {
          id?: string
          template_id?: string
          label?: string
          field_type?: string
          required?: boolean
          position?: number
          timeline_title?: boolean
          options?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_template_fields_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "journal_templates"
            referencedColumns: ["id"]
          }
        ]
      }
      journal_entries: {
        Row: {
          id: string
          student_id: string
          template_id: string
          entry_date: string
          status: string
          notes: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          student_id: string
          template_id: string
          entry_date: string
          status?: string
          notes?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          student_id?: string
          template_id?: string
          entry_date?: string
          status?: string
          notes?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "journal_templates"
            referencedColumns: ["id"]
          }
        ]
      }
      journal_answers: {
        Row: {
          id: string
          entry_id: string
          field_id: string
          value: string | null
        }
        Insert: {
          id?: string
          entry_id: string
          field_id: string
          value?: string | null
        }
        Update: {
          id?: string
          entry_id?: string
          field_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_answers_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_answers_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "journal_template_fields"
            referencedColumns: ["id"]
          }
        ]
      }
      calendar_events: {
        Row: {
          id: string
          title: string
          date: string
          type: string
          description: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          title: string
          date: string
          type: string
          description?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          title?: string
          date?: string
          type?: string
          description?: string | null
          created_at?: string | null
        }
        Relationships: []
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
