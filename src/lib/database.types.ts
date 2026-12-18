export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          role: 'admin' | 'viewer';
          approval_status: 'pending' | 'approved';
          created_at: string;
          updated_at: string;
          invited_by: string | null;
          invitation_token: string | null;
          invitation_expires: string | null;
          deleted_at: string | null;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          role?: 'admin' | 'viewer';
          approval_status?: 'pending' | 'approved';
          created_at?: string;
          updated_at?: string;
          invited_by?: string | null;
          invitation_token?: string | null;
          invitation_expires?: string | null;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          role?: 'admin' | 'viewer';
          approval_status?: 'pending' | 'approved';
          created_at?: string;
          updated_at?: string;
          invited_by?: string | null;
          invitation_token?: string | null;
          invitation_expires?: string | null;
          deleted_at?: string | null;
        };
      };
      recipients: {
        Row: {
          id: string;
          name: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      transactions: {
        Row: {
          id: string;
          type: 'incoming' | 'outgoing';
          amount_cents: number;
          date: string;
          sender_name: string | null;
          recipient_id: string | null;
          notes: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          type: 'incoming' | 'outgoing';
          amount_cents: number;
          date: string;
          sender_name?: string | null;
          recipient_id?: string | null;
          notes?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          type?: 'incoming' | 'outgoing';
          amount_cents?: number;
          date?: string;
          sender_name?: string | null;
          recipient_id?: string | null;
          notes?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      settings: {
        Row: {
          id: number;
          currency_code: string;
          currency_symbol: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          currency_code: string;
          currency_symbol: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          currency_code?: string;
          currency_symbol?: string;
          updated_at?: string;
        };
      };
    };
  };
}