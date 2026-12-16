import { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Flag,
  MapPin,
  MessageSquare,
  Pencil,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  getUserProfile,
  sendFriendRequest,
  updateOwnProfile,
} from '../services/peoplehubService';
import type { Friendship, PostItem, PrivateAccountInfo, PublicProfile } from '../types/peoplehub';
import { VALIDATION_LIMITS } from '../types/peoplehub';
import { compressImageFile, formatRelativeTime } from '../utils/media';
import { Avatar, MediaFrame } from './Avatar';
import type { ReportTarget } from './ReportModal';

interface ProfileViewProps {
  currentUser: PublicProfile;
  privateInfo: PrivateAccountInfo | null;
  viewedUserId: string;
  allUsers: PublicProfile[];
  posts: PostItem[];
  friendships: Friendship[];
  onStartMessage: (peer: PublicProfile) => void;
  onProfileUpdated: (updated: PublicProfile) => void;
  onReportTarget: (target: ReportTarget) => void;
}

export function ProfileView({
  currentUser,
  privateInfo,
  viewedUserId,
  allUsers,
  posts,
  friendships,
  onStartMessage,
  onProfileUpdated,
  onReportTarget,
}: ProfileViewProps) {
  const isOwn = viewedUserId === currentUser.uid;
  const [viewedProfile, setViewedProfile] = useState<PublicProfile | null>(
    isOwn ? currentUser : allUsers.find((u) => u.uid === viewedUserId) || null,
  );
  const [editing, setEditing] = useState(false);

  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [handle, setHandle] = useState(currentUser.handle);
  const [bio, setBio] = useState(currentUser.bio);
  const [location, setLocation] = useState(currentUser.location);
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl);
  const [coverUrl, setCoverUrl] = useState(currentUser.coverUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);

  useEffect(() => {
    if (isOwn) {
      setViewedProfile(currentUser);
      setDisplayName(currentUser.displayName);
      setHandle(currentUser.handle);
      setBio(currentUser.bio);
      setLocation(currentUser.location);
      setAvatarUrl(currentUser.avatarUrl);
      setCoverUrl(currentUser.coverUrl);
      return;
    }
    const found = allUsers.find((u) => u.uid === viewedUserId);
    if (found) {
      setViewedProfile(found);
      return;
    }
    void getUserProfile(viewedUserId).then((res) => {
      if (res) setViewedProfile(res);
    });
  }, [viewedUserId, isOwn, currentUser, allUsers]);

  if (!viewedProfile) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        Loading profile...
      </div>
    );
  }

  const userPosts = posts.filter((p) => p.authorId === viewedProfile.uid);
  const friendship = friendships.find((f) => f.participants.includes(viewedProfile.uid));
  const acceptedFriendCount = friendships.filter((f) => f.status === 'accepted').length;

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, 360, 58000);
      setAvatarUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process avatar image.');
    }
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, 960, 58000);
      setCoverUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process cover image.');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await updateOwnProfile(currentUser.uid, {
        displayName,
        handle,
        bio,
        location,
        avatarUrl,
        coverUrl,
      });
      const refreshed = await getUserProfile(currentUser.uid);
      if (refreshed) onProfileUpdated(refreshed);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConnect() {
    if (!viewedProfile || requestBusy) return;
    setRequestBusy(true);
    try {
      await sendFriendRequest(currentUser, viewedProfile);
    } finally {
      setRequestBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="relative h-44 sm:h-56 bg-purple-950">
          <MediaFrame
            src={editing ? coverUrl : viewedProfile.coverUrl}
            alt={`${viewedProfile.displayName} cover`}
            aspectClass="h-full"
            fallbackLabel="PeopleHub Member Cover"
          />
          {editing && (
            <label className="absolute bottom-3 right-3 px-3.5 py-2 rounded-xl bg-slate-950/75 hover:bg-slate-950 text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer">
              <Camera className="w-4 h-4" />
              Change Cover
              <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
            </label>
          )}
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative z-10">
            <div className="flex items-end gap-4">
              <div className="relative">
                <Avatar
                  name={viewedProfile.displayName}
                  src={editing ? avatarUrl : viewedProfile.avatarUrl}
                  size="xl"
                  className="ring-4 ring-white"
                />
                {editing && (
                  <label className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center shadow cursor-pointer">
                    <Camera className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <div className="pb-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {viewedProfile.displayName}
                </h1>
                <p className="text-sm text-slate-500">
                  @{viewedProfile.handle}
                  {viewedProfile.role !== 'user' ? ` · Platform ${viewedProfile.role}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwn ? (
                <button
                  type="button"
                  onClick={() => setEditing((prev) => !prev)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 cursor-pointer"
                >
                  {editing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                  {editing ? 'Cancel Edit' : 'Edit Profile'}
                </button>
              ) : (
                <>
                  {friendship?.status === 'accepted' ? (
                    <span className="min-h-[40px] px-3.5 rounded-xl bg-teal-50 text-teal-800 text-sm font-medium inline-flex items-center gap-2">
                      <UserCheck className="w-4 h-4" />
                      Friends
                    </span>
                  ) : friendship?.status === 'pending' ? (
                    <span className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 text-slate-600 text-sm font-medium inline-flex items-center gap-2">
                      Request Pending
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnect}
                      disabled={requestBusy}
                      className="min-h-[40px] px-4 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Add Friend
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartMessage(viewedProfile)}
                    className="min-h-[40px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onReportTarget({
                        targetType: 'user',
                        targetId: viewedProfile.uid,
                        targetSummary: `${viewedProfile.displayName} (@${viewedProfile.handle})`,
                      })
                    }
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 text-sm cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                    Report
                  </button>
                </>
              )}
            </div>
          </div>

          {editing ? (
            <form onSubmit={handleSaveProfile} className="mt-6 pt-5 border-t border-slate-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.displayNameMax}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Handle</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.handleMax}
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.locationMax}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="London, UK"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bio</label>
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.bioMax}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell the PeopleHub community about yourself..."
                  className="w-full p-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] px-5 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-5 space-y-3">
              {viewedProfile.bio && (
                <p className="text-sm text-slate-700 leading-relaxed max-w-2xl">{viewedProfile.bio}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                {viewedProfile.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-teal-700" />
                    {viewedProfile.location}
                  </span>
                )}
                <span>
                  <strong className="text-slate-900 tabular-nums">{userPosts.length}</strong> Posts
                </span>
                {isOwn && (
                  <span>
                    <strong className="text-slate-900 tabular-nums">{acceptedFriendCount}</strong> Friends
                  </span>
                )}
                {isOwn && privateInfo?.email && <span>Private email: {privateInfo.email}</span>}
                {isOwn && privateInfo?.phone && <span>Private phone: {privateInfo.phone}</span>}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Member Posts */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Posts by {viewedProfile.displayName}
        </h2>
        {userPosts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">
            No posts published yet.
          </div>
        ) : (
          userPosts.map((post) => (
            <article
              key={post.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-900">{post.authorName}</span>
                <span>{formatRelativeTime(post.createdAt)}</span>
              </div>
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{post.content}</p>
              {post.imageUrl && (
                <MediaFrame
                  src={post.imageUrl}
                  alt="Post attachment"
                  aspectClass="max-h-72 rounded-xl overflow-hidden"
                />
              )}
              <div className="text-xs text-slate-500 pt-1 tabular-nums">
                {post.likesCount} Likes · {post.commentsCount} Comments
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
