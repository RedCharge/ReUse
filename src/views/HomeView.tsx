import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Gift,
  Layers,
  MapPin,
  Search,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS, CITIES } from '../constants/marketplace';
import type { Listing, WantedRequest } from '../types';
import { estimateDistanceKm, formatMoney } from '../utils/marketplaceLogic';
import { CategoryIcon } from '../components/CategoryIcon';
import { ProductCard } from '../components/ProductCard';

interface HomeViewProps {
  listings: Listing[];
  wantedRequests: WantedRequest[];
  userCity: string;
  userNeighborhood: string;
  userName?: string;
  userPhoto?: string;
  unreadNotifications: number;
  favouriteIds: Set<string>;
  onChangeLocation: (city: string, neighborhood: string) => void;
  onOpenNotifications: () => void;
  onSearchSubmit: (query: string) => void;
  onSelectCategory: (category: string) => void;
  onSelectListing: (listing: Listing) => void;
  onToggleFavourite: (listing: Listing) => void;
  onSelectSeller: (sellerId: string) => void;
  onOpenWantedBoard: () => void;
  onOpenReUseDrop: () => void;
  onOpenBundleExplore: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  listings,
  wantedRequests,
  userCity,
  userNeighborhood,
  userName,
  userPhoto,
  unreadNotifications,
  favouriteIds,
  onChangeLocation,
  onOpenNotifications,
  onSearchSubmit,
  onSelectCategory,
  onSelectListing,
  onToggleFavourite,
  onSelectSeller,
  onOpenWantedBoard,
  onOpenReUseDrop,
  onOpenBundleExplore,
}) => {
  const [searchDraft, setSearchDraft] = useState('');
  const [selectedHomeCategory, setSelectedHomeCategory] = useState<string>('All');
  const [heroSlide, setHeroSlide] = useState(0);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const activeListings = useMemo(
    () =>
      listings.filter(
        (l) => l.status === 'active' && l.moderationStatus === 'approved'
      ),
    [listings]
  );

  const categoryThumbByName = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of activeListings) {
      if (!map[item.category] && item.images[0]) {
        map[item.category] = item.images[0];
      }
    }
    return map;
  }, [activeListings]);

  const recommended = useMemo(() => {
    const base =
      selectedHomeCategory === 'All'
        ? activeListings
        : activeListings.filter((l) => l.category === selectedHomeCategory);

    return [...base]
      .sort((a, b) => {
        const distA = estimateDistanceKm(
          userCity,
          userNeighborhood,
          a.city,
          a.neighborhood
        );
        const distB = estimateDistanceKm(
          userCity,
          userNeighborhood,
          b.city,
          b.neighborhood
        );
        const popA = (a.favoritesCount ?? 0) + (a.viewsCount ?? 0);
        const popB = (b.favoritesCount ?? 0) + (b.viewsCount ?? 0);
        return distA - distB || popB - popA;
      })
      .slice(0, 8);
  }, [activeListings, selectedHomeCategory, userCity, userNeighborhood]);

  const recentlyAdded = useMemo(
    () => [...activeListings].sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 6),
    [activeListings]
  );

  const freeItems = useMemo(
    () => activeListings.filter((l) => l.listingType === 'free').slice(0, 4),
    [activeListings]
  );

  const bundleDeals = useMemo(
    () => activeListings.filter((l) => l.listingType === 'bundle').slice(0, 4),
    [activeListings]
  );

  const spotlight =
    recommended[0] ?? activeListings[0];

  const bannerSlides = useMemo(() => {
    const slides = [
      spotlight
        ? {
            id: 'spotlight',
            eyebrow: `Featured in ${spotlight.city}`,
            title: spotlight.title,
            subtitle:
              spotlight.listingType === 'free'
                ? 'Free community giveaway nearby'
                : `${formatMoney(spotlight.price, spotlight.city)} · ${spotlight.condition}`,
            cta: 'Inspect Now',
            image: spotlight.images[0],
            onAction: () => onSelectListing(spotlight),
          }
        : {
            id: 'welcome',
            eyebrow: 'Community Marketplace',
            title: 'Give Every Item Another Life',
            subtitle: `Discover trusted local finds around ${userCity}`,
            cta: 'Explore All',
            image: '',
            onAction: () => onSearchSubmit(''),
          },
      {
        id: 'bundles',
        eyebrow: 'Bundle Deals',
        title: 'Multi-Item Sets at Better Value',
        subtitle: `${bundleDeals.length || 'Curated'} discounted bundles available nearby`,
        cta: 'View Bundles',
        image: bundleDeals[0]?.images[0] ?? spotlight?.images[0] ?? '',
        onAction: onOpenBundleExplore,
      },
      {
        id: 'drop',
        eyebrow: 'ReUse Drop',
        title: 'Free Items From Neighbors',
        subtitle: `${freeItems.length || 'Zero-cost'} community giveaways ready for pickup`,
        cta: 'Claim Free',
        image: freeItems[0]?.images[0] ?? spotlight?.images[0] ?? '',
        onAction: onOpenReUseDrop,
      },
    ];
    return slides;
  }, [
    spotlight,
    userCity,
    bundleDeals,
    freeItems,
    onSelectListing,
    onSearchSubmit,
    onOpenBundleExplore,
    onOpenReUseDrop,
  ]);

  const currentSlide = bannerSlides[heroSlide % bannerSlides.length];
  const openWantedCount = wantedRequests.filter((w) => w.status === 'open').length;

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-4 md:pt-8 pb-28 md:pb-10 space-y-7 md:space-y-10">
      {/* MOBILE TOP BAR & SEARCH (Exact Reference Layout < md) */}
      <header className="md:hidden space-y-4">
        <div className="flex items-center justify-between gap-3">
          {/* Left: User Avatar + Name & Greeting/Location */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#FF6320] to-[#FF8E57] text-white font-display font-bold text-base flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
              {userPhoto ? (
                <img
                  src={userPhoto}
                  alt={userName || 'ReUse member'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                (userName ? userName.charAt(0) : 'R').toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-[#1C1D20] truncate leading-tight">
                {userName || `${greeting}!`}
              </p>
              <button
                type="button"
                onClick={() => setShowLocationPicker(true)}
                className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#FF6320] transition-colors max-w-full"
              >
                <span className="truncate">
                  Hi Welcome · {userNeighborhood ? `${userNeighborhood}, ` : ''}
                  {userCity}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Right: Two Clean Circular Action Buttons (Bell + ReUse Drop Bag) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Open notifications"
              className="relative w-10 h-10 rounded-full bg-[#F7F7F8] border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] hover:bg-[#ECEEF2] transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#FF6320] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenReUseDrop}
              aria-label="Open ReUse Drop free giveaways"
              className="w-10 h-10 rounded-full bg-[#F7F7F8] border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] hover:bg-[#ECEEF2] transition-colors"
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Search Pill + Separate Circular Filter Button */}
        <div className="flex items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit(searchDraft);
            }}
            className="relative flex-1 min-w-0"
          >
            <Search className="w-4 h-4 text-[#6B7280] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search here..."
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-full pl-11 pr-4 py-3 text-sm text-[#1C1D20] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
          </form>
          <button
            type="button"
            onClick={() => onSearchSubmit(searchDraft)}
            aria-label="Filter listings in Explore"
            className="w-12 h-12 rounded-full bg-[#F7F7F8] border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] hover:bg-[#FFF1EB] hover:text-[#FF6320] transition-colors shrink-0"
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Coral-Orange Rounded Hero Highlight Banner */}
        <div className="relative rounded-[24px] bg-gradient-to-br from-[#FF611D] via-[#FF7B44] to-[#FF9D6E] p-5 text-white overflow-hidden shadow-[0_12px_30px_rgba(255,99,32,0.22)]">
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-[11px] font-semibold text-white/90 uppercase tracking-wider">
                {currentSlide.eyebrow}
              </p>
              <h1 className="text-lg font-extrabold leading-snug line-clamp-2">
                {currentSlide.title}
              </h1>
              <p className="text-xs text-white/90 line-clamp-2">
                {currentSlide.subtitle}
              </p>
              <button
                type="button"
                onClick={currentSlide.onAction}
                className="mt-1 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white text-[#1C1D20] text-xs font-bold shadow-sm hover:scale-[1.02] transition-transform"
              >
                <span>{currentSlide.cta}</span>
              </button>
            </div>

            {currentSlide.image && (
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[20px] overflow-hidden bg-white/20 shrink-0 shadow-md ring-2 ring-white/30">
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Interactive Slide Dots */}
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {bannerSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setHeroSlide(idx)}
                aria-label={`Show slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === heroSlide ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      {/* DESKTOP & TABLET EDITORIAL HERO SPLIT (>= md) */}
      <section className="hidden md:grid md:grid-cols-12 md:gap-8 lg:gap-12 items-stretch">
        <div className="md:col-span-6 lg:col-span-5 flex flex-col justify-between gap-6 py-2">
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-xs text-[#6B7280]">
              <span>
                {userName ? `Hi ${userName.split(' ')[0]}` : greeting}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setShowLocationPicker(true)}
                className="inline-flex items-center gap-1 font-semibold text-[#1C1D20] hover:text-[#FF6320] transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-[#FF6320]" />
                <span>
                  {userNeighborhood ? `${userNeighborhood}, ` : ''}
                  {userCity}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
              </button>
            </div>

            <h1 className="text-3xl lg:text-[42px] font-extrabold text-[#1C1D20] tracking-tight leading-[1.08] text-balance">
              Give every quality item another life nearby.
            </h1>

            <p className="text-sm lg:text-base text-[#6B7280] leading-relaxed max-w-md">
              Buy directly from neighbors, discover discounted bundles, respond to Wanted requests, or claim free community drops.
            </p>
          </div>

          <div className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit(searchDraft);
              }}
              className="flex items-center gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6B7280] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Search headphones, chairs, bundles, or free finds..."
                  className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-full pl-11 pr-24 py-3.5 text-sm text-[#1C1D20] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-5 py-2 rounded-full bg-[#FF6320] text-white text-xs font-bold hover:brightness-95 transition-all"
                >
                  Search
                </button>
              </div>
              <button
                type="button"
                onClick={() => onSearchSubmit(searchDraft)}
                aria-label="Open filters"
                className="w-12 h-12 rounded-full bg-[#F7F7F8] border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] hover:bg-[#FFF1EB] hover:text-[#FF6320] transition-colors shrink-0"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#ECEEF2] text-xs lg:text-sm">
              <button
                type="button"
                onClick={() => onSearchSubmit('')}
                className="font-semibold text-[#1C1D20] hover:text-[#FF6320] transition-colors tabular-nums"
              >
                All finds ({activeListings.length})
              </button>
              <button
                type="button"
                onClick={onOpenReUseDrop}
                className="font-medium text-[#6B7280] hover:text-[#FF6320] transition-colors tabular-nums"
              >
                Free giveaways ({freeItems.length})
              </button>
              <button
                type="button"
                onClick={onOpenWantedBoard}
                className="font-medium text-[#6B7280] hover:text-[#FF6320] transition-colors tabular-nums"
              >
                Wanted board ({openWantedCount})
              </button>
              <button
                type="button"
                onClick={onOpenBundleExplore}
                className="font-medium text-[#6B7280] hover:text-[#FF6320] transition-colors tabular-nums"
              >
                Bundles ({bundleDeals.length})
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Coral-Orange Feature Banner */}
        <div className="md:col-span-6 lg:col-span-7">
          <div className="relative w-full h-full min-h-[320px] lg:min-h-[360px] rounded-[28px] bg-gradient-to-br from-[#FF611D] via-[#FF7C44] to-[#FFA070] p-7 lg:p-9 text-white overflow-hidden flex flex-col justify-between shadow-[0_18px_45px_rgba(255,99,32,0.18)]">
            <div className="grid grid-cols-12 gap-6 items-center flex-1">
              <div className="col-span-7 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/90">
                  {currentSlide.eyebrow}
                </p>
                <h2 className="text-2xl lg:text-3xl font-extrabold leading-tight line-clamp-2">
                  {currentSlide.title}
                </h2>
                <p className="text-sm text-white/90 line-clamp-2">
                  {currentSlide.subtitle}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={currentSlide.onAction}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#1C1D20] text-xs font-bold hover:scale-[1.02] transition-transform shadow-sm"
                  >
                    <span>{currentSlide.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {currentSlide.image && (
                <div className="col-span-5">
                  <div className="aspect-square rounded-[24px] overflow-hidden bg-white/20 ring-4 ring-white/25 shadow-xl">
                    <img
                      src={currentSlide.image}
                      alt={currentSlide.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 flex items-center gap-2">
              {bannerSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setHeroSlide(idx)}
                  aria-label={`Show slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === heroSlide ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Categories Pill Strip with Circular Thumbnails (Matches Screen 2 & 3) */}
      <section aria-label="Categories">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-base md:text-lg font-bold text-[#1C1D20]">
            Categories
          </h2>
          <button
            type="button"
            onClick={() => onSearchSubmit('')}
            className="text-xs md:text-sm font-semibold text-[#6B7280] hover:text-[#FF6320] transition-colors"
          >
            See All
          </button>
        </div>

        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedHomeCategory('All')}
            className={`shrink-0 rounded-full p-1.5 pr-4 flex items-center gap-2.5 transition-all whitespace-nowrap ${
              selectedHomeCategory === 'All'
                ? 'bg-[#FF6320] text-white shadow-sm shadow-[#FF6320]/25'
                : 'bg-[#F7F7F8] border border-[#ECEEF2] text-[#1C1D20] hover:bg-[#FFF1EB]'
            }`}
          >
            <span className="w-8 h-8 rounded-full overflow-hidden bg-white/90 flex items-center justify-center shrink-0">
              {activeListings[0]?.images[0] ? (
                <img
                  src={activeListings[0].images[0]}
                  alt="All categories"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ShoppingBag className="w-4 h-4 text-[#FF6320]" />
              )}
            </span>
            <span className="text-xs font-semibold">All</span>
          </button>

          {CATEGORY_DEFINITIONS.map((cat) => {
            const active = selectedHomeCategory === cat.name;
            const thumb = categoryThumbByName[cat.name];
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedHomeCategory(cat.name)}
                className={`shrink-0 rounded-full p-1.5 pr-4 flex items-center gap-2.5 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#FF6320] text-white shadow-sm shadow-[#FF6320]/25'
                    : 'bg-[#F7F7F8] border border-[#ECEEF2] text-[#1C1D20] hover:bg-[#FFF1EB]'
                }`}
              >
                <span className="w-8 h-8 rounded-full overflow-hidden bg-white flex items-center justify-center shrink-0">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <CategoryIcon
                      category={cat.name}
                      className="w-4 h-4 text-[#1C1D20]"
                    />
                  )}
                </span>
                <span className="text-xs font-semibold">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recommended Grid: Exact 2-Column Mobile Overlay Tiles, 4-Col Desktop */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-base md:text-lg font-bold text-[#1C1D20]">
              {selectedHomeCategory === 'All'
                ? 'Recommended'
                : `${selectedHomeCategory} near ${userCity}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (selectedHomeCategory === 'All') onSearchSubmit('');
              else onSelectCategory(selectedHomeCategory);
            }}
            className="text-xs md:text-sm font-semibold text-[#6B7280] hover:text-[#FF6320] transition-colors shrink-0 whitespace-nowrap"
          >
            See All
          </button>
        </div>

        {recommended.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#6B7280]">
            No items in {selectedHomeCategory} yet.{' '}
            <button
              type="button"
              onClick={() => setSelectedHomeCategory('All')}
              className="font-semibold text-[#FF6320] hover:underline"
            >
              Show all categories
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
            {recommended.map((item) => (
              <ProductCard
                key={item.id}
                listing={item}
                userCity={userCity}
                userNeighborhood={userNeighborhood}
                isFavourite={favouriteIds.has(item.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectListing}
                onSelectSeller={onSelectSeller}
                layout="overlay"
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Added */}
      <section className="pt-2 border-t border-[#ECEEF2]">
        <div className="flex items-center justify-between gap-3 mb-4 pt-4">
          <div>
            <h2 className="text-base md:text-lg font-bold text-[#1C1D20]">
              Recently added
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Fresh listings around {userCity}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSearchSubmit('')}
            className="text-xs md:text-sm font-semibold text-[#FF6320] hover:underline shrink-0 whitespace-nowrap"
          >
            See All
          </button>
        </div>

        <div className="flex md:hidden gap-3.5 overflow-x-auto no-scrollbar snap-x pb-1 -mx-4 px-4">
          {recentlyAdded.map((item) => (
            <div
              key={item.id}
              className="w-[44vw] sm:w-[205px] shrink-0 snap-start"
            >
              <ProductCard
                listing={item}
                userCity={userCity}
                userNeighborhood={userNeighborhood}
                isFavourite={favouriteIds.has(item.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectListing}
                onSelectSeller={onSelectSeller}
                layout="tall"
              />
            </div>
          ))}
        </div>

        <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-6 gap-5">
          {recentlyAdded.map((item) => (
            <ProductCard
              key={`desk-${item.id}`}
              listing={item}
              userCity={userCity}
              userNeighborhood={userNeighborhood}
              isFavourite={favouriteIds.has(item.id)}
              onToggleFavourite={onToggleFavourite}
              onSelect={onSelectListing}
              onSelectSeller={onSelectSeller}
              layout="tall"
              compact
            />
          ))}
        </div>
      </section>

      {/* Free Items & Bundle Deals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pt-6 border-t border-[#ECEEF2]">
        <section className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FFF1EB] text-[#FF6320] flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-bold text-[#1C1D20] truncate">
                  Free items · ReUse Drop
                </h2>
                <p className="text-xs text-[#6B7280] truncate">
                  Zero-cost community giveaways
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenReUseDrop}
              className="text-xs font-semibold text-[#FF6320] hover:underline shrink-0 whitespace-nowrap"
            >
              See All
            </button>
          </div>
          {freeItems.length === 0 ? (
            <p className="text-xs text-[#6B7280] py-4">
              No free items available right now.
            </p>
          ) : (
            <div className="divide-y divide-[#ECEEF2]">
              {freeItems.slice(0, 3).map((item) => (
                <ProductCard
                  key={item.id}
                  listing={item}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  isFavourite={favouriteIds.has(item.id)}
                  onToggleFavourite={onToggleFavourite}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  layout="row"
                />
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FF6320] text-white flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-bold text-[#1C1D20] truncate">
                  Bundle deals
                </h2>
                <p className="text-xs text-[#6B7280] truncate">
                  Multi-item sets at discounted prices
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenBundleExplore}
              className="text-xs font-semibold text-[#FF6320] hover:underline shrink-0 whitespace-nowrap"
            >
              See All
            </button>
          </div>
          {bundleDeals.length === 0 ? (
            <p className="text-xs text-[#6B7280] py-4">
              No bundles listed right now.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {bundleDeals.slice(0, 2).map((item) => (
                <ProductCard
                  key={item.id}
                  listing={item}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  isFavourite={favouriteIds.has(item.id)}
                  onToggleFavourite={onToggleFavourite}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  layout="wide"
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Wanted in your area */}
      <section className="pt-6 border-t border-[#ECEEF2]">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="min-w-0">
            <h2 className="text-base md:text-lg font-bold text-[#1C1D20]">
              Wanted in your area
            </h2>
            <p className="text-xs md:text-sm text-[#6B7280] mt-0.5">
              Have something a neighbor is looking for? Reply with your listing.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWantedBoard}
            className="px-4 py-2 rounded-full bg-[#FF6320] text-white text-xs font-bold hover:brightness-95 shrink-0 whitespace-nowrap"
          >
            Post Wanted
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {wantedRequests.slice(0, 3).map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={onOpenWantedBoard}
              className="text-left pt-3.5 border-t border-[#ECEEF2] hover:border-[#FF6320] transition-colors flex flex-col justify-between gap-2.5 group"
            >
              <div>
                <p className="text-xs text-[#6B7280]">
                  <span className="font-semibold text-[#FF6320]">{w.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{w.city}</span>
                </p>
                <h3 className="text-sm md:text-base font-bold text-[#1C1D20] mt-1 group-hover:text-[#FF6320] transition-colors">
                  {w.title}
                </h3>
                <p className="text-xs text-[#6B7280] mt-1 line-clamp-2 leading-relaxed">
                  {w.description}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="font-bold text-[#1C1D20] tabular-nums">
                  Budget: {formatMoney(w.maxBudget, w.city)}
                </span>
                <span className="font-semibold text-[#FF6320] group-hover:underline">
                  Respond →
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Location Picker Modal */}
      {showLocationPicker && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#1C1D20] mb-1">
              Choose your location
            </h3>
            <p className="text-xs text-[#6B7280] mb-4">
              Used to prioritize nearby listings and Wanted requests.
            </p>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {CITIES.map((city) => (
                <div
                  key={city.name}
                  className="p-3 rounded-2xl border border-[#ECEEF2] bg-[#F7F7F8]"
                >
                  <p className="text-sm font-bold text-[#1C1D20] mb-2">
                    {city.name}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {city.neighborhoods.map((nb) => {
                      const active =
                        city.name === userCity && nb === userNeighborhood;
                      return (
                        <button
                          key={nb}
                          type="button"
                          onClick={() => {
                            onChangeLocation(city.name, nb);
                            setShowLocationPicker(false);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                            active
                              ? 'bg-[#FF6320] text-white'
                              : 'bg-white text-[#1C1D20] border border-[#ECEEF2]'
                          }`}
                        >
                          {nb}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowLocationPicker(false)}
              className="mt-4 w-full py-3 rounded-full bg-[#1C1D20] text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
