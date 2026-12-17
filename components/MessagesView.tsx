import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import {
  ensureConversation,
  sendDirectMessage,
  subscribeConversationMessages,
} from '../services/peoplehubService';
import type { Conversation, DirectMessage, PublicProfile } from '../types/peoplehub';
import { VALIDATION_LIMITS } from '../types/peoplehub';
import { formatRelativeTime } from '../utils/media';
import { Avatar } from './Avatar';

interface MessagesViewProps {
  currentUser: PublicProfile;
  allUsers: PublicProfile[];
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
}

export function MessagesView({
  currentUser,
  allUsers,
  conversations,
  activeConversationId,
  onSelectConversation,
}: MessagesViewProps) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [startingPeer, setStartingPeer] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const userById = new Map(allUsers.map((u) => [u.uid, u]));
  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || conversations[0] || null;

  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }
    const unsubscribe = subscribeConversationMessages(activeConversation.id, (items) => {
      setMessages(items);
    });
    return unsubscribe;
  }, [activeConversation?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConversation || !draft.trim() || sending) return;
    setSending(true);
    try {
      const text = draft;
      setDraft('');
      await sendDirectMessage(activeConversation, currentUser, text);
    } finally {
      setSending(false);
    }
  }

  async function handleStartNewChat(peerUid: string) {
    const peer = userById.get(peerUid);
    if (!peer) return;
    setStartingPeer(true);
    try {
      const conv = await ensureConversation(currentUser, peer);
      onSelectConversation(conv.id);
    } finally {
      setStartingPeer(false);
    }
  }

  const otherMembers = allUsers.filter((u) => u.uid !== currentUser.uid);

  function getPeerInfo(conv: Conversation): { uid: string; name: string; avatar: string } {
    const peerUid = conv.participants.find((id) => id !== currentUser.uid) || '';
    const profile = userById.get(peerUid);
    const fallbackName =
      conv.participantA === peerUid ? conv.participantAName : conv.participantBName;
    return {
      uid: peerUid,
      name: profile?.displayName || fallbackName || 'Member',
      avatar: profile?.avatarUrl || '',
    };
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px]">
      {/* Conversations List */}
      <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
        <div className="p-4 border-b border-slate-200 space-y-2.5">
          <h2 className="font-display text-base font-semibold text-slate-900">Messages</h2>
          {otherMembers.length > 0 && (
            <select
              disabled={startingPeer}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  void handleStartNewChat(e.target.value);
                  e.target.value = '';
                }
              }}
              aria-label="Start conversation with member"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 focus:outline-none focus:border-teal-500"
            >
              <option value="">+ New message to member...</option>
              {otherMembers.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName} (@{m.handle})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {conversations.length === 0 ? (
            <p className="p-5 text-xs text-slate-500">
              No conversations yet. Choose a member above or click Message on someone&apos;s profile.
            </p>
          ) : (
            conversations.map((conv) => {
              const peer = getPeerInfo(conv);
              const isSelected = activeConversation?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`w-full p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-purple-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <Avatar name={peer.name} src={peer.avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">{peer.name}</p>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatRelativeTime(conv.updatedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {conv.lastMessage || 'Conversation started'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Message Thread */}
      <div className="md:col-span-8 flex flex-col bg-slate-50">
        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-900 flex items-center justify-center mb-3">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Private Messaging
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm">
              Select a conversation on the left or start a new direct chat with any PeopleHub member.
            </p>
          </div>
        ) : (
          <>
            {(() => {
              const peer = getPeerInfo(activeConversation);
              return (
                <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center gap-3">
                  <Avatar name={peer.name} src={peer.avatar} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{peer.name}</p>
                    <p className="text-xs text-slate-500">Direct conversation</p>
                  </div>
                </div>
              );
            })()}

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 max-h-[440px]">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-8">
                  Send the first message below.
                </p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === currentUser.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                          mine
                            ? 'bg-purple-900 text-white rounded-br-sm'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="mt-1 text-[11px] text-slate-400 px-1">
                        {formatRelativeTime(msg.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="bg-white border-t border-slate-200 p-3.5 flex items-center gap-2.5"
            >
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.messageTextMax}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a private message..."
                className="flex-1 h-11 px-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
