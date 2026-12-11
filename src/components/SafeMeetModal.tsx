import React, { useState } from 'react';
import { Calendar, Info, MapPin, Shield, X } from 'lucide-react';
import { getSuggestedSafeMeetSpots } from '../constants/marketplace';
import type { Listing } from '../types';

interface SafeMeetModalProps {
  isOpen: boolean;
  listing: Listing;
  onClose: () => void;
  onConfirmSchedule: (details: {
    meetingLocation: string;
    meetingArea: string;
    meetingTime: string;
  }) => Promise<void>;
}

export const SafeMeetModal: React.FC<SafeMeetModalProps> = ({
  isOpen,
  listing,
  onClose,
  onConfirmSchedule,
}) => {
  const spots = getSuggestedSafeMeetSpots(listing.city);
  const [selectedSpot, setSelectedSpot] = useState(spots[0]?.name ?? '');
  const [customSpot, setCustomSpot] = useState('');
  const [meetingTime, setMeetingTime] = useState('Tomorrow, 14:00');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const isFree = listing.listingType === 'free';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = customSpot.trim() || selectedSpot;
    if (!chosen) return;
    setSubmitting(true);
    try {
      const matched = spots.find((s) => s.name === chosen);
      await onConfirmSchedule({
        meetingLocation: chosen,
        meetingArea: matched?.area || listing.neighborhood || listing.city,
        meetingTime: meetingTime.trim() || 'Flexible daytime',
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Arrange ReUse Safe Meet"
    >
      <div className="bg-white w-full max-w-lg rounded-t-[28px] md:rounded-[28px] p-5 sm:p-6 pb-safe shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#FF6320]/10 text-[#FF6320] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#202124] truncate">
                {isFree ? 'Claim via ReUse Safe Meet' : 'Arrange ReUse Safe Meet'}
              </h2>
              <p className="text-xs text-[#6B7280] truncate">{listing.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Safe Meet"
            className="w-10 h-10 rounded-full bg-[#F7F7F7] flex items-center justify-center text-[#202124] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 p-3.5 rounded-2xl bg-[#F7F7F7] border border-[#E8EAED] flex items-start gap-2.5 text-xs text-[#6B7280]">
          <Info className="w-4 h-4 text-[#FF6320] shrink-0 mt-0.5" />
          <span>
            Suggested public areas in {listing.city} are community recommendations and have not been independently inspected or verified. Never share private home addresses publicly.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-2">
              Suggested public meeting locations
            </label>
            <div className="space-y-2">
              {spots.map((spot) => {
                const active = selectedSpot === spot.name && !customSpot.trim();
                return (
                  <button
                    key={spot.name}
                    type="button"
                    onClick={() => {
                      setSelectedSpot(spot.name);
                      setCustomSpot('');
                    }}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                      active
                        ? 'border-[#FF6320] bg-[#FF6320]/5'
                        : 'border-[#E8EAED] bg-white hover:bg-[#F7F7F7]'
                    }`}
                  >
                    <MapPin
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        active ? 'text-[#FF6320]' : 'text-[#6B7280]'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#202124]">
                        {spot.name}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {spot.area} · {spot.note}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6B7280] mb-1.5">
              Or enter another public pickup location
            </label>
            <input
              type="text"
              placeholder="e.g., Campus East Gate Coffee Plaza"
              value={customSpot}
              onChange={(e) => setCustomSpot(e.target.value)}
              className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#202124] mb-1.5">
              Proposed date & time
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-[#6B7280] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={meetingTime}
                onChange={(e) => setMeetingTime(e.target.value)}
                placeholder="e.g., Saturday 15:30"
                className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-[#FF6320] text-white font-bold text-sm hover:brightness-95 transition-all disabled:opacity-60 shadow-md shadow-[#FF6320]/25"
          >
            {submitting
              ? 'Generating handover code...'
              : isFree
              ? 'Confirm Free Claim & Get Handover Code'
              : 'Create Safe Meet & Handover Code'}
          </button>
        </form>
      </div>
    </div>
  );
};
