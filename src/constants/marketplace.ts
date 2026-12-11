import type { CategoryName, ConditionGrade, Listing, WantedRequest } from '../types';

export const ADMIN_BOOTSTRAP_EMAIL = 'Kwameadjei6780@gmail.com';

export interface CityInfo {
  name: string;
  neighborhoods: string[];
  lat: number;
  lng: number;
  currencySymbol: string;
}

export const CITIES: CityInfo[] = [
  {
    name: 'Nanjing',
    neighborhoods: ['Xuanwu', 'Gulou', 'Jianye', 'Qinhuai', 'Xianlin'],
    lat: 32.0603,
    lng: 118.7969,
    currencySymbol: '¥',
  },
  {
    name: 'Shanghai',
    neighborhoods: ['Jing\'an', 'Xuhui', 'Pudong', 'Huangpu', 'Changning'],
    lat: 31.2304,
    lng: 121.4737,
    currencySymbol: '¥',
  },
  {
    name: 'Hangzhou',
    neighborhoods: ['Xihu', 'Binjiang', 'Gongshu', 'Shangcheng'],
    lat: 30.2741,
    lng: 120.1551,
    currencySymbol: '¥',
  },
  {
    name: 'London',
    neighborhoods: ['Camden', 'Shoreditch', 'Greenwich', 'Hammersmith'],
    lat: 51.5074,
    lng: -0.1278,
    currencySymbol: '£',
  },
  {
    name: 'San Francisco',
    neighborhoods: ['Mission', 'Hayes Valley', 'Sunset', 'SoMa'],
    lat: 37.7749,
    lng: -122.4194,
    currencySymbol: '$',
  },
  {
    name: 'Accra',
    neighborhoods: ['Osu', 'East Legon', 'Cantonments', 'Airport Residential'],
    lat: 5.6037,
    lng: -0.187,
    currencySymbol: '₵',
  },
];

export const CATEGORY_DEFINITIONS: Array<{
  name: CategoryName;
  slug: string;
  iconName: string;
}> = [
  { name: 'Electronics', slug: 'electronics', iconName: 'Headphones' },
  { name: 'Phones', slug: 'phones', iconName: 'Smartphone' },
  { name: 'Fashion', slug: 'fashion', iconName: 'Shirt' },
  { name: 'Furniture', slug: 'furniture', iconName: 'Armchair' },
  { name: 'Home & Kitchen', slug: 'home-kitchen', iconName: 'Coffee' },
  { name: 'Appliances', slug: 'appliances', iconName: 'Plug' },
  { name: 'Books', slug: 'books', iconName: 'BookOpen' },
  { name: 'Sports', slug: 'sports', iconName: 'Bike' },
  { name: 'Vehicles', slug: 'vehicles', iconName: 'Car' },
  { name: 'Toys', slug: 'toys', iconName: 'Gamepad2' },
  { name: 'Beauty', slug: 'beauty', iconName: 'Gem' },
  { name: 'Other', slug: 'other', iconName: 'Package' },
];

export const CONDITION_OPTIONS: ConditionGrade[] = [
  'Brand new',
  'Like new',
  'Good',
  'Fair',
  'For parts / repair',
];

export const DELIVERY_OPTIONS = [
  { id: 'pickup', label: 'Public pickup' },
  { id: 'local_delivery', label: 'Local drop-off' },
  { id: 'shipping', label: 'Courier shipping' },
];

export interface ConditionFieldSpec {
  key: keyof import('../types').ConditionReport;
  label: string;
  options: string[];
}

export function getConditionFieldsForCategory(category: string): ConditionFieldSpec[] {
  if (['Electronics', 'Phones', 'Appliances'].includes(category)) {
    return [
      { key: 'powersOn', label: 'Does it power on?', options: ['Yes', 'No', 'Needs charger'] },
      { key: 'batteryWorks', label: 'Does the battery work?', options: ['Holds strong charge', 'Normal wear', 'Needs replacement', 'Plug-in only'] },
      { key: 'screenDamaged', label: 'Is the screen or display damaged?', options: ['No damage', 'Minor hairline marks', 'Cracked / dead pixels', 'No screen'] },
      { key: 'scratches', label: 'Are there cosmetic scratches?', options: ['None visible', 'Light wear', 'Noticeable marks'] },
      { key: 'accessoriesIncluded', label: 'Are original accessories included?', options: ['Full box & cables', 'Charger / cable only', 'Device only'] },
    ];
  }
  if (['Furniture', 'Home & Kitchen'].includes(category)) {
    return [
      { key: 'scratches', label: 'Are there scratches or scuffs?', options: ['None visible', 'Light surface marks', 'Visible wear'] },
      { key: 'stable', label: 'Is it structurally stable?', options: ['Completely solid', 'Slightly loose joint', 'Needs tightening'] },
      { key: 'brokenParts', label: 'Are there any broken parts?', options: ['No broken parts', 'Minor chip / missing cap', 'Needs repair'] },
      { key: 'clean', label: 'Is it clean and ready to use?', options: ['Freshly cleaned', 'Light dust', 'Needs deep clean'] },
    ];
  }
  if (['Fashion', 'Beauty'].includes(category)) {
    return [
      { key: 'stains', label: 'Are there stains or discoloration?', options: ['None', 'Faint mark', 'Visible stain'] },
      { key: 'tears', label: 'Are there tears or loose seams?', options: ['None', 'Minor loose thread', 'Needs stitch'] },
      { key: 'sizeAccurate', label: 'Is the size / fit accurate?', options: ['True to tag', 'Runs slightly small', 'Runs slightly large', 'N/A'] },
      { key: 'signsOfWear', label: 'Are there signs of wear?', options: ['Unworn', 'Minimal wear', 'Broken in'] },
    ];
  }
  return [
    { key: 'scratches', label: 'Are there surface marks or scratches?', options: ['None visible', 'Light wear', 'Visible wear'] },
    { key: 'brokenParts', label: 'Are all parts complete and working?', options: ['Complete & working', 'Missing minor accessory', 'For parts'] },
    { key: 'clean', label: 'Is it clean and ready for handover?', options: ['Clean & ready', 'Lightly used'] },
  ];
}

export function getSuggestedSafeMeetSpots(city: string): Array<{ name: string; area: string; note: string }> {
  const map: Record<string, Array<{ name: string; area: string; note: string }>> = {
    Nanjing: [
      { name: 'Xinjiekou Metro Exit 7 Plaza', area: 'Qinhuai / Central', note: 'Busy public plaza with daytime foot traffic' },
      { name: 'Nanjing Library South Entrance', area: 'Xuanwu', note: 'Open public steps during library hours' },
      { name: 'Gulou Park Main Gate', area: 'Gulou', note: 'Well-lit public park entrance' },
    ],
    Shanghai: [
      { name: 'Jing\'an Temple Metro concourse', area: 'Jing\'an', note: 'Public transit hub' },
      { name: 'Xujiahui Library Plaza', area: 'Xuhui', note: 'Daytime public square' },
    ],
    Hangzhou: [
      { name: 'Wulin Square North Gate', area: 'Gongshu', note: 'Central public square' },
      { name: 'Binjiang Star Avenue Atrium', area: 'Binjiang', note: 'Open retail plaza' },
    ],
    London: [
      { name: 'King\'s Cross Station Main Concourse', area: 'Camden', note: 'Public station concourse' },
      { name: 'Barbican Centre Foyer', area: 'Central', note: 'Public cultural center lobby' },
    ],
    'San Francisco': [
      { name: 'SF Public Library Main Atrium', area: 'Civic Center', note: 'Public civic space' },
      { name: 'Ferry Building South Arcade', area: 'Embarcadero', note: 'Busy daytime marketplace' },
    ],
    Accra: [
      { name: 'Osu Oxford Street Mall Entrance', area: 'Osu', note: 'Public retail entrance' },
      { name: 'Accra Mall Main Atrium', area: 'Airport Residential', note: 'Busy public concourse' },
    ],
  };
  return (
    map[city] ?? [
      { name: `${city} Central Transit Station`, area: 'City Center', note: 'Busy public transit area' },
      { name: `${city} Public Library Entrance`, area: 'Downtown', note: 'Open daytime civic entrance' },
    ]
  );
}

export const PROHIBITED_KEYWORDS = [
  'firearm',
  'ammunition',
  'weapon',
  'explosive',
  'counterfeit',
  'stolen',
  'prescription',
  'narcotic',
  'live animal',
];

export const STUDIO_IMAGES = {
  headphones: '/src/assets/images/product_studio_headphones_1796908465022.jpg',
  chair: '/src/assets/images/product_oak_chair_1796908464754.jpg',
  jacket: '/src/assets/images/product_utility_jacket_1796908464896.jpg',
  phone: '/src/assets/images/product_smartphone_pro_1796908465153.jpg',
  kitchenBundle: '/src/assets/images/product_kitchen_bundle_1796908466189.jpg',
  bike: '/src/assets/images/product_bicycle_commuter_1796908465060.jpg',
};

const NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;

export const DEMO_LISTINGS: Listing[] = [
  {
    id: 'demo-headphones-1',
    sellerId: 'demo-seller-lin',
    sellerName: 'Lin Wei',
    sellerRating: 4.9,
    title: 'Sonora Studio ANC Wireless Headphones',
    description:
      'Barely used brushed aluminum wireless headphones with active noise cancellation and USB-C fast charging. Kept in a padded desk pouch in a smoke-free apartment.',
    category: 'Electronics',
    keywords: ['headphones', 'wireless', 'anc', 'audio', 'studio', 'bluetooth'],
    listingType: 'sell',
    price: 780,
    originalPrice: 1290,
    negotiable: true,
    condition: 'Like new',
    conditionReport: {
      powersOn: 'Yes',
      batteryWorks: 'Holds strong charge',
      screenDamaged: 'No screen',
      scratches: 'None visible',
      accessoriesIncluded: 'Full box & cables',
      notes: 'Ear cushions wiped and sanitized. USB-C cable included.',
      verifiedByReUse: false,
    },
    images: [STUDIO_IMAGES.headphones],
    city: 'Nanjing',
    neighborhood: 'Xuanwu',
    deliveryOptions: ['pickup', 'local_delivery'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 142,
    favoritesCount: 28,
    isDemo: true,
    createdAtMs: NOW - 2 * DAY,
    updatedAtMs: NOW - 2 * DAY,
  },
  {
    id: 'demo-phone-2',
    sellerId: 'demo-seller-chen',
    sellerName: 'Chen Maya',
    sellerRating: 4.8,
    title: 'iPhone 13 Pro Titanium 256GB (Unlocked)',
    description:
      'Upgraded recently so passing this reliable daily phone on. Battery health at 89%, Face ID and triple camera lens spotless. Ready for inspection at pickup.',
    category: 'Phones',
    keywords: ['iphone', 'iphone 13', 'smartphone', '256gb', 'apple', 'unlocked'],
    listingType: 'sell',
    price: 1950,
    originalPrice: 2400,
    negotiable: true,
    condition: 'Good',
    conditionReport: {
      powersOn: 'Yes',
      batteryWorks: 'Normal wear',
      screenDamaged: 'No damage',
      scratches: 'Light wear',
      accessoriesIncluded: 'Charger / cable only',
      notes: 'Always kept in a case; tiny micro-scuff near charging port.',
      verifiedByReUse: false,
    },
    images: [STUDIO_IMAGES.phone],
    city: 'Nanjing',
    neighborhood: 'Gulou',
    deliveryOptions: ['pickup'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 215,
    favoritesCount: 41,
    isDemo: true,
    createdAtMs: NOW - 1 * DAY,
    updatedAtMs: NOW - 1 * DAY,
  },
  {
    id: 'demo-chair-3',
    sellerId: 'demo-seller-zhao',
    sellerName: 'Zhao Studio',
    sellerRating: 5.0,
    title: 'Sculptural Solid Oak & Bouclé Lounge Chair',
    description:
      'Warm Scandinavian solid oak armchair with removable cream bouclé cushions. Moving apartments next month and hoping a local neighbor enjoys it.',
    category: 'Furniture',
    keywords: ['chair', 'oak', 'lounge', 'boucle', 'furniture', 'armchair'],
    listingType: 'sell',
    price: 920,
    originalPrice: 1650,
    negotiable: true,
    condition: 'Like new',
    conditionReport: {
      scratches: 'None visible',
      stable: 'Completely solid',
      brokenParts: 'No broken parts',
      clean: 'Freshly cleaned',
      notes: 'Joints solid, cushion cover washed last week.',
      verifiedByReUse: false,
    },
    images: [STUDIO_IMAGES.chair],
    city: 'Nanjing',
    neighborhood: 'Jianye',
    deliveryOptions: ['pickup', 'local_delivery'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 189,
    favoritesCount: 34,
    isDemo: true,
    createdAtMs: NOW - 4 * DAY,
    updatedAtMs: NOW - 3 * DAY,
  },
  {
    id: 'demo-bundle-4',
    sellerId: 'demo-seller-lin',
    sellerName: 'Lin Wei',
    sellerRating: 4.9,
    title: 'Morning Pour-Over & Espresso Bar Bundle',
    description:
      'Complete home coffee counter setup: manual lever espresso maker, matte gooseneck kettle, and two handmade stoneware mugs. Bundled together at a steep discount.',
    category: 'Home & Kitchen',
    keywords: ['espresso', 'kettle', 'mugs', 'coffee', 'kitchen', 'bundle'],
    listingType: 'bundle',
    price: 680,
    originalPrice: 1040,
    negotiable: false,
    condition: 'Like new',
    conditionReport: {
      scratches: 'None visible',
      stable: 'Completely solid',
      brokenParts: 'No broken parts',
      clean: 'Freshly cleaned',
      notes: 'Descaled and packed cleanly with all portafilter baskets.',
      verifiedByReUse: false,
    },
    bundleItems: [
      { title: 'Manual Lever Espresso Maker', individualPrice: 620 },
      { title: '1.0L Matte Gooseneck Kettle', individualPrice: 260 },
      { title: 'Pair of Handmade Ceramic Mugs', individualPrice: 160 },
    ],
    bundleSavings: 360,
    images: [STUDIO_IMAGES.kitchenBundle],
    city: 'Nanjing',
    neighborhood: 'Xuanwu',
    deliveryOptions: ['pickup', 'shipping'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 166,
    favoritesCount: 39,
    isDemo: true,
    createdAtMs: NOW - 3 * DAY,
    updatedAtMs: NOW - 3 * DAY,
  },
  {
    id: 'demo-jacket-5',
    sellerId: 'demo-seller-aria',
    sellerName: 'Aria Sun',
    sellerRating: 4.7,
    title: 'Heavy Canvas Field Utility Jacket (Size M)',
    description:
      'Giving away this sturdy ochre canvas chore jacket with corduroy collar. Too big for me after a wardrobe clear-out—free to someone who will wear it!',
    category: 'Fashion',
    keywords: ['jacket', 'canvas', 'utility', 'coat', 'free', 'fashion'],
    listingType: 'free',
    price: 0,
    negotiable: false,
    condition: 'Good',
    conditionReport: {
      stains: 'None',
      tears: 'None',
      sizeAccurate: 'True to tag',
      signsOfWear: 'Minimal wear',
      notes: 'All brass snaps and zipper work smoothly.',
      verifiedByReUse: false,
    },
    images: [STUDIO_IMAGES.jacket],
    city: 'Nanjing',
    neighborhood: 'Qinhuai',
    deliveryOptions: ['pickup'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 240,
    favoritesCount: 52,
    isDemo: true,
    createdAtMs: NOW - 1 * DAY,
    updatedAtMs: NOW - 1 * DAY,
  },
  {
    id: 'demo-bike-6',
    sellerId: 'demo-seller-chen',
    sellerName: 'Chen Maya',
    sellerRating: 4.8,
    title: 'Urbanus Belt-Drive Commuter Bicycle',
    description:
      'Low-maintenance belt-drive city bike with disc brakes, rear pannier rack, and Brooks-style leather saddle. Tuned for smooth daily riding.',
    category: 'Sports',
    keywords: ['bicycle', 'bike', 'commuter', 'cycling', 'sports'],
    listingType: 'sell',
    price: 1480,
    originalPrice: 2200,
    negotiable: true,
    condition: 'Good',
    conditionReport: {
      scratches: 'Light wear',
      brokenParts: 'Complete & working',
      clean: 'Clean & ready',
      notes: 'Tires hold pressure well, front dynamo light works.',
      verifiedByReUse: false,
    },
    images: [STUDIO_IMAGES.bike],
    city: 'Nanjing',
    neighborhood: 'Xianlin',
    deliveryOptions: ['pickup'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 175,
    favoritesCount: 29,
    isDemo: true,
    createdAtMs: NOW - 12 * DAY,
    updatedAtMs: NOW - 12 * DAY,
  },
  {
    id: 'demo-phone-comp-7',
    sellerId: 'demo-seller-zhao',
    sellerName: 'Zhao Studio',
    sellerRating: 5.0,
    title: 'iPhone 13 128GB Midnight (Clean Screen)',
    description:
      'Well-kept iPhone 13 used as a backup studio camera phone. Comes with protective case and original box.',
    category: 'Phones',
    keywords: ['iphone', 'iphone 13', 'phone', '128gb', 'apple'],
    listingType: 'sell',
    price: 1720,
    originalPrice: 2150,
    negotiable: true,
    condition: 'Good',
    conditionReport: {
      powersOn: 'Yes',
      batteryWorks: 'Normal wear',
      screenDamaged: 'No damage',
      scratches: 'None visible',
      accessoriesIncluded: 'Full box & cables',
      verifiedByReUse: false,
    },
    images: [STUDIO_IMAGES.phone],
    city: 'Nanjing',
    neighborhood: 'Gulou',
    deliveryOptions: ['pickup', 'shipping'],
    status: 'active',
    moderationStatus: 'approved',
    viewsCount: 98,
    favoritesCount: 16,
    isDemo: true,
    createdAtMs: NOW - 5 * DAY,
    updatedAtMs: NOW - 5 * DAY,
  },
];

export const DEMO_WANTED_REQUESTS: WantedRequest[] = [
  {
    id: 'demo-wanted-iphone',
    buyerId: 'demo-buyer-kai',
    buyerName: 'Kai Tang',
    title: 'Looking for an iPhone 13',
    description:
      'Need a clean unlocked iPhone 13 or 13 Pro with at least 85% battery health for university coursework and photography. Happy to meet near Gulou or Xinjiekou.',
    category: 'Phones',
    keywords: ['iphone', 'iphone 13', 'apple', 'phone', 'unlocked'],
    maxBudget: 2000,
    preferredCondition: 'Good',
    city: 'Nanjing',
    neighborhood: 'Gulou',
    status: 'open',
    responseCount: 1,
    isDemo: true,
    createdAtMs: NOW - 1 * DAY,
    updatedAtMs: NOW - 1 * DAY,
  },
  {
    id: 'demo-wanted-chair',
    buyerId: 'demo-buyer-mei',
    buyerName: 'Mei Zhou',
    title: 'Reading lounge chair for studio apartment',
    description:
      'Searching for a solid wood or fabric armchair in neutral cream or oak tones. Can pick up this weekend.',
    category: 'Furniture',
    keywords: ['chair', 'oak', 'lounge', 'armchair', 'reading'],
    maxBudget: 1000,
    preferredCondition: 'Like new',
    city: 'Nanjing',
    neighborhood: 'Jianye',
    status: 'open',
    responseCount: 0,
    isDemo: true,
    createdAtMs: NOW - 2 * DAY,
    updatedAtMs: NOW - 2 * DAY,
  },
  {
    id: 'demo-wanted-coffee',
    buyerId: 'demo-buyer-kai',
    buyerName: 'Kai Tang',
    title: 'Compact espresso or pour-over setup',
    description:
      'Moving into a shared flat and looking for a small coffee maker or kettle bundle under ¥750.',
    category: 'Home & Kitchen',
    keywords: ['espresso', 'coffee', 'kettle', 'mugs', 'bundle'],
    maxBudget: 750,
    preferredCondition: 'Good',
    city: 'Nanjing',
    neighborhood: 'Xuanwu',
    status: 'open',
    responseCount: 0,
    isDemo: true,
    createdAtMs: NOW - 3 * DAY,
    updatedAtMs: NOW - 3 * DAY,
  },
];
