import React, { useState } from 'react';
import { ChevronLeft, Gift, Plus } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../constants/marketplace';
import type { Listing } from '../types';
import { ProductCard } from '../components/ProductCard';

interface ReUseDropViewProps {
  listings: Listing[];
  userCity: string;
  userNeighborhood: string;
  favouriteIds: Set<string>;
  onBack: () => void;
  onSelectListing: (listing: Listing) => void;
  onToggleFavourite: (listing: Listing) => void;
  onSelectSeller: (sellerId: string) => void;
  onGiveAwayItem: () => void;
}

export const ReUseDropView: React.FC<ReUseDropViewProps> = ({
  listings,
  userCity,
  userNeighborhood,
  favouriteIds,
  onBack,
  onSelectListing,
  onToggleFavourite,
  onSelectSeller,
  onGiveAwayItem,
}) => {
  const [category, setCategory] = useState('All');

  const freeListings = listings.filter(
    (l) =>
      l.listingType === 'free' &&
      l.price === 0 &&
      l.status === 'active' &&
      l.moderationStatus === 'approved' &&
      (category === 'All' || l.category === category)
  );

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-4 md:pt-8 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="md:hidden w-10 h-10 rounded-full bg-white border border-[#E8EAED] flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl md:text-2xl font-extrabold text-[#202124]">
                ReUse Drop
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1EB] text-[#FF6320] text-xs font-bold">
                100% Free
              </span>
            </div>
            <p className="text-xs text-[#6B7280]">
              Give away items without charging money — claim, arrange pickup, and confirm handover.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGiveAwayItem}
          className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-full bg-[#FF6320] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-sm shadow-[#FF6320]/25"
        >
          <Plus className="w-4 h-4" />
          <span>Give away an item</span>
        </button>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {['All', ...CATEGORY_DEFINITIONS.map((c) => c.name)].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap ${
              category === cat
                ? 'bg-[#FF6320] text-white'
                : 'bg-white text-[#202124] border border-[#E8EAED]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {freeListings.length === 0 ? (
        <div className="bg-white rounded-[26px] p-10 border border-[#E8EAED] text-center max-w-md mx-auto">
          <Gift className="w-8 h-8 text-[#FF6320] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#202124]">
            No free items in {category} right now
          </h2>
          <p className="text-xs text-[#6B7280] mt-1 mb-4">
            Be the first neighbor to give away an unused item in this category.
          </p>
          <button
            type="button"
            onClick={onGiveAwayItem}
            className="px-5 py-2.5 rounded-full bg-[#FF6320] text-white text-xs font-bold"
          >
            Post a free item
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {freeListings[0] && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5">
                <ProductCard
                  listing={freeListings[0]}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  isFavourite={favouriteIds.has(freeListings[0].id)}
                  onToggleFavourite={onToggleFavourite}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  layout="overlay"
                />
              </div>
              {freeListings.length > 1 && (
                <div className="lg:col-span-7 divide-y divide-[#E8EAED]">
                  {freeListings.slice(1, 4).map((item) => (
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
            </div>
          )}

          {freeListings.length > 4 && (
            <div className="columns-2 md:columns-3 lg:columns-4 gap-3.5 pt-4 border-t border-[#E8EAED]">
              {freeListings.slice(4).map((item, idx) => (
                <div key={item.id} className="break-inside-avoid mb-5">
                  <ProductCard
                    listing={item}
                    userCity={userCity}
                    userNeighborhood={userNeighborhood}
                    isFavourite={favouriteIds.has(item.id)}
                    onToggleFavourite={onToggleFavourite}
                    onSelect={onSelectListing}
                    onSelectSeller={onSelectSeller}
                    layout={idx % 2 === 0 ? 'tall' : 'grid'}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
