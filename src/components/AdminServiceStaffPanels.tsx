import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  Edit3,
  ExternalLink,
  FolderPlus,
  Layers,
  MessageSquareText,
  Phone,
  Plus,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { buildSmsDeepLink } from '../lib/smsEngine';
import { calculateServiceProfit, formatMarginPercent } from '../lib/profit';
import { formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  CATEGORY_ICON_OPTIONS,
  CategoryItem,
  ServiceCategory,
  ServiceItem,
  SmsRecipientType,
  STAFF_SPECIALTIES,
  StaffMember,
  StaffRole,
  isLabOrNursingStaff,
} from '../types';

const CREATE_NEW_CATEGORY_VALUE = '__create_new__';

export const AdminServicesPanel: React.FC = () => {
  const {
    categories,
    services,
    addCategory,
    updateCategory,
    deleteCategory,
    addService,
    updateService,
    deleteService,
  } = useQuickCareStore();

  const sortedCategories = useMemo(
    () =>
      [...categories].sort(
        (a, b) => a.displayOrder - b.displayOrder || a.nameEn.localeCompare(b.nameEn)
      ),
    [categories]
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, CategoryItem>();
    for (const c of sortedCategories) map.set(c.id, c);
    return map;
  }, [sortedCategories]);

  const nextDisplayOrder = useMemo(
    () =>
      sortedCategories.reduce((max, c) => Math.max(max, c.displayOrder), 0) + 1,
    [sortedCategories]
  );

  const enabledCategoryCount = useMemo(
    () => sortedCategories.filter((c) => c.active).length,
    [sortedCategories]
  );
  const disabledCategoryCount = sortedCategories.length - enabledCategoryCount;

  // Category Manager Modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState({
    nameEn: '',
    nameHi: '',
    icon: '🩺',
    displayOrder: '1',
    active: true,
  });

  // Services filter & Add/Edit Service form state
  const [catFilter, setCatFilter] = useState<'all' | ServiceCategory>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Inline Quick Category Creator inside Add/Edit Service dropdown
  const [showInlineCatCreator, setShowInlineCatCreator] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');
  const [inlineCatNameHi, setInlineCatNameHi] = useState('');
  const [inlineCatIcon, setInlineCatIcon] = useState('🛠️');
  const [inlineCatOrder, setInlineCatOrder] = useState('');

  const defaultCategoryId = sortedCategories[0]?.id || 'health';

  const [form, setForm] = useState<{
    category: ServiceCategory;
    nameEn: string;
    nameHi: string;
    price: string;
    baseCost: string;
    descriptionEn: string;
    descriptionHi: string;
    turnaroundEn: string;
    active: boolean;
  }>({
    category: defaultCategoryId,
    nameEn: '',
    nameHi: '',
    price: '',
    baseCost: '',
    descriptionEn: '',
    descriptionHi: '',
    turnaroundEn: 'Same-day visit',
    active: true,
  });

  const activeFilterValue =
    catFilter === 'all' || categoryMap.has(catFilter) ? catFilter : 'all';

  const filtered = useMemo(
    () =>
      activeFilterValue === 'all'
        ? services
        : services.filter((s) => s.category === activeFilterValue),
    [services, activeFilterValue]
  );

  const liveProfit = useMemo(
    () => calculateServiceProfit(Number(form.price) || 0, Number(form.baseCost) || 0),
    [form.price, form.baseCost]
  );

  // Category Modal handlers
  const openNewCategoryModal = () => {
    setEditingCatId(null);
    setCatForm({
      nameEn: '',
      nameHi: '',
      icon: '🛠️',
      displayOrder: String(nextDisplayOrder),
      active: true,
    });
    setCatModalOpen(true);
  };

  const openEditCategoryModal = (cat: CategoryItem) => {
    setEditingCatId(cat.id);
    setCatForm({
      nameEn: cat.nameEn,
      nameHi: cat.nameHi,
      icon: cat.icon,
      displayOrder: String(cat.displayOrder),
      active: cat.active,
    });
    setCatModalOpen(true);
  };

  const closeCategoryModal = () => {
    setCatModalOpen(false);
    setEditingCatId(null);
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.nameEn.trim()) return;
    const orderNum = Math.max(1, parseInt(catForm.displayOrder, 10) || nextDisplayOrder);
    const payload = {
      nameEn: catForm.nameEn.trim(),
      nameHi: catForm.nameHi.trim(),
      icon: catForm.icon.trim() || '✨',
      displayOrder: orderNum,
      active: catForm.active,
    };

    if (editingCatId) {
      updateCategory({ ...payload, id: editingCatId });
    } else {
      addCategory(payload);
    }
    closeCategoryModal();
  };

  // Inline Quick Category Create handler (triggered from Service Category dropdown)
  const handleInlineCategoryCreate = () => {
    if (!inlineCatName.trim()) return;
    const orderNum = Math.max(1, parseInt(inlineCatOrder, 10) || nextDisplayOrder);
    const created = addCategory({
      nameEn: inlineCatName.trim(),
      nameHi: inlineCatNameHi.trim(),
      icon: inlineCatIcon.trim() || '✨',
      displayOrder: orderNum,
      active: true,
    });
    setForm((f) => ({ ...f, category: created.id }));
    setShowInlineCatCreator(false);
    setInlineCatName('');
    setInlineCatNameHi('');
    setInlineCatIcon('🛠️');
    setInlineCatOrder('');
  };

  // Service Form handlers
  const resetForm = () => {
    setForm({
      category: sortedCategories[0]?.id || 'health',
      nameEn: '',
      nameHi: '',
      price: '',
      baseCost: '',
      descriptionEn: '',
      descriptionHi: '',
      turnaroundEn: 'Same-day visit',
      active: true,
    });
    setEditingId(null);
    setShowForm(false);
    setShowInlineCatCreator(false);
  };

  const startEdit = (item: ServiceItem) => {
    setEditingId(item.id);
    setForm({
      category: categoryMap.has(item.category) ? item.category : defaultCategoryId,
      nameEn: item.nameEn,
      nameHi: item.nameHi,
      price: String(item.price),
      baseCost: String(item.baseCost ?? 0),
      descriptionEn: item.descriptionEn,
      descriptionHi: item.descriptionHi,
      turnaroundEn: item.turnaroundEn,
      active: item.active,
    });
    setShowInlineCatCreator(false);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameEn.trim()) return;
    const numericPrice = Math.max(0, Number(form.price) || 0);
    const numericBaseCost = Math.max(0, Number(form.baseCost) || 0);
    const resolvedCategory = categoryMap.has(form.category) ? form.category : defaultCategoryId;

    const payload = {
      category: resolvedCategory,
      nameEn: form.nameEn.trim(),
      nameHi: form.nameHi.trim() || form.nameEn.trim(),
      price: numericPrice,
      baseCost: numericBaseCost,
      priceLabel: numericPrice === 0 ? '₹0 / Quote on Call' : undefined,
      descriptionEn: form.descriptionEn.trim() || 'Doorstep service in Sultanganj & nearby areas.',
      descriptionHi: form.descriptionHi.trim() || 'सुलतानगंज एवं आस-पास घर पर सेवा उपलब्ध।',
      turnaroundEn: form.turnaroundEn.trim() || 'Same-day service',
      active: form.active,
    };

    if (editingId) {
      const existing = services.find((s) => s.id === editingId);
      updateService({
        ...existing,
        ...payload,
        id: editingId,
      });
    } else {
      addService(payload);
    }
    resetForm();
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: DYNAMIC CATEGORY MANAGER */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Service Categories · सेवा श्रेणियाँ ({sortedCategories.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                <span className="font-semibold text-emerald-700">
                  {enabledCategoryCount} Enabled (Live)
                </span>
                {' · '}
                <span className="font-semibold text-slate-500">
                  {disabledCategoryCount} Disabled (Hidden)
                </span>
                {' — Toggle any category to instantly show or hide it on Customer Home.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewCategoryModal}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span>+ Add New Category · नई श्रेणी</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedCategories.map((cat) => {
            const linkedServices = services.filter((s) => s.category === cat.id);
            const linkedCount = linkedServices.length;
            const activeServicesCount = linkedServices.filter((s) => s.active).length;

            return (
              <div
                key={cat.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  cat.active
                    ? 'border-emerald-200 bg-white hover:border-teal-300'
                    : 'border-slate-200 bg-slate-50/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center text-xl shrink-0 ${
                        cat.active
                          ? 'bg-teal-50/70 border-teal-100'
                          : 'bg-slate-100 border-slate-200 grayscale opacity-75'
                      }`}
                    >
                      {cat.icon}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-bold truncate ${
                          cat.active ? 'text-slate-900' : 'text-slate-600'
                        }`}
                      >
                        {cat.nameEn}
                      </p>
                      {cat.nameHi && (
                        <p
                          className={`text-xs truncate ${
                            cat.active ? 'text-teal-800' : 'text-slate-500'
                          }`}
                        >
                          {cat.nameHi}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-1 tabular-nums">
                        <span className="font-mono font-semibold text-slate-700">
                          #{cat.displayOrder}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {activeServicesCount}/{linkedCount}{' '}
                          {linkedCount === 1 ? 'service' : 'services'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategoryModal(cat)}
                      aria-label={`Edit category ${cat.nameEn}`}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const deleted = deleteCategory(cat.id);
                        if (deleted && catFilter === cat.id) {
                          setCatFilter('all');
                        }
                      }}
                      disabled={sortedCategories.length <= 1}
                      aria-label={`Delete category ${cat.nameEn}`}
                      title={
                        sortedCategories.length <= 1
                          ? 'At least one category is required'
                          : `Delete ${cat.nameEn}`
                      }
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Prominent 1-Click Enabled (Live) / Disabled (Hidden) Switch */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      cat.active ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {cat.active ? 'Enabled (Live)' : 'Disabled (Hidden)'}
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={cat.active}
                    aria-label={`Toggle ${cat.nameEn} ${cat.active ? 'disabled' : 'enabled'}`}
                    onClick={() => updateCategory({ ...cat, active: !cat.active })}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1 ${
                      cat.active ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        cat.active ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: SERVICES CATALOG & PROFIT MANAGER */}
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilterValue === 'all'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({services.length})
            </button>
            {sortedCategories.map((cat) => {
              const count = services.filter((s) => s.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCatFilter(cat.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilterValue === cat.id
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span aria-hidden="true">{cat.icon}</span>
                  <span>
                    {cat.nameEn} ({count}){!cat.active ? ' · Off' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
              } else {
                setForm((f) => ({
                  ...f,
                  category:
                    activeFilterValue !== 'all' ? activeFilterValue : defaultCategoryId,
                }));
                setShowForm(true);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Close Form' : 'Add Service · नई सेवा जोड़ें'}</span>
          </button>
        </div>

        {/* Add / Edit Service Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white border border-teal-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Service · सेवा संशोधित करें' : 'New Service · नई सेवा जोड़ें'}
              </h3>
              <p className="text-xs text-slate-500">
                Net Profit &amp; Margin % update automatically · शुद्ध लाभ व मार्जिन स्वतः गणना
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category · श्रेणी *
                </label>
                <select
                  value={showInlineCatCreator ? CREATE_NEW_CATEGORY_VALUE : form.category}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === CREATE_NEW_CATEGORY_VALUE) {
                      setShowInlineCatCreator(true);
                      setInlineCatOrder(String(nextDisplayOrder));
                    } else {
                      setShowInlineCatCreator(false);
                      setForm((f) => ({ ...f, category: val }));
                    }
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-700"
                >
                  {sortedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.icon} {cat.nameEn}
                      {!cat.active ? ' (Hidden)' : ''}
                    </option>
                  ))}
                  <option value={CREATE_NEW_CATEGORY_VALUE}>
                    + Create New Category · नई श्रेणी बनाएं
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={form.nameEn}
                  onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))}
                  placeholder="e.g. Thyroid Profile or Bike Full Service"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Name (Hindi) · हिंदी नाम
                </label>
                <input
                  type="text"
                  value={form.nameHi}
                  onChange={(e) => setForm((f) => ({ ...f, nameHi: e.target.value }))}
                  placeholder="उदा. थायराइड जाँच / बाइक सर्विस"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              {/* Inline "+ Create New Category" Quick Panel */}
              {showInlineCatCreator && (
                <div className="sm:col-span-2 lg:col-span-3 rounded-xl bg-teal-50/70 border border-teal-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-teal-900">
                      Quick Create New Category · तुरंत नई श्रेणी बनाएं
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowInlineCatCreator(false)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Category Name *
                      </label>
                      <input
                        type="text"
                        value={inlineCatName}
                        onChange={(e) => setInlineCatName(e.target.value)}
                        placeholder="e.g. Bike Servicing"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-teal-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Hindi Subtitle (Optional)
                      </label>
                      <input
                        type="text"
                        value={inlineCatNameHi}
                        onChange={(e) => setInlineCatNameHi(e.target.value)}
                        placeholder="उदा. बाइक सर्विसिंग"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-teal-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Display Order · क्रम
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={inlineCatOrder}
                        onChange={(e) => setInlineCatOrder(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-teal-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 mr-1">Icon:</span>
                      {CATEGORY_ICON_OPTIONS.slice(0, 10).map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setInlineCatIcon(emoji)}
                          className={`w-8 h-8 rounded-lg text-base flex items-center justify-center border transition-colors cursor-pointer ${
                            inlineCatIcon === emoji
                              ? 'border-teal-700 bg-white shadow-sm'
                              : 'border-transparent hover:bg-white/70'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleInlineCategoryCreate}
                      disabled={!inlineCatName.trim()}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Create &amp; Select Category</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer Price (₹) · ग्राहक मूल्य (0 for Quote) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder="350"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-700 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Base Cost / Vendor Payout (₹) · वेंडर / लैब लागत *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.baseCost}
                  onChange={(e) => setForm((f) => ({ ...f, baseCost: e.target.value }))}
                  placeholder="180"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-700 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Turnaround / Note
                </label>
                <input
                  type="text"
                  value={form.turnaroundEn}
                  onChange={(e) => setForm((f) => ({ ...f, turnaroundEn: e.target.value }))}
                  placeholder="Same-day PDF report"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Description (English)
                </label>
                <input
                  type="text"
                  value={form.descriptionEn}
                  onChange={(e) => setForm((f) => ({ ...f, descriptionEn: e.target.value }))}
                  placeholder="Brief details shown on booking card"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            {/* Live Auto-Calculated Profit Preview Bar */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Customer Price</span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatINR(liveProfit.revenue)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Base Cost / Payout</span>
                  <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
                    {formatINR(liveProfit.baseCost)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Net Profit (₹) · शुद्ध लाभ</span>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      liveProfit.netProfit > 0
                        ? 'text-emerald-700'
                        : liveProfit.netProfit < 0
                        ? 'text-red-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {liveProfit.netProfit < 0
                      ? `-${formatINR(Math.abs(liveProfit.netProfit))}`
                      : formatINR(liveProfit.netProfit)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Profit Margin (%) · मार्जिन</span>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      liveProfit.marginPercent > 0
                        ? 'text-teal-800'
                        : liveProfit.marginPercent < 0
                        ? 'text-red-700'
                        : 'text-slate-600'
                    }`}
                  >
                    {formatMarginPercent(liveProfit.marginPercent)}
                  </span>
                </div>
              </div>
              {liveProfit.netProfit < 0 && (
                <p className="text-xs font-semibold text-red-700">
                  Base cost exceeds customer price · लागत मूल्य से अधिक है
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span>Visible on Customer Portal · पोर्टल पर दिखाएं</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingId ? 'Save Changes' : 'Create Service'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Services Table with Profit Margin Breakdown */}
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Service · सेवा</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Customer Price</th>
                  <th className="py-3 px-4 text-right">Base Cost</th>
                  <th className="py-3 px-4 text-right">Net Profit</th>
                  <th className="py-3 px-4 text-right">Margin %</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 px-4 text-center text-sm text-slate-500">
                      No services in this category yet. Click &ldquo;Add Service&rdquo; to create one.
                    </td>
                  </tr>
                ) : (
                  filtered.map((srv) => {
                    const { netProfit, marginPercent } = calculateServiceProfit(
                      srv.price,
                      srv.baseCost ?? 0
                    );
                    const isQuote = srv.price === 0 && Boolean(srv.priceLabel);
                    const cat = categoryMap.get(srv.category);

                    return (
                      <tr key={srv.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{srv.nameEn}</p>
                          <p className="text-xs text-slate-500">{srv.nameHi}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {cat ? (
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <span aria-hidden="true">{cat.icon}</span>
                              <span>{cat.nameEn}</span>
                            </span>
                          ) : (
                            srv.category
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {isQuote ? srv.priceLabel : formatINR(srv.price)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {isQuote ? '—' : formatINR(srv.baseCost ?? 0)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            isQuote
                              ? 'text-slate-400'
                              : netProfit > 0
                              ? 'text-emerald-700'
                              : netProfit < 0
                              ? 'text-red-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {isQuote
                            ? '—'
                            : netProfit < 0
                            ? `-${formatINR(Math.abs(netProfit))}`
                            : formatINR(netProfit)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            isQuote
                              ? 'text-slate-400'
                              : marginPercent > 0
                              ? 'text-teal-800'
                              : marginPercent < 0
                              ? 'text-red-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {isQuote ? 'Quote' : formatMarginPercent(marginPercent)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-2 whitespace-nowrap">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={srv.active}
                              aria-label={`Toggle ${srv.nameEn} ${srv.active ? 'disabled' : 'enabled'}`}
                              onClick={() => updateService({ ...srv, active: !srv.active })}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                                srv.active ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                                  srv.active ? 'translate-x-4.5' : 'translate-x-1'
                                }`}
                              />
                            </button>
                            <span
                              className={`text-xs font-semibold ${
                                srv.active ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {srv.active ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(srv)}
                              aria-label={`Edit ${srv.nameEn}`}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteService(srv.id)}
                              aria-label={`Delete ${srv.nameEn}`}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ADD / EDIT CATEGORY MODAL */}
      {catModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={closeCategoryModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-modal-title"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 id="category-modal-title" className="text-base font-bold text-slate-900">
                  {editingCatId
                    ? 'Edit Category · श्रेणी संशोधित करें'
                    : 'Add New Category · नई श्रेणी जोड़ें'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shown dynamically on Admin &amp; Customer Booking Portal
                </p>
              </div>
              <button
                type="button"
                onClick={closeCategoryModal}
                aria-label="Close category modal"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCategorySubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Name (English) *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={catForm.nameEn}
                  onChange={(e) => setCatForm((f) => ({ ...f, nameEn: e.target.value }))}
                  placeholder="e.g. Health & Lab Tests, Home Repair, Bike Servicing"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hindi Label · हिंदी नाम (Optional)
                  </label>
                  <input
                    type="text"
                    value={catForm.nameHi}
                    onChange={(e) => setCatForm((f) => ({ ...f, nameHi: e.target.value }))}
                    placeholder="उदा. बाइक सर्विसिंग"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Display Order *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={catForm.displayOrder}
                    onChange={(e) =>
                      setCatForm((f) => ({ ...f, displayOrder: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Choose Icon / Emoji · आइकन चुनें
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    aria-label="Custom icon or emoji"
                    value={catForm.icon}
                    onChange={(e) => setCatForm((f) => ({ ...f, icon: e.target.value }))}
                    className="w-16 min-h-[32px] px-2 rounded-lg border border-slate-300 text-center text-base focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div className="grid grid-cols-8 gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200">
                  {CATEGORY_ICON_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setCatForm((f) => ({ ...f, icon: emoji }))}
                      className={`h-9 rounded-lg text-lg flex items-center justify-center border transition-colors cursor-pointer ${
                        catForm.icon === emoji
                          ? 'border-teal-700 bg-teal-50 shadow-sm'
                          : 'border-transparent hover:bg-white'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catForm.active}
                  onChange={(e) => setCatForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span>Active on Customer Homepage · होमपेज पर दिखाएं</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeCategoryModal}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingCatId ? 'Save Category' : 'Create Category'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminStaffPanel: React.FC = () => {
  const { staff, bookings, addStaff, updateStaff, deleteStaff } = useQuickCareStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState<{
    name: string;
    role: StaffRole;
    specialties: string[];
    phone: string;
    area: string;
    pincode: string;
    active: boolean;
  }>({
    name: '',
    role: 'Phlebotomist',
    specialties: [STAFF_SPECIALTIES[0]],
    phone: '',
    area: 'Sultanganj',
    pincode: '813213',
    active: true,
  });

  const resetForm = () => {
    setForm({
      name: '',
      role: 'Phlebotomist',
      specialties: [STAFF_SPECIALTIES[0]],
      phone: '',
      area: 'Sultanganj',
      pincode: '813213',
      active: true,
    });
    setEditingId(null);
    setShowForm(false);
  };

  const toggleFormSkill = (skill: string) => {
    setForm((prev) => {
      const nextSkills = prev.specialties.includes(skill)
        ? prev.specialties.filter((s) => s !== skill)
        : [...prev.specialties, skill];
      const nextRole: StaffRole = isLabOrNursingStaff({
        role: prev.role,
        specialties: nextSkills,
        specialty: nextSkills.join(', '),
      })
        ? 'Phlebotomist'
        : 'Technician';
      return { ...prev, specialties: nextSkills, role: nextRole };
    });
  };

  const startEdit = (member: StaffMember) => {
    const existingSkills =
      member.specialties && member.specialties.length > 0
        ? member.specialties
        : member.specialty
        ? member.specialty
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [member.role === 'Phlebotomist' ? STAFF_SPECIALTIES[0] : STAFF_SPECIALTIES[2]];

    setEditingId(member.id);
    setForm({
      name: member.name,
      role: member.role,
      specialties: existingSkills,
      phone: member.phone,
      area: member.area,
      pincode: member.pincode || '813213',
      active: member.active,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = form.phone.replace(/\D/g, '');
    if (!form.name.trim() || digits.length < 10 || form.specialties.length === 0) return;

    const derivedRole: StaffRole = isLabOrNursingStaff({
      role: form.role,
      specialties: form.specialties,
      specialty: form.specialties.join(', '),
    })
      ? 'Phlebotomist'
      : 'Technician';

    const existingMember = editingId ? staff.find((s) => s.id === editingId) : undefined;

    const payload = {
      name: form.name.trim(),
      role: derivedRole,
      specialties: form.specialties,
      specialty: form.specialties.join(', '),
      phone: digits.slice(0, 10),
      area: form.area.trim() || 'Sultanganj',
      pincode: form.pincode.replace(/\D/g, '').slice(0, 6) || '813213',
      pin: existingMember?.pin || '123456',
      approvalStatus: existingMember?.approvalStatus || ('Approved' as const),
      isOnline: existingMember?.isOnline ?? true,
      active: form.active,
    };

    if (editingId) {
      updateStaff({ ...payload, id: editingId });
    } else {
      addStaff(payload);
    }
    resetForm();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Field Staff &amp; Technicians · फील्ड स्टाफ ({staff.length})
          </h3>
          <p className="text-xs text-slate-500">
            Assign multi-skill roles (Phlebotomist, Nursing, Electrician, AC, Plumber, RO, Bike) &amp; service pincodes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          <span>{showForm ? 'Close' : 'Add Staff · स्टाफ जोड़ें'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-teal-200 p-5 space-y-4"
        >
          <h4 className="text-sm font-bold text-slate-900">
            {editingId ? 'Edit Field Staff Member' : 'Add New Field Staff / Technician'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Vikash Kumar"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                10-Digit Phone *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                placeholder="9835000000"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-700 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service Area · क्षेत्र
              </label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                placeholder="Station Road, Tilakpur"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pincode · पिनकोड
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={form.pincode}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                  }))
                }
                placeholder="813213"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-700 tabular-nums"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Specialty Roles / Skills (Select one or more) · कार्य श्रेणी *
              </label>
              <span className="text-[11px] font-semibold text-teal-800 tabular-nums">
                {form.specialties.length} selected
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {STAFF_SPECIALTIES.map((skill) => {
                const checked = form.specialties.includes(skill);
                return (
                  <label
                    key={skill}
                    className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-teal-700 bg-teal-50/70 text-teal-950 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFormSkill(skill)}
                      className="mt-0.5 w-4 h-4 accent-teal-700 rounded shrink-0"
                    />
                    <span className="leading-snug">{skill}</span>
                  </label>
                );
              })}
            </div>
            {form.specialties.length === 0 && (
              <p className="text-xs font-semibold text-red-700 mt-1.5">
                Please select at least one specialty role.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.specialties.length === 0}
              className="min-h-[40px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-sm font-semibold cursor-pointer"
            >
              {editingId ? 'Save Staff' : 'Add Staff'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {staff.map((member) => {
          const activeJobs = bookings.filter(
            (b) => b.assignedStaffId === member.id && b.status === 'Assigned'
          ).length;
          const completedJobs = bookings.filter(
            (b) => b.assignedStaffId === member.id && b.status === 'Completed'
          ).length;
          const skillsList =
            member.specialties && member.specialties.length > 0
              ? member.specialties
              : member.specialty
              ? [member.specialty]
              : [member.role];

          return (
            <div
              key={member.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h4 className="text-base font-bold text-slate-900">{member.name}</h4>
                  <p className="text-xs font-semibold text-teal-800 leading-relaxed">
                    {skillsList.join(' · ')}
                  </p>
                  <p className="text-xs text-slate-500">
                    {member.area}
                    {member.pincode ? ` (${member.pincode})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(member)}
                    aria-label={`Edit ${member.name}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStaff(member.id)}
                    aria-label={`Delete ${member.name}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                <a
                  href={`tel:+91${member.phone}`}
                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-teal-800 hover:underline tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>+91 {member.phone}</span>
                </a>
                <div className="text-slate-500 tabular-nums">
                  <span>{activeJobs} Assigned</span>
                  <span aria-hidden="true"> · </span>
                  <span>{completedJobs} Done</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminSmsPanel: React.FC = () => {
  const { smsLogs, smsConfig, updateSmsConfig, sendBulkUpcomingReminders } = useQuickCareStore();
  const [recipientFilter, setRecipientFilter] = useState<'All' | SmsRecipientType>('All');

  const filteredLogs = useMemo(() => {
    if (recipientFilter === 'All') return smsLogs;
    return smsLogs.filter((log) => log.recipientType === recipientFilter);
  }, [smsLogs, recipientFilter]);

  return (
    <div className="space-y-5">
      {/* Automation Settings & Bulk Reminder Trigger */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Automated SMS Engine · स्वचालित एसएमएस सूचनाएं
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Automatically notifies both Customer and Assigned Staff on bookings, assignments, status changes &amp; reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => sendBulkUpcomingReminders()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BellRing className="w-4 h-4 shrink-0" />
            <span>Send All Active Reminders · रिमाइंडर भेजें</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {(
            [
              {
                key: 'autoOnBooking' as const,
                title: 'Booking Confirmation SMS',
                sub: 'Instant customer receipt SMS',
              },
              {
                key: 'autoOnAssign' as const,
                title: 'Dual Staff Dispatch SMS',
                sub: 'Alert both customer & staff',
              },
              {
                key: 'autoOnStatusChange' as const,
                title: 'Status Update SMS',
                sub: 'Completed & cancelled alerts',
              },
              {
                key: 'includeFastingReminder' as const,
                title: 'Fasting Prep Note',
                sub: 'Add 6:30–8:30 AM fasting tip',
              },
            ] as const
          ).map((rule) => (
            <label
              key={rule.key}
              className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={smsConfig[rule.key]}
                onChange={(e) => updateSmsConfig({ [rule.key]: e.target.checked })}
                className="mt-0.5 w-4 h-4 accent-teal-700 rounded shrink-0"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900">{rule.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{rule.sub}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70">
          {(['All', 'Customer', 'Staff'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRecipientFilter(tab)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                recipientFilter === tab
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'All'
                ? `All SMS (${smsLogs.length})`
                : tab === 'Customer'
                ? `To Customers (${smsLogs.filter((l) => l.recipientType === 'Customer').length})`
                : `To Staff (${smsLogs.filter((l) => l.recipientType === 'Staff').length})`}
            </button>
          ))}
        </div>
      </div>

      {/* SMS Dispatch Feed */}
      <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
        {filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No SMS notifications logged yet.
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/50"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <MessageSquareText className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  <span className="font-mono font-bold text-slate-900">{log.bookingId}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      log.recipientType === 'Staff' ? 'text-amber-700' : 'text-teal-800'
                    }`}
                  >
                    {log.recipientType}: {log.recipientName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">+91 {log.recipientPhone}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">{log.eventType}</span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">{log.message}</p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {formatTimestamp(log.sentAt)}
                </span>
                <a
                  href={buildSmsDeepLink(log.recipientPhone, log.message)}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-200 text-xs font-semibold text-teal-800 transition-colors whitespace-nowrap"
                >
                  <Send className="w-3 h-3" />
                  <span>Open SIM SMS</span>
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
