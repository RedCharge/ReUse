import React, { useEffect, useRef, useState } from 'react';
import { sendEmailVerification, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Edit3,
  FileText,
  Gift,
  Heart,
  HelpCircle,
  Lightbulb,
  LogOut,
  MapPin,
  Megaphone,
  MoreHorizontal,
  Package,
  ReceiptText,
  Shield,
  ShieldCheck,
  SquarePen,
  Star,
  Trash2,
} from 'lucide-react';
import { auth } from '../firebase';
import { CITIES } from '../constants/marketplace';
import {
  confirmHandover,
  fetchReviewsForUser,
  seedCommunityDemoListings,
  submitReview,
  subscribeUserTransactions,
  updatePrivateSettings,
  updateUserProfile,
} from '../services/marketplaceService';
import type {
  Favourite,
  Listing,
  ListingStatus,
  Review,
  SavedSearch,
  Transaction,
  UserPrivateInfo,
  UserPublicProfile,
  WantedRequest,
} from '../types';
import {
  computeReuseMatch,
  formatMoney,
  formatRelativeTime,
  getRescueSuggestions,
  scrollToTop,
} from '../utils/marketplaceLogic';

interface ProfileViewProps {
  profile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
  isAdmin: boolean;
  emailVerified: boolean;
  myListings: Listing[];
  allListings: Listing[];
  wantedRequests: WantedRequest[];
  favourites: Favourite[];
  savedSearches: SavedSearch[];
  onRequireAuth: () => void;
  onRefreshData: () => Promise<void>;
  onEditListing: (listing: Listing) => void;
  onUpdateListingStatus: (listing: Listing, status: ListingStatus) => Promise<void>;
  onQuickRescuePriceDrop: (listing: Listing) => Promise<void>;
  onQuickRescueMakeFree: (listing: Listing) => Promise<void>;
  onDismissRescue: (listing: Listing) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
  onSelectListing: (listing: Listing) => void;
  onApplySavedSearch: (s: SavedSearch) => void;
  onDeleteSavedSearch: (id: string) => Promise<void>;
  onOpenWantedBoard: () => void;
  onOpenAdmin: () => void;
  onProfileUpdated: (next: UserPublicProfile, priv: UserPrivateInfo) => void;
}

type ProfileSection =
  | 'listings'
  | 'transactions'
  | 'address'
  | 'favourites'
  | 'wanted'
  | 'saved'
  | 'notifications'
  | 'privacy'
  | 'help'
  | 'guidelines';

const SECTION_LABELS: Record<ProfileSection, string> = {
  address: 'Address Book & Profile',
  listings: 'My Listings',
  transactions: 'Exchanges & Order History',
  favourites: 'Favourites',
  wanted: 'My Wanted Requests',
  saved: 'Saved Searches',
  notifications: 'Notifications',
  privacy: 'Privacy & Security',
  help: 'Get Help & Safe Meet Guide',
  guidelines: 'Terms & Community Guidelines',
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  privateInfo,
  isAdmin,
  emailVerified,
  myListings,
  allListings,
  wantedRequests,
  favourites,
  savedSearches,
  onRequireAuth,
  onRefreshData,
  onEditListing,
  onUpdateListingStatus,
  onQuickRescuePriceDrop,
  onQuickRescueMakeFree,
  onDismissRescue,
  onDeleteListing,
  onSelectListing,
  onApplySavedSearch,
  onDeleteSavedSearch,
  onOpenWantedBoard,
  onOpenAdmin,
  onProfileUpdated,
}) => {
  // On desktop, 'listings' is shown in the right workspace; on mobile, null shows the clean grouped menu first.
  const [section, setSection] = useState<ProfileSection>('listings');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewingTx, setReviewingTx] = useState<Transaction | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [toast, setToast] = useState('');

  // Editable profile & settings state
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [city, setCity] = useState(profile?.city ?? 'Nanjing');
  const [neighborhood, setNeighborhood] = useState(profile?.neighborhood ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [rescueDelayDays, setRescueDelayDays] = useState(
    privateInfo?.rescueDelayDays ?? 7
  );

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setCity(profile.city);
    setNeighborhood(profile.neighborhood ?? '');
    setBio(profile.bio ?? '');
    setRescueDelayDays(privateInfo?.rescueDelayDays ?? 7);
  }, [profile?.uid, privateInfo?.rescueDelayDays]);

  useEffect(() => {
    if (!profile?.uid) {
      setTransactions([]);
      setReviews([]);
      return;
    }
    const unsubTx = subscribeUserTransactions(profile.uid, setTransactions);
    fetchReviewsForUser(profile.uid).then(setReviews).catch(() => {});
    return () => {
      unsubTx();
    };
  }, [profile?.uid]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [moreMenuOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const openSection = (target: ProfileSection) => {
    scrollToTop();
    setSection(target);
    setMobileDetailOpen(true);
    setMoreMenuOpen(false);
  };

  if (!profile) {
    return (
      <div className="min-h-[calc(100dvh-4rem)] bg-[#F7F7F8] px-4 pt-12 pb-28 flex items-start justify-center">
        <div className="max-w-md w-full bg-white rounded-[26px] p-8 border border-[#ECEEF2] text-center shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
          <div className="w-14 h-14 rounded-2xl bg-[#FF6320] text-white font-display font-extrabold text-2xl flex items-center justify-center mx-auto mb-4">
            R
          </div>
          <h1 className="text-xl font-extrabold text-[#1C1D20]">
            Your ReUse Profile
          </h1>
          <p className="text-sm text-[#6B7280] mt-1.5 mb-6 leading-relaxed">
            Sign in to manage listings, track favourites and price drops, confirm Safe Meet handovers, and edit your neighborhood address.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="w-full py-3.5 px-6 rounded-full bg-[#FF6320] text-white font-bold text-sm hover:opacity-95 transition-opacity"
          >
            Sign in or Create Account
          </button>
        </div>
      </div>
    );
  }

  const myWanted = wantedRequests.filter((w) => w.buyerId === profile.uid);
  const activeListingsCount = myListings.filter((l) => l.status === 'active').length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile(profile.uid, {
        displayName: displayName.trim() || profile.displayName,
        city,
        neighborhood,
        bio,
      });
      if (privateInfo) {
        await updatePrivateSettings(profile.uid, { rescueDelayDays });
        onProfileUpdated(
          {
            ...profile,
            displayName: displayName.trim() || profile.displayName,
            city,
            neighborhood,
            bio,
          },
          { ...privateInfo, rescueDelayDays }
        );
      }
      showToast('Profile & address saved');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setMoreMenuOpen(false);
    try {
      await seedCommunityDemoListings(profile);
      await onRefreshData();
      showToast('Demo listings saved to Firestore');
    } finally {
      setSeeding(false);
    }
  };

  const primaryMenuItems: {
    id: ProfileSection;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'address',
      title: 'Address Book',
      subtitle: `${profile.neighborhood ? `${profile.neighborhood}, ` : ''}${profile.city}`,
      icon: <MapPin className="w-[18px] h-[18px]" />,
    },
    {
      id: 'transactions',
      title: 'Order & Exchange History',
      subtitle:
        transactions.length > 0
          ? `${transactions.length} Safe Meet exchange${transactions.length === 1 ? '' : 's'}`
          : 'View your past handovers',
      icon: <ReceiptText className="w-[18px] h-[18px]" />,
    },
    {
      id: 'listings',
      title: 'My Listings',
      subtitle: `${activeListingsCount} active · ${myListings.length} total`,
      icon: <Package className="w-[18px] h-[18px]" />,
    },
    {
      id: 'favourites',
      title: 'Saved & Watchlist',
      subtitle: `${favourites.length} saved item${favourites.length === 1 ? '' : 's'}`,
      icon: <Heart className="w-[18px] h-[18px]" />,
    },
    {
      id: 'wanted',
      title: 'Wanted Requests',
      subtitle: `${myWanted.length} posted request${myWanted.length === 1 ? '' : 's'}`,
      icon: <Megaphone className="w-[18px] h-[18px]" />,
    },
    {
      id: 'saved',
      title: 'Saved Searches',
      subtitle: `${savedSearches.length} alert filter${savedSearches.length === 1 ? '' : 's'}`,
      icon: <Bookmark className="w-[18px] h-[18px]" />,
    },
    {
      id: 'notifications',
      title: 'Notifications',
      subtitle: 'Price drops, Safe Meet & Rescue alerts',
      icon: <Bell className="w-[18px] h-[18px]" />,
    },
  ];

  const secondaryMenuItems: {
    id: string;
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    onClick: () => void;
    active?: boolean;
    tone?: 'danger' | 'default';
  }[] = [
    ...(isAdmin
      ? [
          {
            id: 'admin',
            title: 'Moderation Console',
            subtitle: 'Reports, listings & users',
            icon: <ShieldCheck className="w-[18px] h-[18px]" />,
            onClick: () => {
              setMoreMenuOpen(false);
              onOpenAdmin();
            },
          },
        ]
      : []),
    {
      id: 'help',
      title: 'Get Help & Safe Meet',
      icon: <HelpCircle className="w-[18px] h-[18px]" />,
      active: section === 'help',
      onClick: () => openSection('help'),
    },
    {
      id: 'privacy',
      title: 'Privacy & Security',
      icon: <Shield className="w-[18px] h-[18px]" />,
      active: section === 'privacy',
      onClick: () => openSection('privacy'),
    },
    {
      id: 'guidelines',
      title: 'Terms & Conditions',
      icon: <FileText className="w-[18px] h-[18px]" />,
      active: section === 'guidelines',
      onClick: () => openSection('guidelines'),
    },
    {
      id: 'logout',
      title: 'Log out',
      icon: <LogOut className="w-[18px] h-[18px]" />,
      tone: 'danger',
      onClick: () => signOut(auth),
    },
  ];

  const renderSectionWorkspace = () => {
    if (section === 'listings') {
      return (
        <div className="space-y-4">
          {myListings.length === 0 ? (
            <div className="bg-white rounded-[24px] p-10 border border-[#ECEEF2] text-center">
              <Package className="w-8 h-8 text-[#6B7280] mx-auto mb-2.5" />
              <p className="text-sm font-bold text-[#1C1D20]">
                No listings published yet
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Tap Sell in the navigation to list an item, bundle, or free ReUse Drop.
              </p>
            </div>
          ) : (
            myListings.map((item) => {
              const matchingWantedCount = wantedRequests.filter(
                (w) => computeReuseMatch(item, w) !== null
              ).length;
              const rescueList =
                privateInfo?.notificationPrefs.rescueAlerts !== false
                  ? getRescueSuggestions(
                      item,
                      matchingWantedCount,
                      privateInfo?.rescueDelayDays ?? 7
                    )
                  : [];

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-[22px] p-4 border border-[#ECEEF2] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <button
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="flex items-center gap-3.5 text-left min-w-0"
                    >
                      <img
                        src={item.images[0]}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-[#F7F7F8]"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C1D20] truncate">
                          {item.title}
                        </p>
                        <p className="text-xs font-semibold text-[#FF6320] tabular-nums">
                          {item.listingType === 'free'
                            ? 'Free · ReUse Drop'
                            : formatMoney(item.price, item.city)}
                        </p>
                        <p className="text-[11px] text-[#6B7280] capitalize">
                          Status: {item.status} · {item.category}
                        </p>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label="Listing status"
                        value={item.status}
                        onChange={(e) =>
                          onUpdateListingStatus(
                            item,
                            e.target.value as ListingStatus
                          )
                        }
                        className="bg-[#F7F7F8] border border-[#ECEEF2] rounded-full px-3 py-1.5 text-xs font-semibold text-[#1C1D20]"
                      >
                        <option value="active">Active</option>
                        <option value="reserved">Reserved</option>
                        <option value="sold">Sold</option>
                        <option value="collected">Collected</option>
                        <option value="unavailable">Unavailable</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onEditListing(item)}
                        className="px-3 py-1.5 rounded-full bg-[#F7F7F8] text-xs font-semibold text-[#1C1D20] inline-flex items-center gap-1 hover:bg-[#ECEEF2]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteListing(item.id)}
                        aria-label="Delete listing"
                        className="p-2 rounded-full bg-red-50 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {rescueList.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-[#F7F7F8] border border-[#ECEEF2] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#FF6320] inline-flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          ReUse Rescue — Help this item find a new owner
                        </span>
                        <button
                          type="button"
                          onClick={() => onDismissRescue(item)}
                          className="text-[11px] text-[#6B7280] hover:underline"
                        >
                          Dismiss
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {rescueList.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() => {
                              if (sug.action === 'reduce_price') {
                                onQuickRescuePriceDrop(item);
                              } else if (sug.action === 'give_away') {
                                onQuickRescueMakeFree(item);
                              } else if (sug.action === 'respond_wanted') {
                                onOpenWantedBoard();
                              } else {
                                onEditListing(item);
                              }
                            }}
                            className="px-3 py-1.5 rounded-full bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1C1D20] hover:border-[#FF6320]"
                          >
                            {sug.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      );
    }

    if (section === 'transactions') {
      return (
        <div className="space-y-4">
          {transactions.length === 0 ? (
            <div className="bg-white rounded-[24px] p-10 border border-[#ECEEF2] text-center">
              <Gift className="w-8 h-8 text-[#6B7280] mx-auto mb-2.5" />
              <p className="text-sm font-bold text-[#1C1D20]">
                No Safe Meet exchanges yet
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Schedule a Safe Meet or claim a ReUse Drop item to see handover codes and reviews here.
              </p>
            </div>
          ) : (
            transactions.map((tx) => {
              const isBuyer = tx.buyerId === profile.uid;
              const isSeller = tx.sellerId === profile.uid;
              const isSelfLegacy = tx.buyerId === tx.sellerId;
              const iConfirmed = isBuyer ? tx.buyerConfirmed : tx.sellerConfirmed;
              const otherConfirmed = isBuyer ? tx.sellerConfirmed : tx.buyerConfirmed;
              const iReviewed = isBuyer ? tx.buyerReviewed : tx.sellerReviewed;
              const bothConfirmed = tx.buyerConfirmed && tx.sellerConfirmed;
              const isCompleted = tx.status === 'completed' || bothConfirmed;
              const canFinalizeStuck = tx.status === 'pending_meet' && bothConfirmed;
              const canConfirmNow =
                tx.status === 'pending_meet' &&
                ((isBuyer && !tx.buyerConfirmed) || (isSeller && !tx.sellerConfirmed));

              const handleConfirmClick = async () => {
                try {
                  const updated = await confirmHandover(tx, profile.uid);
                  setTransactions((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                  );
                  if (updated.status === 'completed') {
                    onRefreshData();
                  }
                  showToast(
                    updated.status === 'completed'
                      ? 'Exchange completed! Listing status updated.'
                      : 'Handover confirmed!'
                  );
                } catch {
                  showToast('Could not confirm handover right now. Please try again.');
                }
              };

              return (
                <div
                  key={tx.id}
                  className="bg-white rounded-[22px] p-5 border border-[#ECEEF2] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#1C1D20]">
                        {tx.listingTitle}
                      </p>
                      <p className="text-xs text-[#6B7280] mt-0.5">
                        {isBuyer
                          ? `Seller: ${tx.sellerName || 'Neighbor'}`
                          : `Buyer: ${tx.buyerName || 'Neighbor'}`}{' '}
                        · {tx.meetingLocation} ({tx.meetingTime})
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-[11px] font-medium">
                        <span
                          className={
                            tx.buyerConfirmed ? 'text-emerald-700' : 'text-[#6B7280]'
                          }
                        >
                          {tx.buyerConfirmed ? 'Buyer confirmed' : 'Waiting for buyer'}
                        </span>
                        <span
                          className={
                            tx.sellerConfirmed ? 'text-emerald-700' : 'text-[#6B7280]'
                          }
                        >
                          {tx.sellerConfirmed ? 'Seller confirmed' : 'Waiting for seller'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-[#6B7280] block">
                        Handover code
                      </span>
                      <span className="font-mono text-base font-bold text-[#FF6320] tracking-wider tabular-nums">
                        {tx.handoverCode}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#F1F3F4]">
                    <div className="text-xs text-[#6B7280] flex items-center gap-2">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isCompleted ? 'text-emerald-600' : 'text-[#6B7280]'
                        }`}
                      />
                      <span>
                        {isCompleted
                          ? 'Exchange confirmed by both parties'
                          : canConfirmNow && otherConfirmed
                          ? 'The other party confirmed — confirm to complete'
                          : isSelfLegacy
                          ? 'Older test entry — tap Confirm Handover to finish'
                          : iConfirmed
                          ? 'You confirmed — waiting for the other party'
                          : 'Pending handover confirmation'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {(canConfirmNow || canFinalizeStuck) && (
                        <button
                          type="button"
                          onClick={handleConfirmClick}
                          className="px-4 py-2 rounded-full bg-[#FF6320] text-white text-xs font-bold"
                        >
                          {canFinalizeStuck ? 'Complete Exchange' : 'Confirm Handover'}
                        </button>
                      )}
                      {tx.status === 'completed' && !iReviewed && !isSelfLegacy && (
                        <button
                          type="button"
                          onClick={() => setReviewingTx(tx)}
                          className="px-4 py-2 rounded-full bg-[#1C1D20] text-white text-xs font-bold"
                        >
                          Leave Review
                        </button>
                      )}
                      {iReviewed && (
                        <span className="text-xs font-semibold text-emerald-600">
                          Reviewed
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {reviews.length > 0 && (
            <div className="bg-white rounded-[22px] p-5 border border-[#ECEEF2] space-y-3">
              <h3 className="text-sm font-bold text-[#1C1D20]">
                Reviews received ({reviews.length})
              </h3>
              <div className="divide-y divide-[#F1F3F4]">
                {reviews.map((r) => (
                  <div key={r.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1C1D20]">
                        {r.reviewerName || 'Community Member'}
                      </span>
                      <span className="font-semibold text-amber-500 tabular-nums">
                        {r.rating} ★
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5563] mt-1">{r.comment}</p>
                    <span className="text-[10px] text-[#6B7280]">
                      {formatRelativeTime(r.createdAtMs)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (section === 'favourites') {
      return (
        <div className="bg-white rounded-[22px] border border-[#ECEEF2] divide-y divide-[#F1F3F4] px-5">
          {favourites.length === 0 ? (
            <div className="py-10 text-center">
              <Heart className="w-8 h-8 text-[#6B7280] mx-auto mb-2.5" />
              <p className="text-sm font-bold text-[#1C1D20]">
                No saved favourites yet
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Tap the heart icon on any listing to save it and receive Price Drop Alerts.
              </p>
            </div>
          ) : (
            favourites.map((fav) => {
              const live = allListings.find((l) => l.id === fav.listingId);
              return (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => live && onSelectListing(live)}
                  className="w-full py-3.5 flex items-center gap-3.5 text-left group"
                >
                  <img
                    src={live?.images[0] || fav.listingImage}
                    alt={fav.listingTitle || 'Saved item'}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-[16px] object-cover shrink-0 bg-[#ECEEF2]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1C1D20] truncate group-hover:text-[#FF6320] transition-colors">
                      {live?.title || fav.listingTitle}
                    </p>
                    <p className="text-xs font-bold text-[#1C1D20] tabular-nums mt-0.5">
                      {formatMoney(live?.price ?? fav.listingPrice ?? 0, profile.city)}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      Price drop alerts active
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                </button>
              );
            })
          )}
        </div>
      );
    }

    if (section === 'wanted') {
      return (
        <div className="space-y-3">
          {myWanted.length === 0 ? (
            <div className="bg-white rounded-[24px] p-10 border border-[#ECEEF2] text-center">
              <Megaphone className="w-8 h-8 text-[#6B7280] mx-auto mb-2.5" />
              <p className="text-sm font-bold text-[#1C1D20]">
                No Wanted requests posted
              </p>
              <button
                type="button"
                onClick={onOpenWantedBoard}
                className="mt-4 px-5 py-2.5 rounded-full bg-[#FF6320] text-white text-xs font-bold hover:opacity-95"
              >
                Post a Wanted request
              </button>
            </div>
          ) : (
            myWanted.map((w) => (
              <div
                key={w.id}
                className="bg-white rounded-[22px] p-4 border border-[#ECEEF2] flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#1C1D20]">{w.title}</p>
                  <p className="text-xs text-[#6B7280] tabular-nums">
                    Budget {formatMoney(w.maxBudget, w.city)} · {w.city} ·{' '}
                    {w.responseCount ?? 0} responses
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenWantedBoard}
                  className="text-xs font-semibold text-[#FF6320] shrink-0"
                >
                  View matches
                </button>
              </div>
            ))
          )}
        </div>
      );
    }

    if (section === 'saved') {
      return (
        <div className="space-y-3">
          {savedSearches.length === 0 ? (
            <div className="bg-white rounded-[24px] p-10 border border-[#ECEEF2] text-center">
              <Bookmark className="w-8 h-8 text-[#6B7280] mx-auto mb-2.5" />
              <p className="text-sm font-bold text-[#1C1D20]">
                No saved searches yet
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Save any search query or filter set in Explore to run it quickly later.
              </p>
            </div>
          ) : (
            savedSearches.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-[22px] p-4 border border-[#ECEEF2] flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onApplySavedSearch(s)}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="text-sm font-bold text-[#1C1D20] truncate">
                    {s.label}
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Tap to run this search in Explore
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSavedSearch(s.id)}
                  aria-label="Delete saved search"
                  className="p-2 rounded-full bg-[#F7F7F8] text-[#6B7280] hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      );
    }

    if (section === 'address') {
      return (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-[24px] p-5 md:p-6 border border-[#ECEEF2] space-y-5"
        >
          <div>
            <h2 className="text-base font-bold text-[#1C1D20]">
              Profile & Address Book
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Keep your display name and pickup neighborhood current so local buyers see accurate distances.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C1D20] mb-1.5">
                Display name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1D20] mb-1.5">
                City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              >
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1D20] mb-1.5">
                Neighborhood
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="e.g., Gulou"
                className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1D20] mb-1.5">
                Member reputation
              </label>
              <div className="bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm font-semibold text-[#1C1D20] flex items-center gap-2 tabular-nums">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                <span>{(profile.ratingAvg ?? 5).toFixed(1)}</span>
                <span className="text-xs font-normal text-[#6B7280]">
                  ({profile.ratingCount ?? 0} reviews · {profile.completedExchanges ?? 0} exchanges)
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C1D20] mb-1.5">
              Short bio
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell neighbors what you love passing on or collecting..."
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-3 rounded-full bg-[#FF6320] text-white text-sm font-bold hover:opacity-95 disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      );
    }

    if (section === 'notifications') {
      return (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-[24px] p-5 md:p-6 border border-[#ECEEF2] space-y-5"
        >
          <div>
            <h2 className="text-base font-bold text-[#1C1D20]">
              Notification Preferences
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Choose which marketplace updates and ReUse Rescue reminders you receive.
            </p>
          </div>

          {privateInfo && (
            <div className="divide-y divide-[#F1F3F4]">
              {(
                [
                  ['messages', 'Chat messages'],
                  ['matches', 'ReUse Match alerts'],
                  ['priceDrops', 'Price drop alerts'],
                  ['offers', 'Price offers'],
                  ['meetings', 'Safe Meet reminders'],
                  ['rescueAlerts', 'ReUse Rescue tips'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between py-3 text-sm text-[#1C1D20] cursor-pointer"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={privateInfo.notificationPrefs[key]}
                    onChange={async (e) => {
                      const nextPrefs = {
                        ...privateInfo.notificationPrefs,
                        [key]: e.target.checked,
                      };
                      await updatePrivateSettings(profile.uid, {
                        notificationPrefs: nextPrefs,
                      });
                      onProfileUpdated(profile, {
                        ...privateInfo,
                        notificationPrefs: nextPrefs,
                      });
                      showToast('Notification preference updated');
                    }}
                    className="w-4 h-4 accent-[#FF6320]"
                  />
                </label>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[#F1F3F4] space-y-2">
            <label className="block text-xs font-semibold text-[#1C1D20]">
              ReUse Rescue alert threshold (days inactive)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={90}
                value={rescueDelayDays}
                onChange={(e) => setRescueDelayDays(Number(e.target.value))}
                className="w-28 bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              />
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-full bg-[#FF6320] text-white text-xs font-bold hover:opacity-95"
              >
                Save threshold
              </button>
            </div>
          </div>
        </form>
      );
    }

    if (section === 'privacy') {
      return (
        <div className="bg-white rounded-[24px] p-5 md:p-6 border border-[#ECEEF2] space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#1C1D20]">
              Privacy & Security
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Control your visibility in buyer-seller chats and account verification.
            </p>
          </div>

          {privateInfo && (
            <div className="divide-y divide-[#F1F3F4]">
              <label className="flex items-center justify-between py-3 text-sm text-[#1C1D20] cursor-pointer">
                <span>Show online / last-seen status in chat</span>
                <input
                  type="checkbox"
                  checked={profile.showOnlineStatus !== false}
                  onChange={async (e) => {
                    await updateUserProfile(profile.uid, {
                      showOnlineStatus: e.target.checked,
                    });
                    onProfileUpdated(
                      { ...profile, showOnlineStatus: e.target.checked },
                      privateInfo
                    );
                    showToast('Privacy setting updated');
                  }}
                  className="w-4 h-4 accent-[#FF6320]"
                />
              </label>

              <div className="py-3 space-y-1">
                <p className="text-xs font-semibold text-[#1C1D20]">
                  Private account email
                </p>
                <p className="text-xs text-[#6B7280]">
                  {privateInfo.email} — stored privately and never exposed publicly on your listings.
                </p>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-[#F1F3F4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#1C1D20]">
                Community Demo Listings
              </p>
              <p className="text-xs text-[#6B7280]">
                Populate local sample items in Firestore for testing exchanges.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDemo}
              className="px-4 py-2.5 rounded-full bg-[#F7F7F8] border border-[#ECEEF2] text-xs font-semibold text-[#1C1D20] hover:bg-[#ECEEF2] inline-flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Seeding...' : 'Seed Demo Listings'}</span>
            </button>
          </div>
        </div>
      );
    }

    if (section === 'help') {
      return (
        <div className="bg-white rounded-[24px] p-5 md:p-6 border border-[#ECEEF2] space-y-4">
          <h2 className="text-base font-bold text-[#1C1D20]">
            Safe Meet & ReUse Help
          </h2>
          <div className="divide-y divide-[#F1F3F4] text-xs text-[#4B5563] leading-relaxed">
            <div className="py-3 first:pt-0">
              <p className="font-bold text-[#1C1D20] mb-1">
                1. Public Safe Meet Spots
              </p>
              <p>
                Schedule exchanges in daylight at well-lit public places such as transit exits, library lobbies, or campus centers.
              </p>
            </div>
            <div className="py-3">
              <p className="font-bold text-[#1C1D20] mb-1">
                2. Handover Verification Codes
              </p>
              <p>
                Once both buyer and seller confirm the 4-digit handover code in Order & Exchange History, completed exchange counts and reviews unlock.
              </p>
            </div>
            <div className="py-3 last:pb-0">
              <p className="font-bold text-[#1C1D20] mb-1">
                3. ReUse Match & ReUse Drop
              </p>
              <p>
                Post a Wanted request so local listings match automatically, or switch any idle listing to Free (ReUse Drop) to pass it along at zero cost.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-[24px] p-5 md:p-6 border border-[#ECEEF2] space-y-4">
        <h2 className="text-base font-bold text-[#1C1D20]">
          Terms & Community Guidelines
        </h2>
        <div className="divide-y divide-[#F1F3F4] text-xs text-[#4B5563] leading-relaxed">
          <div className="py-3 first:pt-0">
            <p className="font-bold text-[#1C1D20] mb-1">
              Honest Condition Reporting
            </p>
            <p>
              Describe cosmetic wear, battery health, and included accessories accurately using the Condition Check fields.
            </p>
          </div>
          <div className="py-3">
            <p className="font-bold text-[#1C1D20] mb-1">
              No Prohibited or Unsafe Items
            </p>
            <p>
              Weapons, counterfeit goods, regulated medications, and hazardous items are blocked by automated moderation and community reporting.
            </p>
          </div>
          <div className="py-3 last:pb-0">
            <p className="font-bold text-[#1C1D20] mb-1">
              Respectful Neighbor Communication
            </p>
            <p>
              Use ReUse Chat for transparent offers and pickup times. You can block or report suspicious accounts directly from any thread.
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-[#F7F7F8]">
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1C1D20] text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <div className="max-w-[1240px] mx-auto px-4 md:px-6 lg:px-10 pt-5 md:pt-8 pb-28 md:pb-14 space-y-5">
        {!emailVerified && (
          <div className="p-4 rounded-[22px] bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Your email is not yet verified. Verify your email to unlock full trust features.
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (auth.currentUser) {
                  await sendEmailVerification(auth.currentUser);
                  showToast('Verification email sent');
                }
              }}
              className="px-3.5 py-1.5 rounded-full bg-[#1C1D20] text-white font-semibold"
            >
              Resend verification
            </button>
          </div>
        )}

        <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
          {/* LEFT / MOBILE MAIN PROFILE MENU COLUMN */}
          <aside
            className={`lg:col-span-5 xl:col-span-4 space-y-4 ${
              mobileDetailOpen ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Top Bar: "Profile" + Circular "..." Menu */}
            <div className="flex items-center justify-between pt-1">
              <h1 className="text-2xl font-extrabold text-[#1C1D20] tracking-tight">
                Profile
              </h1>

              <div className="relative" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((v) => !v)}
                  aria-label="Profile options"
                  aria-expanded={moreMenuOpen}
                  className="w-10 h-10 rounded-full bg-white border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] hover:bg-[#FFF1EB] hover:text-[#FF6320] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>

                {moreMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl border border-[#ECEEF2] shadow-lg py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => openSection('address')}
                      className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#1C1D20] hover:bg-[#F7F7F8] flex items-center gap-2.5"
                    >
                      <SquarePen className="w-4 h-4 text-[#6B7280]" />
                      <span>Edit profile</span>
                    </button>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedDemo}
                      className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#1C1D20] hover:bg-[#F7F7F8] flex items-center gap-2.5"
                    >
                      <Database className="w-4 h-4 text-[#6B7280]" />
                      <span>{seeding ? 'Seeding demo...' : 'Seed demo listings'}</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#FF6320] hover:bg-[#FFF1EB] flex items-center gap-2.5"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Moderation Console</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => signOut(auth)}
                      className="w-full px-4 py-2.5 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Identity Card */}
            <div className="bg-white rounded-[22px] p-4 border border-[#ECEEF2]/80 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-14 h-14 rounded-full bg-[#1C1D20] text-white font-display font-bold text-xl flex items-center justify-center shrink-0 overflow-hidden">
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    profile.displayName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-[16px] font-bold text-[#1C1D20] truncate">
                      {profile.displayName}
                    </h2>
                    {isAdmin && (
                      <span className="text-[11px] font-bold text-[#FF6320] shrink-0">
                        · Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6B7280] truncate mt-0.5">
                    {privateInfo?.email ||
                      `${profile.neighborhood ? `${profile.neighborhood}, ` : ''}${profile.city}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openSection('address')}
                aria-label="Edit profile"
                className="w-11 h-11 rounded-full flex items-center justify-center text-[#6B7280] hover:text-[#FF6320] hover:bg-[#FFF1EB] transition-colors shrink-0"
              >
                <SquarePen className="w-5 h-5" />
              </button>
            </div>

            {/* Grouped Card 1: Personal & Marketplace Sections */}
            <div className="bg-white rounded-[22px] border border-[#ECEEF2]/80 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden divide-y divide-[#F2F3F5]">
              {primaryMenuItems.map((item) => {
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openSection(item.id)}
                    className={`w-full px-4 sm:px-5 py-3.5 min-h-[60px] flex items-center gap-3.5 text-left transition-colors ${
                      isActive
                        ? 'lg:bg-[#FFF1EB]/70 hover:bg-[#FFF1EB]/80'
                        : 'hover:bg-[#F7F7F8]'
                    }`}
                  >
                    <span
                      className={`shrink-0 ${
                        isActive ? 'lg:text-[#FF6320] text-[#6B7280]' : 'text-[#6B7280]'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14px] font-semibold truncate ${
                          isActive ? 'lg:text-[#FF6320] text-[#1C1D20]' : 'text-[#1C1D20]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[#6B7280] truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'lg:text-[#FF6320] text-[#9CA3AF]' : 'text-[#9CA3AF]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Grouped Card 2: Support, Privacy, Terms & Log Out */}
            <div className="bg-white rounded-[22px] border border-[#ECEEF2]/80 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden divide-y divide-[#F2F3F5]">
              {secondaryMenuItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center gap-3.5 text-left transition-colors ${
                    item.active
                      ? 'lg:bg-[#FFF1EB]/70 hover:bg-[#FFF1EB]/80'
                      : 'hover:bg-[#F7F7F8]'
                  }`}
                >
                  <span
                    className={`shrink-0 ${
                      item.tone === 'danger'
                        ? 'text-[#6B7280]'
                        : item.active
                        ? 'lg:text-[#FF6320] text-[#6B7280]'
                        : 'text-[#6B7280]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[14px] font-semibold truncate ${
                        item.active ? 'lg:text-[#FF6320] text-[#1C1D20]' : 'text-[#1C1D20]'
                      }`}
                    >
                      {item.title}
                    </p>
                    {item.subtitle && (
                      <p className="text-xs text-[#6B7280] truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      item.active ? 'lg:text-[#FF6320] text-[#9CA3AF]' : 'text-[#9CA3AF]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </aside>

          {/* RIGHT / MOBILE SUB-PAGE WORKSPACE */}
          <section
            className={`lg:col-span-7 xl:col-span-8 space-y-4 ${
              mobileDetailOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Header Bar for Active Section */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    scrollToTop();
                    setMobileDetailOpen(false);
                  }}
                  aria-label="Back to Profile"
                  className="lg:hidden w-10 h-10 rounded-full bg-white border border-[#ECEEF2] flex items-center justify-center text-[#1C1D20] shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <h2 className="text-lg md:text-xl font-extrabold text-[#1C1D20] truncate">
                  {SECTION_LABELS[section]}
                </h2>
              </div>

              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {(profile.ratingAvg ?? 5).toFixed(1)} rating ·{' '}
                {profile.completedExchanges ?? 0} exchanges
              </span>
            </div>

            {renderSectionWorkspace()}
          </section>
        </div>
      </div>

      {/* Submit Review Modal */}
      {reviewingTx && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#1C1D20]">
              Review your exchange for &ldquo;{reviewingTx.listingTitle}&rdquo;
            </h3>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`w-7 h-7 ${
                      star <= reviewRating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-[#ECEEF2]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              placeholder="How was the communication, item condition, and handover?"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setReviewingTx(null)}
                className="flex-1 py-3 rounded-full bg-[#F7F7F8] text-xs font-semibold text-[#1C1D20]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (reviewComment.trim().length < 2) return;
                  await submitReview({
                    tx: reviewingTx,
                    reviewerId: profile.uid,
                    reviewerName: profile.displayName,
                    rating: reviewRating,
                    comment: reviewComment,
                  });
                  setTransactions((prev) =>
                    prev.map((t) =>
                      t.id === reviewingTx.id
                        ? {
                            ...t,
                            ...(t.buyerId === profile.uid
                              ? { buyerReviewed: true }
                              : { sellerReviewed: true }),
                          }
                        : t
                    )
                  );
                  setReviewingTx(null);
                  setReviewComment('');
                  showToast('Review submitted!');
                }}
                className="flex-1 py-3 rounded-full bg-[#FF6320] text-white text-xs font-bold hover:opacity-95"
              >
                Submit Review
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
