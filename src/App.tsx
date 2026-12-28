import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { auth } from './firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  DEMO_LISTINGS,
  DEMO_WANTED_REQUESTS,
} from './constants/marketplace';
import {
  createListing,
  createNotification,
  createOffer,
  createSafeMeetTransaction,
  createSavedSearch,
  createWantedRequest,
  deleteListing,
  deleteSavedSearch,
  ensureUserProfile,
  fetchApprovedListings,
  fetchSavedSearches,
  fetchSellerListings,
  fetchWantedRequests,
  getOrCreateConversation,
  markNotificationRead,
  respondToWantedRequest,
  sendChatMessage,
  submitReport,
  subscribeConversations,
  subscribeFavourites,
  subscribeNotifications,
  toggleFavourite,
  updateListing,
  updateUserProfile,
} from './services/marketplaceService';
import type {
  AppNotification,
  Conversation,
  ExploreFilters,
  Favourite,
  Listing,
  ListingStatus,
  MainTab,
  SavedSearch,
  UserPrivateInfo,
  UserPublicProfile,
  WantedRequest,
} from './types';
import { formatMoney, scrollToTop } from './utils/marketplaceLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navigation } from './components/Navigation';
import { AuthModal } from './components/AuthModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { ProductDetailView } from './components/ProductDetailView';
import { SafeMeetModal } from './components/SafeMeetModal';
import { SellerProfileModal } from './components/SellerProfileModal';
import { HomeView } from './views/HomeView';
import { ExploreView } from './views/ExploreView';
import { SellView } from './views/SellView';
import { InboxView } from './views/InboxView';
import { ProfileView } from './views/ProfileView';
import { WantedView } from './views/WantedView';
import { ReUseDropView } from './views/ReUseDropView';
import { AdminView } from './views/AdminView';

const FEED_CACHE_KEY = 'reuse_feed_cache_reuse-16f2d_v1';

interface CachedFeedSnapshot {
  listings: Listing[];
  wanted: WantedRequest[];
  savedAt: number;
}

function readCachedFeed(): CachedFeedSnapshot | null {
  try {
    const raw = localStorage.getItem(FEED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedFeedSnapshot>;
    if (!Array.isArray(parsed.listings) || !Array.isArray(parsed.wanted)) {
      return null;
    }
    return {
      listings: parsed.listings,
      wanted: parsed.wanted,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}

function writeCachedFeed(listings: Listing[], wanted: WantedRequest[]): void {
  try {
    const payload = JSON.stringify({
      listings,
      wanted,
      savedAt: Date.now(),
    });
    // Guard against exceeding browser localStorage quota when listings include inline image data
    if (payload.length <= 1_500_000) {
      localStorage.setItem(FEED_CACHE_KEY, payload);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function ReUseApp() {
  const initialCache = useMemo(() => readCachedFeed(), []);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subMode, setSubMode] = useState<'wanted' | 'drop' | 'admin' | null>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [sellerModalId, setSellerModalId] = useState<string | null>(null);
  const [focusedWantedId, setFocusedWantedId] = useState<string | null>(null);

  const [userCity, setUserCity] = useState('Nanjing');
  const [userNeighborhood, setUserNeighborhood] = useState('Gulou');

  const [firestoreListings, setFirestoreListings] = useState<Listing[]>(
    () => initialCache?.listings ?? []
  );
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [firestoreWanted, setFirestoreWanted] = useState<WantedRequest[]>(
    () => initialCache?.wanted ?? []
  );
  const [loadingFeed, setLoadingFeed] = useState(() => !initialCache);

  const [favourites, setFavourites] = useState<Favourite[]>([]);
  const [localDemoFavs, setLocalDemoFavs] = useState<Set<string>>(new Set());
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Listing[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [filters, setFilters] = useState<ExploreFilters>({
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

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [safeMeetTarget, setSafeMeetTarget] = useState<{
    listing: Listing;
    conversationId?: string;
    buyerId?: string;
    buyerName?: string;
  } | null>(null);
  const [toast, setToast] = useState('');

  const notifyToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const loadPublicFeed = useCallback(async () => {
    try {
      const [listingsData, wantedData] = await Promise.all([
        fetchApprovedListings(60).catch(() => []),
        fetchWantedRequests().catch(() => []),
      ]);
      setFirestoreListings(listingsData);
      setFirestoreWanted(wantedData);
      writeCachedFeed(listingsData, wantedData);
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  const loadUserWorkspace = useCallback(async (uid: string) => {
    const [mine, saved] = await Promise.all([
      fetchSellerListings(uid).catch(() => []),
      fetchSavedSearches(uid).catch(() => []),
    ]);
    setMyListings(mine);
    setSavedSearches(saved);
  }, []);

  const loadMarketplaceData = useCallback(
    async (uid?: string) => {
      await Promise.all([
        loadPublicFeed(),
        uid
          ? loadUserWorkspace(uid)
          : Promise.resolve().then(() => {
              setMyListings([]);
              setSavedSearches([]);
            }),
      ]);
    },
    [loadPublicFeed, loadUserWorkspace]
  );

  // Start public feed immediately on mount without waiting for Auth/profile waterfall
  useEffect(() => {
    void loadPublicFeed();
    const coldFallbackTimer = window.setTimeout(() => {
      setLoadingFeed(false);
    }, 900);
    return () => window.clearTimeout(coldFallbackTimer);
  }, [loadPublicFeed]);

  // Auth Readiness & Personal Workspace Gate (runs in parallel with public feed)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        void loadUserWorkspace(user.uid);
        try {
          const { profile: prof, privateInfo: priv } = await ensureUserProfile(
            user,
            'Nanjing',
            'Gulou'
          );
          setProfile(prof);
          setPrivateInfo(priv);
          if (prof.city) setUserCity(prof.city);
          if (prof.neighborhood) setUserNeighborhood(prof.neighborhood);
        } catch {
          // Profile load failure should not block the public marketplace feed
        }
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setMyListings([]);
        setSavedSearches([]);
        setFavourites([]);
        setConversations([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserWorkspace]);

  // Real-time listeners strictly gated on authReady & uid
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const unsubFav = subscribeFavourites(uid, setFavourites);
    const unsubConv = subscribeConversations(uid, setConversations);
    const unsubNotif = subscribeNotifications(uid, setNotifications);
    return () => {
      unsubFav();
      unsubConv();
      unsubNotif();
    };
  }, [authReady, firebaseUser?.uid]);

  // Combine real Firestore listings with clearly-labeled demo showcase items if feed is sparse
  const allListings = useMemo(() => {
    if (firestoreListings.length >= 4) return firestoreListings;
    const existingTitles = new Set(firestoreListings.map((l) => l.title));
    const extras = DEMO_LISTINGS.filter((d) => !existingTitles.has(d.title));
    return [...firestoreListings, ...extras];
  }, [firestoreListings]);

  const allWantedRequests = useMemo(() => {
    if (firestoreWanted.length >= 2) return firestoreWanted;
    const existingTitles = new Set(firestoreWanted.map((w) => w.title));
    const extras = DEMO_WANTED_REQUESTS.filter((d) => !existingTitles.has(d.title));
    return [...firestoreWanted, ...extras];
  }, [firestoreWanted]);

  const favouriteIds = useMemo(() => {
    const set = new Set<string>(localDemoFavs);
    favourites.forEach((f) => set.add(f.listingId));
    return set;
  }, [favourites, localDemoFavs]);

  const unreadMessages = useMemo(
    () =>
      firebaseUser
        ? conversations.filter((c) => c.unreadFor === firebaseUser.uid).length
        : 0,
    [conversations, firebaseUser]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const isAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      (firebaseUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() ||
        profile?.role === 'admin')
  );

  useLayoutEffect(() => {
    scrollToTop();
  }, [activeTab, subMode, selectedListing?.id]);

  const handleSelectListing = (listing: Listing) => {
    scrollToTop();
    setSelectedListing(listing);
    setRecentlyViewed((prev) => [
      listing,
      ...prev.filter((l) => l.id !== listing.id),
    ].slice(0, 8));
  };

  const handleToggleFavourite = async (listing: Listing) => {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    const currentlySaved = favouriteIds.has(listing.id);
    if (listing.isDemo) {
      setLocalDemoFavs((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.delete(listing.id);
        else next.add(listing.id);
        return next;
      });
      notifyToast(
        currentlySaved ? 'Removed from favourites' : 'Saved to favourites'
      );
      return;
    }
    await toggleFavourite(firebaseUser.uid, listing, currentlySaved);
    notifyToast(
      currentlySaved
        ? 'Removed from favourites'
        : 'Saved! You will be alerted on price drops.'
    );
  };

  const handleContactSeller = async (listing: Listing, initialOffer?: number) => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    if (listing.sellerId === profile.uid) {
      notifyToast('This is your own listing.');
      return;
    }

    try {
      const conv = await getOrCreateConversation({
        buyerId: profile.uid,
        buyerName: profile.displayName,
        buyerPhoto: profile.photoURL,
        sellerId: listing.sellerId,
        sellerName: listing.sellerName,
        sellerPhoto: listing.sellerPhoto,
        listing,
      });

      setConversations((prev) =>
        prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]
      );

      if (typeof initialOffer === 'number' && initialOffer > 0) {
        if (!listing.isDemo) {
          await createOffer({
            listing,
            buyerId: profile.uid,
            buyerName: profile.displayName,
            amount: initialOffer,
          }).catch(() => {});
        }
        await sendChatMessage(conv, profile.uid, profile.displayName, {
          type: 'offer',
          text: `Hi! Would you accept ${formatMoney(initialOffer, listing.city)} for ${listing.title}?`,
          offerAmount: initialOffer,
        });
      }

      setSelectedListing(null);
      setSubMode(null);
      setActiveTab('inbox');
      setActiveConversationId(conv.id);
    } catch (err) {
      notifyToast(
        err instanceof Error
          ? err.message
          : 'Unable to open chat right now. Please try again.'
      );
    }
  };

  const handleOpenSafeMeet = (listing: Listing, conversationId?: string) => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    if (listing.isDemo) {
      notifyToast(
        'Demo items are previews. Create or seed live listings to run a real Safe Meet handover!'
      );
      return;
    }
    const conv = conversationId
      ? conversations.find((c) => c.id === conversationId)
      : undefined;
    if (!conv && listing.sellerId === profile.uid) {
      notifyToast(
        'Open a buyer chat in Inbox to arrange Safe Meet for your own listing.'
      );
      return;
    }
    const buyerId = conv ? conv.buyerId : profile.uid;
    const buyerName = conv ? conv.buyerName : profile.displayName;
    if (buyerId === listing.sellerId) {
      notifyToast('Buyer and seller must be different users for Safe Meet.');
      return;
    }
    setSafeMeetTarget({ listing, conversationId, buyerId, buyerName });
  };

  const handlePublishListing = async (
    data: Omit<Listing, 'id' | 'createdAtMs' | 'updatedAtMs' | 'moderationStatus'>,
    editingId?: string
  ) => {
    if (!profile) return;
    if (editingId) {
      const existing = myListings.find((l) => l.id === editingId);
      if (!existing) return;
      await updateListing(editingId, existing, data, profile.uid);
      // Notify interested watchers if price dropped
      if (data.price < existing.price) {
        const discount = existing.price - data.price;
        await createNotification({
          userId: profile.uid,
          actorId: profile.uid,
          type: 'price_drop',
          title: `Price drop published: ${data.title}`,
          body: `Reduced from ${formatMoney(existing.price, data.city)} to ${formatMoney(
            data.price,
            data.city
          )} (-${formatMoney(discount, data.city)}).`,
          linkType: 'listing',
          linkId: editingId,
        }).catch(() => {});
      }
      setEditingListing(null);
      notifyToast('Listing updated!');
    } else {
      await createListing(data, allWantedRequests);
      notifyToast('Listing published to ReUse!');
    }
    await loadMarketplaceData(profile.uid);
    setSubMode(null);
    setActiveTab('home');
  };

  return (
    <div className="min-h-screen bg-white text-[#1C1D20]">
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1C1D20] text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}

      {/* Main App Shell */}
      {!selectedListing && (
        <Navigation
          activeTab={activeTab}
          onChangeTab={(tab) => {
            scrollToTop();
            setSubMode(null);
            setFocusedWantedId(null);
            if (tab !== 'inbox') setActiveConversationId(null);
            setActiveTab(tab);
          }}
          unreadMessages={unreadMessages}
          unreadNotifications={unreadNotifications}
          profile={profile}
          isAdmin={isAdmin}
          onOpenWanted={() => {
            scrollToTop();
            setFocusedWantedId(null);
            setSubMode('wanted');
          }}
          onOpenDrop={() => {
            scrollToTop();
            setSubMode('drop');
          }}
          onOpenAdmin={() => {
            scrollToTop();
            setSubMode('admin');
          }}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenNotifications={() => {
            if (!profile) setAuthModalOpen(true);
            else setNotificationsOpen(true);
          }}
          subMode={subMode}
          hideMobileDock={activeTab === 'inbox' && Boolean(activeConversationId) && !subMode}
        />
      )}

      <main>
        {loadingFeed && firestoreListings.length === 0 && !selectedListing ? (
          <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-6 space-y-6">
            <div className="h-12 w-64 bg-white rounded-2xl animate-pulse" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-[22px] p-3 border border-[#E8EAED] space-y-3"
                >
                  <div className="aspect-[4/3] rounded-[16px] bg-[#ECEEF2] animate-pulse" />
                  <div className="h-4 w-3/4 bg-[#ECEEF2] rounded animate-pulse" />
                  <div className="h-4 w-1/3 bg-[#ECEEF2] rounded animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {selectedListing ? (
              <motion.div
                key={`detail-${selectedListing.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                <ProductDetailView
                  listing={selectedListing}
                  allListings={allListings}
                  wantedRequests={allWantedRequests}
                  myActiveListings={myListings.filter((l) => l.status === 'active')}
                  currentUserId={profile?.uid}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  isFavourite={favouriteIds.has(selectedListing.id)}
                  onBack={() => setSelectedListing(null)}
                  onToggleFavourite={handleToggleFavourite}
                  onSelectListing={handleSelectListing}
                  onContactSeller={handleContactSeller}
                  onOpenSafeMeet={(item) => handleOpenSafeMeet(item)}
                  onOpenSellerProfile={(sid) => setSellerModalId(sid)}
                  onOpenWantedRequest={(wanted) => {
                    setSelectedListing(null);
                    setFocusedWantedId(wanted.id);
                    setSubMode('wanted');
                  }}
                  onRespondToWanted={async (wanted, offeredListing, message) => {
                    if (!profile) {
                      setAuthModalOpen(true);
                      return;
                    }
                    await respondToWantedRequest(
                      wanted,
                      offeredListing,
                      profile.uid,
                      profile.displayName,
                      message
                    );
                    await loadMarketplaceData(profile.uid);
                    notifyToast('Listing response sent to buyer!');
                  }}
                  onReportListing={async (item, reason, details) => {
                    if (!profile) {
                      setAuthModalOpen(true);
                      return;
                    }
                    await submitReport({
                      reporterId: profile.uid,
                      targetType: 'listing',
                      targetId: item.id,
                      targetTitle: item.title,
                      reason,
                      details,
                    });
                  }}
                  onEditListing={(item) => {
                    setSelectedListing(null);
                    setEditingListing(item);
                    setSubMode(null);
                    setActiveTab('sell');
                  }}
                />
              </motion.div>
            ) : subMode === 'wanted' ? (
              <motion.div
                key="sub-wanted"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
              >
                <WantedView
                  wantedRequests={allWantedRequests}
                  allListings={allListings}
                  profile={profile}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  focusedWantedId={focusedWantedId}
                  onBack={() => {
                    setSubMode(null);
                    setFocusedWantedId(null);
                  }}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onCreateWanted={async (data) => {
                    const res = await createWantedRequest(data, allListings);
                    await loadMarketplaceData(profile?.uid);
                    notifyToast('Wanted request posted & matched!');
                    return res.matchedListings;
                  }}
                  onRespondWithListing={async (wanted, listing, msg) => {
                    if (!profile) return;
                    await respondToWantedRequest(
                      wanted,
                      listing,
                      profile.uid,
                      profile.displayName,
                      msg
                    );
                    await loadMarketplaceData(profile.uid);
                    notifyToast('Listing response sent to buyer!');
                  }}
                  onSelectListing={handleSelectListing}
                />
              </motion.div>
            ) : subMode === 'drop' ? (
              <motion.div
                key="sub-drop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
              >
                <ReUseDropView
                  listings={allListings}
                  userCity={userCity}
                  userNeighborhood={userNeighborhood}
                  favouriteIds={favouriteIds}
                  onBack={() => setSubMode(null)}
                  onSelectListing={handleSelectListing}
                  onToggleFavourite={handleToggleFavourite}
                  onSelectSeller={(sid) => setSellerModalId(sid)}
                  onGiveAwayItem={() => {
                    setSubMode(null);
                    setActiveTab('sell');
                  }}
                />
              </motion.div>
            ) : subMode === 'admin' ? (
              <motion.div
                key="sub-admin"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
              >
                <AdminView
                  isAdmin={isAdmin}
                  allListings={allListings}
                  onBack={() => setSubMode(null)}
                  onRefreshListings={() => loadMarketplaceData(profile?.uid)}
                />
              </motion.div>
            ) : activeTab === 'home' ? (
              <HomeView
                listings={allListings}
                wantedRequests={allWantedRequests}
                userCity={userCity}
                userNeighborhood={userNeighborhood}
                userName={profile?.displayName}
                userPhoto={profile?.photoURL}
                unreadNotifications={unreadNotifications}
                favouriteIds={favouriteIds}
                onChangeLocation={async (city, nb) => {
                  setUserCity(city);
                  setUserNeighborhood(nb);
                  if (profile) {
                    await updateUserProfile(profile.uid, {
                      city,
                      neighborhood: nb,
                    });
                    setProfile({ ...profile, city, neighborhood: nb });
                  }
                }}
                onOpenNotifications={() => {
                  if (!profile) setAuthModalOpen(true);
                  else setNotificationsOpen(true);
                }}
                onSearchSubmit={(q) => {
                  setFilters((f) => ({ ...f, query: q }));
                  setActiveTab('explore');
                }}
                onSelectCategory={(category) => {
                  setFilters((f) => ({ ...f, category }));
                  setActiveTab('explore');
                }}
                onSelectListing={handleSelectListing}
                onToggleFavourite={handleToggleFavourite}
                onSelectSeller={(sid) => setSellerModalId(sid)}
                onOpenWantedBoard={() => setSubMode('wanted')}
                onOpenReUseDrop={() => setSubMode('drop')}
                onOpenBundleExplore={() => {
                  setFilters((f) => ({ ...f, listingType: 'bundle' }));
                  setActiveTab('explore');
                }}
              />
            ) : activeTab === 'explore' ? (
              <ExploreView
                listings={allListings}
                recentlyViewed={recentlyViewed}
                savedSearches={savedSearches}
                filters={filters}
                userCity={userCity}
                userNeighborhood={userNeighborhood}
                favouriteIds={favouriteIds}
                onChangeFilters={setFilters}
                onSaveSearch={async (f) => {
                  if (!profile) {
                    setAuthModalOpen(true);
                    return;
                  }
                  const label = [
                    f.query || f.category !== 'All' ? f.query || f.category : 'All items',
                    f.city !== 'All' ? f.city : '',
                    f.listingType !== 'all' ? f.listingType : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  await createSavedSearch(profile.uid, {
                    label,
                    query: f.query,
                    category: f.category,
                    city: f.city,
                    maxPrice: typeof f.maxPrice === 'number' ? f.maxPrice : undefined,
                    condition: f.condition,
                    listingType: f.listingType,
                  });
                  const updated = await fetchSavedSearches(profile.uid);
                  setSavedSearches(updated);
                  notifyToast('Search saved');
                }}
                onDeleteSavedSearch={async (id) => {
                  await deleteSavedSearch(id);
                  setSavedSearches((prev) => prev.filter((s) => s.id !== id));
                }}
                onSelectListing={handleSelectListing}
                onToggleFavourite={handleToggleFavourite}
                onSelectSeller={(sid) => setSellerModalId(sid)}
                onOpenWantedBoard={() => setSubMode('wanted')}
              />
            ) : activeTab === 'sell' ? (
              <SellView
                profile={profile}
                allListings={allListings}
                editingListing={editingListing}
                defaultCity={userCity}
                defaultNeighborhood={userNeighborhood}
                onRequireAuth={() => setAuthModalOpen(true)}
                onPublish={handlePublishListing}
                onCancelEdit={() => {
                  setEditingListing(null);
                  setActiveTab('profile');
                }}
              />
            ) : activeTab === 'inbox' ? (
              <InboxView
                profile={profile}
                conversations={conversations}
                activeConversationId={activeConversationId}
                allListings={allListings}
                onSelectConversation={setActiveConversationId}
                onRequireAuth={() => setAuthModalOpen(true)}
                onOpenSafeMeetForListing={(listing, convId) =>
                  handleOpenSafeMeet(listing, convId)
                }
                onOpenListingById={(lid) => {
                  const found = allListings.find((l) => l.id === lid);
                  if (found) handleSelectListing(found);
                }}
                onReportUser={async (targetUserId, targetName, reason) => {
                  if (!profile) return;
                  await submitReport({
                    reporterId: profile.uid,
                    targetType: 'user',
                    targetId: targetUserId,
                    targetTitle: targetName,
                    reason,
                  });
                }}
              />
            ) : (
              <ProfileView
                profile={profile}
                privateInfo={privateInfo}
                isAdmin={isAdmin}
                emailVerified={Boolean(firebaseUser?.emailVerified)}
                myListings={myListings}
                allListings={allListings}
                wantedRequests={allWantedRequests}
                favourites={favourites}
                savedSearches={savedSearches}
                onRequireAuth={() => setAuthModalOpen(true)}
                onRefreshData={() => loadMarketplaceData(profile?.uid)}
                onEditListing={(item) => {
                  setEditingListing(item);
                  setActiveTab('sell');
                }}
                onUpdateListingStatus={async (item, status: ListingStatus) => {
                  if (!profile) return;
                  await updateListing(item.id, item, { status }, profile.uid);
                  await loadMarketplaceData(profile.uid);
                  notifyToast(`Listing marked as ${status}`);
                }}
                onQuickRescuePriceDrop={async (item) => {
                  if (!profile) return;
                  const nextPrice = Math.max(1, Math.round(item.price * 0.85));
                  await updateListing(
                    item.id,
                    item,
                    { price: nextPrice, originalPrice: item.originalPrice ?? item.price },
                    profile.uid
                  );
                  await loadMarketplaceData(profile.uid);
                  notifyToast(`Price dropped to ${formatMoney(nextPrice, item.city)}!`);
                }}
                onQuickRescueMakeFree={async (item) => {
                  if (!profile) return;
                  await updateListing(
                    item.id,
                    item,
                    { listingType: 'free', price: 0, negotiable: false },
                    profile.uid
                  );
                  await loadMarketplaceData(profile.uid);
                  notifyToast('Moved to ReUse Drop (Free)!');
                }}
                onDismissRescue={async (item) => {
                  if (!profile) return;
                  await updateListing(
                    item.id,
                    item,
                    { rescueDismissed: true },
                    profile.uid
                  );
                  await loadMarketplaceData(profile.uid);
                }}
                onDeleteListing={async (id) => {
                  await deleteListing(id);
                  if (profile) await loadMarketplaceData(profile.uid);
                  notifyToast('Listing removed');
                }}
                onSelectListing={handleSelectListing}
                onApplySavedSearch={(s) => {
                  setFilters({
                    query: s.query || '',
                    category: s.category || 'All',
                    city: s.city || 'All',
                    minPrice: '',
                    maxPrice: s.maxPrice ?? '',
                    maxDistanceKm: 500,
                    condition: s.condition || 'All',
                    listingType:
                      (s.listingType as ExploreFilters['listingType']) || 'all',
                    sortBy: 'newest',
                  });
                  setActiveTab('explore');
                }}
                onDeleteSavedSearch={async (id) => {
                  await deleteSavedSearch(id);
                  setSavedSearches((prev) => prev.filter((s) => s.id !== id));
                }}
                onOpenWantedBoard={() => setSubMode('wanted')}
                onOpenAdmin={() => setSubMode('admin')}
                onProfileUpdated={(next, priv) => {
                  setProfile(next);
                  setPrivateInfo(priv);
                  setUserCity(next.city);
                  setUserNeighborhood(next.neighborhood || '');
                }}
              />
            )}
          </AnimatePresence>
        )}
      </main>

      {!selectedListing && (activeTab !== 'inbox' || Boolean(subMode)) && (
        <footer
          className={`hidden md:block border-t border-[#ECEEF2] bg-[#F7F7F8] ${
            activeTab === 'profile' && !subMode ? 'mt-0' : 'mt-14'
          }`}
        >
          <div className="max-w-[1380px] mx-auto px-6 lg:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-[#6B7280]">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#1C1D20]">
                <span className="font-display font-extrabold text-sm tracking-tight">
                  ReUse
                </span>
                <span aria-hidden="true">·</span>
                <span>Give Every Item Another Life</span>
              </div>
              <p>
                Local community buying, selling, bundling, and zero-cost sharing in {userCity}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 font-medium">
              <button
                type="button"
                onClick={() => {
                  scrollToTop();
                  setSubMode(null);
                  setActiveTab('explore');
                }}
                className="hover:text-[#202124] transition-colors"
              >
                Explore
              </button>
              <button
                type="button"
                onClick={() => {
                  scrollToTop();
                  setFocusedWantedId(null);
                  setSubMode('wanted');
                }}
                className="hover:text-[#202124] transition-colors"
              >
                Wanted Board
              </button>
              <button
                type="button"
                onClick={() => {
                  scrollToTop();
                  setSubMode('drop');
                }}
                className="hover:text-[#202124] transition-colors"
              >
                ReUse Drop
              </button>
              <button
                type="button"
                onClick={() => {
                  scrollToTop();
                  setSubMode(null);
                  setActiveTab('sell');
                }}
                className="hover:text-[#202124] transition-colors"
              >
                Sell or Give Away
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Modals & Drawers */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => notifyToast('Welcome to ReUse!')}
      />

      <NotificationsDrawer
        isOpen={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={(id) => markNotificationRead(id).catch(() => {})}
        onMarkAllRead={() => {
          notifications
            .filter((n) => !n.read)
            .forEach((n) => markNotificationRead(n.id).catch(() => {}));
        }}
        onNavigate={(n) => {
          if (n.linkType === 'listing' && n.linkId) {
            const found = allListings.find((l) => l.id === n.linkId);
            if (found) handleSelectListing(found);
          } else if (n.linkType === 'conversation' && n.linkId) {
            setSubMode(null);
            setActiveTab('inbox');
            setActiveConversationId(n.linkId);
          } else if (n.linkType === 'wanted') {
            setSubMode('wanted');
          } else if (n.linkType === 'transaction') {
            setSubMode(null);
            setActiveTab('profile');
          }
        }}
      />

      {safeMeetTarget && (
        <SafeMeetModal
          isOpen={Boolean(safeMeetTarget)}
          listing={safeMeetTarget.listing}
          onClose={() => setSafeMeetTarget(null)}
          onConfirmSchedule={async (details) => {
            if (!profile) return;
            try {
              const tx = await createSafeMeetTransaction({
                listing: safeMeetTarget.listing,
                buyerId: safeMeetTarget.buyerId ?? profile.uid,
                buyerName: safeMeetTarget.buyerName ?? profile.displayName,
                actorId: profile.uid,
                conversationId: safeMeetTarget.conversationId,
                ...details,
              });
              if (safeMeetTarget.conversationId && !tx.reusedExisting) {
                const conv = conversations.find(
                  (c) => c.id === safeMeetTarget.conversationId
                );
                if (conv) {
                  await sendChatMessage(conv, profile.uid, profile.displayName, {
                    type: 'safe_meet',
                    text: `Safe Meet scheduled at ${details.meetingLocation} (${details.meetingTime}). Shared handover code: ${tx.handoverCode}`,
                    safeMeetLocation: details.meetingLocation,
                    safeMeetTime: details.meetingTime,
                  }).catch(() => {});
                }
              }
              notifyToast(
                tx.reusedExisting
                  ? `Safe Meet already scheduled! Shared handover code: ${tx.handoverCode}`
                  : `Safe Meet scheduled! Handover code: ${tx.handoverCode}`
              );
              void loadMarketplaceData(profile.uid);
              setSelectedListing(null);
              setSubMode(null);
              setActiveTab('profile');
            } catch (err) {
              notifyToast(
                err instanceof Error
                  ? err.message
                  : 'Unable to schedule Safe Meet right now.'
              );
            }
          }}
        />
      )}

      <SellerProfileModal
        sellerId={sellerModalId}
        allListings={allListings}
        onClose={() => setSellerModalId(null)}
        onSelectListing={handleSelectListing}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ReUseApp />
    </ErrorBoundary>
  );
}
