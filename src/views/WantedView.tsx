import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  Link2,
  MapPin,
  Plus,
  Megaphone,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CITIES,
  CONDITION_OPTIONS,
} from '../constants/marketplace';
import { fetchWantedResponses } from '../services/marketplaceService';
import type {
  Listing,
  UserPublicProfile,
  WantedRequest,
  WantedResponse,
} from '../types';
import {
  compressImageFile,
  computeReuseMatch,
  extractKeywords,
  formatMoney,
  formatRelativeTime,
} from '../utils/marketplaceLogic';

interface WantedViewProps {
  wantedRequests: WantedRequest[];
  allListings: Listing[];
  profile: UserPublicProfile | null;
  userCity: string;
  userNeighborhood: string;
  focusedWantedId?: string | null;
  onBack: () => void;
  onRequireAuth: () => void;
  onCreateWanted: (
    data: Omit<
      WantedRequest,
      'id' | 'createdAtMs' | 'updatedAtMs' | 'status' | 'responseCount'
    >
  ) => Promise<Listing[]>;
  onRespondWithListing: (
    wanted: WantedRequest,
    listing: Listing,
    message: string
  ) => Promise<void>;
  onSelectListing: (listing: Listing) => void;
}

export const WantedView: React.FC<WantedViewProps> = ({
  wantedRequests,
  allListings,
  profile,
  userCity,
  userNeighborhood,
  focusedWantedId,
  onBack,
  onRequireAuth,
  onCreateWanted,
  onRespondWithListing,
  onSelectListing,
}) => {
  const refPhotoInput = useRef<HTMLInputElement>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Phones');
  const [maxBudget, setMaxBudget] = useState<number | ''>('');
  const [preferredCondition, setPreferredCondition] = useState('Good');
  const [city, setCity] = useState(userCity);
  const [neighborhood, setNeighborhood] = useState(userNeighborhood);
  const [referenceImage, setReferenceImage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [newMatches, setNewMatches] = useState<Listing[]>([]);

  // Respond with listing modal
  const [respondingTo, setRespondingTo] = useState<WantedRequest | null>(null);
  const [selectedListingId, setSelectedListingId] = useState('');
  const [responseMsg, setResponseMsg] = useState('');
  const [responsesByWanted, setResponsesByWanted] = useState<
    Record<string, WantedResponse[]>
  >({});

  useEffect(() => {
    if (!focusedWantedId) return;
    const timer = setTimeout(() => {
      const el = document.querySelector(`[data-wanted-id="${focusedWantedId}"]`);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [focusedWantedId]);

  const myActiveListings = useMemo(
    () =>
      profile
        ? allListings.filter(
            (l) => l.sellerId === profile.uid && l.status === 'active' && !l.isDemo
          )
        : [],
    [allListings, profile]
  );

  const handleLoadResponses = async (wanted: WantedRequest) => {
    if (wanted.isDemo) return;
    const list = await fetchWantedResponses(wanted.id).catch(() => []);
    setResponsesByWanted((prev) => ({ ...prev, [wanted.id]: list }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    try {
      const keywords = extractKeywords(`${title} ${description}`, 10);
      const matched = await onCreateWanted({
        buyerId: profile.uid,
        buyerName: profile.displayName,
        buyerPhoto: profile.photoURL || '',
        title: title.trim(),
        description: description.trim(),
        category,
        keywords,
        maxBudget: Number(maxBudget) || 0,
        preferredCondition,
        city,
        neighborhood,
        ...(referenceImage ? { referenceImage } : {}),
      });
      setNewMatches(matched);
      setTitle('');
      setDescription('');
      setMaxBudget('');
      setReferenceImage('');
      setShowCreateForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-4 md:pt-8 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="md:hidden w-10 h-10 rounded-full bg-white border border-[#E8EAED] flex items-center justify-center text-[#202124] shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#202124]">
              Wanted & ReUse Match
            </h1>
            <p className="text-xs text-[#6B7280]">
              Post what you need and get matched with nearby sellers automatically.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-full bg-[#FF6320] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap hover:opacity-95"
        >
          <Plus className="w-4 h-4" />
          <span>Post Wanted</span>
        </button>
      </div>

      {/* Automatic Match Feedback Banner */}
      {newMatches.length > 0 && (
        <div className="bg-gradient-to-br from-[#FF611D] to-[#FF8A54] text-white rounded-[24px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link2 className="w-5 h-5 text-white shrink-0" />
              <h2 className="text-sm font-bold">
                ReUse Match found {newMatches.length} instant match
                {newMatches.length > 1 ? 'es' : ''}!
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setNewMatches([])}
              className="text-xs underline opacity-90"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {newMatches.slice(0, 4).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectListing(m)}
                className="bg-white text-[#1C1D20] rounded-2xl p-3 flex items-center gap-3 text-left"
              >
                <img
                  src={m.images[0]}
                  alt={m.title}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate">{m.title}</p>
                  <p className="text-xs text-[#FF6320] font-semibold tabular-nums">
                    {formatMoney(m.price, m.city)} · {m.city}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create Wanted Request Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-[26px] p-5 border border-[#E8EAED] shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#202124]">
              What are you looking for?
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="w-8 h-8 rounded-full bg-[#F7F7F7] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            required
            placeholder="e.g., Looking for an iPhone 13"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-4 py-3 text-sm"
          />

          <textarea
            required
            rows={3}
            placeholder="Describe desired storage, color, dimensions, or pickup flexibility..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-4 py-3 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6B7280] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
              >
                {CATEGORY_DEFINITIONS.map((c) => (
                  <option key={c.slug} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6B7280] mb-1">
                Maximum budget
              </label>
              <input
                type="number"
                required
                min={0}
                placeholder="e.g., 2000"
                value={maxBudget}
                onChange={(e) =>
                  setMaxBudget(
                    e.target.value === '' ? '' : Number(e.target.value)
                  )
                }
                className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6B7280] mb-1">
                Preferred condition
              </label>
              <select
                value={preferredCondition}
                onChange={(e) => setPreferredCondition(e.target.value)}
                className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
            >
              {CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Neighborhood (optional)"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              className="bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              ref={refPhotoInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const dataUrl = await compressImageFile(file);
                  setReferenceImage(dataUrl);
                }
              }}
            />
            <button
              type="button"
              onClick={() => refPhotoInput.current?.click()}
              className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-full bg-[#F7F7F7] border border-[#E8EAED] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{referenceImage ? 'Change reference image' : 'Optional reference photo'}</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 sm:py-2.5 rounded-full bg-[#202124] text-white text-xs font-bold"
            >
              {submitting ? 'Matching & posting...' : 'Publish Wanted Request'}
            </button>
          </div>
        </form>
      )}

      {/* Wanted Requests Feed with Live ReUse Match Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-start">
        {wantedRequests.map((wanted) => {
          const matches = allListings
            .map((l) => ({ listing: l, match: computeReuseMatch(l, wanted) }))
            .filter((x) => x.match !== null)
            .sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0))
            .slice(0, 3);

          const responses = responsesByWanted[wanted.id] ?? [];

          return (
            <div
              key={wanted.id}
              data-wanted-id={wanted.id}
              className={`bg-white rounded-[24px] p-5 border space-y-4 transition-colors ${
                focusedWantedId === wanted.id
                  ? 'border-[#FF6320] ring-2 ring-[#FF6320]/20'
                  : 'border-[#ECEEF2]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs text-[#6B7280] flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#FF6320]">
                      {wanted.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {wanted.neighborhood ? `${wanted.neighborhood}, ` : ''}
                      {wanted.city}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(wanted.createdAtMs)}</span>
                    {wanted.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Demo</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-[#202124]">
                    {wanted.title}
                  </h3>
                  <p className="text-sm text-[#4B5563]">{wanted.description}</p>
                </div>

                <div className="sm:text-right shrink-0">
                  <span className="text-xs text-[#6B7280] block">Max budget</span>
                  <span className="text-lg font-extrabold text-[#202124] tabular-nums">
                    {formatMoney(wanted.maxBudget, wanted.city)}
                  </span>
                  {wanted.preferredCondition && (
                    <span className="text-[11px] text-[#6B7280] block">
                      Prefers {wanted.preferredCondition}+
                    </span>
                  )}
                </div>
              </div>

              {wanted.referenceImage && (
                <img
                  src={wanted.referenceImage}
                  alt={wanted.title}
                  referrerPolicy="no-referrer"
                  className="w-32 h-24 rounded-2xl object-cover border border-[#E8EAED]"
                />
              )}

              {/* Automatic ReUse Match Results */}
              {matches.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#F7F7F8] space-y-2.5">
                  <p className="text-xs font-bold text-[#FF6320] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" />
                    ReUse Match ({matches.length} potential item
                    {matches.length > 1 ? 's' : ''})
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {matches.map(({ listing, match }) => (
                      <button
                        key={listing.id}
                        type="button"
                        onClick={() => onSelectListing(listing)}
                        className="bg-white rounded-2xl p-2.5 border border-[#ECEEF2] flex items-center gap-2.5 text-left hover:border-[#FF6320]"
                      >
                        <img
                          src={listing.images[0]}
                          alt={listing.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#1C1D20] truncate">
                            {listing.title}
                          </p>
                          <p className="text-xs font-semibold text-[#1C1D20] tabular-nums">
                            {listing.listingType === 'free'
                              ? 'Free'
                              : formatMoney(listing.price, listing.city)}
                          </p>
                          <p className="text-[11px] text-[#FF6320] truncate">
                            {match?.score}% match · {match?.reasons.slice(0, 2).join(', ')}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F3F4]">
                <div className="text-xs text-[#6B7280] flex items-center gap-2">
                  <Megaphone className="w-4 h-4" />
                  <span>Posted by {wanted.buyerName}</span>
                  {!wanted.isDemo && (
                    <button
                      type="button"
                      onClick={() => handleLoadResponses(wanted)}
                      className="text-[#FF6320] font-semibold hover:underline"
                    >
                      View responses ({wanted.responseCount ?? 0})
                    </button>
                  )}
                </div>

                {profile?.uid !== wanted.buyerId && !wanted.isDemo && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!profile) {
                        onRequireAuth();
                        return;
                      }
                      setRespondingTo(wanted);
                      setSelectedListingId(myActiveListings[0]?.id ?? '');
                    }}
                    className="px-4 py-2 rounded-full bg-[#202124] text-white text-xs font-semibold hover:opacity-90"
                  >
                    Respond with my listing
                  </button>
                )}
              </div>

              {responses.length > 0 && (
                <div className="space-y-2 pt-2">
                  {responses.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-2xl bg-[#F7F7F7] flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#202124]">
                          {r.sellerName} offered {r.listingTitle}
                        </p>
                        {r.message && (
                          <p className="text-[#6B7280] mt-0.5">{r.message}</p>
                        )}
                      </div>
                      <span className="font-bold text-[#FF6320] tabular-nums shrink-0">
                        {formatMoney(r.listingPrice, wanted.city)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Respond with Existing Listing Modal */}
      {respondingTo && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#202124]">
              Reply to &ldquo;{respondingTo.title}&rdquo;
            </h3>
            {myActiveListings.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                You do not have any active listings yet. Create a listing in the Sell tab first to offer it here.
              </p>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#6B7280] mb-1.5">
                    Select one of your active listings
                  </label>
                  <select
                    value={selectedListingId}
                    onChange={(e) => setSelectedListingId(e.target.value)}
                    className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
                  >
                    {myActiveListings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} ({l.price === 0 ? 'Free' : formatMoney(l.price, l.city)})
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  placeholder="Optional note for the buyer..."
                  value={responseMsg}
                  onChange={(e) => setResponseMsg(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
                />
              </>
            )}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRespondingTo(null)}
                className="flex-1 py-3 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#202124]"
              >
                Close
              </button>
              {myActiveListings.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const chosen = myActiveListings.find(
                      (l) => l.id === selectedListingId
                    );
                    if (!chosen) return;
                    await onRespondWithListing(respondingTo, chosen, responseMsg);
                    setRespondingTo(null);
                    setResponseMsg('');
                  }}
                  className="flex-1 py-3 rounded-full bg-[#FF6320] text-xs font-bold text-white"
                >
                  Send Listing
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
