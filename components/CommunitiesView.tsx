import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Compass, ImagePlus, Plus, Send, Users, X } from 'lucide-react';
import {
  checkCommunityMembership,
  createCommunity,
  createPost,
  toggleCommunityMembership,
} from '../services/peoplehubService';
import type { Community, PostItem, PublicProfile } from '../types/peoplehub';
import { VALIDATION_LIMITS } from '../types/peoplehub';
import { BRAND_ASSETS, compressImageFile, formatRelativeTime } from '../utils/media';
import { Avatar, MediaFrame } from './Avatar';

interface CommunitiesViewProps {
  currentUser: PublicProfile;
  communities: Community[];
  posts: PostItem[];
  searchQuery: string;
  onRefreshCommunities: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
}

export function CommunitiesView({
  currentUser,
  communities,
  posts,
  searchQuery,
  onRefreshCommunities,
  onOpenProfile,
}: CommunitiesViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'group' | 'page'>('all');
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const [membershipMap, setMembershipMap] = useState<Record<string, boolean>>({});
  const [showCreate, setShowCreate] = useState(false);

  const [kind, setKind] = useState<'group' | 'page'>('group');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Design & Tech');
  const [coverUrl, setCoverUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [communityPostText, setCommunityPostText] = useState('');
  const [postingInCommunity, setPostingInCommunity] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all(
      communities.map(async (c) => [c.id, await checkCommunityMembership(c.id, currentUser.uid)] as const),
    ).then((entries) => {
      if (!active) return;
      setMembershipMap(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [communities, currentUser.uid]);

  const selectedCommunity = communities.find((c) => c.id === selectedCommunityId) || null;

  async function handleCoverPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 960, 120000);
      setCoverUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await createCommunity(currentUser, {
        kind,
        name,
        description,
        category,
        coverUrl: coverUrl || BRAND_ASSETS.groupDesign,
      });
      setName('');
      setDescription('');
      setCoverUrl('');
      setShowCreate(false);
      await onRefreshCommunities();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create community.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleMembership(c: Community) {
    const joined = await toggleCommunityMembership(c, currentUser);
    setMembershipMap((prev) => ({ ...prev, [c.id]: joined }));
    await onRefreshCommunities();
  }

  async function handlePublishCommunityPost(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCommunity || !communityPostText.trim()) return;
    setPostingInCommunity(true);
    try {
      await createPost(currentUser, {
        content: communityPostText,
        groupId: selectedCommunity.id,
        groupName: selectedCommunity.name,
      });
      setCommunityPostText('');
    } finally {
      setPostingInCommunity(false);
    }
  }

  if (selectedCommunity) {
    const isMember = Boolean(membershipMap[selectedCommunity.id]);
    const communityPosts = posts.filter((p) => p.groupId === selectedCommunity.id);

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedCommunityId(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-purple-950 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Groups &amp; Pages
        </button>

        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <MediaFrame
            src={selectedCommunity.coverUrl}
            alt={selectedCommunity.name}
            aspectClass="h-44 sm:h-56"
          />
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-teal-700 font-medium">
                {selectedCommunity.kind === 'group' ? 'Group' : 'Public Page'} ·{' '}
                {selectedCommunity.category} ·{' '}
                <span className="tabular-nums">{selectedCommunity.membersCount}</span>{' '}
                {selectedCommunity.kind === 'group' ? 'members' : 'followers'}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
                {selectedCommunity.name}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
                {selectedCommunity.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggleMembership(selectedCommunity)}
              className={`min-h-[42px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer ${
                isMember
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  : 'bg-purple-900 hover:bg-purple-800 text-white'
              }`}
            >
              {isMember && <Check className="w-4 h-4 text-teal-700" />}
              {isMember
                ? selectedCommunity.kind === 'group'
                  ? 'Joined'
                  : 'Following'
                : selectedCommunity.kind === 'group'
                  ? 'Join Group'
                  : 'Follow Page'}
            </button>
          </div>
        </section>

        <form
          onSubmit={handlePublishCommunityPost}
          className="bg-white border border-slate-200 rounded-2xl p-4 flex gap-3 items-center"
        >
          <Avatar name={currentUser.displayName} src={currentUser.avatarUrl} size="sm" />
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.postContentMax}
            value={communityPostText}
            onChange={(e) => setCommunityPostText(e.target.value)}
            placeholder={`Share an update with ${selectedCommunity.name}...`}
            className="flex-1 h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
          />
          <button
            type="submit"
            disabled={postingInCommunity || !communityPostText.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Post
          </button>
        </form>

        <div className="space-y-4">
          {communityPosts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500 text-center">
              No posts inside {selectedCommunity.name} yet.
            </div>
          ) : (
            communityPosts.map((post) => (
              <article
                key={post.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(post.authorId)}
                    className="flex items-center gap-2.5 cursor-pointer"
                  >
                    <Avatar name={post.authorName} src={post.authorAvatar} size="sm" />
                    <span className="text-sm font-semibold text-slate-900">{post.authorName}</span>
                  </button>
                  <span className="text-xs text-slate-400">
                    {formatRelativeTime(post.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-wrap">{post.content}</p>
              </article>
            ))
          )}
        </div>
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const filtered = communities.filter((c) => {
    const kindOk = filterKind === 'all' || c.kind === filterKind;
    const queryOk =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q);
    return kindOk && queryOk;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Groups &amp; Public Pages</h1>
          <p className="text-sm text-slate-500">
            Join interest-based groups or follow creator and organization pages.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[42px] px-4 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Group or Page
        </button>
      </div>

      <div className="flex gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'group', label: 'Groups' },
            { id: 'page', label: 'Public Pages' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterKind(tab.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              filterKind === tab.id
                ? 'bg-purple-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-900 flex items-center justify-center mx-auto mb-3">
            <Compass className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            No groups or pages yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Launch a community group or a public page for your brand or project.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => {
            const isMember = Boolean(membershipMap[c.id]);
            return (
              <article
                key={c.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCommunityId(c.id)}
                  className="block text-left cursor-pointer"
                >
                  <MediaFrame src={c.coverUrl} alt={c.name} aspectClass="aspect-video" />
                </button>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {c.kind === 'group' ? 'Group' : 'Public Page'} · {c.category}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedCommunityId(c.id)}
                      className="mt-1 font-display text-base font-bold text-slate-900 hover:text-purple-900 text-left cursor-pointer"
                    >
                      {c.name}
                    </button>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{c.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500 inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {c.membersCount} {c.kind === 'group' ? 'members' : 'followers'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleMembership(c)}
                      className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        isMember
                          ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                          : 'bg-purple-900 text-white hover:bg-purple-800'
                      }`}
                    >
                      {isMember ? (c.kind === 'group' ? 'Joined' : 'Following') : c.kind === 'group' ? 'Join' : 'Follow'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Create Group or Public Page
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setKind('group')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                    kind === 'group' ? 'bg-white text-purple-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Community Group
                </button>
                <button
                  type="button"
                  onClick={() => setKind('page')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                    kind === 'page' ? 'bg-white text-purple-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Public Page
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={VALIDATION_LIMITS.communityNameMax}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Design Systems Guild"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cover Photo</label>
                  <label className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-teal-700" />
                    <span className="truncate">{coverUrl ? 'Cover attached' : 'Upload cover'}</span>
                    <input type="file" accept="image/*" onChange={handleCoverPick} className="hidden" />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  maxLength={VALIDATION_LIMITS.communityDescMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the purpose and topics of this community..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-5 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
