import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ADMIN_BOOTSTRAP_EMAIL, DEMO_LISTINGS, DEMO_WANTED_REQUESTS } from '../constants/marketplace';
import type {
  AppNotification,
  ChatMessage,
  Conversation,
  Favourite,
  ItemHistoryEntry,
  Listing,
  ListingStatus,
  ManagedCategory,
  NotificationPrefs,
  Offer,
  PrivacyPrefs,
  Report,
  Review,
  SavedSearch,
  Transaction,
  UserPrivateInfo,
  UserPublicProfile,
  WantedRequest,
  WantedResponse,
} from '../types';
import { computeReuseMatch } from '../utils/marketplaceLogic';

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export async function ensureUserProfile(
  user: User,
  defaultCity = 'Nanjing',
  defaultNeighborhood = 'Gulou'
): Promise<{ profile: UserPublicProfile; privateInfo: UserPrivateInfo }> {
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const [snap, privSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
    const isBootstrapAdmin =
      user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() &&
      user.emailVerified;

    let profile: UserPublicProfile;
    if (!snap.exists()) {
      const payload = {
        uid: user.uid,
        displayName: user.displayName?.trim().slice(0, 80) || user.email?.split('@')[0] || 'Neighbor',
        photoURL: user.photoURL || '',
        city: defaultCity,
        neighborhood: defaultNeighborhood,
        bio: '',
        role: 'user' as const,
        verified: false,
        ratingAvg: 5,
        ratingCount: 0,
        completedExchanges: 0,
        activeListingsCount: 0,
        responseRate: 100,
        showOnlineStatus: true,
        lastSeenAt: serverTimestamp(),
        memberSince: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      profile = {
        ...payload,
        role: isBootstrapAdmin ? 'admin' : 'user',
        lastSeenAtMs: Date.now(),
        memberSinceMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    } else {
      const data = snap.data();
      profile = {
        uid: data.uid,
        displayName: data.displayName,
        photoURL: data.photoURL || '',
        city: data.city,
        neighborhood: data.neighborhood || '',
        bio: data.bio || '',
        role: isBootstrapAdmin ? 'admin' : data.role || 'user',
        verified: Boolean(data.verified),
        ratingAvg: data.ratingAvg ?? 5,
        ratingCount: data.ratingCount ?? 0,
        completedExchanges: data.completedExchanges ?? 0,
        activeListingsCount: data.activeListingsCount ?? 0,
        responseRate: data.responseRate ?? 100,
        showOnlineStatus: data.showOnlineStatus ?? true,
        lastSeenAtMs: toMs(data.lastSeenAt),
        memberSinceMs: toMs(data.memberSince),
        updatedAtMs: toMs(data.updatedAt),
      };
      // Update lastSeenAt in the background without blocking startup
      void updateDoc(userRef, {
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    let privateInfo: UserPrivateInfo;
    if (!privSnap.exists()) {
      const privPayload = {
        uid: user.uid,
        email: user.email || '',
        notificationPrefs: {
          messages: true,
          matches: true,
          priceDrops: true,
          offers: true,
          meetings: true,
          rescueAlerts: true,
        },
        privacyPrefs: {
          showOnlineStatus: true,
          showApproxDistance: true,
        },
        rescueDelayDays: 7,
        blockedUserIds: [],
        updatedAt: serverTimestamp(),
      };
      await setDoc(privateRef, privPayload);
      privateInfo = {
        ...privPayload,
        updatedAtMs: Date.now(),
      };
    } else {
      const pd = privSnap.data();
      privateInfo = {
        uid: pd.uid,
        email: pd.email || user.email || '',
        notificationPrefs: pd.notificationPrefs || {
          messages: true,
          matches: true,
          priceDrops: true,
          offers: true,
          meetings: true,
          rescueAlerts: true,
        },
        privacyPrefs: pd.privacyPrefs || {
          showOnlineStatus: true,
          showApproxDistance: true,
        },
        rescueDelayDays: pd.rescueDelayDays ?? 7,
        blockedUserIds: Array.isArray(pd.blockedUserIds) ? pd.blockedUserIds : [],
        updatedAtMs: toMs(pd.updatedAt),
      };
    }

    return { profile, privateInfo };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function getUserPublicProfile(uid: string): Promise<UserPublicProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: d.uid,
      displayName: d.displayName,
      photoURL: d.photoURL || '',
      city: d.city,
      neighborhood: d.neighborhood || '',
      bio: d.bio || '',
      role: d.role || 'user',
      verified: Boolean(d.verified),
      ratingAvg: d.ratingAvg ?? 5,
      ratingCount: d.ratingCount ?? 0,
      completedExchanges: d.completedExchanges ?? 0,
      activeListingsCount: d.activeListingsCount ?? 0,
      responseRate: d.responseRate ?? 100,
      showOnlineStatus: d.showOnlineStatus ?? true,
      lastSeenAtMs: toMs(d.lastSeenAt),
      memberSinceMs: toMs(d.memberSince),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserPublicProfile, 'displayName' | 'photoURL' | 'city' | 'neighborhood' | 'bio' | 'showOnlineStatus'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updatePrivateSettings(
  uid: string,
  updates: {
    notificationPrefs?: NotificationPrefs;
    privacyPrefs?: PrivacyPrefs;
    rescueDelayDays?: number;
    blockedUserIds?: string[];
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/info`);
  }
}

function mapListingDoc(id: string, d: Record<string, unknown>): Listing {
  return {
    id,
    sellerId: String(d.sellerId ?? ''),
    sellerName: String(d.sellerName ?? 'Neighbor'),
    sellerPhoto: typeof d.sellerPhoto === 'string' ? d.sellerPhoto : '',
    sellerRating: typeof d.sellerRating === 'number' ? d.sellerRating : 4.8,
    title: String(d.title ?? ''),
    description: String(d.description ?? ''),
    category: String(d.category ?? 'Other'),
    keywords: Array.isArray(d.keywords) ? (d.keywords as string[]) : [],
    listingType: (d.listingType as Listing['listingType']) ?? 'sell',
    price: Number(d.price ?? 0),
    originalPrice: typeof d.originalPrice === 'number' ? d.originalPrice : undefined,
    negotiable: Boolean(d.negotiable),
    condition: (d.condition as Listing['condition']) ?? 'Good',
    conditionReport: (d.conditionReport as Listing['conditionReport']) ?? { verifiedByReUse: false },
    images: Array.isArray(d.images) ? (d.images as string[]) : [],
    city: String(d.city ?? 'Nanjing'),
    neighborhood: typeof d.neighborhood === 'string' ? d.neighborhood : '',
    deliveryOptions: Array.isArray(d.deliveryOptions) ? (d.deliveryOptions as string[]) : ['pickup'],
    status: (d.status as ListingStatus) ?? 'active',
    moderationStatus: (d.moderationStatus as Listing['moderationStatus']) ?? 'approved',
    bundleItems: Array.isArray(d.bundleItems) ? (d.bundleItems as Listing['bundleItems']) : undefined,
    bundleSavings: typeof d.bundleSavings === 'number' ? d.bundleSavings : undefined,
    viewsCount: Number(d.viewsCount ?? 0),
    favoritesCount: Number(d.favoritesCount ?? 0),
    rescueDismissed: Boolean(d.rescueDismissed),
    isDemo: Boolean(d.isDemo),
    createdAtMs: toMs(d.createdAt),
    updatedAtMs: toMs(d.updatedAt),
  };
}

export async function fetchApprovedListings(maxCount = 60): Promise<Listing[]> {
  try {
    const q = query(
      collection(db, 'listings'),
      where('moderationStatus', '==', 'approved'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapListingDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'listings');
  }
}

export async function fetchSellerListings(sellerId: string): Promise<Listing[]> {
  try {
    const q = query(
      collection(db, 'listings'),
      where('sellerId', '==', sellerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapListingDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'listings');
  }
}

export async function createListing(
  input: Omit<Listing, 'id' | 'createdAtMs' | 'updatedAtMs' | 'moderationStatus'>,
  openWantedRequests: WantedRequest[]
): Promise<string> {
  try {
    const price = input.listingType === 'free' ? 0 : Math.max(0, Number(input.price) || 0);
    const payload = {
      sellerId: input.sellerId,
      sellerName: input.sellerName.slice(0, 80),
      sellerPhoto: input.sellerPhoto || '',
      sellerRating: input.sellerRating ?? 5,
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 2000),
      category: input.category.slice(0, 60),
      keywords: (input.keywords ?? []).slice(0, 15),
      listingType: input.listingType,
      price,
      ...(input.originalPrice && input.originalPrice > price ? { originalPrice: input.originalPrice } : {}),
      negotiable: Boolean(input.negotiable),
      condition: input.condition,
      conditionReport: {
        ...(input.conditionReport ?? {}),
        verifiedByReUse: false,
      },
      images: input.images.slice(0, 6),
      city: input.city.slice(0, 80),
      neighborhood: (input.neighborhood ?? '').slice(0, 80),
      deliveryOptions: (input.deliveryOptions ?? ['pickup']).slice(0, 4),
      status: input.status || 'active',
      moderationStatus: 'approved' as const,
      ...(input.bundleItems && input.bundleItems.length > 0 ? { bundleItems: input.bundleItems.slice(0, 10) } : {}),
      ...(typeof input.bundleSavings === 'number' && input.bundleSavings >= 0 ? { bundleSavings: input.bundleSavings } : {}),
      viewsCount: 0,
      favoritesCount: 0,
      rescueDismissed: false,
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, 'listings'), payload);

    // Record initial ReUse Passport history
    await addDoc(collection(db, 'itemHistory'), {
      listingId: docRef.id,
      actorId: input.sellerId,
      eventType: 'listed',
      summary:
        input.listingType === 'free'
          ? 'Listed for free on ReUse Drop'
          : `Listed for ${price} (${input.condition})`,
      newPrice: price,
      createdAt: serverTimestamp(),
    });

    // ReUse Match: Notify buyers with matching open Wanted requests
    const createdListing: Listing = {
      ...input,
      id: docRef.id,
      price,
      moderationStatus: 'approved',
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };

    for (const wanted of openWantedRequests) {
      if (wanted.buyerId === input.sellerId || wanted.isDemo) continue;
      const match = computeReuseMatch(createdListing, wanted);
      if (match) {
        await createNotification({
          userId: wanted.buyerId,
          actorId: input.sellerId,
          type: 'wanted_match',
          title: `Match for "${wanted.title}"`,
          body: `${createdListing.title} — ${match.summaryText}`,
          linkType: 'listing',
          linkId: docRef.id,
        }).catch(() => {});
      }
    }

    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'listings');
  }
}

export async function updateListing(
  listingId: string,
  previousListing: Listing,
  updates: Partial<Listing>,
  actorId: string
): Promise<void> {
  try {
    const nextPrice =
      updates.listingType === 'free'
        ? 0
        : typeof updates.price === 'number'
        ? updates.price
        : previousListing.price;

    const allowedKeys = new Set([
      'title',
      'description',
      'category',
      'keywords',
      'listingType',
      'price',
      'originalPrice',
      'negotiable',
      'condition',
      'conditionReport',
      'images',
      'city',
      'neighborhood',
      'deliveryOptions',
      'status',
      'bundleItems',
      'bundleSavings',
      'rescueDismissed',
    ]);

    const payload: Record<string, unknown> = {
      price: nextPrice,
      updatedAt: serverTimestamp(),
    };

    for (const [k, v] of Object.entries(updates)) {
      if (allowedKeys.has(k) && v !== undefined && k !== 'price') {
        payload[k] = v;
      }
    }

    // If price was reduced, preserve previous price as originalPrice
    if (nextPrice < previousListing.price && previousListing.price > 0) {
      payload.originalPrice = previousListing.originalPrice ?? previousListing.price;
    }

    await updateDoc(doc(db, 'listings', listingId), payload);

    // Record ReUse Passport events
    if (nextPrice !== previousListing.price) {
      await addDoc(collection(db, 'itemHistory'), {
        listingId,
        actorId,
        eventType: 'price_change',
        summary: `Asking price updated from ${previousListing.price} to ${nextPrice}`,
        previousPrice: previousListing.price,
        newPrice: nextPrice,
        createdAt: serverTimestamp(),
      });
    }
    if (updates.status && updates.status !== previousListing.status) {
      await addDoc(collection(db, 'itemHistory'), {
        listingId,
        actorId,
        eventType: 'status_change',
        summary: `Listing status changed to ${updates.status}`,
        createdAt: serverTimestamp(),
      });
    }
    if (updates.condition && updates.condition !== previousListing.condition) {
      await addDoc(collection(db, 'itemHistory'), {
        listingId,
        actorId,
        eventType: 'condition_update',
        summary: `Condition updated to ${updates.condition}`,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `listings/${listingId}`);
  }
}

export async function deleteListing(listingId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'listings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `listings/${listingId}`);
  }
}

export async function fetchWantedRequests(): Promise<WantedRequest[]> {
  try {
    const q = query(
      collection(db, 'wantedRequests'),
      where('status', '==', 'open'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          buyerId: d.buyerId,
          buyerName: d.buyerName,
          buyerPhoto: d.buyerPhoto || '',
          title: d.title,
          description: d.description,
          category: d.category,
          keywords: Array.isArray(d.keywords) ? d.keywords : [],
          maxBudget: Number(d.maxBudget ?? 0),
          preferredCondition: d.preferredCondition || '',
          city: d.city,
          neighborhood: d.neighborhood || '',
          referenceImage: d.referenceImage || '',
          status: d.status || 'open',
          responseCount: Number(d.responseCount ?? 0),
          createdAtMs: toMs(d.createdAt),
          updatedAtMs: toMs(d.updatedAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wantedRequests');
  }
}

export async function createWantedRequest(
  input: Omit<WantedRequest, 'id' | 'createdAtMs' | 'updatedAtMs' | 'status' | 'responseCount'>,
  existingListings: Listing[]
): Promise<{ id: string; matchedListings: Listing[] }> {
  try {
    const payload = {
      buyerId: input.buyerId,
      buyerName: input.buyerName.slice(0, 80),
      buyerPhoto: input.buyerPhoto || '',
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 1500),
      category: input.category,
      keywords: (input.keywords ?? []).slice(0, 15),
      maxBudget: Math.max(0, Number(input.maxBudget) || 0),
      preferredCondition: input.preferredCondition || 'Good',
      city: input.city,
      neighborhood: input.neighborhood || '',
      ...(input.referenceImage ? { referenceImage: input.referenceImage } : {}),
      status: 'open' as const,
      responseCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, 'wantedRequests'), payload);

    const createdWanted: WantedRequest = {
      ...input,
      id: docRef.id,
      status: 'open',
      responseCount: 0,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };

    const matchedListings: Listing[] = [];
    for (const listing of existingListings) {
      if (listing.sellerId === input.buyerId) continue;
      const match = computeReuseMatch(listing, createdWanted);
      if (match) {
        matchedListings.push(listing);
        if (!listing.isDemo) {
          await createNotification({
            userId: listing.sellerId,
            actorId: input.buyerId,
            type: 'listing_match',
            title: `Wanted match for "${listing.title}"`,
            body: `${input.buyerName} is looking for "${input.title}" (Budget ${input.maxBudget}).`,
            linkType: 'wanted',
            linkId: docRef.id,
          }).catch(() => {});
        }
      }
    }

    if (matchedListings.length > 0) {
      await createNotification({
        userId: input.buyerId,
        actorId: input.buyerId,
        type: 'wanted_match',
        title: `${matchedListings.length} listing match${matchedListings.length > 1 ? 'es' : ''} found!`,
        body: `ReUse Match found ${matchedListings.length} existing listing(s) matching "${input.title}".`,
        linkType: 'wanted',
        linkId: docRef.id,
      }).catch(() => {});
    }

    return { id: docRef.id, matchedListings };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'wantedRequests');
  }
}

export async function respondToWantedRequest(
  wanted: WantedRequest,
  listing: Listing,
  sellerId: string,
  sellerName: string,
  message: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'wantedResponses'), {
      wantedId: wanted.id,
      buyerId: wanted.buyerId,
      sellerId,
      sellerName,
      listingId: listing.id,
      listingTitle: listing.title,
      listingPrice: listing.price,
      listingImage: listing.images[0] || '',
      message: message.slice(0, 600),
      createdAt: serverTimestamp(),
    });
    if (!wanted.isDemo) {
      await updateDoc(doc(db, 'wantedRequests', wanted.id), {
        responseCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        userId: wanted.buyerId,
        actorId: sellerId,
        type: 'wanted_match',
        title: `New offer for "${wanted.title}"`,
        body: `${sellerName} shared "${listing.title}" (${listing.price === 0 ? 'Free' : listing.price}).`,
        linkType: 'listing',
        linkId: listing.id,
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'wantedResponses');
  }
}

export async function fetchWantedResponses(wantedId: string): Promise<WantedResponse[]> {
  try {
    const q = query(
      collection(db, 'wantedResponses'),
      where('wantedId', '==', wantedId),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          wantedId: data.wantedId,
          buyerId: data.buyerId,
          sellerId: data.sellerId,
          sellerName: data.sellerName,
          listingId: data.listingId,
          listingTitle: data.listingTitle,
          listingPrice: Number(data.listingPrice ?? 0),
          listingImage: data.listingImage || '',
          message: data.message || '',
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wantedResponses');
  }
}

export async function toggleFavourite(
  userId: string,
  listing: Listing,
  currentlySaved: boolean
): Promise<boolean> {
  const favId = sanitizeId(`${userId}_${listing.id}`);
  const favRef = doc(db, 'favourites', favId);
  try {
    if (currentlySaved) {
      await deleteDoc(favRef);
      return false;
    } else {
      // Only create in Firestore if listing exists in Firestore (not local-only demo)
      if (!listing.isDemo) {
        await setDoc(favRef, {
          userId,
          listingId: listing.id,
          listingTitle: listing.title.slice(0, 120),
          listingPrice: listing.price,
          listingImage: listing.images[0] || '',
          notifyPriceDrop: true,
          createdAt: serverTimestamp(),
        });
      }
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `favourites/${favId}`);
  }
}

export function subscribeFavourites(
  userId: string,
  onData: (items: Favourite[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'favourites'),
    where('userId', '==', userId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: data.userId,
            listingId: data.listingId,
            listingTitle: data.listingTitle,
            listingPrice: data.listingPrice,
            listingImage: data.listingImage,
            notifyPriceDrop: data.notifyPriceDrop ?? true,
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'favourites')
  );
}

export async function fetchSavedSearches(userId: string): Promise<SavedSearch[]> {
  try {
    const q = query(
      collection(db, 'savedSearches'),
      where('userId', '==', userId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: data.userId,
        label: data.label,
        query: data.query,
        category: data.category,
        city: data.city,
        maxPrice: data.maxPrice,
        condition: data.condition,
        listingType: data.listingType,
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'savedSearches');
  }
}

export async function createSavedSearch(
  userId: string,
  search: Omit<SavedSearch, 'id' | 'userId' | 'createdAtMs'>
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'savedSearches'), {
      userId,
      label: search.label.slice(0, 100),
      ...(search.query ? { query: search.query.slice(0, 120) } : {}),
      ...(search.category ? { category: search.category } : {}),
      ...(search.city ? { city: search.city } : {}),
      ...(typeof search.maxPrice === 'number' ? { maxPrice: search.maxPrice } : {}),
      ...(search.condition ? { condition: search.condition } : {}),
      ...(search.listingType ? { listingType: search.listingType } : {}),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'savedSearches');
  }
}

export async function deleteSavedSearch(searchId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'savedSearches', searchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `savedSearches/${searchId}`);
  }
}

export async function createNotification(
  input: Omit<AppNotification, 'id' | 'read' | 'createdAtMs'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId: input.userId,
      actorId: input.actorId,
      type: input.type,
      title: input.title.slice(0, 140),
      body: input.body.slice(0, 400),
      ...(input.linkType ? { linkType: input.linkType } : {}),
      ...(input.linkId ? { linkId: input.linkId } : {}),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export function subscribeNotifications(
  userId: string,
  onData: (items: AppNotification[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: data.userId,
            actorId: data.actorId,
            type: data.type,
            title: data.title,
            body: data.body,
            linkType: data.linkType,
            linkId: data.linkId,
            read: Boolean(data.read),
            createdAtMs: toMs(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function getOrCreateConversation(params: {
  buyerId: string;
  buyerName: string;
  buyerPhoto?: string;
  sellerId: string;
  sellerName: string;
  sellerPhoto?: string;
  listing?: Listing;
}): Promise<Conversation> {
  const pair = [params.buyerId, params.sellerId].sort();
  const convId = sanitizeId(`conv_${pair[0]}_${pair[1]}_${params.listing?.id ?? 'general'}`);
  const convRef = doc(db, 'conversations', convId);

  try {
    const existingSnap = await getDoc(convRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data();
      return {
        id: existingSnap.id,
        participantIds: data.participantIds,
        buyerId: data.buyerId,
        buyerName: data.buyerName,
        buyerPhoto: data.buyerPhoto,
        sellerId: data.sellerId,
        sellerName: data.sellerName,
        sellerPhoto: data.sellerPhoto,
        listingId: data.listingId,
        listingTitle: data.listingTitle,
        listingImage: data.listingImage,
        listingPrice: data.listingPrice,
        listingType: data.listingType,
        lastMessageText: data.lastMessageText,
        lastMessageAtMs: toMs(data.lastMessageAt),
        unreadFor: data.unreadFor || '',
        blockedBy: Array.isArray(data.blockedBy) ? data.blockedBy : [],
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    }

    const now = Date.now();
    const convData = {
      participantIds: [params.buyerId, params.sellerId],
      buyerId: params.buyerId,
      buyerName: params.buyerName.slice(0, 80),
      buyerPhoto: params.buyerPhoto || '',
      sellerId: params.sellerId,
      sellerName: params.sellerName.slice(0, 80),
      sellerPhoto: params.sellerPhoto || '',
      listingId: params.listing?.id || '',
      listingTitle: params.listing?.title.slice(0, 120) || 'General Inquiry',
      listingImage: params.listing?.images[0] || '',
      listingPrice: params.listing?.price ?? 0,
      listingType: params.listing?.listingType || 'sell',
      lastMessageText: 'Started a conversation',
      lastMessageAt: serverTimestamp(),
      unreadFor: '',
      blockedBy: [] as string[],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(convRef, convData);
    return {
      id: convId,
      participantIds: convData.participantIds,
      buyerId: convData.buyerId,
      buyerName: convData.buyerName,
      buyerPhoto: convData.buyerPhoto,
      sellerId: convData.sellerId,
      sellerName: convData.sellerName,
      sellerPhoto: convData.sellerPhoto,
      listingId: convData.listingId,
      listingTitle: convData.listingTitle,
      listingImage: convData.listingImage,
      listingPrice: convData.listingPrice,
      listingType: convData.listingType as Conversation['listingType'],
      lastMessageText: convData.lastMessageText,
      lastMessageAtMs: now,
      unreadFor: '',
      blockedBy: [],
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export function subscribeConversations(
  userId: string,
  onData: (items: Conversation[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations'),
    where('participantIds', 'array-contains', userId),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            participantIds: data.participantIds,
            buyerId: data.buyerId,
            buyerName: data.buyerName,
            buyerPhoto: data.buyerPhoto,
            sellerId: data.sellerId,
            sellerName: data.sellerName,
            sellerPhoto: data.sellerPhoto,
            listingId: data.listingId,
            listingTitle: data.listingTitle,
            listingImage: data.listingImage,
            listingPrice: data.listingPrice,
            listingType: data.listingType,
            lastMessageText: data.lastMessageText,
            lastMessageAtMs: toMs(data.lastMessageAt),
            unreadFor: data.unreadFor || '',
            blockedBy: Array.isArray(data.blockedBy) ? data.blockedBy : [],
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
  );
}

export function subscribeMessages(
  conversationId: string,
  onData: (msgs: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: data.senderId,
            senderName: data.senderName,
            type: data.type,
            text: data.text,
            imageUrl: data.imageUrl,
            offerAmount: data.offerAmount,
            sharedListingId: data.sharedListingId,
            sharedListingTitle: data.sharedListingTitle,
            safeMeetLocation: data.safeMeetLocation,
            safeMeetTime: data.safeMeetTime,
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${conversationId}/messages`)
  );
}

export async function sendChatMessage(
  conversation: Conversation,
  senderId: string,
  senderName: string,
  msg: Omit<ChatMessage, 'id' | 'senderId' | 'senderName' | 'createdAtMs'>
): Promise<void> {
  const recipientId =
    conversation.buyerId === senderId ? conversation.sellerId : conversation.buyerId;
  try {
    await addDoc(collection(db, 'conversations', conversation.id, 'messages'), {
      senderId,
      senderName: senderName.slice(0, 80),
      type: msg.type,
      text: msg.text.slice(0, 2000),
      ...(msg.imageUrl ? { imageUrl: msg.imageUrl } : {}),
      ...(typeof msg.offerAmount === 'number' ? { offerAmount: msg.offerAmount } : {}),
      ...(msg.sharedListingId ? { sharedListingId: msg.sharedListingId } : {}),
      ...(msg.sharedListingTitle ? { sharedListingTitle: msg.sharedListingTitle } : {}),
      ...(msg.safeMeetLocation ? { safeMeetLocation: msg.safeMeetLocation } : {}),
      ...(msg.safeMeetTime ? { safeMeetTime: msg.safeMeetTime } : {}),
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'conversations', conversation.id), {
      lastMessageText: msg.text.slice(0, 400),
      lastMessageAt: serverTimestamp(),
      unreadFor: recipientId,
      updatedAt: serverTimestamp(),
    });

    if (!recipientId.startsWith('demo-')) {
      await createNotification({
        userId: recipientId,
        actorId: senderId,
        type: 'message',
        title: `Message from ${senderName}`,
        body: msg.text.slice(0, 180),
        linkType: 'conversation',
        linkId: conversation.id,
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${conversation.id}/messages`);
  }
}

export async function markConversationRead(conversationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      unreadFor: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function toggleBlockConversation(
  conversation: Conversation,
  userId: string
): Promise<void> {
  const current = conversation.blockedBy ?? [];
  const next = current.includes(userId)
    ? current.filter((id) => id !== userId)
    : [...current, userId];
  try {
    await updateDoc(doc(db, 'conversations', conversation.id), {
      blockedBy: next,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversation.id}`);
  }
}

export async function createOffer(params: {
  listing: Listing;
  buyerId: string;
  buyerName: string;
  amount: number;
  message?: string;
}): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'offers'), {
      listingId: params.listing.id,
      listingTitle: params.listing.title.slice(0, 120),
      buyerId: params.buyerId,
      buyerName: params.buyerName.slice(0, 80),
      sellerId: params.listing.sellerId,
      amount: params.amount,
      message: (params.message || '').slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      userId: params.listing.sellerId,
      actorId: params.buyerId,
      type: 'offer',
      title: `New offer on "${params.listing.title}"`,
      body: `${params.buyerName} offered ${params.amount}.`,
      linkType: 'listing',
      linkId: params.listing.id,
    }).catch(() => {});

    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'offers');
  }
}

export async function respondToOffer(
  offerId: string,
  offer: Offer,
  status: 'accepted' | 'declined' | 'withdrawn',
  actorId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'offers', offerId), {
      status,
      updatedAt: serverTimestamp(),
    });
    const notifyTarget = actorId === offer.sellerId ? offer.buyerId : offer.sellerId;
    await createNotification({
      userId: notifyTarget,
      actorId,
      type: 'offer',
      title: `Offer ${status}`,
      body: `Offer of ${offer.amount} on "${offer.listingTitle || 'item'}" was ${status}.`,
      linkType: 'listing',
      linkId: offer.listingId,
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `offers/${offerId}`);
  }
}

export async function fetchUserOffers(userId: string): Promise<Offer[]> {
  try {
    const [qBuy, qSell] = await Promise.all([
      getDocs(query(collection(db, 'offers'), where('buyerId', '==', userId), limit(30))),
      getDocs(query(collection(db, 'offers'), where('sellerId', '==', userId), limit(30))),
    ]);
    const map = new Map<string, Offer>();
    [...qBuy.docs, ...qSell.docs].forEach((d) => {
      const data = d.data();
      map.set(d.id, {
        id: d.id,
        listingId: data.listingId,
        listingTitle: data.listingTitle,
        buyerId: data.buyerId,
        buyerName: data.buyerName,
        sellerId: data.sellerId,
        amount: Number(data.amount ?? 0),
        message: data.message,
        status: data.status,
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      });
    });
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'offers');
  }
}

function generateHandoverCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function mapTransactionDoc(id: string, data: Record<string, unknown>): Transaction {
  return {
    id,
    listingId: String(data.listingId ?? ''),
    listingTitle: String(data.listingTitle ?? ''),
    listingImage: String(data.listingImage ?? ''),
    listingType: data.listingType as Transaction['listingType'],
    price: Number(data.price ?? 0),
    buyerId: String(data.buyerId ?? ''),
    buyerName: String(data.buyerName ?? ''),
    sellerId: String(data.sellerId ?? ''),
    sellerName: String(data.sellerName ?? ''),
    conversationId:
      typeof data.conversationId === 'string' ? data.conversationId : undefined,
    meetingLocation: String(data.meetingLocation ?? ''),
    meetingArea: String(data.meetingArea ?? ''),
    meetingTime: String(data.meetingTime ?? ''),
    handoverCode: String(data.handoverCode ?? ''),
    buyerConfirmed: Boolean(data.buyerConfirmed),
    sellerConfirmed: Boolean(data.sellerConfirmed),
    status: data.status as Transaction['status'],
    buyerReviewed: Boolean(data.buyerReviewed),
    sellerReviewed: Boolean(data.sellerReviewed),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export async function createSafeMeetTransaction(params: {
  listing: Listing;
  buyerId: string;
  buyerName: string;
  actorId?: string;
  conversationId?: string;
  meetingLocation: string;
  meetingArea: string;
  meetingTime: string;
}): Promise<Transaction & { reusedExisting?: boolean }> {
  const actorId = params.actorId || params.buyerId;
  if (params.buyerId === params.listing.sellerId) {
    throw new Error('Buyer and seller must be different users to arrange a Safe Meet.');
  }

  try {
    // Query using the participant field matching the authenticated actor so Firestore rules allow list
    const existingQuery =
      actorId === params.listing.sellerId
        ? query(
            collection(db, 'transactions'),
            where('sellerId', '==', params.listing.sellerId),
            limit(40)
          )
        : query(
            collection(db, 'transactions'),
            where('buyerId', '==', params.buyerId),
            limit(40)
          );
    const existingSnap = await getDocs(existingQuery);
    const existingPending = existingSnap.docs.find((d) => {
      const data = d.data();
      return (
        data.listingId === params.listing.id &&
        data.buyerId === params.buyerId &&
        data.sellerId === params.listing.sellerId &&
        data.status === 'pending_meet'
      );
    });
    if (existingPending) {
      return {
        ...mapTransactionDoc(existingPending.id, existingPending.data()),
        reusedExisting: true,
      };
    }

    const handoverCode = generateHandoverCode();
    const docRef = await addDoc(collection(db, 'transactions'), {
      listingId: params.listing.id,
      listingTitle: params.listing.title.slice(0, 120),
      listingImage: params.listing.images[0] || '',
      listingType: params.listing.listingType,
      price: params.listing.listingType === 'free' ? 0 : params.listing.price,
      buyerId: params.buyerId,
      buyerName: params.buyerName.slice(0, 80),
      sellerId: params.listing.sellerId,
      sellerName: params.listing.sellerName.slice(0, 80),
      ...(params.conversationId ? { conversationId: params.conversationId } : {}),
      meetingLocation: params.meetingLocation.slice(0, 160),
      meetingArea: params.meetingArea.slice(0, 120),
      meetingTime: params.meetingTime.slice(0, 80),
      handoverCode,
      buyerConfirmed: false,
      sellerConfirmed: false,
      status: 'pending_meet',
      buyerReviewed: false,
      sellerReviewed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Reserve listing if it was active
    if (!params.listing.isDemo && params.listing.status === 'active') {
      await updateDoc(doc(db, 'listings', params.listing.id), {
        status: 'reserved',
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    const notifyTargetId =
      actorId === params.listing.sellerId ? params.buyerId : params.listing.sellerId;
    await createNotification({
      userId: notifyTargetId,
      actorId,
      type: 'meeting_reminder',
      title:
        params.listing.listingType === 'free'
          ? `Free item claimed: ${params.listing.title}`
          : `Safe Meet scheduled: ${params.listing.title}`,
      body: `Meet at ${params.meetingLocation} (${params.meetingTime}). Handover code: ${handoverCode}.`,
      linkType: 'transaction',
      linkId: docRef.id,
    }).catch(() => {});

    return {
      id: docRef.id,
      listingId: params.listing.id,
      listingTitle: params.listing.title,
      listingImage: params.listing.images[0] || '',
      listingType: params.listing.listingType,
      price: params.listing.listingType === 'free' ? 0 : params.listing.price,
      buyerId: params.buyerId,
      buyerName: params.buyerName,
      sellerId: params.listing.sellerId,
      sellerName: params.listing.sellerName,
      conversationId: params.conversationId,
      meetingLocation: params.meetingLocation,
      meetingArea: params.meetingArea,
      meetingTime: params.meetingTime,
      handoverCode,
      buyerConfirmed: false,
      sellerConfirmed: false,
      status: 'pending_meet',
      buyerReviewed: false,
      sellerReviewed: false,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
      reusedExisting: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'transactions');
  }
}

export async function fetchUserTransactions(userId: string): Promise<Transaction[]> {
  try {
    const [qBuy, qSell] = await Promise.all([
      getDocs(query(collection(db, 'transactions'), where('buyerId', '==', userId), limit(40))),
      getDocs(query(collection(db, 'transactions'), where('sellerId', '==', userId), limit(40))),
    ]);
    const map = new Map<string, Transaction>();
    [...qBuy.docs, ...qSell.docs].forEach((d) => {
      map.set(d.id, mapTransactionDoc(d.id, d.data()));
    });
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transactions');
  }
}

export function subscribeUserTransactions(
  userId: string,
  onData: (items: Transaction[]) => void
): Unsubscribe {
  let buyItems: Transaction[] = [];
  let sellItems: Transaction[] = [];

  const emitMerged = () => {
    const map = new Map<string, Transaction>();
    buyItems.forEach((tx) => map.set(tx.id, tx));
    sellItems.forEach((tx) => map.set(tx.id, tx));
    onData(Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs));
  };

  const unsubBuy = onSnapshot(
    query(collection(db, 'transactions'), where('buyerId', '==', userId), limit(40)),
    (snap) => {
      buyItems = snap.docs.map((d) => mapTransactionDoc(d.id, d.data()));
      emitMerged();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
  );

  const unsubSell = onSnapshot(
    query(collection(db, 'transactions'), where('sellerId', '==', userId), limit(40)),
    (snap) => {
      sellItems = snap.docs.map((d) => mapTransactionDoc(d.id, d.data()));
      emitMerged();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
  );

  return () => {
    unsubBuy();
    unsubSell();
  };
}

export async function confirmHandover(
  tx: Transaction,
  actorId: string
): Promise<Transaction> {
  const txRef = doc(db, 'transactions', tx.id);

  try {
    const result = await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(txRef);
      if (!snap.exists()) {
        throw new Error('Transaction no longer exists.');
      }

      const latest = mapTransactionDoc(snap.id, snap.data());
      if (latest.status === 'completed' || latest.status === 'cancelled') {
        return { updated: latest, justCompleted: false, isBuyer: latest.buyerId === actorId };
      }

      const isBuyer = latest.buyerId === actorId;
      const isSeller = latest.sellerId === actorId;
      if (!isBuyer && !isSeller) {
        throw new Error('Only the buyer or seller can confirm this handover.');
      }

      const updates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };

      // Update one role flag per write to match firestore.rules affectedKeys checks
      let nextBuyerConfirmed = latest.buyerConfirmed;
      let nextSellerConfirmed = latest.sellerConfirmed;
      if (isBuyer && !latest.buyerConfirmed) {
        updates.buyerConfirmed = true;
        nextBuyerConfirmed = true;
      } else if (isSeller && !latest.sellerConfirmed) {
        updates.sellerConfirmed = true;
        nextSellerConfirmed = true;
      }

      const bothConfirmed = nextBuyerConfirmed && nextSellerConfirmed;
      const nextStatus: Transaction['status'] = bothConfirmed ? 'completed' : 'pending_meet';
      updates.status = nextStatus;

      transaction.update(txRef, updates);

      return {
        updated: {
          ...latest,
          buyerConfirmed: nextBuyerConfirmed,
          sellerConfirmed: nextSellerConfirmed,
          status: nextStatus,
          updatedAtMs: Date.now(),
        },
        justCompleted: bothConfirmed,
        isBuyer,
      };
    });

    const { updated, justCompleted, isBuyer } = result;

    if (justCompleted) {
      // Update listing status to sold or collected if caller has permission (seller/admin)
      const finalListingStatus = updated.listingType === 'free' ? 'collected' : 'sold';
      await updateDoc(doc(db, 'listings', updated.listingId), {
        status: finalListingStatus,
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      await addDoc(collection(db, 'itemHistory'), {
        listingId: updated.listingId,
        actorId,
        eventType: 'ownership_transfer',
        summary:
          updated.listingType === 'free'
            ? 'Collected by new owner via ReUse Drop'
            : 'Ownership transferred through ReUse Safe Meet',
        createdAt: serverTimestamp(),
      }).catch(() => {});

      const otherParty = isBuyer ? updated.sellerId : updated.buyerId;
      if (otherParty && otherParty !== actorId) {
        await createNotification({
          userId: otherParty,
          actorId,
          type: 'exchange_confirmed',
          title: `Exchange completed: ${updated.listingTitle}`,
          body: 'Both parties confirmed the handover. You can now leave a review.',
          linkType: 'transaction',
          linkId: updated.id,
        }).catch(() => {});
      }
    }

    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.id}`);
  }
}

export async function submitReview(params: {
  tx: Transaction;
  reviewerId: string;
  reviewerName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const isBuyer = params.tx.buyerId === params.reviewerId;
  const revieweeId = isBuyer ? params.tx.sellerId : params.tx.buyerId;
  const role = isBuyer ? 'buyer_to_seller' : 'seller_to_buyer';
  const reviewId = `${params.tx.id}_${params.reviewerId}`;

  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      transactionId: params.tx.id,
      reviewerId: params.reviewerId,
      reviewerName: params.reviewerName.slice(0, 80),
      revieweeId,
      role,
      rating: params.rating,
      comment: params.comment.trim().slice(0, 800),
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'transactions', params.tx.id), {
      ...(isBuyer ? { buyerReviewed: true } : { sellerReviewed: true }),
      updatedAt: serverTimestamp(),
    });

    // Update reviewee rating summary if profile exists
    const revieweeRef = doc(db, 'users', revieweeId);
    const revSnap = await getDoc(revieweeRef);
    if (revSnap.exists()) {
      const d = revSnap.data();
      const prevCount = Number(d.ratingCount ?? 0);
      const prevAvg = Number(d.ratingAvg ?? 5);
      const nextCount = prevCount + 1;
      const nextAvg = Number(((prevAvg * prevCount + params.rating) / nextCount).toFixed(2));
      await updateDoc(revieweeRef, {
        ratingAvg: nextAvg,
        ratingCount: nextCount,
        completedExchanges: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await createNotification({
      userId: revieweeId,
      actorId: params.reviewerId,
      type: 'review',
      title: `New ${params.rating}★ review from ${params.reviewerName}`,
      body: params.comment.slice(0, 180),
      linkType: 'profile',
      linkId: revieweeId,
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

export async function fetchReviewsForUser(userId: string): Promise<Review[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('revieweeId', '==', userId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          transactionId: data.transactionId,
          reviewerId: data.reviewerId,
          reviewerName: data.reviewerName,
          revieweeId: data.revieweeId,
          role: data.role,
          rating: Number(data.rating ?? 5),
          comment: data.comment,
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchItemHistory(listingId: string): Promise<ItemHistoryEntry[]> {
  try {
    const q = query(
      collection(db, 'itemHistory'),
      where('listingId', '==', listingId),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          listingId: data.listingId,
          actorId: data.actorId,
          eventType: data.eventType,
          summary: data.summary,
          previousPrice: data.previousPrice,
          newPrice: data.newPrice,
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'itemHistory');
  }
}

export async function submitReport(params: {
  reporterId: string;
  targetType: 'listing' | 'user';
  targetId: string;
  targetTitle?: string;
  reason: string;
  details?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'reports'), {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId,
      targetTitle: (params.targetTitle || '').slice(0, 140),
      reason: params.reason.slice(0, 120),
      details: (params.details || '').slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reports');
  }
}

// --- Admin Moderation ---
export async function fetchAllReports(): Promise<Report[]> {
  try {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        reporterId: data.reporterId,
        targetType: data.targetType,
        targetId: data.targetId,
        targetTitle: data.targetTitle,
        reason: data.reason,
        details: data.details,
        status: data.status,
        adminNotes: data.adminNotes,
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: Report['status'],
  adminNotes: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNotes: adminNotes.slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminModerateListing(
  listingId: string,
  moderationStatus: 'approved' | 'flagged' | 'removed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      moderationStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `listings/${listingId}`);
  }
}

export async function adminSetUserRole(
  targetUid: string,
  role: 'user' | 'suspended'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserPublicProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid,
        displayName: data.displayName,
        photoURL: data.photoURL || '',
        city: data.city,
        neighborhood: data.neighborhood || '',
        bio: data.bio || '',
        role: data.role || 'user',
        verified: Boolean(data.verified),
        ratingAvg: data.ratingAvg ?? 5,
        ratingCount: data.ratingCount ?? 0,
        completedExchanges: data.completedExchanges ?? 0,
        activeListingsCount: data.activeListingsCount ?? 0,
        responseRate: data.responseRate ?? 100,
        showOnlineStatus: data.showOnlineStatus ?? true,
        lastSeenAtMs: toMs(data.lastSeenAt),
        memberSinceMs: toMs(data.memberSince),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchManagedCategories(): Promise<ManagedCategory[]> {
  try {
    const q = query(
      collection(db, 'categories'),
      where('enabled', 'in', [true, false]),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name,
          slug: data.slug,
          icon: data.icon,
          enabled: Boolean(data.enabled),
          sortOrder: Number(data.sortOrder ?? 0),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function saveManagedCategory(cat: ManagedCategory): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', sanitizeId(cat.slug)), {
      name: cat.name,
      slug: cat.slug,
      icon: cat.icon || 'Package',
      enabled: cat.enabled,
      sortOrder: cat.sortOrder,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${cat.slug}`);
  }
}

/**
 * Explicit user-triggered demo seeding (<= 7 listings + 3 wanted requests, clearly labeled isDemo: true)
 */
export async function seedCommunityDemoListings(user: UserPublicProfile): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const item of DEMO_LISTINGS.slice(0, 6)) {
      const ref = doc(collection(db, 'listings'));
      batch.set(ref, {
        sellerId: user.uid,
        sellerName: `${user.displayName} (Demo)`,
        sellerPhoto: user.photoURL || '',
        sellerRating: user.ratingAvg ?? 5,
        title: item.title,
        description: item.description,
        category: item.category,
        keywords: item.keywords ?? [],
        listingType: item.listingType,
        price: item.price,
        ...(item.originalPrice ? { originalPrice: item.originalPrice } : {}),
        negotiable: Boolean(item.negotiable),
        condition: item.condition,
        conditionReport: item.conditionReport ?? { verifiedByReUse: false },
        images: item.images,
        city: user.city || item.city,
        neighborhood: user.neighborhood || item.neighborhood || '',
        deliveryOptions: item.deliveryOptions ?? ['pickup'],
        status: 'active',
        moderationStatus: 'approved',
        ...(item.bundleItems ? { bundleItems: item.bundleItems } : {}),
        ...(item.bundleSavings ? { bundleSavings: item.bundleSavings } : {}),
        viewsCount: 0,
        favoritesCount: 0,
        rescueDismissed: false,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const w of DEMO_WANTED_REQUESTS.slice(0, 2)) {
      const wRef = doc(collection(db, 'wantedRequests'));
      batch.set(wRef, {
        buyerId: user.uid,
        buyerName: `${user.displayName} (Demo)`,
        buyerPhoto: user.photoURL || '',
        title: w.title,
        description: w.description,
        category: w.category,
        keywords: w.keywords ?? [],
        maxBudget: w.maxBudget,
        preferredCondition: w.preferredCondition || 'Good',
        city: user.city || w.city,
        neighborhood: user.neighborhood || w.neighborhood || '',
        status: 'open',
        responseCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'listings');
  }
}
