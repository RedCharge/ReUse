import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  ChevronLeft,
  Flag,
  ImagePlus,
  MessageCircle,
  Package,
  Send,
  Shield,
  Tag,
  X,
} from 'lucide-react';
import {
  createOffer,
  fetchUserOffers,
  getUserPublicProfile,
  markConversationRead,
  respondToOffer,
  sendChatMessage,
  subscribeMessages,
  toggleBlockConversation,
} from '../services/marketplaceService';
import type {
  ChatMessage,
  Conversation,
  Listing,
  Offer,
  UserPublicProfile,
} from '../types';
import {
  compressImageFile,
  formatMoney,
  formatRelativeTime,
} from '../utils/marketplaceLogic';

interface InboxViewProps {
  profile: UserPublicProfile | null;
  conversations: Conversation[];
  activeConversationId: string | null;
  allListings: Listing[];
  onSelectConversation: (id: string | null) => void;
  onRequireAuth: () => void;
  onOpenSafeMeetForListing: (listing: Listing, conversationId: string) => void;
  onOpenListingById: (listingId: string) => void;
  onReportUser: (targetUserId: string, targetName: string, reason: string) => Promise<void>;
}

export const InboxView: React.FC<InboxViewProps> = ({
  profile,
  conversations,
  activeConversationId,
  allListings,
  onSelectConversation,
  onRequireAuth,
  onOpenSafeMeetForListing,
  onOpenListingById,
  onReportUser,
}) => {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textDraft, setTextDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showOfferBox, setShowOfferBox] = useState(false);
  const [offerDraft, setOfferDraft] = useState<number>(0);
  const [showShareListing, setShowShareListing] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [otherProfile, setOtherProfile] = useState<UserPublicProfile | null>(null);
  const [toast, setToast] = useState('');

  const activeConv = conversations.find((c) => c.id === activeConversationId) ?? null;

  useEffect(() => {
    if (!profile) return;
    fetchUserOffers(profile.uid).then(setOffers).catch(() => {});
  }, [profile, activeConversationId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    if (!activeConv || !profile) {
      setMessages([]);
      setOtherProfile(null);
      return;
    }

    if (activeConv.unreadFor === profile.uid) {
      markConversationRead(activeConv.id).catch(() => {});
    }

    const otherId =
      activeConv.buyerId === profile.uid
        ? activeConv.sellerId
        : activeConv.buyerId;
    if (!otherId.startsWith('demo-')) {
      getUserPublicProfile(otherId)
        .then(setOtherProfile)
        .catch(() => setOtherProfile(null));
    } else {
      setOtherProfile(null);
    }

    const unsub = subscribeMessages(activeConv.id, (msgs) => {
      setMessages(msgs);
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    });
    return unsub;
  }, [activeConv?.id, profile?.uid]);

  if (!profile) {
    return (
      <div className="max-w-lg mx-auto px-4 pt-16 pb-28 text-center">
        <div className="bg-white rounded-[26px] p-8 border border-[#ECEEF2]">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF1EB] text-[#FF6320] flex items-center justify-center mx-auto mb-4">
            <MessageCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#1C1D20]">
            ReUse Chat & Offers
          </h1>
          <p className="text-sm text-[#6B7280] mt-1 mb-5">
            Sign in to message neighbors, negotiate offers, and arrange Safe Meet handovers.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-3 rounded-full bg-[#FF6320] text-white font-bold text-sm hover:opacity-95"
          >
            Sign in to view inbox
          </button>
        </div>
      </div>
    );
  }

  const isBlocked = Boolean(activeConv?.blockedBy && activeConv.blockedBy.length > 0);
  const blockedByMe = Boolean(activeConv?.blockedBy?.includes(profile.uid));

  const relatedListing = activeConv?.listingId
    ? allListings.find((l) => l.id === activeConv.listingId)
    : undefined;

  const myShareableListings = allListings.filter(
    (l) => l.sellerId === profile.uid && l.status === 'active'
  );

  const convOffers = offers.filter(
    (o) => activeConv?.listingId && o.listingId === activeConv.listingId
  );

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !textDraft.trim() || isBlocked) return;
    setSending(true);
    try {
      await sendChatMessage(activeConv, profile.uid, profile.displayName, {
        type: 'text',
        text: textDraft.trim(),
      });
      setTextDraft('');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Message failed to send. Please try again.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSendImage = async (file: File | undefined) => {
    if (!file || !activeConv || isBlocked) return;
    setSending(true);
    try {
      const dataUrl = await compressImageFile(file);
      await sendChatMessage(activeConv, profile.uid, profile.displayName, {
        type: 'image',
        text: 'Sent a photo',
        imageUrl: dataUrl,
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not send photo. Try a smaller image.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSendOffer = async () => {
    if (!activeConv || offerDraft <= 0 || isBlocked) return;
    setSending(true);
    try {
      if (relatedListing && !relatedListing.isDemo && relatedListing.sellerId !== profile.uid) {
        await createOffer({
          listing: relatedListing,
          buyerId: profile.uid,
          buyerName: profile.displayName,
          amount: offerDraft,
        }).catch(() => {});
        fetchUserOffers(profile.uid).then(setOffers).catch(() => {});
      }
      await sendChatMessage(activeConv, profile.uid, profile.displayName, {
        type: 'offer',
        text: `Offered ${formatMoney(offerDraft, profile.city)}`,
        offerAmount: offerDraft,
      });
      setShowOfferBox(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not send offer.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleShareListing = async (item: Listing) => {
    if (!activeConv || isBlocked) return;
    setSending(true);
    try {
      await sendChatMessage(activeConv, profile.uid, profile.displayName, {
        type: 'listing_share',
        text: `Shared listing: ${item.title} (${formatMoney(item.price, item.city)})`,
        sharedListingId: item.id,
        sharedListingTitle: item.title,
      });
      setShowShareListing(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not share listing.'
      );
    } finally {
      setSending(false);
    }
  };

  const isDemoPeer = Boolean(
    activeConv &&
      (activeConv.sellerId.startsWith('demo-') ||
        activeConv.buyerId.startsWith('demo-'))
  );

  return (
    <div
      className={
        activeConv
          ? 'fixed inset-0 z-30 md:static md:z-auto max-w-[1380px] mx-auto px-0 md:px-6 lg:px-10 pt-0 md:pt-6 pb-0 md:pb-6 h-[100dvh] md:h-[calc(100vh-5.5rem)] bg-white md:bg-transparent'
          : 'max-w-[1380px] mx-auto px-0 md:px-6 lg:px-10 pt-0 md:pt-6 pb-24 md:pb-6 min-h-[calc(100dvh-6rem)] md:h-[calc(100vh-5.5rem)]'
      }
    >
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#202124] text-white text-xs font-semibold shadow-lg max-w-[90vw] text-center">
          {toast}
        </div>
      )}

      <div className="bg-white md:rounded-[26px] md:border md:border-[#E8EAED] h-full grid grid-cols-1 md:grid-cols-12 overflow-hidden">
        {/* Conversation List */}
        <div
          className={`md:col-span-4 xl:col-span-3 border-r border-[#E8EAED] flex flex-col h-full ${
            activeConv ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-[#F1F3F4]">
            <h1 className="text-lg font-extrabold text-[#202124]">Inbox</h1>
            <p className="text-xs text-[#6B7280]">
              {conversations.length} conversation
              {conversations.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F3F4]">
            {conversations.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-[#202124]">
                  No messages yet
                </p>
                <p className="text-xs text-[#6B7280] mt-1">
                  Open any listing and tap Message to chat with a seller.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isBuyer = conv.buyerId === profile.uid;
                const peerName = isBuyer
                  ? conv.sellerName || 'Seller'
                  : conv.buyerName || 'Buyer';
                const unread = conv.unreadFor === profile.uid;
                const selected = conv.id === activeConversationId;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full text-left p-4 flex items-center gap-3 hover:bg-[#F7F7F8] transition-colors ${
                      selected ? 'bg-[#FFF1EB]/70' : ''
                    }`}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#F7F7F8] overflow-hidden shrink-0 border border-[#ECEEF2]">
                      {conv.listingImage ? (
                        <img
                          src={conv.listingImage}
                          alt={conv.listingTitle || 'Listing'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#6B7280]">
                          <Package className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#1C1D20] truncate">
                          {peerName}
                        </span>
                        <span className="text-[11px] text-[#6B7280] shrink-0">
                          {formatRelativeTime(conv.lastMessageAtMs || conv.updatedAtMs)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#FF6320] truncate">
                        {conv.listingTitle}
                      </p>
                      <p className="text-xs text-[#6B7280] truncate mt-0.5">
                        {conv.lastMessageText}
                      </p>
                    </div>
                    {unread && (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FF6320] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Thread */}
        <div
          className={`md:col-span-8 xl:col-span-6 flex flex-col h-full min-h-0 bg-[#F7F7F7]/50 ${
            activeConv ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <MessageCircle className="w-10 h-10 text-[#6B7280] mb-3" />
              <p className="text-sm font-bold text-[#202124]">
                Select a conversation
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Negotiate prices, share photos, and confirm Safe Meet locations.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="bg-white px-3 sm:px-4 py-3 border-b border-[#E8EAED] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectConversation(null)}
                    aria-label="Back to conversations"
                    className="md:hidden w-9 h-9 rounded-full bg-[#F7F7F7] flex items-center justify-center shrink-0"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#202124] truncate">
                      {activeConv.buyerId === profile.uid
                        ? activeConv.sellerName || 'Seller'
                        : activeConv.buyerName || 'Buyer'}
                    </p>
                    <p className="text-[11px] text-[#6B7280] truncate">
                      {isDemoPeer
                        ? 'Demo showcase thread'
                        : otherProfile?.showOnlineStatus !== false && otherProfile?.lastSeenAtMs
                        ? `Last active ${formatRelativeTime(otherProfile.lastSeenAtMs)}`
                        : 'Status hidden by user'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {relatedListing && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenSafeMeetForListing(relatedListing, activeConv.id)
                      }
                      className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#FF6320] text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>Safe Meet</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleBlockConversation(activeConv, profile.uid)}
                    title={blockedByMe ? 'Unblock user' : 'Block user'}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border shrink-0 ${
                      blockedByMe
                        ? 'bg-red-50 border-red-200 text-red-600'
                        : 'bg-[#F7F7F7] border-[#E8EAED] text-[#202124]'
                    }`}
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const peerId =
                        activeConv.buyerId === profile.uid
                          ? activeConv.sellerId
                          : activeConv.buyerId;
                      const peerName =
                        activeConv.buyerId === profile.uid
                          ? activeConv.sellerName || 'User'
                          : activeConv.buyerName || 'User';
                      await onReportUser(peerId, peerName, 'Suspicious chat behavior');
                      showToast('User reported to moderation team');
                    }}
                    title="Report user"
                    className="w-9 h-9 rounded-full bg-[#F7F7F7] border border-[#E8EAED] flex items-center justify-center text-[#202124] shrink-0"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Product Preview Banner */}
              {activeConv.listingTitle && (
                <button
                  type="button"
                  onClick={() =>
                    activeConv.listingId && onOpenListingById(activeConv.listingId)
                  }
                  className="bg-white/90 px-3 sm:px-4 py-2.5 border-b border-[#E8EAED] flex items-center justify-between gap-3 text-left hover:bg-white shrink-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {activeConv.listingImage && (
                      <img
                        src={activeConv.listingImage}
                        alt={activeConv.listingTitle}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1C1D20] truncate">
                        {activeConv.listingTitle}
                      </p>
                      <p className="text-xs text-[#FF6320] font-semibold tabular-nums">
                        {activeConv.listingType === 'free'
                          ? 'Free · ReUse Drop'
                          : formatMoney(activeConv.listingPrice ?? 0, profile.city)}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#6B7280] shrink-0">
                    View item →
                  </span>
                </button>
              )}

              {/* Active Offers Strip */}
              {convOffers.length > 0 && (
                <div className="bg-white px-4 py-2 border-b border-[#E8EAED] flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {convOffers.slice(0, 3).map((offer) => (
                    <div
                      key={offer.id}
                      className="shrink-0 px-3 py-1.5 rounded-2xl bg-[#F7F7F7] border border-[#E8EAED] flex items-center gap-2 text-xs"
                    >
                      <span className="font-bold tabular-nums">
                        Offer: {formatMoney(offer.amount, profile.city)}
                      </span>
                      <span className="capitalize text-[#6B7280]">
                        ({offer.status})
                      </span>
                      {offer.status === 'pending' &&
                        offer.sellerId === profile.uid && (
                          <div className="flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await respondToOffer(
                                  offer.id,
                                  offer,
                                  'accepted',
                                  profile.uid
                                );
                                setOffers((prev) =>
                                  prev.map((o) =>
                                    o.id === offer.id
                                      ? { ...o, status: 'accepted' }
                                      : o
                                  )
                                );
                              }}
                              className="w-6 h-6 rounded-full bg-[#FF6320] text-white flex items-center justify-center"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await respondToOffer(
                                  offer.id,
                                  offer,
                                  'declined',
                                  profile.uid
                                );
                                setOffers((prev) =>
                                  prev.map((o) =>
                                    o.id === offer.id
                                      ? { ...o, status: 'declined' }
                                      : o
                                  )
                                );
                              }}
                              className="w-6 h-6 rounded-full bg-[#202124] text-white flex items-center justify-center"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              )}

              {/* Messages Thread */}
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3">
                {messages.length === 0 && (
                  <div className="text-center py-8 px-4">
                    <p className="text-xs font-semibold text-[#6B7280]">
                      {isDemoPeer
                        ? 'Demo conversation ready. Send a message or offer below to test ReUse Chat.'
                        : 'Say hello and ask about availability, condition, or a Safe Meet spot.'}
                    </p>
                  </div>
                )}
                {messages.map((m) => {
                  const mine = m.senderId === profile.uid;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        mine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[82%] rounded-[20px] px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-[#202124] text-white'
                            : 'bg-white text-[#202124] border border-[#E8EAED]'
                        }`}
                      >
                        {m.imageUrl && (
                          <img
                            src={m.imageUrl}
                            alt="Chat attachment"
                            referrerPolicy="no-referrer"
                            className="rounded-xl max-h-56 object-cover mb-2"
                          />
                        )}
                        {m.type === 'offer' && typeof m.offerAmount === 'number' && (
                          <p
                            className={`text-xs font-bold mb-0.5 tabular-nums ${
                              mine ? 'text-[#FFB394]' : 'text-[#FF6320]'
                            }`}
                          >
                            Price Offer: {formatMoney(m.offerAmount, profile.city)}
                          </p>
                        )}
                        {m.type === 'listing_share' && m.sharedListingId && (
                          <button
                            type="button"
                            onClick={() => onOpenListingById(m.sharedListingId!)}
                            className="text-xs font-bold underline mb-1 block"
                          >
                            View {m.sharedListingTitle || 'shared item'}
                          </button>
                        )}
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                      </div>
                      <span className="text-[10px] text-[#6B7280] mt-1 px-1">
                        {formatRelativeTime(m.createdAtMs)}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Blocked Notice or Input Composer */}
              {isBlocked ? (
                <div className="p-4 pb-safe bg-white border-t border-[#E8EAED] text-center text-xs text-[#6B7280] shrink-0">
                  Messaging is disabled because one participant blocked this conversation.
                </div>
              ) : (
                <div className="bg-white p-2.5 sm:p-3 pb-safe border-t border-[#E8EAED] space-y-2 shrink-0">
                  {showOfferBox && (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 rounded-2xl bg-[#F7F7F7]">
                      <input
                        type="number"
                        min={1}
                        value={offerDraft || ''}
                        onChange={(e) => setOfferDraft(Number(e.target.value))}
                        placeholder="Offer amount"
                        className="flex-1 min-w-[120px] bg-white border border-[#E8EAED] rounded-xl px-3 py-1.5 text-sm tabular-nums"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleSendOffer}
                          disabled={sending}
                          className="px-4 py-1.5 rounded-full bg-[#FF6320] text-white text-xs font-bold whitespace-nowrap"
                        >
                          Send Offer
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowOfferBox(false)}
                          aria-label="Close offer box"
                          className="p-1.5 text-[#6B7280]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {showShareListing && (
                    <div className="p-2 rounded-2xl bg-[#F7F7F7] flex items-center gap-2 overflow-x-auto no-scrollbar">
                      {myShareableListings.length === 0 ? (
                        <span className="text-xs text-[#6B7280] px-2">
                          No active listings to share.
                        </span>
                      ) : (
                        myShareableListings.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleShareListing(item)}
                            className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-[#E8EAED] text-xs font-semibold text-[#202124]"
                          >
                            Share: {item.title}
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  <form onSubmit={handleSendText} className="flex items-center gap-1.5 sm:gap-2">
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleSendImage(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      aria-label="Send photo"
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F7F7F7] flex items-center justify-center text-[#202124] shrink-0"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOfferDraft(
                          Math.round((activeConv.listingPrice ?? 100) * 0.9)
                        );
                        setShowOfferBox((v) => !v);
                      }}
                      aria-label="Send price offer"
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F7F7F7] flex items-center justify-center text-[#202124] shrink-0"
                    >
                      <Tag className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowShareListing((v) => !v)}
                      aria-label="Share a listing"
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F7F7F7] flex items-center justify-center text-[#202124] shrink-0"
                    >
                      <Package className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      value={textDraft}
                      onChange={(e) => setTextDraft(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 min-w-0 bg-[#F7F7F8] border border-[#ECEEF2] rounded-full px-3.5 sm:px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6320]"
                    />
                    <button
                      type="submit"
                      disabled={sending || !textDraft.trim()}
                      aria-label="Send message"
                      className="w-10 h-10 rounded-full bg-[#FF6320] text-white flex items-center justify-center shrink-0 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>

        {/* Desktop Extra Context Rail (xl+): Active Item & Safe Meet Summary */}
        <aside className="hidden xl:flex xl:col-span-3 border-l border-[#E8EAED] bg-white flex-col justify-between p-5 overflow-y-auto">
          {activeConv ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] mb-3">
                  About this item
                </h2>
                {activeConv.listingImage && (
                  <button
                    type="button"
                    onClick={() =>
                      activeConv.listingId && onOpenListingById(activeConv.listingId)
                    }
                    className="block w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#ECEEF2] mb-3"
                  >
                    <img
                      src={activeConv.listingImage}
                      alt={activeConv.listingTitle || 'Listing'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform"
                    />
                  </button>
                )}
                <p className="text-sm font-bold text-[#1C1D20] leading-snug">
                  {activeConv.listingTitle || 'Marketplace item'}
                </p>
                <p className="text-base font-extrabold text-[#FF6320] mt-1 tabular-nums">
                  {activeConv.listingType === 'free'
                    ? 'Free · ReUse Drop'
                    : formatMoney(activeConv.listingPrice ?? 0, profile.city)}
                </p>
                {relatedListing && (
                  <p className="text-xs text-[#6B7280] mt-1">
                    {relatedListing.condition} · {relatedListing.city}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-[#E5E7EB] space-y-2.5">
                {activeConv.listingId && (
                  <button
                    type="button"
                    onClick={() => onOpenListingById(activeConv.listingId!)}
                    className="w-full py-2.5 px-4 rounded-full bg-[#F7F7F8] hover:bg-[#ECEEF2] text-xs font-semibold text-[#1C1D20] transition-colors"
                  >
                    Inspect full listing
                  </button>
                )}
                {relatedListing && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenSafeMeetForListing(relatedListing, activeConv.id)
                    }
                    className="w-full py-2.5 px-4 rounded-full bg-[#FF6320] text-xs font-bold text-white hover:opacity-95"
                  >
                    Arrange Safe Meet
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="my-auto text-center text-xs text-[#6B7280] px-4">
              Select a conversation to inspect the listing details and schedule a Safe Meet handover.
            </div>
          )}

          <p className="text-[11px] text-[#6B7280] pt-4 border-t border-[#E5E7EB] leading-relaxed">
            Always meet in well-lit public places and inspect items in person before completing payment.
          </p>
        </aside>
      </div>
    </div>
  );
};
