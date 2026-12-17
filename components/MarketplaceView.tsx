import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  ImagePlus,
  MapPin,
  MessageSquare,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  createMarketplaceListing,
  getUserProfile,
  listMarketplaceItems,
  markListingSold,
} from '../services/peoplehubService';
import type { ListingCondition, MarketplaceListing, PublicProfile } from '../types/peoplehub';
import { VALIDATION_LIMITS } from '../types/peoplehub';
import { BRAND_ASSETS, compressImageFile, formatRelativeTime } from '../utils/media';
import { MediaFrame } from './Avatar';
import type { ReportTarget } from './ReportModal';

interface MarketplaceViewProps {
  currentUser: PublicProfile;
  allUsers: PublicProfile[];
  searchQuery: string;
  onStartMessage: (peer: PublicProfile) => void;
  onReportTarget: (target: ReportTarget) => void;
}

const MARKET_CATEGORIES = ['All', 'Electronics', 'Photography', 'Home & Studio', 'Vehicles', 'General'];
const CONDITIONS: ListingCondition[] = ['New', 'Like New', 'Good', 'Fair'];

export function MarketplaceView({
  currentUser,
  allUsers,
  searchQuery,
  onStartMessage,
  onReportTarget,
}: MarketplaceViewProps) {
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [condition, setCondition] = useState<ListingCondition>('Like New');
  const [location, setLocation] = useState(currentUser.location || 'Local Pickup');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function refreshListings() {
    setLoading(true);
    try {
      const items = await listMarketplaceItems();
      setListings(items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshListings();
  }, []);

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 120000);
      setImageUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process listing photo.');
    }
  }

  async function handleCreateListing(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await createMarketplaceListing(currentUser, {
        title,
        description,
        price: Number(price),
        category,
        condition,
        location,
        imageUrl: imageUrl || BRAND_ASSETS.headphones,
      });
      setTitle('');
      setDescription('');
      setPrice('');
      setImageUrl('');
      setShowCreate(false);
      await refreshListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish listing.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMessageSeller(listing: MarketplaceListing) {
    const cached = allUsers.find((u) => u.uid === listing.sellerId);
    if (cached) {
      onStartMessage(cached);
      return;
    }
    const fetched = await getUserProfile(listing.sellerId);
    if (fetched) onStartMessage(fetched);
  }

  async function handleMarkSold(listingId: string) {
    await markListingSold(listingId);
    setListings((prev) =>
      prev.map((item) => (item.id === listingId ? { ...item, status: 'sold' } : item)),
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const filtered = listings.filter((item) => {
    const catOk = categoryFilter === 'All' || item.category === categoryFilter;
    const queryOk =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q);
    return catOk && queryOk;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Marketplace</h1>
          <p className="text-sm text-slate-500">
            Buy, sell, and connect directly with verified PeopleHub members nearby.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[42px] px-4 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Listing
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-xl p-1.5 w-fit">
        {MARKET_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              categoryFilter === cat
                ? 'bg-purple-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-2xl h-72 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-900 flex items-center justify-center mx-auto mb-3">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            No listings available
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            List an item for sale to start trading in the PeopleHub Marketplace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const isSeller = item.sellerId === currentUser.uid;
            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative">
                  <MediaFrame src={item.imageUrl} alt={item.title} aspectClass="aspect-[4/3]" />
                  {item.status === 'sold' && (
                    <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center">
                      <span className="px-4 py-1.5 rounded-lg bg-white text-slate-900 font-display text-sm font-bold">
                        SOLD
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-bold text-purple-950 tabular-nums">
                        ${item.price.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500">{item.condition}</span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-semibold text-slate-900 line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.description}</p>
                    <p className="mt-2 text-xs text-slate-500 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-700" />
                      {item.location} · {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    {isSeller ? (
                      item.status === 'available' ? (
                        <button
                          type="button"
                          onClick={() => handleMarkSold(item.id)}
                          className="flex-1 min-h-[38px] px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Sold
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">Marked as sold</span>
                      )
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMessageSeller(item)}
                          className="flex-1 min-h-[38px] px-3 rounded-lg bg-purple-900 hover:bg-purple-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Message Seller
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onReportTarget({
                              targetType: 'listing',
                              targetId: item.id,
                              targetSummary: `${item.title} ($${item.price})`,
                            })
                          }
                          aria-label="Report listing"
                          className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                      </>
                    )}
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
                Create Marketplace Listing
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateListing} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Item Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={VALIDATION_LIMITS.listingTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Wireless Studio Headphones"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Price (USD)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="120"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Condition</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ListingCondition)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {MARKET_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.locationMax}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Item Photo</label>
                <label className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-teal-700" />
                  <span>{imageUrl ? 'Photo attached' : 'Upload item photo'}</span>
                  <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                </label>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  maxLength={VALIDATION_LIMITS.listingDescMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe condition, accessories, pickup details..."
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
                  {submitting ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
