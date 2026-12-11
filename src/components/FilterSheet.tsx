import React, { useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ChevronLeft,
  MapPin,
  RotateCcw,
  Tag,
  Wrench,
  CheckCircle2,
  PackageCheck,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CITIES,
  CONDITION_OPTIONS,
} from '../constants/marketplace';
import type { ExploreFilters } from '../types';

interface FilterSheetProps {
  isOpen: boolean;
  initialFilters: ExploreFilters;
  onClose: () => void;
  onApply: (filters: ExploreFilters) => void;
}

const DEFAULT_FILTERS: ExploreFilters = {
  query: '',
  category: 'All',
  city: 'All',
  minPrice: '',
  maxPrice: '',
  maxDistanceKm: 100,
  condition: 'All',
  listingType: 'all',
  sortBy: 'newest',
};

export const FilterSheet: React.FC<FilterSheetProps> = ({
  isOpen,
  initialFilters,
  onClose,
  onApply,
}) => {
  const [draft, setDraft] = useState<ExploreFilters>(initialFilters);

  if (!isOpen) return null;

  const conditionCards: Array<{
    value: string;
    label: string;
    icon: React.ReactNode;
  }> = [
    { value: 'Brand new', label: 'Brand new', icon: <BadgeCheck className="w-5 h-5" /> },
    { value: 'Like new', label: 'Like new', icon: <CheckCircle2 className="w-5 h-5" /> },
    { value: 'Good', label: 'Good', icon: <PackageCheck className="w-5 h-5" /> },
    { value: 'Fair', label: 'Fair', icon: <Tag className="w-5 h-5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end md:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Filters"
    >
      <div className="bg-white w-full max-w-lg md:rounded-[28px] rounded-t-[28px] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top drag pill on mobile */}
        <div className="pt-2.5 pb-1 flex justify-center md:hidden">
          <div className="w-10 h-1 rounded-full bg-[#E8EAED]" />
        </div>

        {/* Header matching Reference Image 1 */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-[#F1F3F4]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="w-10 h-10 rounded-full bg-[#F2F3F5] flex items-center justify-center text-[#202124] hover:bg-[#E8EAED] transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-[#202124]">Filters</h2>
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_FILTERS)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B7280] hover:text-[#202124] min-h-[40px] px-2"
          >
            <span>Reset</span>
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Category chips */}
          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-2.5">
              Category
            </label>
            <div className="flex flex-wrap gap-2">
              {['All', ...CATEGORY_DEFINITIONS.map((c) => c.name)].map((cat) => {
                const active = draft.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, category: cat }))}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FF6320] text-white'
                        : 'bg-[#F5F5F7] text-[#202124] border border-[#E8EAED] hover:bg-[#ECEEF2]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location selector */}
          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-2">
              Location
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#6B7280] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={draft.city}
                onChange={(e) => setDraft((d) => ({ ...d, city: e.target.value }))}
                className="w-full appearance-none bg-[#F5F5F7] border border-[#E8EAED] rounded-2xl pl-10 pr-10 py-3.5 text-sm font-medium text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              >
                <option value="All">All cities</option>
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#6B7280] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Condition 4-card grid matching Reference Image 1 */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-sm font-semibold text-[#202124]">
                Condition
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    condition:
                      d.condition === 'For parts / repair'
                        ? 'All'
                        : 'For parts / repair',
                  }))
                }
                className={`text-xs font-medium inline-flex items-center gap-1 ${
                  draft.condition === 'For parts / repair'
                    ? 'text-[#FF6320] font-semibold'
                    : 'text-[#6B7280]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                For parts / repair
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {conditionCards.map((item) => {
                const active = draft.condition === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        condition: active ? 'All' : item.value,
                      }))
                    }
                    className={`rounded-2xl py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 text-center transition-all border ${
                      active
                        ? 'bg-[#FF6320] text-white border-[#FF6320] shadow-sm'
                        : 'bg-[#F8F9FA] text-[#202124] border-[#E8EAED] hover:bg-[#F1F3F4]'
                    }`}
                  >
                    {item.icon}
                    <span className="text-[11px] font-semibold leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Availability */}
          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-2.5">
              Availability & Type
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all', label: 'All listings' },
                { id: 'sell', label: 'For sale' },
                { id: 'free', label: 'Free (ReUse Drop)' },
                { id: 'bundle', label: 'Bundle deals' },
                { id: 'recent', label: 'Recently listed' },
              ].map((opt) => {
                const active = draft.listingType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        listingType: opt.id as ExploreFilters['listingType'],
                      }))
                    }
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#FF6320] text-white'
                        : 'bg-[#F5F5F7] text-[#202124] border border-[#E8EAED]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Range From / To */}
          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-2.5">
              Price range
            </label>
            <div className="grid grid-cols-2 gap-3 items-center">
              <div className="flex items-center gap-2 bg-[#F5F5F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5">
                <span className="text-xs text-[#6B7280]">From</span>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={draft.minPrice}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      minPrice: e.target.value === '' ? '' : Number(e.target.value),
                    }))
                  }
                  className="w-full bg-transparent text-sm font-semibold text-[#202124] focus:outline-none tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2 bg-[#F5F5F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5">
                <span className="text-xs text-[#6B7280]">To</span>
                <input
                  type="number"
                  min={0}
                  placeholder="Any"
                  value={draft.maxPrice}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      maxPrice: e.target.value === '' ? '' : Number(e.target.value),
                    }))
                  }
                  className="w-full bg-transparent text-sm font-semibold text-[#202124] focus:outline-none tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Distance slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-[#202124]">
                Maximum distance
              </label>
              <span className="text-sm font-bold text-[#FF6320] tabular-nums">
                {draft.maxDistanceKm >= 500 ? 'Any distance' : `${draft.maxDistanceKm} km`}
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={500}
              step={5}
              value={draft.maxDistanceKm}
              onChange={(e) =>
                setDraft((d) => ({ ...d, maxDistanceKm: Number(e.target.value) }))
              }
              className="w-full accent-[#FF6320]"
            />
          </div>

          {/* Sort Order */}
          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-2">
              Sort order
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'newest', label: 'Newest first' },
                { id: 'nearest', label: 'Nearest first' },
                { id: 'price_asc', label: 'Lowest price' },
                { id: 'price_desc', label: 'Highest price' },
              ].map((s) => {
                const active = draft.sortBy === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        sortBy: s.id as ExploreFilters['sortBy'],
                      }))
                    }
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#202124] text-white border-[#202124]'
                        : 'bg-white text-[#202124] border-[#E8EAED]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Neon Lime CTA matching Reference Image 1 */}
        <div className="p-5 border-t border-[#F1F3F4] bg-white">
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="w-full py-3.5 rounded-full bg-[#FF6320] text-white font-bold text-sm hover:brightness-95 active:scale-[0.99] transition-all shadow-md shadow-[#FF6320]/25"
          >
            Apply filters
          </button>
        </div>
      </div>
    </div>
  );
};
