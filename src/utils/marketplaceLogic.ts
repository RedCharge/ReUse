import { CITIES, PROHIBITED_KEYWORDS } from '../constants/marketplace';
import type {
  ConditionGrade,
  Listing,
  MatchResult,
  PriceSenseResult,
  WantedRequest,
} from '../types';

const CONDITION_RANK: Record<ConditionGrade, number> = {
  'Brand new': 5,
  'Like new': 4,
  Good: 3,
  Fair: 2,
  'For parts / repair': 1,
};

export function getCurrencyForCity(city: string): string {
  const found = CITIES.find((c) => c.name.toLowerCase() === city.toLowerCase());
  return found?.currencySymbol ?? '¥';
}

export function formatMoney(amount: number, city = 'Nanjing'): string {
  if (amount <= 0) return 'Free';
  const symbol = getCurrencyForCity(city);
  return `${symbol}${amount.toLocaleString()}`;
}

export function formatRelativeTime(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ms).toLocaleDateString();
}

export function estimateDistanceKm(
  cityA: string,
  neighborhoodA: string | undefined,
  cityB: string,
  neighborhoodB: string | undefined
): number {
  const a = CITIES.find((c) => c.name.toLowerCase() === cityA.toLowerCase());
  const b = CITIES.find((c) => c.name.toLowerCase() === cityB.toLowerCase());

  if (!a || !b) {
    return cityA.toLowerCase() === cityB.toLowerCase() ? 3.5 : 450;
  }

  if (a.name === b.name) {
    if (
      neighborhoodA &&
      neighborhoodB &&
      neighborhoodA.toLowerCase() === neighborhoodB.toLowerCase()
    ) {
      return 0.8;
    }
    // Small deterministic neighborhood offset within city
    const hash = ((neighborhoodA?.length ?? 2) + (neighborhoodB?.length ?? 3)) % 7;
    return Number((1.6 + hash * 0.9).toFixed(1));
  }

  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our',
  'are', 'was', 'were', 'has', 'have', 'had', 'not', 'but', 'can', 'will',
  'just', 'only', 'also', 'very', 'more', 'most', 'some', 'any', 'all', 'one',
  'two', 'per', 'via', 'near', 'nearby', 'local', 'city', 'area', 'pickup',
  'delivery', 'shipping', 'meet', 'looking', 'wanted', 'want', 'need', 'needs',
  'search', 'searching', 'find', 'finding', 'item', 'items', 'product', 'products',
  'good', 'great', 'nice', 'best', 'clean', 'fresh', 'spotless', 'barely',
  'used', 'like', 'new', 'brand', 'condition', 'ready', 'available', 'happy',
  'under', 'over', 'less', 'least', 'budget', 'price', 'asking', 'offer',
  'selling', 'sell', 'seller', 'buyer', 'home', 'house', 'apartment', 'flat',
  'room', 'studio', 'moving', 'smoke', 'free', 'enjoy', 'next', 'month', 'week',
  'day', 'days', 'years', 'year', 'backup', 'daily', 'reliable', 'well', 'kept',
  'comes', 'included', 'includes', 'including', 'original', 'size', 'color',
  'style', 'tones', 'made', 'solid', 'small', 'large', 'compact', 'setup',
  'set', 'pair', 'lot', 'misc', 'other', 'things', 'stuff', 'gear',
  // Broad category echo words so two distinct items don't match on category name alone
  'electronics', 'electronic', 'fashion', 'furniture', 'kitchen', 'appliances',
  'appliance', 'books', 'sports', 'sport', 'vehicles', 'vehicle', 'toys', 'toy',
  'beauty', 'bundle',
]);

function stemToken(word: string): string {
  if (
    word.length >= 5 &&
    word.endsWith('s') &&
    !word.endsWith('ss') &&
    !word.endsWith('us') &&
    !word.endsWith('is')
  ) {
    return word.slice(0, -1);
  }
  return word;
}

function tokenize(text: string, includeStopWords = false): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const filtered = includeStopWords
    ? words
    : words.filter((w) => !STOP_WORDS.has(w));

  return filtered.map(stemToken);
}

export function extractKeywords(text: string, maxCount = 10): string[] {
  return Array.from(new Set(tokenize(text, false))).slice(0, maxCount);
}

function normalizePhrase(text: string): string {
  return tokenize(text, false).join(' ');
}

/**
 * ReUse Match: Deterministic buyer-seller matching across category, keywords/title,
 * budget, location proximity, and condition.
 */
export function computeReuseMatch(
  listing: Listing,
  wanted: WantedRequest
): MatchResult | null {
  if (listing.status !== 'active' || wanted.status !== 'open') return null;
  if (listing.sellerId === wanted.buyerId) return null;

  // Guard against wildly out-of-budget listings
  if (
    listing.listingType !== 'free' &&
    wanted.maxBudget > 0 &&
    listing.price > wanted.maxBudget * 1.35
  ) {
    return null;
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Category (30 pts)
  const sameCategory =
    listing.category.toLowerCase() === wanted.category.toLowerCase();
  if (sameCategory) {
    score += 30;
    reasons.push('same category');
  }

  // 2. Subject (title + explicit keywords) & description overlap (35 pts)
  const bundleTitles = (listing.bundleItems ?? []).map((b) => b.title).join(' ');
  const listingSubjectTokens = new Set([
    ...tokenize(listing.title),
    ...tokenize(bundleTitles),
    ...(listing.keywords ?? []).flatMap((k) => tokenize(k)),
  ]);
  const wantedSubjectTokens = new Set([
    ...tokenize(wanted.title),
    ...(wanted.keywords ?? []).flatMap((k) => tokenize(k)),
  ]);

  const listingAllTokens = new Set([
    ...listingSubjectTokens,
    ...tokenize(listing.description),
  ]);
  const wantedAllTokens = new Set([
    ...wantedSubjectTokens,
    ...tokenize(wanted.description),
  ]);

  let subjectOverlap = 0;
  for (const token of wantedSubjectTokens) {
    if (listingSubjectTokens.has(token)) subjectOverlap += 1;
  }

  // Cross-overlap requires at least one side to be a core subject token (never pure description coincidence)
  let crossOverlap = 0;
  for (const token of wantedAllTokens) {
    if (
      listingAllTokens.has(token) &&
      (listingSubjectTokens.has(token) || wantedSubjectTokens.has(token))
    ) {
      crossOverlap += 1;
    }
  }

  const normListingTitle = normalizePhrase(listing.title);
  const normWantedTitle = normalizePhrase(wanted.title);
  const titleDirectHit =
    normListingTitle.length >= 3 &&
    normWantedTitle.length >= 3 &&
    (normListingTitle.includes(normWantedTitle) ||
      normWantedTitle.includes(normListingTitle));

  // Strict relevance gate: never match purely on broad category or generic words
  const isRelated = sameCategory
    ? titleDirectHit || subjectOverlap >= 1 || crossOverlap >= 2
    : titleDirectHit || subjectOverlap >= 2;

  if (!isRelated) {
    return null;
  }

  if (titleDirectHit) {
    score += 35;
    reasons.push('direct title match');
  } else {
    const effectiveHits = Math.max(subjectOverlap, crossOverlap * 0.75);
    const denom = Math.max(2, Math.min(wantedSubjectTokens.size || crossOverlap, 4));
    const ratio = Math.min(1, effectiveHits / denom);
    score += Math.round(ratio * 35);
    const displayHits = Math.max(subjectOverlap, crossOverlap);
    reasons.push(
      `${displayHits} matching keyword${displayHits > 1 ? 's' : ''}`
    );
  }

  // 3. Budget fit (20 pts)
  if (listing.listingType === 'free' || (wanted.maxBudget > 0 && listing.price <= wanted.maxBudget)) {
    score += 20;
    reasons.push('within your budget');
  } else if (wanted.maxBudget > 0 && listing.price <= wanted.maxBudget * 1.15) {
    score += 10;
    reasons.push('close to budget');
  }

  // 4. Location proximity (10 pts)
  const distKm = estimateDistanceKm(
    listing.city,
    listing.neighborhood,
    wanted.city,
    wanted.neighborhood
  );
  if (distKm <= 25) {
    score += 10;
    reasons.push('nearby');
  }

  // 5. Condition match (5 pts)
  if (wanted.preferredCondition) {
    const wantedRank = CONDITION_RANK[wanted.preferredCondition as ConditionGrade] ?? 2;
    const listingRank = CONDITION_RANK[listing.condition] ?? 3;
    if (listingRank >= wantedRank) {
      score += 5;
    }
  }

  if (score < 50) return null;

  const summaryText = `Matches your request: ${reasons.join(', ')}.`;
  return {
    score: Math.min(100, score),
    reasons,
    summaryText,
  };
}

/**
 * Price Sense: Compares asking price against comparable listings in the same category.
 */
export function computePriceSense(
  askingPrice: number,
  category: string,
  title: string,
  listings: Listing[],
  excludeListingId?: string
): PriceSenseResult {
  const titleTokens = tokenize(title);
  const categoryMatches = listings.filter(
    (l) =>
      l.id !== excludeListingId &&
      l.moderationStatus === 'approved' &&
      l.listingType !== 'free' &&
      l.price > 0 &&
      l.category.toLowerCase() === category.toLowerCase()
  );

  // Prefer title-similar comparables if at least 2 exist, else fall back to category comparables
  const keywordMatches = categoryMatches.filter((l) => {
    const tokens = tokenize(l.title);
    return titleTokens.some((t) => tokens.includes(t));
  });

  const pool = keywordMatches.length >= 2 ? keywordMatches : categoryMatches;

  if (pool.length < 2) {
    return {
      hasEnoughData: false,
      comparableCount: pool.length,
      minPrice: 0,
      maxPrice: 0,
      medianPrice: 0,
      verdict: 'insufficient',
      label: 'Not enough data yet.',
      disclaimer:
        'Price Sense requires at least 2 comparable ReUse listings in this category.',
    };
  }

  const prices = pool.map((p) => p.price).sort((a, b) => a - b);
  const minPrice = prices[0];
  const maxPrice = prices[prices.length - 1];
  const mid = Math.floor(prices.length / 2);
  const medianPrice =
    prices.length % 2 === 0
      ? Math.round((prices[mid - 1] + prices[mid]) / 2)
      : prices[mid];

  let verdict: 'below' | 'around' | 'above' = 'around';
  let label = 'Around comparable ReUse listings';
  if (askingPrice < medianPrice * 0.88) {
    verdict = 'below';
    label = 'Below comparable ReUse listings';
  } else if (askingPrice > medianPrice * 1.15) {
    verdict = 'above';
    label = 'Above comparable ReUse listings';
  }

  return {
    hasEnoughData: true,
    comparableCount: pool.length,
    minPrice,
    maxPrice,
    medianPrice,
    verdict,
    label,
    disclaimer:
      'Estimate based on available ReUse listings, not a guaranteed market valuation.',
  };
}

export interface RescueSuggestion {
  id: string;
  action: 'reduce_price' | 'improve_description' | 'add_photos' | 'offer_bundle' | 'give_away' | 'respond_wanted';
  title: string;
  detail: string;
}

export function getRescueSuggestions(
  listing: Listing,
  matchingWantedCount: number,
  rescueDelayDays = 7
): RescueSuggestion[] {
  if (listing.status !== 'active' || listing.rescueDismissed) return [];
  const ageDays = (Date.now() - listing.updatedAtMs) / (1000 * 60 * 60 * 24);
  if (ageDays < rescueDelayDays) return [];

  const suggestions: RescueSuggestion[] = [];

  if (matchingWantedCount > 0) {
    suggestions.push({
      id: 'respond_wanted',
      action: 'respond_wanted',
      title: `Reply to ${matchingWantedCount} matching Wanted request${matchingWantedCount > 1 ? 's' : ''}`,
      detail: 'Buyers nearby are actively looking for an item like this.',
    });
  }
  if (listing.listingType !== 'free' && listing.price > 0) {
    suggestions.push({
      id: 'reduce_price',
      action: 'reduce_price',
      title: 'Lower price by 10–15%',
      detail: 'Triggers instant Price Drop Alerts to interested buyers.',
    });
  }
  if (listing.images.length < 2) {
    suggestions.push({
      id: 'add_photos',
      action: 'add_photos',
      title: 'Add clear daylight photos',
      detail: 'Listings with multiple angles receive stronger local interest.',
    });
  }
  if (listing.description.length < 90) {
    suggestions.push({
      id: 'improve_description',
      action: 'improve_description',
      title: 'Expand your description',
      detail: 'Add dimensions, model details, or pickup notes.',
    });
  }
  if (listing.listingType === 'sell') {
    suggestions.push({
      id: 'offer_bundle',
      action: 'offer_bundle',
      title: 'Combine into a Bundle Deal',
      detail: 'Pair with related items to move multiple pieces faster.',
    });
    suggestions.push({
      id: 'give_away',
      action: 'give_away',
      title: 'Offer via ReUse Drop (Free)',
      detail: 'Give it a second life quickly with a local neighbor.',
    });
  }

  return suggestions;
}

export function containsProhibitedContent(text: string): string | null {
  const lower = text.toLowerCase();
  for (const term of PROHIBITED_KEYWORDS) {
    if (lower.includes(term)) {
      return term;
    }
  }
  return null;
}

export async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 150_000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function scrollToTop(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

