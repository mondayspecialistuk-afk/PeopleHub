import { useEffect, useState } from 'react';
import {
  Flag,
  Heart,
  ImagePlus,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  addPostComment,
  checkUserLikedPost,
  createPost,
  deleteOwnPost,
  listPostComments,
  seedOwnerStarterShowcase,
  togglePostLike,
} from '../services/peoplehubService';
import type {
  Community,
  NavTab,
  PostComment,
  PostItem,
  PublicProfile,
} from '../types/peoplehub';
import { VALIDATION_LIMITS } from '../types/peoplehub';
import { compressImageFile, formatRelativeTime } from '../utils/media';
import { Avatar, MediaFrame } from './Avatar';
import type { ReportTarget } from './ReportModal';

interface FeedViewProps {
  currentUser: PublicProfile;
  isOwner: boolean;
  posts: PostItem[];
  communities: Community[];
  suggestedMembers: PublicProfile[];
  searchQuery: string;
  onOpenProfile: (uid: string) => void;
  onNavigateTab: (tab: NavTab) => void;
  onReportTarget: (target: ReportTarget) => void;
}

export function FeedView({
  currentUser,
  isOwner,
  posts,
  communities,
  suggestedMembers,
  searchQuery,
  onOpenProfile,
  onNavigateTab,
  onReportTarget,
}: FeedViewProps) {
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [posting, setPosting] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [seeding, setSeeding] = useState(false);

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setComposerError('');
    try {
      const compressed = await compressImageFile(file, 960, 130000);
      setImageUrl(compressed);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Unable to attach photo.');
    }
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setComposerError('');
    setPosting(true);
    try {
      const chosenGroup = communities.find((c) => c.id === selectedGroupId);
      await createPost(currentUser, {
        content,
        imageUrl,
        groupId: chosenGroup?.id || '',
        groupName: chosenGroup?.name || '',
      });
      setContent('');
      setImageUrl('');
      setSelectedGroupId('');
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setPosting(false);
    }
  }

  async function handleOwnerShowcase() {
    setSeeding(true);
    try {
      await seedOwnerStarterShowcase(currentUser);
    } finally {
      setSeeding(false);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPosts = normalizedQuery
    ? posts.filter(
        (p) =>
          p.content.toLowerCase().includes(normalizedQuery) ||
          p.authorName.toLowerCase().includes(normalizedQuery) ||
          p.groupName.toLowerCase().includes(normalizedQuery),
      )
    : posts;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Feed Column */}
      <div className="xl:col-span-8 space-y-5">
        {/* Post Composer */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <form onSubmit={handleCreatePost} className="space-y-3.5">
            <div className="flex gap-3">
              <Avatar name={currentUser.displayName} src={currentUser.avatarUrl} size="md" />
              <textarea
                rows={3}
                maxLength={VALIDATION_LIMITS.postContentMax}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`What's happening in your world, ${currentUser.displayName.split(' ')[0]}?`}
                className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-500 focus:outline-none p-3 text-sm text-slate-900 placeholder:text-slate-500"
              />
            </div>

            {imageUrl && (
              <div className="relative rounded-xl overflow-hidden border border-slate-200">
                <img
                  src={imageUrl}
                  alt="Selected post attachment"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-80 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  aria-label="Remove photo"
                  className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-slate-950/70 text-white flex items-center justify-center hover:bg-slate-950 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {composerError && <p className="text-xs text-rose-600">{composerError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors">
                  <ImagePlus className="w-4 h-4 text-teal-700" />
                  <span>Add Photo</span>
                  <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                </label>

                {communities.length > 0 && (
                  <select
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(e.target.value)}
                    aria-label="Post audience"
                    className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">Main News Feed</option>
                    {communities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.kind === 'group' ? 'Group' : 'Page'}: {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="submit"
                disabled={posting || !content.trim()}
                className="min-h-[40px] px-5 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {posting ? 'Posting...' : 'Publish Post'}
              </button>
            </div>
          </form>
        </section>

        {/* Feed Stream */}
        {filteredPosts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              {normalizedQuery ? 'No matching posts' : 'Your News Feed is ready'}
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              {normalizedQuery
                ? 'Try searching for a different keyword or member name.'
                : 'Share the first update above, or explore Groups, Videos, and Marketplace.'}
            </p>
            {isOwner && !normalizedQuery && (
              <button
                type="button"
                onClick={handleOwnerShowcase}
                disabled={seeding}
                className="mt-4 min-h-[42px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {seeding ? 'Adding Starter Content...' : 'Add Starter Community Showcase'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                onOpenProfile={onOpenProfile}
                onReport={() =>
                  onReportTarget({
                    targetType: 'post',
                    targetId: post.id,
                    targetSummary: `Post by ${post.authorName}: ${post.content.slice(0, 60)}`,
                  })
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Right Discovery Rail (Desktop) */}
      <aside className="xl:col-span-4 space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">People to Connect With</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('friends')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              View All
            </button>
          </div>
          {suggestedMembers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              New members who join PeopleHub will appear here.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {suggestedMembers.slice(0, 4).map((member) => (
                <div key={member.uid} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(member.uid)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar name={member.displayName} src={member.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{member.displayName}</p>
                      <p className="text-xs text-slate-500 truncate">@{member.handle}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(member.uid)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-purple-900 hover:bg-purple-50 shrink-0 cursor-pointer"
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">Groups &amp; Pages</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('communities')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              Explore
            </button>
          </div>
          {communities.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              Create the first group or public page in Groups &amp; Pages.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {communities.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigateTab('communities')}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-lg px-1 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {c.kind === 'group' ? 'Group' : 'Public Page'} ·{' '}
                      <span className="tabular-nums">{c.membersCount}</span> members
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

interface PostCardProps {
  post: PostItem;
  currentUser: PublicProfile;
  onOpenProfile: (uid: string) => void;
  onReport: () => void;
}

function PostCard({ post, currentUser, onOpenProfile, onReport }: PostCardProps) {
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    let active = true;
    void checkUserLikedPost(post.id, currentUser.uid).then((res) => {
      if (active) setLiked(res);
    });
    return () => {
      active = false;
    };
  }, [post.id, currentUser.uid]);

  async function handleToggleLike() {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      const next = await togglePostLike(post, currentUser);
      setLiked(next);
    } finally {
      setLikeBusy(false);
    }
  }

  async function handleToggleComments() {
    const next = !showComments;
    setShowComments(next);
    if (next && comments.length === 0) {
      setLoadingComments(true);
      try {
        const list = await listPostComments(post.id);
        setComments(list);
      } finally {
        setLoadingComments(false);
      }
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await addPostComment(post, currentUser, commentText);
      setCommentText('');
      const refreshed = await listPostComments(post.id);
      setComments(refreshed);
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDelete() {
    await deleteOwnPost(post.id);
  }

  const isOwn = post.authorId === currentUser.uid;

  return (
    <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpenProfile(post.authorId)}
            className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
          >
            <Avatar name={post.authorName} src={post.authorAvatar} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate hover:underline">
                {post.authorName}
              </p>
              <p className="text-xs text-slate-500 truncate">
                @{post.authorHandle} · {formatRelativeTime(post.createdAt)}
                {post.groupName ? ` · in ${post.groupName}` : ''}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {isOwn && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete post"
                title="Delete post"
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            {!isOwn && (
              <button
                type="button"
                onClick={onReport}
                aria-label="Report post"
                title="Report post"
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
              >
                <Flag className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <p className="mt-3.5 text-[15px] text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
          {post.content}
        </p>
      </div>

      {/* Media */}
      {post.imageUrl && (
        <div className="border-y border-slate-100 bg-slate-100">
          <MediaFrame
            src={post.imageUrl}
            alt={`Photo posted by ${post.authorName}`}
            aspectClass="max-h-[440px]"
          />
        </div>
      )}

      {/* Actions */}
      <div className="px-4 sm:px-5 py-2.5 flex items-center justify-between border-t border-slate-100">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={likeBusy}
            className={`min-h-[40px] px-3 rounded-xl inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
              liked
                ? 'bg-purple-50 text-purple-900'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-purple-700 text-purple-700' : ''}`} />
            <span className="tabular-nums">{post.likesCount}</span>
            <span>{post.likesCount === 1 ? 'Like' : 'Likes'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleComments}
            className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-teal-700" />
            <span className="tabular-nums">{post.commentsCount}</span>
            <span>Comments</span>
          </button>
        </div>
      </div>

      {/* Comments Drawer */}
      {showComments && (
        <div className="px-4 sm:px-5 py-4 bg-slate-50 border-t border-slate-200 space-y-3">
          {loadingComments ? (
            <p className="text-xs text-slate-500">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-slate-500">No comments yet. Be the first to reply.</p>
          ) : (
            <div className="space-y-2.5">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <Avatar name={c.authorName} src={c.authorAvatar} size="xs" />
                  <div className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{c.authorName}</span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700 break-words">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.commentContentMax}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={submittingComment || !commentText.trim()}
              className="min-h-[40px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Reply
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
