import { useState } from 'react';
import { Check, MessageSquare, UserMinus, UserPlus, X } from 'lucide-react';
import {
  removeFriendship,
  respondToFriendRequest,
  sendFriendRequest,
} from '../services/peoplehubService';
import type { Friendship, PublicProfile } from '../types/peoplehub';
import { Avatar } from './Avatar';

interface FriendsViewProps {
  currentUser: PublicProfile;
  allUsers: PublicProfile[];
  friendships: Friendship[];
  searchQuery: string;
  onOpenProfile: (uid: string) => void;
  onStartMessage: (peer: PublicProfile) => void;
}

export function FriendsView({
  currentUser,
  allUsers,
  friendships,
  searchQuery,
  onOpenProfile,
  onStartMessage,
}: FriendsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const userById = new Map(allUsers.map((u) => [u.uid, u]));
  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.recipientId === currentUser.uid,
  );
  const outgoingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.requesterId === currentUser.uid,
  );
  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');

  const connectedUids = new Set(
    friendships
      .filter((f) => f.status === 'pending' || f.status === 'accepted')
      .flatMap((f) => f.participants),
  );

  const q = searchQuery.trim().toLowerCase();
  const discoverable = allUsers.filter((u) => {
    if (u.uid === currentUser.uid || connectedUids.has(u.uid)) return false;
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q) ||
      u.location.toLowerCase().includes(q)
    );
  });

  async function handleAccept(f: Friendship) {
    setBusyId(f.id);
    try {
      await respondToFriendRequest(f, currentUser, 'accepted');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecline(f: Friendship) {
    setBusyId(f.id);
    try {
      await removeFriendship(f.id);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSendRequest(target: PublicProfile) {
    setBusyId(target.uid);
    try {
      await sendFriendRequest(currentUser, target);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Incoming Friend Requests */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Friend Requests ({incomingRequests.length})
          </h2>
        </div>

        {incomingRequests.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No pending incoming friend requests.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {incomingRequests.map((req) => {
              const peer = userById.get(req.requesterId);
              if (!peer) return null;
              return (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(peer.uid)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar name={peer.displayName} src={peer.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {peer.displayName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">@{peer.handle}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAccept(req)}
                      className="min-h-[38px] px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleDecline(req)}
                      aria-label="Decline request"
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Friends List */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Your Friends ({acceptedFriends.length})
        </h2>

        {acceptedFriends.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Connect with people below to start building your network.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {acceptedFriends.map((f) => {
              const peerUid = f.participants.find((id) => id !== currentUser.uid) || '';
              const peer = userById.get(peerUid);
              if (!peer) return null;
              return (
                <div
                  key={f.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(peer.uid)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar name={peer.displayName} src={peer.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {peer.displayName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        @{peer.handle}
                        {peer.location ? ` · ${peer.location}` : ''}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onStartMessage(peer)}
                      className="min-h-[38px] px-3 rounded-lg bg-purple-900 hover:bg-purple-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Message
                    </button>
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => handleDecline(f)}
                      title="Remove friend"
                      aria-label="Remove friend"
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Outgoing Pending */}
      {outgoingRequests.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Sent Requests ({outgoingRequests.length})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {outgoingRequests.map((req) => {
              const peer = userById.get(req.recipientId);
              if (!peer) return null;
              return (
                <div
                  key={req.id}
                  className="px-3 py-2 rounded-xl border border-slate-200 flex items-center gap-3"
                >
                  <Avatar name={peer.displayName} src={peer.avatarUrl} size="xs" />
                  <span className="text-sm font-medium text-slate-800">{peer.displayName}</span>
                  <button
                    type="button"
                    onClick={() => handleDecline(req)}
                    className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Discover People */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <h2 className="font-display text-base font-semibold text-slate-900">Discover People</h2>
        {discoverable.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No additional members to discover right now.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {discoverable.map((member) => (
              <div
                key={member.uid}
                className="p-4 rounded-xl border border-slate-200 flex flex-col justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(member.uid)}
                  className="flex items-center gap-3 text-left cursor-pointer"
                >
                  <Avatar name={member.displayName} src={member.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {member.displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">@{member.handle}</p>
                  </div>
                </button>
                {member.bio && (
                  <p className="text-xs text-slate-600 line-clamp-2">{member.bio}</p>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === member.uid}
                    onClick={() => handleSendRequest(member)}
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-purple-900 hover:bg-purple-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add Friend
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartMessage(member)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Message
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
