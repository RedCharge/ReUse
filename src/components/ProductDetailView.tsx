import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Flag,
  Heart,
  History,
  Info,
  MapPin,
  MessageCircle,
  Package,
  Share2,
  Star,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import { getConditionFieldsForCategory } from '../constants/marketplace';
import { fetchItemHistory } from '../services/marketplaceService';
import type { ItemHistoryEntry, Listing, MatchResult, WantedRequest } from '../types';
import {
  computePriceSense,
  computeReuseMatch,
  estimateDistanceKm,
  formatMoney,
  formatRelativeTime,
  scrollToTop,
} from '../utils/marketplaceLogic';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  listing: Listing;
  allListings: Listing[];
  wantedRequests: WantedRequest[];
  myActiveListings?: Listing[];
  currentUserId?: string;
  userCity: string;
  userNeighborhood?: string;
  isFavourite: boolean;
  onBack: () => void;
  onToggleFavourite: (listing: Listing) => void;
  onSelectListing: (listing: Listing) => void;
  onContactSeller: (listing: Listing, initialOffer?: number) => void;
  onOpenSafeMeet: (listing: Listing) => void;
  onOpenSellerProfile: (sellerId: string) => void;
  onReportListing: (listing: Listing, reason: string, details: string) => Promise<void>;
  onEditListing?: (listing: Listing) => void;
  onOpenWantedRequest?: (wanted: WantedRequest) => void;
  onRespondToWanted?: (
    wanted: WantedRequest,
    offeredListing: Listing,
    message: string
  ) => Promise<void>;
}

const DELIVERY_LABELS: Record<string, string> = {
  pickup: 'Safe Meet',
  local_delivery: 'Drop-off',
  courier: 'Shipping',
};

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  listing,
  allListings,
  wantedRequests,
  myActiveListings = [],
  currentUserId,
  userCity,
  userNeighborhood,
  isFavourite,
  onBack,
  onToggleFavourite,
  onSelectListing,
  onContactSeller,
  onOpenSafeMeet,
  onOpenSellerProfile,
  onReportListing,
  onEditListing,
  onOpenWantedRequest,
  onRespondToWanted,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedDelivery, setSelectedDelivery] = useState<string>(
    listing.deliveryOptions?.[0] ?? 'pickup'
  );
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [history, setHistory] = useState<ItemHistoryEntry[]>([]);
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerAmount, setOfferAmount] = useState(
    listing.price > 0 ? Math.round(listing.price * 0.9) : 0
  );
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading description');
  const [reportDetails, setReportDetails] = useState('');
  const [activeWantedMatch, setActiveWantedMatch] = useState<{
    wanted: WantedRequest;
    match: MatchResult;
  } | null>(null);
  const [selectedOfferListingId, setSelectedOfferListingId] = useState('');
  const [wantedOfferNote, setWantedOfferNote] = useState('');
  const [sendingWantedOffer, setSendingWantedOffer] = useState(false);
  const [toast, setToast] = useState('');
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    scrollToTop();
    setActiveImageIdx(0);
    setSelectedDelivery(listing.deliveryOptions?.[0] ?? 'pickup');
    setDescriptionExpanded(false);
    setOfferAmount(listing.price > 0 ? Math.round(listing.price * 0.9) : 0);
    if (!listing.isDemo) {
      fetchItemHistory(listing.id)
        .then(setHistory)
        .catch(() => setHistory([]));
    } else {
      setHistory([
        {
          id: 'demo-h-1',
          listingId: listing.id,
          actorId: listing.sellerId,
          eventType: 'listed',
          summary:
            listing.listingType === 'free'
              ? 'Offered for free via ReUse Drop'
              : `Listed at ${formatMoney(listing.price, listing.city)} (${listing.condition})`,
          createdAtMs: listing.createdAtMs,
        },
      ]);
    }
  }, [listing]);

  const distKm = estimateDistanceKm(
    userCity,
    userNeighborhood,
    listing.city,
    listing.neighborhood
  );

  const priceSense = useMemo(
    () =>
      computePriceSense(
        listing.price,
        listing.category,
        listing.title,
        allListings,
        listing.id
      ),
    [listing, allListings]
  );

  const similarListings = useMemo(
    () =>
      allListings
        .filter(
          (l) =>
            l.id !== listing.id &&
            l.status === 'active' &&
            l.category === listing.category
        )
        .slice(0, 4),
    [allListings, listing]
  );

  const relatedWanted = useMemo(
    () =>
      wantedRequests
        .filter((w) => w.buyerId !== listing.sellerId && w.buyerId !== currentUserId)
        .map((w) => ({ wanted: w, match: computeReuseMatch(listing, w) }))
        .filter(
          (x): x is { wanted: WantedRequest; match: MatchResult } =>
            x.match !== null
        )
        .sort((a, b) => b.match.score - a.match.score)
        .slice(0, 3),
    [listing, wantedRequests, currentUserId]
  );

  const conditionFields = getConditionFieldsForCategory(listing.category);
  const isOwner = currentUserId === listing.sellerId;
  const isFree = listing.listingType === 'free';
  const images = listing.images ?? [];
  const deliveryOptions =
    listing.deliveryOptions && listing.deliveryOptions.length > 0
      ? listing.deliveryOptions
      : ['pickup'];

  const ratingScore = listing.sellerRating ?? 4.8;
  const filledStars = Math.round(ratingScore);

  const offerableListings = useMemo(() => {
    const liveOwn = myActiveListings.filter((l) => !l.isDemo && l.status === 'active');
    if (isOwner && !listing.isDemo && listing.status === 'active') {
      const rest = liveOwn.filter((l) => l.id !== listing.id);
      return [listing, ...rest];
    }
    return liveOwn;
  }, [myActiveListings, isOwner, listing]);

  const handleOpenWantedModal = (wanted: WantedRequest, match: MatchResult) => {
    setActiveWantedMatch({ wanted, match });
    setSelectedOfferListingId(offerableListings[0]?.id ?? '');
    setWantedOfferNote('');
  };

  const handleShare = async () => {
    const shareText = `${listing.title} — ${
      isFree ? 'Free on ReUse Drop' : formatMoney(listing.price, listing.city)
    }`;
    try {
      if (navigator.share) {
        await navigator.share({ title: listing.title, text: shareText });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setToast('Listing details copied to clipboard');
        setTimeout(() => setToast(''), 2500);
      }
    } catch {
      // User cancelled share sheet
    }
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || images.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 36) return;
    if (delta < 0) {
      setActiveImageIdx((prev) => (prev + 1) % images.length);
    } else {
      setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length);
    }
  };

  const longDescription = (listing.description ?? '').length > 140;

  return (
    <div className="min-h-screen bg-white pb-28 md:pb-16">
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1C1D20] text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <div className="max-w-[1320px] mx-auto md:px-6 lg:px-10 md:pt-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-10 lg:gap-14 items-start">
          {/* Left Column: Hero Product Gallery + Thumbnail Row (Matches Screen 3) */}
          <div className="md:col-span-7 md:sticky md:top-8">
            <div
              onTouchStart={handleHeroTouchStart}
              onTouchEnd={handleHeroTouchEnd}
              className="relative bg-[#F3F4F6] rounded-b-[32px] md:rounded-[28px] overflow-hidden select-none"
            >
              {/* Top Floating Header: Back + Centered "Products Details" + Favourite */}
              <div className="absolute top-0 inset-x-0 z-10 px-4 pt-4 pb-8 bg-gradient-to-b from-black/45 via-black/15 to-transparent flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md flex items-center justify-center text-[#1C1D20] shadow-sm hover:bg-white transition-colors shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <span className="text-sm sm:text-base font-bold text-white drop-shadow-sm truncate">
                  Product Details
                </span>

                <button
                  type="button"
                  onClick={() => onToggleFavourite(listing)}
                  aria-label={isFavourite ? 'Remove favourite' : 'Save listing'}
                  className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md flex items-center justify-center shadow-sm hover:bg-white transition-colors shrink-0"
                >
                  <Heart
                    className={`w-[18px] h-[18px] transition-colors ${
                      isFavourite
                        ? 'fill-[#FF6320] text-[#FF6320]'
                        : 'text-[#1C1D20]'
                    }`}
                  />
                </button>
              </div>

              {/* Active Image */}
              <div className="aspect-[4/3.6] sm:aspect-[4/3.2] w-full flex items-center justify-center">
                {images[activeImageIdx] ? (
                  <img
                    src={images[activeImageIdx]}
                    alt={listing.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-12 text-center text-[#6B7280]">
                    <Package className="w-12 h-12 mx-auto mb-2" />
                    <p className="text-sm">{listing.category}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Thumbnail Strip Directly Below Hero (Matches Screen 3) */}
            {images.length > 0 && (
              <div className="px-4 md:px-0 pt-3.5 flex items-center justify-start md:justify-center gap-2.5 overflow-x-auto no-scrollbar">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`w-14 h-14 rounded-2xl overflow-hidden transition-all shrink-0 ${
                      idx === activeImageIdx
                        ? 'ring-2 ring-[#FF6320] ring-offset-2 scale-[1.03]'
                        : 'opacity-75 hover:opacity-100 border border-[#ECEEF2]'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${listing.title} thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Clean Reference Hierarchy */}
          <div className="md:col-span-5 px-5 md:px-0 pt-1 space-y-4">
            {/* Row 1: Bold Product Title + Quick Share/Report Capsule */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl font-bold text-[#1C1D20] leading-snug">
                  {listing.title}
                </h1>
              </div>

              <div className="flex items-center gap-1 bg-[#F7F7F8] border border-[#ECEEF2] rounded-full p-1 shrink-0">
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share listing"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#1C1D20] hover:bg-white transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  aria-label="Report listing"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#1C1D20] hover:bg-white transition-colors"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: 4.8/5 + 5 Star Rating + Seller Trigger (Matches Screen 3) */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-[#1C1D20] tabular-nums">
                {ratingScore.toFixed(1)}/5
              </span>
              <div className="flex items-center gap-0.5" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-3.5 h-3.5 ${
                      n <= filledStars
                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                        : 'fill-[#E5E7EB] text-[#E5E7EB]'
                    }`}
                  />
                ))}
              </div>
              <span aria-hidden="true" className="text-[#9CA3AF]">
                ·
              </span>
              <button
                type="button"
                onClick={() => onOpenSellerProfile(listing.sellerId)}
                className="font-semibold text-[#6B7280] hover:text-[#FF6320] transition-colors truncate"
              >
                {listing.sellerName}
              </button>
            </div>

            {/* Row 3: Bold Current Price + Struck Original Price */}
            <div className="flex items-baseline gap-2.5 tabular-nums flex-wrap">
              <span
                className={`text-2xl font-extrabold ${
                  isFree ? 'text-[#FF6320]' : 'text-[#1C1D20]'
                }`}
              >
                {isFree ? 'Free · ReUse Drop' : formatMoney(listing.price, listing.city)}
              </span>
              {listing.originalPrice && listing.originalPrice > listing.price && (
                <span className="text-sm font-medium text-[#EF4444]/85 line-through">
                  {formatMoney(listing.originalPrice, listing.city)}
                </span>
              )}
              {listing.negotiable && !isFree && !isOwner && (
                <button
                  type="button"
                  onClick={() => setShowOfferModal(true)}
                  className="ml-auto text-xs font-semibold text-[#FF6320] hover:underline"
                >
                  Make an offer
                </button>
              )}
            </div>

            {/* Metadata Line */}
            <div className="text-xs text-[#6B7280] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[#1C1D20]">{listing.condition}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {listing.neighborhood ? `${listing.neighborhood}, ` : ''}
                {listing.city} ({distKm} km)
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {formatRelativeTime(listing.createdAtMs)}
              </span>
            </div>

            {/* Row 4: Handover Options (Circular Pill Selector matching Screen 3's Size Guide row) */}
            <div className="pt-1">
              <p className="text-sm font-bold text-[#1C1D20] mb-2.5">
                Handover Options
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {deliveryOptions.map((opt) => {
                  const active = selectedDelivery === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedDelivery(opt)}
                      className={`min-h-[42px] px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#FF6320] text-white shadow-sm shadow-[#FF6320]/25'
                          : 'bg-[#F7F7F8] text-[#1C1D20] border border-[#ECEEF2] hover:bg-[#FFF1EB]'
                      }`}
                    >
                      {DELIVERY_LABELS[opt] ?? opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 5: Description with "See more..." */}
            <div className="pt-1">
              <h2 className="text-sm font-bold text-[#1C1D20] mb-1.5">
                Description
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed whitespace-pre-line">
                {!descriptionExpanded && longDescription
                  ? `${listing.description.slice(0, 140)}... `
                  : listing.description}
                {longDescription && (
                  <button
                    type="button"
                    onClick={() => setDescriptionExpanded((v) => !v)}
                    className="font-semibold text-[#FF6320] hover:underline ml-1"
                  >
                    {descriptionExpanded ? 'Show less' : 'See more...'}
                  </button>
                )}
              </p>
            </div>

            {/* Bundle Breakdown if Bundle Deal */}
            {listing.listingType === 'bundle' && listing.bundleItems && (
              <div className="pt-3 border-t border-[#ECEEF2] space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Included in this bundle
                  </h3>
                  {typeof listing.bundleSavings === 'number' && listing.bundleSavings > 0 && (
                    <span className="text-xs font-bold text-[#FF6320] tabular-nums">
                      Save {formatMoney(listing.bundleSavings, listing.city)}
                    </span>
                  )}
                </div>
                <div className="divide-y divide-[#ECEEF2]">
                  {listing.bundleItems.map((b, i) => (
                    <div
                      key={i}
                      className="py-2 flex items-center justify-between text-xs"
                    >
                      <span className="text-[#1C1D20] font-medium">{b.title}</span>
                      <span className="text-[#6B7280] tabular-nums">
                        Individually {formatMoney(b.individualPrice, listing.city)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Desktop Inline Dual-Pill CTA Bar */}
            <div className="hidden md:flex items-center gap-3 pt-2">
              {isOwner ? (
                onEditListing && (
                  <button
                    type="button"
                    onClick={() => onEditListing(listing)}
                    className="w-full py-3.5 px-6 rounded-full bg-[#1C1D20] text-white font-bold text-sm hover:opacity-90 transition-opacity"
                  >
                    Edit Listing
                  </button>
                )
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onContactSeller(listing)}
                    className="flex-1 py-3.5 px-5 rounded-full border border-[#FF6320] text-[#FF6320] bg-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#FFF1EB] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Message Seller</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSafeMeet(listing)}
                    disabled={listing.status !== 'active'}
                    className="flex-1 py-3.5 px-5 rounded-full bg-[#FF6320] text-white font-semibold text-sm hover:brightness-95 transition-all disabled:opacity-50 whitespace-nowrap shadow-md shadow-[#FF6320]/25"
                  >
                    {listing.status !== 'active'
                      ? `Item ${listing.status}`
                      : isFree
                      ? 'Claim Item'
                      : 'Arrange Safe Meet'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Lower Editorial Sections: Open Hairline Columns (Zero Card Boxes) */}
        <div className="mt-10 px-5 md:px-0 pt-8 border-t border-[#ECEEF2] grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Structured Condition Check */}
          <section className="md:col-span-6">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-bold text-[#1C1D20]">
                  Condition Check
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Seller-reported disclosure · Not independently verified by ReUse
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#FF6320] shrink-0 mt-1" />
            </div>
            <div className="divide-y divide-[#ECEEF2] border-t border-[#ECEEF2]">
              {conditionFields.map((field) => {
                const val = listing.conditionReport?.[field.key];
                return (
                  <div
                    key={String(field.key)}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-[#6B7280]">{field.label}</span>
                    <span className="font-semibold text-[#1C1D20] text-right">
                      {typeof val === 'string' && val ? val : 'Not specified'}
                    </span>
                  </div>
                );
              })}
            </div>
            {listing.conditionReport?.notes && (
              <p className="mt-3 pt-3 border-t border-[#ECEEF2] text-xs text-[#4B5563] italic">
                Seller note: {listing.conditionReport.notes}
              </p>
            )}
          </section>

          {/* Price Sense + ReUse Passport */}
          <div className="md:col-span-6 space-y-8">
            {!isFree && (
              <section>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#FF6320]" />
                    <h2 className="text-base font-bold text-[#1C1D20]">
                      Price Sense
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-[#6B7280]">
                    {priceSense.hasEnoughData
                      ? `${priceSense.comparableCount} comparable listings`
                      : 'Insufficient comps'}
                  </span>
                </div>

                {priceSense.hasEnoughData ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-[#1C1D20]">
                      {priceSense.label}
                    </p>
                    <div className="grid grid-cols-3 gap-4 py-3 border-y border-[#ECEEF2] tabular-nums">
                      <div className="min-w-0">
                        <span className="text-[11px] text-[#6B7280] block">Low</span>
                        <span className="text-sm sm:text-base font-bold text-[#1C1D20] block truncate mt-0.5">
                          {formatMoney(priceSense.minPrice, listing.city)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] text-[#FF6320] font-medium block">
                          Median
                        </span>
                        <span className="text-sm sm:text-base font-bold text-[#FF6320] block truncate mt-0.5">
                          {formatMoney(priceSense.medianPrice, listing.city)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] text-[#6B7280] block">High</span>
                        <span className="text-sm sm:text-base font-bold text-[#1C1D20] block truncate mt-0.5">
                          {formatMoney(priceSense.maxPrice, listing.city)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#6B7280]">
                    Not enough comparable listings yet.
                  </p>
                )}

                <p className="mt-2.5 text-[11px] text-[#6B7280] flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{priceSense.disclaimer}</span>
                </p>
              </section>
            )}

            {/* ReUse Passport */}
            <section className={!isFree ? 'pt-6 border-t border-[#ECEEF2]' : ''}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#1C1D20]" />
                  <h2 className="text-base font-bold text-[#1C1D20]">
                    ReUse Passport
                  </h2>
                </div>
                <span className="text-[11px] text-[#6B7280]">Platform history</span>
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  Listed {formatRelativeTime(listing.createdAtMs)}. No price or ownership changes recorded yet.
                </p>
              ) : (
                <ol className="divide-y divide-[#ECEEF2] border-t border-[#ECEEF2]">
                  {history.map((h) => (
                    <li
                      key={h.id}
                      className="py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <span className="text-[#1C1D20] font-medium">{h.summary}</span>
                      <span className="text-[#6B7280] shrink-0">
                        {formatRelativeTime(h.createdAtMs)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 text-[11px] text-[#6B7280]">
                Previous owners&apos; private details are never exposed. Records reflect platform events and are not independent authenticity verifications.
              </p>
            </section>
          </div>
        </div>

        {/* Related Wanted Requests */}
        {relatedWanted.length > 0 && (
          <section className="mt-8 pt-6 border-t border-[#ECEEF2] px-5 md:px-0">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-[#1C1D20]">
                Buyers looking for similar items
              </h2>
              <span className="text-xs text-[#6B7280]">
                Tap a request to view or respond
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedWanted.map(({ wanted, match }) => (
                <button
                  key={wanted.id}
                  type="button"
                  onClick={() => handleOpenWantedModal(wanted, match)}
                  className="pt-3 pb-1 border-t border-[#ECEEF2] hover:border-[#FF6320] text-left group transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B7280] mb-1">
                      <span className="truncate">{wanted.buyerName}</span>
                      <span className="font-semibold text-[#FF6320] shrink-0 tabular-nums">
                        {match.score}% match
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#1C1D20] group-hover:text-[#FF6320] transition-colors">
                      {wanted.title}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1 tabular-nums">
                      Budget up to {formatMoney(wanted.maxBudget, wanted.city)} ·{' '}
                      {wanted.city}
                    </p>
                    <p className="text-xs text-[#4B5563] mt-1.5 line-clamp-2">
                      {match.summaryText}
                    </p>
                  </div>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#FF6320] group-hover:underline">
                    <span>View request</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Similar Listings */}
        {similarListings.length > 0 && (
          <section className="mt-8 pt-6 border-t border-[#ECEEF2] px-5 md:px-0">
            <h2 className="text-base font-bold text-[#1C1D20] mb-4">
              Similar finds in {listing.category}
            </h2>
            <div className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x pb-1 -mx-5 px-5 md:mx-0 md:px-0 md:grid md:grid-cols-4">
              {similarListings.map((sim) => (
                <div
                  key={sim.id}
                  className="w-[44vw] sm:w-[200px] md:w-auto shrink-0 snap-start"
                >
                  <ProductCard
                    listing={sim}
                    userCity={userCity}
                    userNeighborhood={userNeighborhood}
                    isFavourite={false}
                    onToggleFavourite={onToggleFavourite}
                    onSelect={onSelectListing}
                    compact
                    layout="overlay"
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Dual-Pill CTA Bar matching Screen 3 */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#ECEEF2] px-4 pt-3 pb-safe">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          {isOwner ? (
            onEditListing && (
              <button
                type="button"
                onClick={() => onEditListing(listing)}
                className="w-full py-3.5 rounded-full bg-[#1C1D20] text-white font-bold text-sm min-h-[48px]"
              >
                Edit your listing
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={() => onContactSeller(listing)}
                className="flex-1 py-3.5 px-4 rounded-full border border-[#FF6320] text-[#FF6320] bg-white font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap min-h-[48px]"
              >
                <span>Message</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSafeMeet(listing)}
                disabled={listing.status !== 'active'}
                className="flex-1 py-3.5 px-4 rounded-full bg-[#FF6320] text-white font-semibold text-sm disabled:opacity-50 whitespace-nowrap min-h-[48px] shadow-md shadow-[#FF6320]/25"
              >
                {listing.status !== 'active'
                  ? listing.status
                  : isFree
                  ? 'Claim Item'
                  : 'Safe Meet'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Make Offer Modal */}
      {showOfferModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#1C1D20] mb-1">
              Make an offer
            </h3>
            <p className="text-xs text-[#6B7280] mb-4">
              Asking price: {formatMoney(listing.price, listing.city)}
            </p>
            <div className="flex items-center gap-2 bg-[#F7F7F8] rounded-2xl px-4 py-3 mb-4 border border-[#ECEEF2]">
              <Tag className="w-4 h-4 text-[#FF6320]" />
              <input
                type="number"
                min={1}
                value={offerAmount}
                onChange={(e) => setOfferAmount(Number(e.target.value))}
                className="w-full bg-transparent text-base font-bold text-[#1C1D20] focus:outline-none tabular-nums"
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowOfferModal(false)}
                className="flex-1 py-3 rounded-full bg-[#F5F5F7] text-sm font-semibold text-[#1C1D20]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOfferModal(false);
                  onContactSeller(listing, offerAmount);
                }}
                className="flex-1 py-3 rounded-full bg-[#FF6320] text-sm font-bold text-white"
              >
                Send Offer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Listing Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <h3 className="text-base font-bold text-[#1C1D20]">
                Report this listing
              </h3>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm mb-3"
            >
              <option>Misleading description</option>
              <option>Prohibited or unsafe item</option>
              <option>Suspected scam or spam</option>
              <option>False free listing (asking money)</option>
              <option>Inappropriate images</option>
            </select>
            <textarea
              rows={3}
              placeholder="Optional details for our moderation team..."
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm mb-4"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="flex-1 py-3 rounded-full bg-[#F5F5F7] text-sm font-semibold text-[#1C1D20]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onReportListing(listing, reportReason, reportDetails);
                  setShowReportModal(false);
                  setReportDetails('');
                  setToast('Report submitted to moderation team');
                  setTimeout(() => setToast(''), 2500);
                }}
                className="flex-1 py-3 rounded-full bg-[#1C1D20] text-sm font-bold text-white"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wanted Request Detail & Quick Respond Modal */}
      {activeWantedMatch && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] max-w-md w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#6B7280] flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="font-semibold text-[#FF6320]">
                    {activeWantedMatch.wanted.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeWantedMatch.wanted.neighborhood
                      ? `${activeWantedMatch.wanted.neighborhood}, `
                      : ''}
                    {activeWantedMatch.wanted.city}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {formatRelativeTime(activeWantedMatch.wanted.createdAtMs)}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#1C1D20] leading-snug">
                  {activeWantedMatch.wanted.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveWantedMatch(null)}
                aria-label="Close request details"
                className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#1C1D20] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#374151] leading-relaxed">
              {activeWantedMatch.wanted.description}
            </p>

            <div className="py-3 border-y border-[#ECEEF2] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#6B7280] block">Buyer</span>
                <span className="font-semibold text-[#1C1D20]">
                  {activeWantedMatch.wanted.buyerName}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] block">Max budget</span>
                <span className="font-bold text-[#1C1D20] tabular-nums">
                  {formatMoney(
                    activeWantedMatch.wanted.maxBudget,
                    activeWantedMatch.wanted.city
                  )}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] block">Preferred condition</span>
                <span className="font-semibold text-[#1C1D20]">
                  {activeWantedMatch.wanted.preferredCondition || 'Any'}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] block">ReUse Match</span>
                <span className="font-semibold text-[#FF6320]">
                  {activeWantedMatch.match.score}% (
                  {activeWantedMatch.match.reasons.join(', ')})
                </span>
              </div>
            </div>

            {!activeWantedMatch.wanted.isDemo &&
              offerableListings.length > 0 &&
              onRespondToWanted && (
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-[#1C1D20]">
                    Respond with one of your active listings
                  </label>
                  <select
                    value={selectedOfferListingId}
                    onChange={(e) => setSelectedOfferListingId(e.target.value)}
                    className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-3.5 py-2.5 text-sm"
                  >
                    {offerableListings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} (
                        {l.price === 0 ? 'Free' : formatMoney(l.price, l.city)})
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    placeholder="Optional note for the buyer..."
                    value={wantedOfferNote}
                    onChange={(e) => setWantedOfferNote(e.target.value)}
                    className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

            {activeWantedMatch.wanted.isDemo && (
              <p className="text-xs text-[#6B7280]">
                Showcase Wanted request. Open the Wanted Board to browse live buyer requests or post what you&apos;re looking for.
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {onOpenWantedRequest && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeWantedMatch.wanted;
                    setActiveWantedMatch(null);
                    onOpenWantedRequest(target);
                  }}
                  className="flex-1 py-3 px-4 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#1C1D20] hover:bg-[#ECEEF2]"
                >
                  Open on Wanted Board
                </button>
              )}
              {!activeWantedMatch.wanted.isDemo &&
                offerableListings.length > 0 &&
                onRespondToWanted && (
                  <button
                    type="button"
                    disabled={sendingWantedOffer}
                    onClick={async () => {
                      const chosen = offerableListings.find(
                        (l) => l.id === selectedOfferListingId
                      );
                      if (!chosen) return;
                      setSendingWantedOffer(true);
                      try {
                        await onRespondToWanted(
                          activeWantedMatch.wanted,
                          chosen,
                          wantedOfferNote
                        );
                        setActiveWantedMatch(null);
                        setToast('Listing offer sent to buyer!');
                        setTimeout(() => setToast(''), 2500);
                      } finally {
                        setSendingWantedOffer(false);
                      }
                    }}
                    className="flex-1 py-3 px-4 rounded-full bg-[#FF6320] text-xs font-bold text-white hover:brightness-95 disabled:opacity-50"
                  >
                    {sendingWantedOffer ? 'Sending...' : 'Send Listing Offer'}
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
