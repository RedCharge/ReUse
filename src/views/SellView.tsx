import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Gift,
  Layers,
  PenLine,
  Plus,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CITIES,
  CONDITION_OPTIONS,
  DELIVERY_OPTIONS,
  getConditionFieldsForCategory,
  STUDIO_IMAGES,
} from '../constants/marketplace';
import type {
  BundleItem,
  ConditionGrade,
  ConditionReport,
  Listing,
  ListingType,
  UserPublicProfile,
} from '../types';
import {
  compressImageFile,
  computePriceSense,
  containsProhibitedContent,
  formatMoney,
} from '../utils/marketplaceLogic';

interface SellViewProps {
  profile: UserPublicProfile | null;
  allListings: Listing[];
  editingListing?: Listing | null;
  defaultCity: string;
  defaultNeighborhood: string;
  onRequireAuth: () => void;
  onPublish: (
    data: Omit<Listing, 'id' | 'createdAtMs' | 'updatedAtMs' | 'moderationStatus'>,
    editingId?: string
  ) => Promise<void>;
  onCancelEdit?: () => void;
}

export const SellView: React.FC<SellViewProps> = ({
  profile,
  allListings,
  editingListing,
  defaultCity,
  defaultNeighborhood,
  onRequireAuth,
  onPublish,
  onCancelEdit,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [listingType, setListingType] = useState<ListingType>(
    editingListing?.listingType ?? 'sell'
  );
  const [title, setTitle] = useState(editingListing?.title ?? '');
  const [description, setDescription] = useState(editingListing?.description ?? '');
  const [category, setCategory] = useState<string>(
    editingListing?.category ?? 'Electronics'
  );
  const [keywordsText, setKeywordsText] = useState(
    (editingListing?.keywords ?? []).join(', ')
  );
  const [price, setPrice] = useState<number | ''>(
    editingListing ? editingListing.price : ''
  );
  const [negotiable, setNegotiable] = useState(
    editingListing?.negotiable ?? true
  );
  const [condition, setCondition] = useState<ConditionGrade>(
    editingListing?.condition ?? 'Good'
  );
  const [conditionReport, setConditionReport] = useState<ConditionReport>(
    editingListing?.conditionReport ?? { verifiedByReUse: false }
  );
  const [images, setImages] = useState<string[]>(
    editingListing?.images ?? []
  );
  const [city, setCity] = useState(editingListing?.city ?? defaultCity);
  const [neighborhood, setNeighborhood] = useState(
    editingListing?.neighborhood ?? defaultNeighborhood
  );
  const [deliveryOptions, setDeliveryOptions] = useState<string[]>(
    editingListing?.deliveryOptions ?? ['pickup']
  );

  // Bundle Deal builder
  const [bundleItems, setBundleItems] = useState<BundleItem[]>(
    editingListing?.bundleItems ?? [
      { title: '', individualPrice: 0 },
      { title: '', individualPrice: 0 },
    ]
  );

  // AI Assistant state
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [aiError, setAiError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (editingListing) {
      setListingType(editingListing.listingType);
      setTitle(editingListing.title);
      setDescription(editingListing.description);
      setCategory(editingListing.category);
      setKeywordsText((editingListing.keywords ?? []).join(', '));
      setPrice(editingListing.price);
      setNegotiable(Boolean(editingListing.negotiable));
      setCondition(editingListing.condition);
      setConditionReport(editingListing.conditionReport ?? { verifiedByReUse: false });
      setImages(editingListing.images);
      setCity(editingListing.city);
      setNeighborhood(editingListing.neighborhood ?? '');
      setDeliveryOptions(editingListing.deliveryOptions ?? ['pickup']);
      if (editingListing.bundleItems) {
        setBundleItems(editingListing.bundleItems);
      }
    }
  }, [editingListing]);

  const conditionFields = useMemo(
    () => getConditionFieldsForCategory(category),
    [category]
  );

  const numericPrice =
    listingType === 'free' ? 0 : typeof price === 'number' ? price : 0;

  const priceSense = useMemo(
    () =>
      computePriceSense(
        numericPrice,
        category,
        title || category,
        allListings,
        editingListing?.id
      ),
    [numericPrice, category, title, allListings, editingListing]
  );

  const bundleIndividualSum = useMemo(
    () =>
      bundleItems.reduce(
        (sum, item) => sum + (Number(item.individualPrice) || 0),
        0
      ),
    [bundleItems]
  );

  const bundleSavings = Math.max(0, bundleIndividualSum - numericPrice);

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFormError('');
    const next: string[] = [...images];
    for (const file of Array.from(files).slice(0, 6 - images.length)) {
      try {
        const compressed = await compressImageFile(file);
        next.push(compressed);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Failed to process image.'
        );
      }
    }
    setImages(next.slice(0, 6));
  };

  const handleAiAssist = async () => {
    setAiLoading(true);
    setAiError('');
    setAiMessage('');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 32_000);

    try {
      const firstImg = images[0];
      let imageBase64 = '';
      let imageMimeType = '';
      if (firstImg && firstImg.startsWith('data:image/')) {
        const match = firstImg.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        if (match) {
          imageMimeType = match[1];
          imageBase64 = firstImg;
        }
      }

      const res = await fetch('/api/ai/listing-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: title.trim(),
          notes: aiNotes.trim(),
          imageBase64,
          imageMimeType,
        }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(
          data.error ||
            'AI listing assistant could not generate a draft right now. Please check your configuration or fill in the details manually.'
        );
        return;
      }

      if (data.suggestedTitle) setTitle(data.suggestedTitle);
      if (data.suggestedDescription) setDescription(data.suggestedDescription);
      if (data.suggestedCategory) setCategory(data.suggestedCategory);
      if (Array.isArray(data.keywords) && data.keywords.length > 0) {
        setKeywordsText(data.keywords.join(', '));
      }
      setAiMessage(
        data.disclaimer ||
          'Draft generated. Please review all fields and report item condition honestly before publishing.'
      );
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setAiError(
        isAbort
          ? 'The AI request timed out. Please try again with a shorter note or smaller image, or complete the form manually.'
          : 'Could not reach the AI assistant server. Please try again or fill out the listing manually.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }

    setFormError('');
    if (images.length === 0) {
      setFormError('Please add at least 1 photo of your item.');
      return;
    }
    if (title.trim().length < 2 || description.trim().length < 4) {
      setFormError('Please provide a clear title and description.');
      return;
    }

    const prohibited = containsProhibitedContent(`${title} ${description}`);
    if (prohibited) {
      setFormError(
        `Listing blocked by ReUse safety policy (prohibited term detected: "${prohibited}").`
      );
      return;
    }

    if (listingType !== 'free' && (price === '' || Number(price) <= 0)) {
      setFormError('Paid listings must have a price greater than 0, or switch to Free (ReUse Drop).');
      return;
    }

    const validBundleItems =
      listingType === 'bundle'
        ? bundleItems.filter((b) => b.title.trim().length > 0)
        : undefined;

    if (listingType === 'bundle' && (!validBundleItems || validBundleItems.length < 2)) {
      setFormError('Bundle deals must include at least 2 named items.');
      return;
    }

    setSubmitting(true);
    try {
      await onPublish(
        {
          sellerId: profile.uid,
          sellerName: profile.displayName,
          sellerPhoto: profile.photoURL || '',
          sellerRating: profile.ratingAvg ?? 5,
          title: title.trim(),
          description: description.trim(),
          category,
          keywords: keywordsText
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean)
            .slice(0, 15),
          listingType,
          price: listingType === 'free' ? 0 : Number(price),
          originalPrice:
            listingType === 'bundle' && bundleIndividualSum > numericPrice
              ? bundleIndividualSum
              : editingListing?.originalPrice,
          negotiable: listingType === 'free' ? false : negotiable,
          condition,
          conditionReport: {
            ...conditionReport,
            verifiedByReUse: false,
          },
          images,
          city,
          neighborhood,
          deliveryOptions:
            deliveryOptions.length > 0 ? deliveryOptions : ['pickup'],
          status: editingListing?.status ?? 'active',
          bundleItems: validBundleItems,
          bundleSavings:
            listingType === 'bundle' ? bundleSavings : undefined,
          viewsCount: editingListing?.viewsCount ?? 0,
          favoritesCount: editingListing?.favoritesCount ?? 0,
          rescueDismissed: false,
          isDemo: false,
        },
        editingListing?.id
      );

      if (!editingListing) {
        setTitle('');
        setDescription('');
        setKeywordsText('');
        setPrice('');
        setImages([]);
        setAiMessage('');
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCityObj = CITIES.find((c) => c.name === city);

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-5 md:pt-8 pb-28 md:pb-12">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#202124] tracking-tight">
            {editingListing ? 'Edit listing' : 'List an item on ReUse'}
          </h1>
          <p className="text-xs md:text-sm text-[#6B7280] mt-0.5">
            Give unused belongings another life in {city}.
          </p>
        </div>
        {editingListing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-4 py-2 rounded-full bg-white border border-[#E8EAED] text-xs font-semibold text-[#202124]"
          >
            Cancel edit
          </button>
        )}
      </div>

      {!profile && (
        <div className="mb-6 p-4 rounded-[22px] bg-gradient-to-r from-[#FF611D] to-[#FF8A54] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold">Sign in to publish listings</p>
            <p className="text-xs opacity-95">
              You can draft below, then sign in with Google or email to publish.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-4 py-2 rounded-full bg-white text-[#FF6320] text-xs font-bold shrink-0"
          >
            Sign in
          </button>
        </div>
      )}

      <div className="lg:grid lg:grid-cols-12 lg:gap-10 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
        {/* Listing Mode Toggle */}
        <div className="bg-white rounded-[24px] p-4 border border-[#E8EAED]">
          <label className="block text-xs font-bold text-[#6B7280] mb-2.5">
            Listing format
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'sell', label: 'Sell item', icon: <Tag className="w-4 h-4 shrink-0" /> },
              { id: 'free', label: 'Free · Drop', icon: <Gift className="w-4 h-4 shrink-0" /> },
              { id: 'bundle', label: 'Bundle deal', icon: <Layers className="w-4 h-4 shrink-0" /> },
            ].map((opt) => {
              const active = listingType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setListingType(opt.id as ListingType);
                    if (opt.id === 'free') {
                      setPrice(0);
                      setNegotiable(false);
                    }
                  }}
                  className={`py-2.5 px-2 sm:px-3 rounded-2xl text-[11px] sm:text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 border transition-all text-center ${
                    active
                      ? 'bg-[#FF6320] text-white border-[#FF6320]'
                      : 'bg-[#F7F7F8] text-[#1C1D20] border-[#ECEEF2]'
                  }`}
                >
                  {opt.icon}
                  <span className="leading-tight">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Photo Upload & Camera Capture */}
        <div className="bg-white rounded-[24px] p-4 sm:p-5 border border-[#E8EAED] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#202124]">
                Photos ({images.length}/6)
              </h2>
              <p className="text-xs text-[#6B7280]">
                Clear daylight photos help buyers inspect condition accurately.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files)}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files)}
              />
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="px-3 py-2 rounded-full bg-[#F7F7F7] border border-[#E8EAED] text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 rounded-full bg-[#202124] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
              </button>
            </div>
          </div>

          {images.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
              {images.map((src, idx) => (
                <div
                  key={idx}
                  className="relative aspect-square rounded-2xl overflow-hidden bg-[#F7F7F7] border border-[#E8EAED]"
                >
                  <img
                    src={src}
                    alt={`Upload ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setImages(images.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove photo"
                    className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="pt-1">
              <p className="text-[11px] text-[#6B7280] mb-2">
                Or quickly attach a studio sample photo to test the listing flow:
              </p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {Object.entries(STUDIO_IMAGES).map(([key, url]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setImages([url])}
                    className="w-16 h-12 rounded-xl overflow-hidden border border-[#ECEEF2] shrink-0 hover:border-[#FF6320]"
                  >
                    <img
                      src={url}
                      alt={key}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Listing Writing Assistant */}
        <div className="bg-white rounded-[24px] p-4 sm:p-5 border border-[#ECEEF2] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FFF1EB] text-[#FF6320] flex items-center justify-center shrink-0">
                <PenLine className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#1C1D20]">
                  Listing Assistant
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Drafts title, description, category & keywords from your photo or item name
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAiAssist}
              disabled={aiLoading || (!title.trim() && images.length === 0)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-full bg-[#FF6320] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 shrink-0 whitespace-nowrap"
            >
              {aiLoading ? 'Drafting...' : 'Suggest details'}
            </button>
          </div>

          <input
            type="text"
            value={aiNotes}
            onChange={(e) => setAiNotes(e.target.value)}
            placeholder="Optional notes for the assistant (e.g., bought last year, includes box)..."
            className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
          />

          {aiMessage && (
            <p className="text-xs text-[#FF6320] bg-[#FFF1EB] rounded-xl p-3">
              {aiMessage}
            </p>
          )}
          {aiError && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              {aiError}
            </p>
          )}
        </div>

        {/* Core Product Details */}
        <div className="bg-white rounded-[24px] p-5 border border-[#ECEEF2] space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#1C1D20] mb-1.5">
              Product title
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sonora Wireless ANC Headphones"
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#1C1D20] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              >
                {CATEGORY_DEFINITIONS.map((c) => (
                  <option key={c.slug} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1C1D20] mb-1.5">
                Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ConditionGrade)}
                className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1C1D20] mb-1.5">
              Description
            </label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share honest details about size, age, included accessories, and why you're passing it on..."
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1C1D20] mb-1.5">
              Keywords (comma-separated, helps ReUse Match)
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="e.g., wireless, bluetooth, noise cancelling"
              className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
            />
          </div>
        </div>

        {/* Bundle Deal Builder */}
        {listingType === 'bundle' && (
          <div className="bg-white rounded-[24px] p-5 border border-[#E8EAED] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#202124]">
                  Bundle items
                </h2>
                <p className="text-xs text-[#6B7280]">
                  List each included item and its individual value to show buyer savings.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBundleItems([
                    ...bundleItems,
                    { title: '', individualPrice: 0 },
                  ])
                }
                className="px-3 py-1.5 rounded-full bg-[#F7F7F7] text-xs font-semibold text-[#202124] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add item
              </button>
            </div>

            <div className="space-y-2">
              {bundleItems.map((b, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={`Item ${idx + 1} name`}
                    value={b.title}
                    onChange={(e) => {
                      const next = [...bundleItems];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setBundleItems(next);
                    }}
                    className="flex-1 min-w-0 bg-[#F7F7F7] border border-[#E8EAED] rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Price"
                    value={b.individualPrice || ''}
                    onChange={(e) => {
                      const next = [...bundleItems];
                      next[idx] = {
                        ...next[idx],
                        individualPrice: Number(e.target.value),
                      };
                      setBundleItems(next);
                    }}
                    className="w-24 sm:w-32 shrink-0 bg-[#F7F7F7] border border-[#E8EAED] rounded-xl px-3 py-2 text-xs tabular-nums"
                  />
                  {bundleItems.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setBundleItems(bundleItems.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove bundle item"
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-[#6B7280] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {bundleIndividualSum > 0 && (
              <p className="text-xs font-semibold text-[#FF6320] tabular-nums">
                Individual total: {formatMoney(bundleIndividualSum, city)} · Buyer saves{' '}
                {formatMoney(bundleSavings, city)}
              </p>
            )}
          </div>
        )}

        {/* Pricing & Price Sense */}
        <div className="bg-white rounded-[24px] p-4 sm:p-5 border border-[#ECEEF2] space-y-4">
          {listingType === 'free' ? (
            <div className="p-3.5 rounded-2xl bg-[#FFF1EB] border border-[#FF6320]/30 text-xs text-[#1C1D20] font-semibold">
              ReUse Drop listing: Price is fixed at Free (0). Please only use this option for genuine giveaways.
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-bold text-[#1C1D20] mb-1.5">
                    {listingType === 'bundle' ? 'Bundle asking price' : 'Asking price'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={price}
                    onChange={(e) =>
                      setPrice(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="0"
                    className="w-full bg-[#F7F7F8] border border-[#ECEEF2] rounded-2xl px-4 py-3 text-base font-bold text-[#1C1D20] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
                  />
                </div>
                <label className="flex items-center gap-2 sm:pt-5 cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={negotiable}
                    onChange={(e) => setNegotiable(e.target.checked)}
                    className="w-4 h-4 accent-[#FF6320]"
                  />
                  <span className="text-xs font-semibold text-[#1C1D20]">
                    Open to offers
                  </span>
                </label>
              </div>

              {/* Price Sense Helper */}
              <div className="p-3.5 rounded-2xl bg-[#F7F7F8] border border-[#ECEEF2] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1C1D20] inline-flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#FF6320]" />
                    Price Sense
                  </span>
                  {priceSense.hasEnoughData && (
                    <button
                      type="button"
                      onClick={() => setPrice(priceSense.medianPrice)}
                      className="text-xs font-bold text-[#FF6320] hover:underline"
                    >
                      Use suggested {formatMoney(priceSense.medianPrice, city)}
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#6B7280]">
                  {priceSense.hasEnoughData
                    ? `Comparable ${category} listings range from ${formatMoney(
                        priceSense.minPrice,
                        city
                      )} to ${formatMoney(priceSense.maxPrice, city)} (median ${formatMoney(
                        priceSense.medianPrice,
                        city
                      )}). ${priceSense.disclaimer}`
                    : 'Not enough comparable listings in this category yet.'}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Structured Condition Check */}
        <div className="bg-white rounded-[24px] p-5 border border-[#E8EAED] space-y-3">
          <div>
            <h2 className="text-sm font-bold text-[#202124]">
              Condition Check ({category})
            </h2>
            <p className="text-xs text-[#6B7280]">
              Seller-reported details shown clearly on the product page.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {conditionFields.map((field) => (
              <div key={String(field.key)}>
                <label className="block text-xs font-medium text-[#202124] mb-1">
                  {field.label}
                </label>
                <select
                  value={String(conditionReport[field.key] ?? '')}
                  onChange={(e) =>
                    setConditionReport((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                  className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">Select...</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <input
            type="text"
            placeholder="Additional condition notes (optional)"
            value={conditionReport.notes ?? ''}
            onChange={(e) =>
              setConditionReport((prev) => ({ ...prev, notes: e.target.value }))
            }
            className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-xl px-3.5 py-2.5 text-xs"
          />
        </div>

        {/* Location & Delivery Options */}
        <div className="bg-white rounded-[24px] p-5 border border-[#E8EAED] space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#202124] mb-1.5">
                City
              </label>
              <select
                value={city}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  setCity(nextCity);
                  const found = CITIES.find((c) => c.name === nextCity);
                  setNeighborhood(found?.neighborhoods[0] ?? '');
                }}
                className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
              >
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202124] mb-1.5">
                Neighborhood
              </label>
              <select
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full bg-[#F7F7F7] border border-[#E8EAED] rounded-2xl px-3.5 py-2.5 text-sm"
              >
                {(selectedCityObj?.neighborhoods ?? ['Central']).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202124] mb-2">
              Delivery & collection options
            </label>
            <div className="flex flex-wrap gap-2">
              {DELIVERY_OPTIONS.map((opt) => {
                const active = deliveryOptions.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDeliveryOptions(
                        active
                          ? deliveryOptions.filter((id) => id !== opt.id)
                          : [...deliveryOptions, opt.id]
                      )
                    }
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border ${
                      active
                        ? 'bg-[#FF6320] text-white border-[#FF6320]'
                        : 'bg-[#F7F7F8] text-[#1C1D20] border-[#ECEEF2]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-white" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {formError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-4 rounded-full bg-[#FF6320] text-white font-extrabold text-sm hover:opacity-95 active:scale-[0.99] transition-all shadow-sm disabled:opacity-50"
        >
          {submitting
            ? 'Saving listing...'
            : editingListing
            ? 'Save listing updates'
            : listingType === 'free'
            ? 'Publish to ReUse Drop (Free)'
            : listingType === 'bundle'
            ? 'Publish Bundle Deal'
            : 'Publish Listing'}
        </button>
      </form>

      {/* Desktop Sticky Live Preview Column */}
      <aside className="hidden lg:block lg:col-span-5 sticky top-24 space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Live buyer preview
            </h2>
            <span className="text-xs font-semibold text-[#FF6320]">
              {listingType === 'free'
                ? 'ReUse Drop'
                : listingType === 'bundle'
                ? 'Bundle deal'
                : 'For sale'}
            </span>
          </div>

          <div className="aspect-[4/3] w-full rounded-[24px] overflow-hidden bg-[#ECEEF2] flex items-center justify-center">
            {images[0] ? (
              <img
                src={images[0]}
                alt={title || 'Listing preview'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center text-[#6B7280] px-6">
                <Camera className="w-8 h-8 mx-auto mb-2 opacity-60" />
                <p className="text-xs font-medium">
                  Add a photo on the left to preview how your item appears in Explore
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="text-xs text-[#6B7280] flex items-center gap-1.5">
              <span>{category}</span>
              <span aria-hidden="true">·</span>
              <span>{condition}</span>
              <span aria-hidden="true">·</span>
              <span>{neighborhood ? `${neighborhood}, ` : ''}{city}</span>
            </div>
            <h3 className="text-lg font-bold text-[#1C1D20] leading-snug">
              {title.trim() || 'Your item title will appear here'}
            </h3>
            <p className="text-lg font-extrabold text-[#FF6320] tabular-nums">
              {listingType === 'free'
                ? 'Free · ReUse Drop'
                : numericPrice > 0
                ? formatMoney(numericPrice, city)
                : 'Set a price'}
            </p>
            <p className="text-xs text-[#6B7280] line-clamp-3 leading-relaxed pt-1">
              {description.trim() || 'Add a clear description so nearby neighbors know size, age, and included items.'}
            </p>
          </div>
        </div>

        <div className="pt-5 border-t border-[#E5E7EB] space-y-2.5 text-xs">
          <p className="font-semibold text-[#202124]">Readiness check</p>
          <div className="space-y-1.5 text-[#6B7280]">
            <p className={images.length > 0 ? 'text-[#202124] font-medium' : ''}>
              {images.length > 0 ? '✓' : '○'} Photos added ({images.length}/6)
            </p>
            <p className={title.trim().length >= 2 && description.trim().length >= 4 ? 'text-[#202124] font-medium' : ''}>
              {title.trim().length >= 2 && description.trim().length >= 4 ? '✓' : '○'} Title & description filled
            </p>
            <p className={listingType === 'free' || numericPrice > 0 ? 'text-[#202124] font-medium' : ''}>
              {listingType === 'free' || numericPrice > 0 ? '✓' : '○'} Price or ReUse Drop format set
            </p>
            <p className={Object.values(conditionReport).filter((v) => typeof v === 'string' && v).length > 0 ? 'text-[#202124] font-medium' : ''}>
              {Object.values(conditionReport).filter((v) => typeof v === 'string' && v).length > 0 ? '✓' : '○'} Condition Check answered
            </p>
          </div>
        </div>
      </aside>
      </div>
    </div>
  );
};
