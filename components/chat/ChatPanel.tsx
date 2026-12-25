'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowUp, ArrowUpRight, MessageSquarePlus, MessagesSquare, User } from 'lucide-react';
import type { MessageRow } from '@/lib/db/database.types';

interface ChatPanelProps {
  messages: MessageRow[];
  isSending: boolean;
  hasActiveFilters: boolean;
  aiUnavailableMessage: string | null;
  onSendMessage: (text: string) => Promise<void>;
  onNewConversation: () => Promise<void>;
}

const EXAMPLE_QUERIES = [
  'I need a 2 BHK in Thane under 1.2 crore with parking.',
  'Prefer near station, increase budget to 1.4 crore.',
  '3 BHK home in Navi Mumbai with gym and pool',
];

export function ChatPanel({
  messages,
  isSending,
  hasActiveFilters,
  aiUnavailableMessage,
  onSendMessage,
  onNewConversation,
}: ChatPanelProps) {
  const [input, setInput] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  return (
    <aside
      aria-label="AI Property Assistant"
      className="advisor"
    >
      <div className="advisor-head justify-between">
        <div className="flex items-center gap-2.5">
          <MessagesSquare size={23} />
          <h2>AI Property Advisor</h2>
        </div>
        {(messages.length > 0 || hasActiveFilters) && (
          <button
            type="button"
            disabled={isSending}
            onClick={onNewConversation}
            title="Start a new conversation and clear filters"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-forest-700" />
            <span>New</span>
          </button>
        )}
      </div>

      {aiUnavailableMessage && (
        <div
          role="status"
          className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{aiUnavailableMessage}</span>
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="advisor-intro">
            <h3>What are you looking for?</h3>
            <p>Share your preferred location, budget and must-haves. I’ll update your matches as we chat.</p>
            <div className="suggestions">
              <p className="eyebrow">Try an example</p>
              {EXAMPLE_QUERIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isSending}
                  onClick={() => onSendMessage(q)}
                  className="block w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-left text-xs text-stone-700 transition hover:border-forest-600/40 hover:bg-forest-50/40 disabled:opacity-50"
                >
                  {q}<ArrowUpRight size={16} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest-700">
                    <MessagesSquare className="h-4 w-4" />
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-forest-700 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-800'
                  }`}
                >
                  {msg.content}
                </div>
                {isUser && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-200 text-stone-700">
                    <User className="h-4 w-4" />
                  </span>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <MessagesSquare className="h-4 w-4 text-forest-700" />
            <span>Understanding preferences &amp; searching listings…</span>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-stone-200 p-3"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your ideal home…"
            aria-label="Describe your property requirements"
            disabled={isSending}
            className="flex-1 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-forest-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center rounded-lg bg-forest-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-forest-800 disabled:opacity-50"
          >
            <ArrowUp size={19} />
          </button>
        </div>
      </form>
    </aside>
  );
}
