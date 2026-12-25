export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TransactionType = 'sale';
export type PropertyType = 'apartment' | 'villa' | 'penthouse' | 'studio';
export type MessageRole = 'user' | 'assistant';
export type BookingStatus = 'confirmed' | 'completed' | 'cancelled';

export interface ListingRow {
  id: string;
  title: string;
  area: string;
  locality: string;
  transaction_type: TransactionType;
  property_type: PropertyType;
  bhk: number;
  price_paise: number;
  carpet_sqft: number;
  amenities: string[];
  distance_to_station_m: number | null;
  description: string;
  available: boolean;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DemoSessionRow {
  id: string;
  token_hash: string;
  created_at: string;
  expires_at: string;
  last_seen_at: string;
}

export interface ConversationRow {
  id: string;
  session_id: string;
  preferences: Json;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  session_id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  metadata: Json | null;
  created_at: string;
}

export interface VisitSlotRow {
  id: string;
  listing_id: string;
  starts_at: string;
  ends_at: string;
  active: boolean;
  created_at: string;
}

export interface VisitBookingRow {
  id: string;
  session_id: string;
  listing_id: string;
  slot_id: string;
  conversation_id: string | null;
  buyer_label: string;
  preference_snapshot: Json;
  reference: string;
  status: BookingStatus;
  idempotency_key: string;
  created_at: string;
  updated_at: string;
}

export interface BookingEventRow {
  id: string;
  session_id: string;
  booking_id: string;
  previous_status: BookingStatus | null;
  next_status: BookingStatus;
  occurred_at: string;
}

export interface CreateVisitBookingResult extends VisitBookingRow {
  idempotent_replay: boolean;
}
