export type MainTab = 'home' | 'explore' | 'sell' | 'inbox' | 'profile';

export type CategoryName =
  | 'Electronics'
  | 'Phones'
  | 'Fashion'
  | 'Furniture'
  | 'Home & Kitchen'
  | 'Appliances'
  | 'Books'
  | 'Sports'
  | 'Vehicles'
  | 'Toys'
  | 'Beauty'
  | 'Other';

export type ListingType = 'sell' | 'free' | 'bundle';

export type ConditionGrade =
  | 'Brand new'
  | 'Like new'
  | 'Good'
  | 'Fair'
  | 'For parts / repair';

export type ListingStatus = 'active' | 'reserved' | 'sold' | 'collected' | 'unavailable';

export type ModerationStatus = 'approved' | 'flagged' | 'removed';

export interface ConditionReport {
  powersOn?: string;
  batteryWorks?: string;
  screenDamaged?: string;
  scratches?: string;
  accessoriesIncluded?: string;
  stable?: string;
  brokenParts?: string;
  clean?: string;
  stains?: string;
  tears?: string;
  sizeAccurate?: string;
  signsOfWear?: string;
  notes?: string;
  verifiedByReUse: false;
}

export interface BundleItem {
  title: string;
  individualPrice: number;
}

export interface Listing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhoto?: string;
  sellerRating?: number;
  title: string;
  description: string;
  category: CategoryName | string;
  keywords?: string[];
  listingType: ListingType;
  price: number;
  originalPrice?: number;
  negotiable?: boolean;
  condition: ConditionGrade;
  conditionReport?: ConditionReport;
  images: string[];
  city: string;
  neighborhood?: string;
  deliveryOptions?: string[];
  status: ListingStatus;
  moderationStatus: ModerationStatus;
  bundleItems?: BundleItem[];
  bundleSavings?: number;
  viewsCount?: number;
  favoritesCount?: number;
  rescueDismissed?: boolean;
  isDemo?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WantedRequest {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhoto?: string;
  title: string;
  description: string;
  category: CategoryName | string;
  keywords?: string[];
  maxBudget: number;
  preferredCondition?: string;
  city: string;
  neighborhood?: string;
  referenceImage?: string;
  status: 'open' | 'fulfilled' | 'closed';
  responseCount?: number;
  isDemo?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WantedResponse {
  id: string;
  wantedId: string;
  buyerId: string;
  sellerId: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingImage?: string;
  message?: string;
  createdAtMs: number;
}

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  city: string;
  neighborhood?: string;
  bio?: string;
  role: 'user' | 'admin' | 'suspended';
  verified?: boolean;
  ratingAvg?: number;
  ratingCount?: number;
  completedExchanges?: number;
  activeListingsCount?: number;
  responseRate?: number;
  showOnlineStatus?: boolean;
  lastSeenAtMs?: number;
  memberSinceMs: number;
  updatedAtMs: number;
}

export interface NotificationPrefs {
  messages: boolean;
  matches: boolean;
  priceDrops: boolean;
  offers: boolean;
  meetings: boolean;
  rescueAlerts: boolean;
}

export interface PrivacyPrefs {
  showOnlineStatus: boolean;
  showApproxDistance: boolean;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  notificationPrefs: NotificationPrefs;
  privacyPrefs: PrivacyPrefs;
  rescueDelayDays: number;
  blockedUserIds: string[];
  updatedAtMs: number;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  buyerId: string;
  buyerName?: string;
  buyerPhoto?: string;
  sellerId: string;
  sellerName?: string;
  sellerPhoto?: string;
  listingId?: string;
  listingTitle?: string;
  listingImage?: string;
  listingPrice?: number;
  listingType?: string;
  lastMessageText: string;
  lastMessageAtMs?: number;
  unreadFor?: string;
  blockedBy?: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName?: string;
  type: 'text' | 'image' | 'offer' | 'listing_share' | 'safe_meet' | 'system';
  text: string;
  imageUrl?: string;
  offerAmount?: number;
  sharedListingId?: string;
  sharedListingTitle?: string;
  safeMeetLocation?: string;
  safeMeetTime?: string;
  createdAtMs: number;
}

export interface Favourite {
  id: string;
  userId: string;
  listingId: string;
  listingTitle?: string;
  listingPrice?: number;
  listingImage?: string;
  notifyPriceDrop?: boolean;
  createdAtMs: number;
}

export interface SavedSearch {
  id: string;
  userId: string;
  label: string;
  query?: string;
  category?: string;
  city?: string;
  maxPrice?: number;
  condition?: string;
  listingType?: string;
  createdAtMs: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  actorId: string;
  type:
    | 'message'
    | 'wanted_match'
    | 'listing_match'
    | 'price_drop'
    | 'offer'
    | 'listing_status'
    | 'meeting_reminder'
    | 'exchange_confirmed'
    | 'review'
    | 'rescue';
  title: string;
  body: string;
  linkType?: string;
  linkId?: string;
  read: boolean;
  createdAtMs: number;
}

export interface Offer {
  id: string;
  listingId: string;
  listingTitle?: string;
  buyerId: string;
  buyerName?: string;
  sellerId: string;
  amount: number;
  message?: string;
  status: 'pending' | 'accepted' | 'declined' | 'countered' | 'withdrawn';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Transaction {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage?: string;
  listingType: ListingType;
  price: number;
  buyerId: string;
  buyerName?: string;
  sellerId: string;
  sellerName?: string;
  conversationId?: string;
  meetingLocation?: string;
  meetingArea?: string;
  meetingTime?: string;
  handoverCode: string;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  status: 'pending_meet' | 'completed' | 'cancelled';
  buyerReviewed?: boolean;
  sellerReviewed?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Review {
  id: string;
  transactionId: string;
  reviewerId: string;
  reviewerName?: string;
  revieweeId: string;
  role: 'buyer_to_seller' | 'seller_to_buyer';
  rating: number;
  comment: string;
  createdAtMs: number;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: 'listing' | 'user';
  targetId: string;
  targetTitle?: string;
  reason: string;
  details?: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  adminNotes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ItemHistoryEntry {
  id: string;
  listingId: string;
  actorId: string;
  eventType: 'listed' | 'price_change' | 'condition_update' | 'status_change' | 'ownership_transfer';
  summary: string;
  previousPrice?: number;
  newPrice?: number;
  createdAtMs: number;
}

export interface ManagedCategory {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  enabled: boolean;
  sortOrder: number;
}

export interface ExploreFilters {
  query: string;
  category: string;
  city: string;
  minPrice: number | '';
  maxPrice: number | '';
  maxDistanceKm: number;
  condition: string;
  listingType: 'all' | 'sell' | 'free' | 'bundle' | 'recent';
  sortBy: 'newest' | 'nearest' | 'price_asc' | 'price_desc';
}

export interface MatchResult {
  score: number;
  reasons: string[];
  summaryText: string;
}

export interface PriceSenseResult {
  hasEnoughData: boolean;
  comparableCount: number;
  minPrice: number;
  maxPrice: number;
  medianPrice: number;
  verdict: 'below' | 'around' | 'above' | 'insufficient';
  label: string;
  disclaimer: string;
}
