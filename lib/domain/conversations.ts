import type { ConversationRow, MessageRow } from '@/lib/db/database.types';
import { getSupabaseServerClient } from '@/lib/db/server';
import { sanitizePreferences, type Preferences } from './preferences';

export interface CurrentConversationState {
  conversationId: string | null;
  preferences: Preferences;
  messages: MessageRow[];
}

export async function getCurrentConversation(
  sessionId: string
): Promise<CurrentConversationState> {
  const db = getSupabaseServerClient();

  const { data: conv, error: convErr } = await db
    .from('conversations')
    .select('*')
    .eq('session_id', sessionId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (convErr) {
    throw new Error(`Failed to fetch conversation: ${convErr.message}`);
  }

  if (!conv) {
    return {
      conversationId: null,
      preferences: {},
      messages: [],
    };
  }

  const typedConv = conv as ConversationRow;

  const { data: msgs, error: msgErr } = await db
    .from('messages')
    .select('*')
    .eq('session_id', sessionId)
    .eq('conversation_id', typedConv.id)
    .order('created_at', { ascending: true });

  if (msgErr) {
    throw new Error(`Failed to fetch messages: ${msgErr.message}`);
  }

  return {
    conversationId: typedConv.id,
    preferences: sanitizePreferences(typedConv.preferences),
    messages: (msgs ?? []) as MessageRow[],
  };
}

export async function upsertConversationPreferences(
  sessionId: string,
  preferences: Preferences
): Promise<{ conversationId: string; preferences: Preferences }> {
  const db = getSupabaseServerClient();

  const { data: existing, error: findErr } = await db
    .from('conversations')
    .select('id')
    .eq('session_id', sessionId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findErr) {
    throw new Error(`Failed to load conversation: ${findErr.message}`);
  }

  if (existing) {
    const { error: updErr } = await db
      .from('conversations')
      .update({ preferences })
      .eq('id', existing.id)
      .eq('session_id', sessionId);

    if (updErr) {
      throw new Error(`Failed to update preferences: ${updErr.message}`);
    }

    return { conversationId: existing.id, preferences };
  }

  const { data: created, error: insErr } = await db
    .from('conversations')
    .insert({ session_id: sessionId, preferences })
    .select('id')
    .single();

  if (insErr || !created) {
    throw new Error(`Failed to create conversation: ${insErr?.message}`);
  }

  return { conversationId: created.id, preferences };
}

export async function saveConversationTurn(params: {
  sessionId: string;
  conversationId: string | null;
  userContent: string;
  assistantContent: string;
  preferences: Preferences;
  metadata?: Record<string, unknown> | null;
}): Promise<string> {
  const db = getSupabaseServerClient();
  const { data, error } = await db.rpc('save_conversation_turn', {
    p_session_id: params.sessionId,
    p_conversation_id: params.conversationId,
    p_user_content: params.userContent,
    p_assistant_content: params.assistantContent,
    p_preferences: params.preferences,
    p_metadata: params.metadata ?? null,
  });

  if (error || !data) {
    throw new Error(`Failed to save conversation turn: ${error?.message}`);
  }

  return data as string;
}

export async function resetCurrentConversation(sessionId: string): Promise<void> {
  const db = getSupabaseServerClient();
  // Clear messages and reset preferences on the conversation row rather than deleting
  // the conversation row, because visit_bookings has a composite FK (conversation_id, session_id).
  const { error: msgErr } = await db
    .from('messages')
    .delete()
    .eq('session_id', sessionId);
  if (msgErr) {
    throw new Error(`Failed to clear messages: ${msgErr.message}`);
  }

  const { error: convErr } = await db
    .from('conversations')
    .update({ preferences: {} })
    .eq('session_id', sessionId);
  if (convErr) {
    throw new Error(`Failed to reset preferences: ${convErr.message}`);
  }
}
