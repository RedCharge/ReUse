import React, { useState } from 'react';
import { Heart, Star } from 'lucide-react';
import type { Listing } from '../types';
import { estimateDistanceKm, formatMoney } from '../utils/marketplaceLogic';
import { CategoryIcon } from './CategoryIcon';

export type ProductCardLayout = 'grid' | 'tall' | 'wide' | 'row' | 'overlay';

interface ProductCardProps {
  listing: Listing;
  userCity: string;
  userNeighborhood?: string;
  isFavourite: boolean;
  onToggleFavourite: (listing: Listing) => void;
  onSelect: (listing: Listing) => void;
  onSelectSeller?: (sellerId: string) => void;
  compact?: boolean;
  layout?: ProductCardLayout;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  listing,
  userCity,
  userNeighborhood,
  isFavourite,
  onToggleFavourite,
  onSelect,
  compact = false,
  layout = 'grid',
}) => {
  const [imgError, setImgError] = useState(false);
  const distKm = estimateDistanceKm(
    userCity,
    userNeighborhood,
    listing.city,
    listing.neighborhood
  );

  const primaryImage = listing.images[0];
  const hasOriginalDiscount =
    typeof listing.originalPrice === 'number' &&
    listing.originalPrice > listing.price &&
    listing.price > 0;

  const priceLabel =
    listing.listingType === 'free'
      ? 'Free'
      : formatMoney(listing.price, listing.city);

  const locationLabel = listing.neighborhood
    ? `${listing.neighborhood} · ${distKm} km`
    : `${listing.city} · ${distKm} km`;

  const eyebrowLabel =
    listing.status !== 'active'
      ? listing.status.charAt(0).toUpperCase() + listing.status.slice(1)
      : listing.listingType === 'free'
      ? 'Free Drop'
      : listing.listingType === 'bundle'
      ? listing.bundleItems && listing.bundleItems.length > 0
        ? `Bundle · ${listing.bundleItems.length} items`
        : 'Bundle set'
      : listing.category;

  const ratingLabel = (listing.sellerRating ?? 4.8).toFixed(1);

  const renderFallbackImage = () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F3F4F6] text-[#6B7280] p-4 text-center">
      <CategoryIcon
        category={listing.category}
        className="w-7 h-7 mb-1.5 text-[#1C1D20]/65"
      />
      <span className="text-[11px] font-medium text-[#6B7280] line-clamp-1">
        {listing.category}
      </span>
    </div>
  );

  // 1. Horizontal Row Layout (Free Drop & Compact Feeds)
  if (layout === 'row') {
    return (
      <article className="group flex items-center gap-4 py-3.5">
        <button
          type="button"
          onClick={() => onSelect(listing)}
          aria-label={`View ${listing.title}`}
          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-[18px] overflow-hidden bg-[#F3F4F6] shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6320]"
        >
          {primaryImage && !imgError ? (
            <img
              src={primaryImage}
              alt={listing.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            renderFallbackImage()
          )}
        </button>

        <div className="min-w-0 flex-1 flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelect(listing)}
            className="text-left min-w-0 flex-1 space-y-1 focus:outline-none"
          >
            <p className="text-[11px] font-medium text-[#6B7280] truncate">
              {eyebrowLabel} · {listing.condition}
            </p>
            <h3 className="text-sm sm:text-[15px] font-semibold text-[#1C1D20] leading-snug line-clamp-1">
              {listing.title}
            </h3>
            <div className="flex items-baseline gap-2 tabular-nums">
              <span
                className={`text-sm font-bold ${
                  listing.listingType === 'free' ? 'text-[#FF6320]' : 'text-[#1C1D20]'
                }`}
              >
                {priceLabel}
              </span>
              {hasOriginalDiscount && (
                <span className="text-xs text-[#9CA3AF] line-through">
                  {formatMoney(listing.originalPrice!, listing.city)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#6B7280] truncate tabular-nums">
              {locationLabel}
            </p>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavourite(listing);
            }}
            aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
            className="w-9 h-9 rounded-full bg-[#F7F7F8] hover:bg-[#FFF1EB] flex items-center justify-center shrink-0 transition-transform active:scale-90"
          >
            <Heart
              className={`w-4 h-4 ${
                isFavourite ? 'fill-[#FF6320] text-[#FF6320]' : 'text-[#1C1D20]/70'
              }`}
            />
          </button>
        </div>
      </article>
    );
  }

  // 2. Reference Image Overlay Tile (Exact ShopEase Recommended Tile)
  if (layout === 'overlay') {
    return (
      <article className="group flex flex-col">
        <div className="relative aspect-[4/4.5] w-full rounded-[22px] overflow-hidden bg-[#F3F4F6]">
          <button
            type="button"
            onClick={() => onSelect(listing)}
            aria-label={`View ${listing.title}`}
            className="w-full h-full block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6320]"
          >
            {primaryImage && !imgError ? (
              <img
                src={primaryImage}
                alt={listing.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            ) : (
              renderFallbackImage()
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10 pointer-events-none" />
          </button>

          {/* Top-Left Rating Pill matching 4.8 ★ */}
          <div className="absolute top-2.5 left-2.5 px-2 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums pointer-events-none">
            <span>{ratingLabel}</span>
            <Star className="w-3 h-3 fill-[#FF6320] text-[#FF6320]" />
          </div>

          {/* Top-Right Heart Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavourite(listing);
            }}
            aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center transition-transform active:scale-90 hover:bg-white shadow-sm"
          >
            <Heart
              className={`w-4 h-4 ${
                isFavourite ? 'fill-[#FF6320] text-[#FF6320]' : 'text-[#1C1D20]'
              }`}
            />
          </button>

          {/* Bottom Title + Bold Price */}
          <button
            type="button"
            onClick={() => onSelect(listing)}
            className="absolute inset-x-0 bottom-0 p-3.5 text-left text-white focus:outline-none"
          >
            <h3 className="text-xs sm:text-sm font-semibold leading-snug line-clamp-1">
              {listing.title}
            </h3>
            <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
              <span className="text-sm sm:text-base font-extrabold text-white">
                {priceLabel}
              </span>
              {hasOriginalDiscount && (
                <span className="text-[11px] text-white/70 line-through">
                  {formatMoney(listing.originalPrice!, listing.city)}
                </span>
              )}
            </div>
          </button>
        </div>
      </article>
    );
  }

  // 3. Clean Borderless Product Tile (grid / tall / wide)
  const aspectClass =
    layout === 'tall'
      ? 'aspect-[3/4]'
      : layout === 'wide'
      ? 'aspect-[16/10]'
      : 'aspect-[4/4.6]';

  return (
    <article className="group flex flex-col break-inside-avoid">
      <div
        className={`relative ${aspectClass} w-full rounded-[20px] overflow-hidden bg-[#F3F4F6]`}
      >
        <button
          type="button"
          onClick={() => onSelect(listing)}
          className="w-full h-full block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6320]"
          aria-label={`View ${listing.title}`}
        >
          {primaryImage && !imgError ? (
            <img
              src={primaryImage}
              alt={listing.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            renderFallbackImage()
          )}
        </button>

        {/* Top-left rating chip */}
        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-md text-white text-[10px] font-semibold inline-flex items-center gap-1 tabular-nums pointer-events-none">
          <span>{ratingLabel}</span>
          <Star className="w-2.5 h-2.5 fill-[#FF6320] text-[#FF6320]" />
        </div>

        {listing.status !== 'active' && (
          <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#1C1D20]/85 text-white text-[11px] font-medium capitalize pointer-events-none">
            {listing.status}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavourite(listing);
          }}
          aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center transition-transform active:scale-90 hover:bg-white shadow-sm"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isFavourite
                ? 'fill-[#FF6320] text-[#FF6320]'
                : 'text-[#1C1D20]'
            }`}
          />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(listing)}
        className="pt-2.5 text-left focus:outline-none min-w-0 space-y-0.5"
      >
        {!compact && (
          <p className="text-[11px] font-medium text-[#6B7280] truncate">
            {eyebrowLabel}
            {layout === 'wide' &&
            typeof listing.bundleSavings === 'number' &&
            listing.bundleSavings > 0
              ? ` · Save ${formatMoney(listing.bundleSavings, listing.city)}`
              : ''}
          </p>
        )}

        <h3
          className={`font-semibold text-[#1C1D20] leading-snug line-clamp-1 ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-[15px]'
          }`}
        >
          {listing.title}
        </h3>

        <div className="flex items-baseline gap-2 tabular-nums pt-0.5">
          <span
            className={`font-bold ${
              listing.listingType === 'free'
                ? 'text-[#FF6320]'
                : 'text-[#1C1D20]'
            } ${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-[15px]'}`}
          >
            {priceLabel}
          </span>
          {hasOriginalDiscount && (
            <span className="text-[11px] sm:text-xs text-[#9CA3AF] line-through">
              {formatMoney(listing.originalPrice!, listing.city)}
            </span>
          )}
        </div>

        <p className="text-[11px] text-[#6B7280] truncate tabular-nums">
          {locationLabel}
          {!compact ? ` · ${listing.condition}` : ''}
        </p>
      </button>
    </article>
  );
};
