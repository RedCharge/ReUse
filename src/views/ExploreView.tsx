import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Columns2,
  LayoutGrid,
  List,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CITIES,
  CONDITION_OPTIONS,
} from '../constants/marketplace';
import type { ExploreFilters, Listing, SavedSearch } from '../types';
import { estimateDistanceKm } from '../utils/marketplaceLogic';
import { FilterSheet } from '../components/FilterSheet';
import { ProductCard } from '../components/ProductCard';

interface ExploreViewProps {
  listings: Listing[];
  recentlyViewed: Listing[];
  savedSearches: SavedSearch[];
  filters: ExploreFilters;
  userCity: string;
  userNeighborhood: string;
  favouriteIds: Set<string>;
  onChangeFilters: (next: ExploreFilters) => void;
  onSaveSearch: (filters: ExploreFilters) => Promise<void>;
  onDeleteSavedSearch: (id: string) => Promise<void>;
  onSelectListing: (listing: Listing) => void;
  onToggleFavourite: (listing: Listing) => void;
  onSelectSeller: (sellerId: string) => void;
  onOpenWantedBoard: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  listings,
  recentlyViewed,
  savedSearches,
  filters,
  userCity,
  userNeighborhood,
  favouriteIds,
  onChangeFilters,
  onSaveSearch,
  onDeleteSavedSearch,
  onSelectListing,
  onToggleFavourite,
  onSelectSeller,
  onOpenWantedBoard,
}) => {
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [viewLayout, setViewLayout] = useState<'masonry' | 'grid' | 'list'>('masonry');
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSearchNote, setAiSearchNote] = useState('');
  const searchCacheRef = useRef<Map<string, Partial<ExploreFilters>>>(new Map());

  const handleSmartSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = filters.query.trim();
    if (!raw || raw.split(/\s+/).length < 2) {
      // Short single-word searches run instantaneously with local filtering (zero API cost)
      setAiSearchNote('');
      return;
    }

    const cacheKey = raw.toLowerCase();
    const cached = searchCacheRef.current.get(cacheKey);
    if (cached) {
      onChangeFilters({ ...filters, ...cached });
      setAiSearchNote(`Smart filters applied for "${raw}".`);
      return;
    }

    setAiSearching(true);
    setAiSearchNote('');
    try {
      const res = await fetch('/api/ai/natural-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: raw }),
      });
      if (!res.ok) {
        setAiSearchNote('Showing standard keyword results.');
        return;
      }
      const data = (await res.json()) as {
        query?: string;
        category?: string;
        maxPrice?: number | null;
        condition?: string;
        listingType?: ExploreFilters['listingType'];
        city?: string;
        fallback?: boolean;
      };
      if (data.fallback) {
        setAiSearchNote('Showing standard keyword results.');
        return;
      }

      const patch: Partial<ExploreFilters> = {
        query: typeof data.query === 'string' ? data.query : raw,
        category: data.category || 'All',
        condition: data.condition || 'All',
        listingType: data.listingType || 'all',
        maxPrice: typeof data.maxPrice === 'number' ? data.maxPrice : '',
        city: data.city && data.city !== 'All' ? data.city : 'All',
      };
      searchCacheRef.current.set(cacheKey, patch);
      onChangeFilters({ ...filters, ...patch });

      const summaryParts = [
        patch.category !== 'All' ? patch.category : null,
        patch.listingType === 'free' ? 'Free items' : null,
        patch.maxPrice !== '' ? `max ${patch.maxPrice}` : null,
        patch.condition !== 'All' ? patch.condition : null,
        patch.city !== 'All' ? patch.city : null,
      ].filter(Boolean);

      setAiSearchNote(
        summaryParts.length > 0
          ? `Smart filters applied: ${summaryParts.join(' · ')}`
          : `Smart search matched keywords for "${patch.query}".`
      );
    } catch {
      setAiSearchNote('Showing standard keyword results.');
    } finally {
      setAiSearching(false);
    }
  };

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const list = listings.filter((l) => {
      if (l.moderationStatus !== 'approved' || l.status !== 'active') return false;
      if (filters.category !== 'All' && l.category !== filters.category) return false;
      if (filters.city !== 'All' && l.city !== filters.city) return false;
      if (filters.condition !== 'All' && l.condition !== filters.condition) return false;

      if (filters.listingType === 'free' && l.listingType !== 'free') return false;
      if (filters.listingType === 'bundle' && l.listingType !== 'bundle') return false;
      if (filters.listingType === 'sell' && l.listingType !== 'sell') return false;
      if (filters.listingType === 'recent' && l.createdAtMs < sevenDaysAgo) return false;

      if (filters.minPrice !== '' && l.price < filters.minPrice) return false;
      if (filters.maxPrice !== '' && l.price > filters.maxPrice) return false;

      if (filters.maxDistanceKm < 500) {
        const dist = estimateDistanceKm(
          userCity,
          userNeighborhood,
          l.city,
          l.neighborhood
        );
        if (dist > filters.maxDistanceKm) return false;
      }

      if (q) {
        const hay = `${l.title} ${l.description} ${l.category} ${l.city} ${(l.keywords ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (filters.sortBy === 'price_asc') return a.price - b.price;
      if (filters.sortBy === 'price_desc') return b.price - a.price;
      if (filters.sortBy === 'nearest') {
        return (
          estimateDistanceKm(userCity, userNeighborhood, a.city, a.neighborhood) -
          estimateDistanceKm(userCity, userNeighborhood, b.city, b.neighborhood)
        );
      }
      return b.createdAtMs - a.createdAtMs;
    });
  }, [listings, filters, userCity, userNeighborhood]);

  const activeFilterCount =
    (filters.category !== 'All' ? 1 : 0) +
    (filters.city !== 'All' ? 1 : 0) +
    (filters.condition !== 'All' ? 1 : 0) +
    (filters.minPrice !== '' || filters.maxPrice !== '' ? 1 : 0) +
    (filters.maxDistanceKm < 500 ? 1 : 0);

  const resetAll = () =>
    onChangeFilters({
      query: '',
      category: 'All',
      city: 'All',
      minPrice: '',
      maxPrice: '',
      maxDistanceKm: 500,
      condition: 'All',
      listingType: 'all',
      sortBy: 'newest',
    });

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-4 md:pt-8 pb-28 md:pb-8 space-y-6">
      {/* Top Toolbar: Format Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            {
              id: 'all',
              label: `All (${listings.filter((l) => l.status === 'active').length})`,
            },
            { id: 'sell', label: 'For Sale' },
            { id: 'free', label: 'Free · Drop' },
            { id: 'bundle', label: 'Bundles' },
            { id: 'recent', label: 'Recent' },
          ].map((tab) => {
            const active = filters.listingType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    listingType: tab.id as ExploreFilters['listingType'],
                  })
                }
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#FF6320] text-white'
                    : 'bg-white text-[#1C1D20] border border-[#ECEEF2] hover:bg-[#F7F7F8]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenWantedBoard}
            className="px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap bg-[#1C1D20] text-white hover:bg-[#FF6320] transition-colors"
          >
            Wanted Board
          </button>
        </div>

        <div className="flex flex-col gap-1.5 lg:w-[460px]">
          <div className="flex items-center gap-2">
            <form onSubmit={handleSmartSearch} className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={filters.query}
                onChange={(e) => {
                  onChangeFilters({ ...filters, query: e.target.value });
                  if (!e.target.value.trim()) setAiSearchNote('');
                }}
                placeholder='Search or try "desk under 200"...'
                className="w-full bg-white border border-[#ECEEF2] rounded-full pl-10 sm:pl-11 pr-20 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
              <button
                type="submit"
                disabled={aiSearching || !filters.query.trim()}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 px-3 rounded-full bg-[#1C1D20] text-white text-[11px] font-semibold hover:bg-[#FF6320] transition-colors disabled:opacity-40 inline-flex items-center gap-1 whitespace-nowrap"
              >
                {aiSearching ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : null}
                <span>{aiSearching ? 'Parsing' : 'Go'}</span>
              </button>
            </form>
          <button
            type="button"
            onClick={() => setFilterSheetOpen(true)}
            aria-label="Open filters"
            className="lg:hidden relative w-10 h-10 rounded-full bg-white border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] hover:bg-[#F7F7F8] shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {activeFilterCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#FF6320] ring-2 ring-white" />
            )}
          </button>
          <button
            type="button"
            onClick={async () => {
              await onSaveSearch(filters);
              setJustSaved(true);
              setTimeout(() => setJustSaved(false), 2000);
            }}
            aria-label="Save current search"
            className="h-10 px-4 rounded-full bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1C1D20] inline-flex items-center gap-1.5 hover:bg-[#F7F7F8] shrink-0"
          >
            {justSaved ? (
              <>
                <BookmarkCheck className="w-4 h-4 text-[#FF6320]" />
                <span className="hidden sm:inline">Saved</span>
              </>
            ) : (
              <>
                <Bookmark className="w-4 h-4" />
                <span className="hidden sm:inline">Save</span>
              </>
            )}
            </button>
          </div>
          {aiSearchNote && (
            <div className="flex items-center justify-between gap-2 px-3 text-[11px] text-[#6B7280]">
              <span className="truncate">{aiSearchNote}</span>
              <button
                type="button"
                onClick={() => {
                  setAiSearchNote('');
                  resetAll();
                }}
                className="text-[#FF6320] font-semibold shrink-0 hover:underline"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Saved Searches Strip */}
      {savedSearches.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-xs font-semibold text-[#6B7280] shrink-0">
            Saved:
          </span>
          {savedSearches.map((s) => (
            <div
              key={s.id}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E8EAED] pl-3 pr-1.5 py-1 shrink-0"
            >
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    query: s.query || '',
                    category: s.category || 'All',
                    city: s.city || 'All',
                    maxPrice: s.maxPrice ?? '',
                    condition: s.condition || 'All',
                    listingType:
                      (s.listingType as ExploreFilters['listingType']) || 'all',
                  })
                }
                className="text-xs font-medium text-[#202124]"
              >
                {s.label}
              </button>
              <button
                type="button"
                onClick={() => onDeleteSavedSearch(s.id)}
                aria-label="Remove saved search"
                className="w-5 h-5 rounded-full flex items-center justify-center text-[#6B7280] hover:text-[#202124]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* DESKTOP 2-COLUMN DISCOVERY WORKSPACE */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-10 items-start">
        {/* Desktop Persistent Sticky Filter Sidebar (lg+) */}
        <aside
          aria-label="Explore filters"
          className="hidden lg:block lg:col-span-3 sticky top-24 pr-6 border-r border-[#E5E7EB] space-y-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#202124]">Filters</h2>
            {(activeFilterCount > 0 || filters.query) && (
              <button
                type="button"
                onClick={resetAll}
                className="text-xs font-semibold text-[#FF6320] hover:underline"
              >
                Reset all
              </button>
            )}
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Category
            </h3>
            <div className="space-y-0.5 max-h-60 overflow-y-auto pr-1">
              {['All', ...CATEGORY_DEFINITIONS.map((c) => c.name)].map((cat) => {
                const active = filters.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      onChangeFilters({ ...filters, category: cat })
                    }
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between ${
                      active
                        ? 'bg-[#FFF1EB] text-[#FF6320] font-bold'
                        : 'text-[#1C1D20] hover:bg-[#F7F7F8]'
                    }`}
                  >
                    <span>{cat}</span>
                    {active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF6320]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* City */}
          <div className="space-y-2 pt-4 border-t border-[#E5E7EB]">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              City
            </label>
            <select
              value={filters.city}
              onChange={(e) =>
                onChangeFilters({ ...filters, city: e.target.value })
              }
              className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-medium text-[#1C1D20] focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            >
              <option value="All">All cities</option>
              {CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Condition */}
          <div className="space-y-2 pt-4 border-t border-[#E5E7EB]">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Condition
            </label>
            <select
              value={filters.condition}
              onChange={(e) =>
                onChangeFilters({ ...filters, condition: e.target.value })
              }
              className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-medium text-[#1C1D20] focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            >
              <option value="All">Any condition</option>
              {CONDITION_OPTIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range */}
          <div className="space-y-2 pt-4 border-t border-[#E5E7EB]">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Price range
            </span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={filters.minPrice}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    minPrice:
                      e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={filters.maxPrice}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    maxPrice:
                      e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
            </div>
          </div>

          {/* Distance */}
          <div className="space-y-2 pt-4 border-t border-[#E5E7EB]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#6B7280]">
                Distance
              </span>
              <span className="font-semibold text-[#FF6320] tabular-nums">
                {filters.maxDistanceKm >= 500
                  ? 'Anywhere'
                  : `Within ${filters.maxDistanceKm} km`}
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={500}
              step={5}
              value={filters.maxDistanceKm}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  maxDistanceKm: Number(e.target.value),
                })
              }
              className="w-full accent-[#FF6320]"
            />
          </div>
        </aside>

        {/* Main Feed Column */}
        <div className="lg:col-span-9 space-y-5">
          {/* Active Removable Filter Chips */}
          {(activeFilterCount > 0 || filters.query) && (
            <div className="flex items-center gap-2 flex-wrap">
              {filters.category !== 'All' && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, category: 'All' })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFEFF2] text-xs font-medium text-[#202124]"
                >
                  <span>Category: {filters.category}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {filters.city !== 'All' && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, city: 'All' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFEFF2] text-xs font-medium text-[#202124]"
                >
                  <span>Location: {filters.city}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {filters.condition !== 'All' && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, condition: 'All' })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFEFF2] text-xs font-medium text-[#202124]"
                >
                  <span>Condition: {filters.condition}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {(filters.minPrice !== '' || filters.maxPrice !== '') && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, minPrice: '', maxPrice: '' })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFEFF2] text-xs font-medium text-[#202124]"
                >
                  <span>
                    Price: {filters.minPrice || 0}–{filters.maxPrice || 'Any'}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAll}
                className="text-xs font-semibold text-[#FF6320] px-2"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Result Count, Layout Switcher & Sort Quick Picker */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs md:text-sm font-medium text-[#6B7280] tabular-nums">
              {filtered.length} listing{filtered.length === 1 ? '' : 's'} found
            </p>

            <div className="flex items-center gap-2.5">
              <div
                className="inline-flex items-center p-1 rounded-full bg-white border border-[#E8EAED]"
                role="group"
                aria-label="Choose layout"
              >
                <button
                  type="button"
                  onClick={() => setViewLayout('masonry')}
                  aria-label="Staggered masonry layout"
                  title="Editorial masonry"
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    viewLayout === 'masonry'
                      ? 'bg-[#202124] text-white'
                      : 'text-[#6B7280] hover:text-[#202124]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout('grid')}
                  aria-label="Grid layout"
                  title="Clean grid"
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    viewLayout === 'grid'
                      ? 'bg-[#202124] text-white'
                      : 'text-[#6B7280] hover:text-[#202124]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout('list')}
                  aria-label="List layout"
                  title="Editorial list"
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    viewLayout === 'list'
                      ? 'bg-[#202124] text-white'
                      : 'text-[#6B7280] hover:text-[#202124]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              <select
                aria-label="Sort results"
                value={filters.sortBy}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    sortBy: e.target.value as ExploreFilters['sortBy'],
                  })
                }
                className="bg-transparent text-xs font-semibold text-[#202124] focus:outline-none"
              >
                <option value="newest">Sort: Newest</option>
                <option value="nearest">Sort: Nearest</option>
                <option value="price_asc">Sort: Lowest price</option>
                <option value="price_desc">Sort: Highest price</option>
              </select>
            </div>
          </div>

          {/* Main Multi-Layout Feed or Empty State */}
          {filtered.length === 0 ? (
            <div className="bg-white rounded-[26px] border border-[#E8EAED] p-10 text-center max-w-lg mx-auto my-8">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F7F7] flex items-center justify-center mx-auto mb-3 text-[#202124]">
                <Search className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#202124]">
                No matching listings found
              </h3>
              <p className="text-xs text-[#6B7280] mt-1 mb-5">
                Try widening your distance or budget, or post a Wanted request so nearby sellers can reach out to you.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetAll}
                  className="px-5 py-2.5 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#202124]"
                >
                  Reset filters
                </button>
                <button
                  type="button"
                  onClick={onOpenWantedBoard}
                  className="px-5 py-2.5 rounded-full bg-[#FF6320] text-xs font-bold text-white hover:opacity-95"
                >
                  Post a Wanted request
                </button>
              </div>
            </div>
          ) : viewLayout === 'list' ? (
            <div className="divide-y divide-[#E8EAED]">
              {filtered.map((item) => (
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
          ) : viewLayout === 'grid' ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-3.5 gap-y-6 md:gap-6">
              {filtered.map((item) => (
                <ProductCard
                  key={item.id}
                  listing={item}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  isFavourite={favouriteIds.has(item.id)}
                  onToggleFavourite={onToggleFavourite}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  layout="grid"
                />
              ))}
            </div>
          ) : (
            <div className="columns-2 md:columns-3 gap-3.5 md:gap-6">
              {filtered.map((item, idx) => (
                <div key={item.id} className="break-inside-avoid mb-5 md:mb-6">
                  <ProductCard
                    listing={item}
                    userCity={userCity}
                    userNeighborhood={userNeighborhood}
                    isFavourite={favouriteIds.has(item.id)}
                    onToggleFavourite={onToggleFavourite}
                    onSelect={onSelectListing}
                    onSelectSeller={onSelectSeller}
                    layout={
                      item.listingType === 'bundle'
                        ? 'wide'
                        : idx % 3 === 0
                        ? 'tall'
                        : 'grid'
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recently Viewed Horizontal Rail / Desktop Grid */}
      {recentlyViewed.length > 0 && (
        <section className="pt-6 border-t border-[#E8EAED]">
          <h2 className="text-base md:text-lg font-bold text-[#202124] mb-4">
            Recently viewed
          </h2>
          <div className="flex md:grid md:grid-cols-3 lg:grid-cols-6 gap-3.5 md:gap-5 overflow-x-auto no-scrollbar snap-x pb-1 -mx-4 px-4 md:mx-0 md:px-0">
            {recentlyViewed.slice(0, 6).map((item) => (
              <div
                key={`rv-${item.id}`}
                className="w-[40vw] sm:w-[190px] md:w-auto shrink-0 snap-start"
              >
                <ProductCard
                  listing={item}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  isFavourite={favouriteIds.has(item.id)}
                  onToggleFavourite={onToggleFavourite}
                  onSelect={onSelectListing}
                  compact
                  layout="grid"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <FilterSheet
        isOpen={filterSheetOpen}
        initialFilters={filters}
        onClose={() => setFilterSheetOpen(false)}
        onApply={onChangeFilters}
      />
    </div>
  );
};
