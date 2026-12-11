import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  ChevronLeft,
  Flag,
  FolderKanban,
  Package,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../constants/marketplace';
import {
  adminModerateListing,
  adminSetUserRole,
  fetchAllReports,
  fetchAllUsersForAdmin,
  fetchManagedCategories,
  saveManagedCategory,
  updateReportStatus,
} from '../services/marketplaceService';
import type {
  Listing,
  ManagedCategory,
  Report,
  UserPublicProfile,
} from '../types';
import { formatRelativeTime, scrollToTop } from '../utils/marketplaceLogic';

interface AdminViewProps {
  isAdmin: boolean;
  allListings: Listing[];
  onBack: () => void;
  onRefreshListings: () => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  isAdmin,
  allListings,
  onBack,
  onRefreshListings,
}) => {
  const [tab, setTab] = useState<'reports' | 'listings' | 'users' | 'categories'>(
    'reports'
  );
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [categories, setCategories] = useState<ManagedCategory[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) return;
    setLoading(true);
    Promise.all([
      fetchAllReports().catch(() => []),
      fetchAllUsersForAdmin().catch(() => []),
      fetchManagedCategories().catch(() => []),
    ])
      .then(([reps, usrs, cats]) => {
        setReports(reps);
        setUsers(usrs);
        setCategories(
          cats.length > 0
            ? cats
            : CATEGORY_DEFINITIONS.map((c, idx) => ({
                id: c.slug,
                name: c.name,
                slug: c.slug,
                icon: c.iconName,
                enabled: true,
                sortOrder: idx,
              }))
        );
      })
      .finally(() => setLoading(false));
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 pt-16 text-center">
        <div className="bg-white rounded-[26px] p-8 border border-[#E8EAED]">
          <ShieldCheck className="w-8 h-8 text-[#6B7280] mx-auto mb-3" />
          <h1 className="text-lg font-bold text-[#202124]">
            Administrator access required
          </h1>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 px-5 py-2.5 rounded-full bg-[#202124] text-white text-xs font-semibold"
          >
            Return home
          </button>
        </div>
      </div>
    );
  }

  const realListings = allListings.filter((l) => !l.isDemo);

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 pt-4 md:pt-8 pb-28 md:pb-12 space-y-6">
      <div className="flex items-center gap-3 pb-4 border-b border-[#E5E7EB]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="md:hidden w-10 h-10 rounded-full bg-white border border-[#E8EAED] flex items-center justify-center"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl md:text-2xl font-extrabold text-[#202124]">
            Admin & Moderation Console
          </h1>
          <p className="text-xs text-[#6B7280]">
            Protected trust controls for reports, listings, user accounts, and categories.
          </p>
        </div>
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white rounded-[22px] p-4 border border-[#E8EAED]">
          <span className="text-xs text-[#6B7280] block">Open reports</span>
          <span className="text-2xl font-extrabold text-[#202124]">
            {reports.filter((r) => r.status === 'open').length}
          </span>
        </div>
        <div className="bg-white rounded-[22px] p-4 border border-[#E8EAED]">
          <span className="text-xs text-[#6B7280] block">Live listings</span>
          <span className="text-2xl font-extrabold text-[#202124]">
            {realListings.length}
          </span>
        </div>
        <div className="bg-white rounded-[22px] p-4 border border-[#E8EAED]">
          <span className="text-xs text-[#6B7280] block">Registered users</span>
          <span className="text-2xl font-extrabold text-[#202124]">
            {users.length}
          </span>
        </div>
        <div className="bg-white rounded-[22px] p-4 border border-[#E8EAED]">
          <span className="text-xs text-[#6B7280] block">Suspended accounts</span>
          <span className="text-2xl font-extrabold text-[#202124]">
            {users.filter((u) => u.role === 'suspended').length}
          </span>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'reports', label: 'Reports', icon: <Flag className="w-3.5 h-3.5" /> },
          { id: 'listings', label: 'Listing Activity', icon: <Package className="w-3.5 h-3.5" /> },
          { id: 'users', label: 'Users', icon: <Users className="w-3.5 h-3.5" /> },
          { id: 'categories', label: 'Categories', icon: <FolderKanban className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              scrollToTop();
              setTab(t.id as typeof tab);
            }}
            className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#FF6320] text-white'
                : 'bg-white text-[#1C1D20] border border-[#ECEEF2]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-[24px] p-8 border border-[#E8EAED] text-center text-sm text-[#6B7280]">
          Loading moderation data...
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="bg-white rounded-[24px] p-8 border border-[#E8EAED] text-center text-sm text-[#6B7280]">
              No reports submitted yet.
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="bg-white rounded-[22px] p-4 border border-[#E8EAED] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#6B7280] capitalize">
                    {rep.targetType} report · {rep.status} ·{' '}
                    {formatRelativeTime(rep.createdAtMs)}
                  </p>
                  <p className="text-sm font-bold text-[#202124] mt-0.5">
                    {rep.targetTitle || rep.targetId} — {rep.reason}
                  </p>
                  {rep.details && (
                    <p className="text-xs text-[#4B5563] mt-1">{rep.details}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {rep.targetType === 'listing' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminModerateListing(rep.targetId, 'removed');
                        await updateReportStatus(rep.id, 'resolved', 'Listing removed');
                        setReports((prev) =>
                          prev.map((r) =>
                            r.id === rep.id ? { ...r, status: 'resolved' } : r
                          )
                        );
                        await onRefreshListings();
                      }}
                      className="px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove listing
                    </button>
                  )}
                  {rep.targetType === 'user' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminSetUserRole(rep.targetId, 'suspended');
                        await updateReportStatus(rep.id, 'resolved', 'User suspended');
                        setReports((prev) =>
                          prev.map((r) =>
                            r.id === rep.id ? { ...r, status: 'resolved' } : r
                          )
                        );
                      }}
                      className="px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Suspend user
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await updateReportStatus(rep.id, 'dismissed', 'Reviewed');
                      setReports((prev) =>
                        prev.map((r) =>
                          r.id === rep.id ? { ...r, status: 'dismissed' } : r
                        )
                      );
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#F7F7F7] text-[#202124] text-xs font-semibold"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'listings' ? (
        <div className="space-y-2.5">
          {realListings.length === 0 ? (
            <div className="bg-white rounded-[24px] p-8 border border-[#E8EAED] text-center text-sm text-[#6B7280]">
              No user-created Firestore listings yet.
            </div>
          ) : (
            realListings.map((l) => (
              <div
                key={l.id}
                className="bg-white rounded-[22px] p-4 border border-[#E8EAED] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={l.images[0]}
                    alt={l.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#202124] truncate">
                      {l.title}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      Seller: {l.sellerName} · {l.moderationStatus}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const next =
                      l.moderationStatus === 'removed' ? 'approved' : 'removed';
                    await adminModerateListing(l.id, next);
                    await onRefreshListings();
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#202124] text-white text-xs font-semibold shrink-0"
                >
                  {l.moderationStatus === 'removed' ? 'Restore' : 'Remove'}
                </button>
              </div>
            ))
          )}
        </div>
      ) : tab === 'users' ? (
        <div className="space-y-2.5">
          {users.map((u) => (
            <div
              key={u.uid}
              className="bg-white rounded-[22px] p-4 border border-[#E8EAED] flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-bold text-[#202124]">
                  {u.displayName}{' '}
                  <span className="text-xs font-normal text-[#6B7280]">
                    ({u.role})
                  </span>
                </p>
                <p className="text-xs text-[#6B7280]">
                  {u.city} · {u.completedExchanges ?? 0} exchanges
                </p>
              </div>
              {u.role !== 'admin' && (
                <button
                  type="button"
                  onClick={async () => {
                    const nextRole =
                      u.role === 'suspended' ? 'user' : 'suspended';
                    await adminSetUserRole(u.uid, nextRole);
                    setUsers((prev) =>
                      prev.map((x) =>
                        x.uid === u.uid ? { ...x, role: nextRole } : x
                      )
                    );
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                    u.role === 'suspended'
                      ? 'bg-[#FF6320] text-white'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {u.role === 'suspended' ? 'Reinstate' : 'Suspend'}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-[24px] p-5 border border-[#E8EAED] space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="New category name..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="flex-1 bg-[#F7F7F7] border border-[#E8EAED] rounded-full px-4 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newCatName.trim()) return;
                const slug = newCatName
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-');
                const cat: ManagedCategory = {
                  id: slug,
                  name: newCatName.trim(),
                  slug,
                  icon: 'Package',
                  enabled: true,
                  sortOrder: categories.length,
                };
                await saveManagedCategory(cat);
                setCategories((prev) => [...prev, cat]);
                setNewCatName('');
              }}
              className="px-5 py-2.5 rounded-full bg-[#FF6320] text-white text-xs font-bold"
            >
              Add Category
            </button>
          </div>

          <div className="divide-y divide-[#F1F3F4]">
            {categories.map((c) => (
              <div
                key={c.slug}
                className="py-3 flex items-center justify-between text-sm"
              >
                <span className="font-semibold text-[#1C1D20]">{c.name}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = { ...c, enabled: !c.enabled };
                    await saveManagedCategory(updated);
                    setCategories((prev) =>
                      prev.map((x) => (x.slug === c.slug ? updated : x))
                    );
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                    c.enabled
                      ? 'bg-[#FF6320] text-white'
                      : 'bg-[#F7F7F8] text-[#6B7280]'
                  }`}
                >
                  {c.enabled && <Check className="w-3 h-3" />}
                  {c.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
