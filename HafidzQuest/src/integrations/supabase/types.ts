export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          role: 'superadmin' | 'guru';
          is_active: boolean;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          role: 'superadmin' | 'guru';
          is_active?: boolean;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          role?: 'superadmin' | 'guru';
          is_active?: boolean;
        };
      };
      classes: {
        Row: {
          id: string;
          name: string;
          teacher_id: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          teacher_id?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          teacher_id?: string | null;
        };
      };
      students: {
        Row: {
          id: string;
          nis: string;
          full_name: string;
          nickname: string;
          nama_panggilan: string | null;
          parent_name: string | null;
          nama_ortu: string | null;
          class_id: string | null;
          username: string;
          pin: string | null;
          pin_hash: string | null;
          pin_updated_at: string | null;
          is_active: boolean;
        };
        Insert: {
          id?: string;
          nis: string;
          full_name: string;
          nickname: string;
          nama_panggilan?: string | null;
          parent_name?: string | null;
          nama_ortu?: string | null;
          class_id?: string | null;
          username: string;
          pin?: string | null;
          pin_hash?: string | null;
          pin_updated_at?: string | null;
          is_active?: boolean;
        };
        Update: {
          id?: string;
          nis?: string;
          full_name?: string;
          nickname?: string;
          nama_panggilan?: string | null;
          parent_name?: string | null;
          nama_ortu?: string | null;
          class_id?: string | null;
          username?: string;
          pin?: string | null;
          pin_hash?: string | null;
          pin_updated_at?: string | null;
          is_active?: boolean;
        };
      };
      game_sessions: {
        Row: {
          id: string;
          student_id: string;
          client_session_id: string;
          mode: 'sambung_ayat' | 'sambung_surat' | 'tebak_surat';
          category: 'juz30' | 'juz_lain';
          juz: number;
          portion: string;
          question_count: number;
          correct_count: number;
          score: number;
          accuracy_percent: number;
          lantern_lit: boolean;
          wrong_items: Json;
          played_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          client_session_id: string;
          mode: 'sambung_ayat' | 'sambung_surat' | 'tebak_surat';
          category: 'juz30' | 'juz_lain';
          juz: number;
          portion: string;
          question_count: number;
          correct_count: number;
          score: number;
          accuracy_percent: number;
          lantern_lit?: boolean;
          wrong_items?: Json;
          played_at?: string;
        };
        Update: Partial<Database['public']['Tables']['game_sessions']['Insert']>;
      };
    };
    Functions: {
      login_santri_hafidzquest: {
        Args: {
          p_identifier: string;
          p_pin: string;
        };
        Returns: {
          status: 'OK' | 'NOT_FOUND' | 'AMBIGUOUS_NAME' | 'INVALID_PIN';
          student_id: string | null;
          nis: string | null;
          full_name: string | null;
          nickname: string | null;
          class_id: string | null;
          class_name: string | null;
          teacher_id: string | null;
          teacher_name: string | null;
          username: string | null;
        }[];
      };
      submit_student_session_result: {
        Args: {
          p_username: string;
          p_pin: string;
          p_payload: Json;
        };
        Returns: string;
      };
    };
  };
}
