import React, { useEffect, useState } from 'react';
import { MapPin, Star, X } from 'lucide-react';
import {
  fetchReviewsForUser,
  getUserPublicProfile,
} from '../services/marketplaceService';
import type { Listing, Review, UserPublicProfile } from '../types';
import { formatMoney, formatRelativeTime } from '../utils/marketplaceLogic';

interface SellerProfileModalProps {
  sellerId: string | null;
  allListings: Listing[];
  onClose: () => void;
  onSelectListing: (listing: Listing) => void;
}

export const SellerProfileModal: React.FC<SellerProfileModalProps> = ({
  sellerId,
  allListings,
  onClose,
  onSelectListing,
}) => {
  const [seller, setSeller] = useState<UserPublicProfile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    if (!sellerId) return;
    if (sellerId.startsWith('demo-')) {
      const sample = allListings.find((l) => l.sellerId === sellerId);
      setSeller({
        uid: sellerId,
        displayName: sample?.sellerName || 'Community Seller',
        photoURL: sample?.sellerPhoto || '',
        city: sample?.city || 'Nanjing',
        neighborhood: sample?.neighborhood || '',
        bio: 'Local ReUse neighbor sharing quality pre-loved items.',
        role: 'user',
        ratingAvg: sample?.sellerRating ?? 4.9,
        ratingCount: 12,
        completedExchanges: 14,
        memberSinceMs: Date.now() - 180 * 86400000,
        updatedAtMs: Date.now(),
      });
      setReviews([]);
      return;
    }

    getUserPublicProfile(sellerId).then(setSeller).catch(() => setSeller(null));
    fetchReviewsForUser(sellerId).then(setReviews).catch(() => setReviews([]));
  }, [sellerId, allListings]);

  if (!sellerId) return null;

  const sellerListings = allListings.filter(
    (l) => l.sellerId === sellerId && l.status === 'active'
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full max-w-lg rounded-t-[28px] md:rounded-[28px] p-6 max-h-[88vh] overflow-y-auto space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#202124]">Seller Profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close seller profile"
            className="w-9 h-9 rounded-full bg-[#F7F7F7] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {seller && (
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#202124] text-white font-bold text-xl flex items-center justify-center overflow-hidden shrink-0">
              {seller.photoURL ? (
                <img
                  src={seller.photoURL}
                  alt={seller.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                seller.displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <p className="text-lg font-extrabold text-[#202124]">
                {seller.displayName}
              </p>
              <p className="text-xs text-[#6B7280] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>{seller.city}</span>
                <span aria-hidden="true">·</span>
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>
                  {(seller.ratingAvg ?? 5).toFixed(1)} ({seller.ratingCount ?? 0})
                </span>
                <span aria-hidden="true">·</span>
                <span>{seller.completedExchanges ?? 0} exchanges</span>
              </p>
            </div>
          </div>
        )}

        <div>
          <h3 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2.5">
            Active listings ({sellerListings.length})
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {sellerListings.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectListing(item);
                  onClose();
                }}
                className="bg-[#F7F7F7] rounded-2xl p-2 text-left hover:bg-[#EFEFF2]"
              >
                <img
                  src={item.images[0]}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] rounded-xl object-cover mb-2"
                />
                <p className="text-xs font-bold text-[#202124] truncate">
                  {item.title}
                </p>
                <p className="text-xs font-semibold text-[#FF6320] tabular-nums">
                  {item.listingType === 'free'
                    ? 'Free'
                    : formatMoney(item.price, item.city)}
                </p>
              </button>
            ))}
          </div>
        </div>

        {reviews.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2">
              Community Reviews
            </h3>
            <div className="space-y-2.5">
              {reviews.map((r) => (
                <div key={r.id} className="p-3 rounded-2xl bg-[#F7F7F7] text-xs">
                  <div className="flex items-center justify-between font-bold text-[#202124]">
                    <span>{r.reviewerName || 'Buyer'}</span>
                    <span className="text-amber-500">{r.rating} ★</span>
                  </div>
                  <p className="text-[#4B5563] mt-1">{r.comment}</p>
                  <span className="text-[10px] text-[#6B7280]">
                    {formatRelativeTime(r.createdAtMs)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
