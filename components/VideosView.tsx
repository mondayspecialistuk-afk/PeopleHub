import { useEffect, useState } from 'react';
import { Eye, Flag, Heart, ImagePlus, Play, Plus, Video as VideoIcon, X } from 'lucide-react';
import {
  createVideo,
  incrementVideoView,
  listVideos,
  toggleVideoLike,
} from '../services/peoplehubService';
import type { PublicProfile, VideoItem } from '../types/peoplehub';
import { VALIDATION_LIMITS } from '../types/peoplehub';
import {
  BRAND_ASSETS,
  compressImageFile,
  formatRelativeTime,
  parseEmbedVideoUrl,
} from '../utils/media';
import { Avatar, MediaFrame } from './Avatar';
import type { ReportTarget } from './ReportModal';

interface VideosViewProps {
  currentUser: PublicProfile;
  searchQuery: string;
  onOpenProfile: (uid: string) => void;
  onReportTarget: (target: ReportTarget) => void;
}

const VIDEO_CATEGORIES = ['All', 'Creators', 'Design', 'Tech', 'Music', 'Community'];

export function VideosView({
  currentUser,
  searchQuery,
  onOpenProfile,
  onReportTarget,
}: VideosViewProps) {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [category, setCategory] = useState('Creators');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function refreshVideos() {
    setLoading(true);
    try {
      const items = await listVideos();
      setVideos(items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshVideos();
  }, []);

  async function handleThumbnailPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 800, 120000);
      setThumbnailUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach thumbnail.');
    }
  }

  async function handleShareVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !videoUrl.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await createVideo(currentUser, {
        title,
        description,
        videoUrl,
        thumbnailUrl: thumbnailUrl || BRAND_ASSETS.videoStudio,
        category,
      });
      setTitle('');
      setDescription('');
      setVideoUrl('');
      setThumbnailUrl('');
      setShowShareModal(false);
      await refreshVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share video.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWatchVideo(video: VideoItem) {
    setActiveVideo(video);
    await incrementVideoView(video);
    setVideos((prev) =>
      prev.map((v) => (v.id === video.id ? { ...v, viewsCount: v.viewsCount + 1 } : v)),
    );
  }

  async function handleLike(video: VideoItem) {
    const likedNow = await toggleVideoLike(video, currentUser);
    setVideos((prev) =>
      prev.map((v) =>
        v.id === video.id
          ? { ...v, likesCount: Math.max(0, v.likesCount + (likedNow ? 1 : -1)) }
          : v,
      ),
    );
    if (activeVideo?.id === video.id) {
      setActiveVideo((prev) =>
        prev
          ? { ...prev, likesCount: Math.max(0, prev.likesCount + (likedNow ? 1 : -1)) }
          : null,
      );
    }
  }

  const q = searchQuery.trim().toLowerCase();
  const filtered = videos.filter((v) => {
    const catOk = activeCategory === 'All' || v.category === activeCategory;
    const queryOk =
      !q ||
      v.title.toLowerCase().includes(q) ||
      v.description.toLowerCase().includes(q) ||
      v.authorName.toLowerCase().includes(q);
    return catOk && queryOk;
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Video Hub</h1>
          <p className="text-sm text-slate-500">
            Share creator videos, tutorials, and community reels on PeopleHub.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowShareModal(true)}
          className="min-h-[42px] px-4 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Share Video
        </button>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-xl p-1.5 w-fit">
        {VIDEO_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeCategory === cat
                ? 'bg-purple-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Active Theater Player */}
      {activeVideo && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="bg-slate-950 aspect-video w-full">
            {(() => {
              const parsed = parseEmbedVideoUrl(activeVideo.videoUrl);
              if (parsed.kind === 'youtube' || parsed.kind === 'vimeo') {
                return (
                  <iframe
                    src={parsed.src}
                    title={activeVideo.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                );
              }
              return (
                <video
                  src={parsed.src}
                  controls
                  autoPlay
                  poster={activeVideo.thumbnailUrl}
                  className="w-full h-full object-contain"
                />
              );
            })()}
          </div>
          <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{activeVideo.category}</span>
                <span>·</span>
                <span className="tabular-nums">{activeVideo.viewsCount} views</span>
                <span>·</span>
                <span>{formatRelativeTime(activeVideo.createdAt)}</span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900">{activeVideo.title}</h2>
              {activeVideo.description && (
                <p className="text-sm text-slate-600 leading-relaxed">{activeVideo.description}</p>
              )}
              <button
                type="button"
                onClick={() => onOpenProfile(activeVideo.authorId)}
                className="pt-1 flex items-center gap-2.5 text-left cursor-pointer"
              >
                <Avatar name={activeVideo.authorName} src={activeVideo.authorAvatar} size="sm" />
                <span className="text-sm font-medium text-slate-900 hover:underline">
                  {activeVideo.authorName}
                </span>
              </button>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleLike(activeVideo)}
                className="min-h-[40px] px-3.5 rounded-xl bg-purple-50 text-purple-900 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Heart className="w-4 h-4 text-purple-700" />
                <span className="tabular-nums">{activeVideo.likesCount}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onReportTarget({
                    targetType: 'video',
                    targetId: activeVideo.id,
                    targetSummary: activeVideo.title,
                  })
                }
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600 cursor-pointer"
              >
                <Flag className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Video Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-2xl h-64 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-900 flex items-center justify-center mx-auto mb-3">
            <VideoIcon className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900">No videos yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Share an MP4 link, YouTube video, or Vimeo link to start the video feed.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((video) => (
            <article
              key={video.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => handleWatchVideo(video)}
                className="relative group block text-left cursor-pointer"
              >
                <MediaFrame src={video.thumbnailUrl} alt={video.title} aspectClass="aspect-video" />
                <div className="absolute inset-0 bg-slate-950/25 group-hover:bg-slate-950/40 transition-colors flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-white/95 text-purple-950 flex items-center justify-center shadow">
                    <Play className="w-5 h-5 fill-purple-950 ml-0.5" />
                  </span>
                </div>
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{video.category}</span>
                    <span>·</span>
                    <span>{formatRelativeTime(video.createdAt)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleWatchVideo(video)}
                    className="mt-1 font-display text-sm font-semibold text-slate-900 hover:text-purple-900 text-left line-clamp-2 cursor-pointer"
                  >
                    {video.title}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(video.authorId)}
                    className="flex items-center gap-2 min-w-0 cursor-pointer"
                  >
                    <Avatar name={video.authorName} src={video.authorAvatar} size="xs" />
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {video.authorName}
                    </span>
                  </button>
                  <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {video.viewsCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleLike(video)}
                      className="inline-flex items-center gap-1 hover:text-purple-900 cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {video.likesCount}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Share Video Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">Share a Video</h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleShareVideo} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.videoTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Studio Workflow Walkthrough"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Video URL (YouTube, Vimeo, or direct MP4)
                </label>
                <input
                  type="url"
                  required
                  maxLength={VALIDATION_LIMITS.videoUrlMax}
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {VIDEO_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cover Thumbnail (Optional)
                  </label>
                  <label className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-teal-700" />
                    <span className="truncate">{thumbnailUrl ? 'Thumbnail selected' : 'Upload cover'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleThumbnailPick}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.videoDescMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is this video about?"
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-5 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Publishing...' : 'Publish Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
