import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Database,
  Download,
  Edit3,
  Image as ImageIcon,
  KeyRound,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Plus,
  QrCode,
  RotateCcw,
  Smartphone,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  QuickCareBackupPayload,
  applyBackupToLocalStorage,
  downloadFullBackupJson,
  getLastBackupTimestamp,
  parseAndValidateBackupJson,
} from '../lib/backupRestore';
import { compressImageFile, compressLogoFile } from '../lib/imageUtils';
import { formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  ADMIN_PIN,
  ServiceAreaConfig,
  isValidSixDigitPin,
  normalizeSixDigitPin,
} from '../types';
import { AdminSmsPanel } from './AdminServiceStaffPanels';
import { BrandLogoMark } from './BrandLogo';

export const AdminSettingsPanel: React.FC = () => {
  const {
    appSettings,
    updateAppSettings,
    promoCodes,
    addPromoCode,
    togglePromoCodeActive,
    deletePromoCode,
    serviceAreas,
    addServiceArea,
    updateServiceArea,
    toggleServiceAreaActive,
    deleteServiceArea,
    smsLogs,
    pushToast,
  } = useQuickCareStore();

  // Section 1: WhatsApp & UPI state
  const [waNumber, setWaNumber] = useState(appSettings.adminWhatsappNumber);
  const [upiId, setUpiId] = useState(appSettings.upiId);
  const [upiName, setUpiName] = useState(appSettings.upiName);
  const [upiQrImage, setUpiQrImage] = useState<string | undefined>(appSettings.upiQrImage);

  // Section 2: Express Fee, Free Home Visit Threshold & Cashback state
  const [expressFee, setExpressFee] = useState(String(appSettings.expressVisitFee));
  const [cashbackAmt, setCashbackAmt] = useState(String(appSettings.orderCashbackAmount));
  const [referralCashbackAmt, setReferralCashbackAmt] = useState(
    String(appSettings.referralCashbackAmount ?? 50)
  );
  const [freeVisitThreshold, setFreeVisitThreshold] = useState(
    String(appSettings.freeHomeVisitThreshold ?? 499)
  );
  const [standardVisitFee, setStandardVisitFee] = useState(
    String(appSettings.standardHomeVisitFee ?? 40)
  );

  // Promo Code Creator state
  const [showPromoForm, setShowPromoForm] = useState(false);
  const [promoForm, setPromoForm] = useState({
    code: '',
    type: 'flat' as 'flat' | 'percent',
    value: '50',
    maxDiscount: '150',
    minSubtotal: '100',
    labelEn: '',
    labelHi: '',
  });
  const [promoError, setPromoError] = useState('');

  // Serviceable Areas Manager state
  const [showAreaForm, setShowAreaForm] = useState(false);
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [areaForm, setAreaForm] = useState({
    labelEn: '',
    labelHi: '',
    defaultPincode: '813213',
    fee: '0',
    detail: '',
    active: true,
  });

  // Admin PIN Change state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');

  // Automated SMS sub-drawer toggle
  const [showSmsCenter, setShowSmsCenter] = useState(false);

  // Data Backup & Restore state
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => getLastBackupTimestamp());
  const [pendingRestore, setPendingRestore] = useState<{
    filename: string;
    payload: QuickCareBackupPayload;
  } | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  const handleDownloadFullBackup = () => {
    const { filename, exportedAt } = downloadFullBackupJson();
    setLastBackupAt(exportedAt);
    setRestoreError('');
    pushToast(
      'Full Backup Downloaded',
      `Saved ${filename} safely to your device.`,
      'teal'
    );
  };

  const handleSelectRestoreFile = (file: File) => {
    setRestoreError('');
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseAndValidateBackupJson(text);
      if (!result.ok) {
        setRestoreError(result.error);
        pushToast('Invalid Backup File', result.error, 'amber');
        return;
      }
      setPendingRestore({ filename: file.name, payload: result.payload });
    };
    reader.onerror = () => {
      setRestoreError('Could not read the selected file. Please try again.');
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    setIsRestoring(true);
    try {
      const restoredCount = applyBackupToLocalStorage(pendingRestore.payload);
      setPendingRestore(null);
      pushToast(
        'Backup Restored Successfully',
        `Restored ${restoredCount} data collections. Reloading app now...`,
        'teal'
      );
      window.setTimeout(() => {
        window.location.reload();
      }, 700);
    } catch {
      setIsRestoring(false);
      setRestoreError('Failed to write backup to LocalStorage (storage quota may be full).');
    }
  };

  const handleSaveGlobalPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = waNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      pushToast('Invalid WhatsApp Number', 'Enter a 10 or 12-digit WhatsApp number.', 'amber');
      return;
    }
    const normalizedWa = digits.length === 10 ? `91${digits}` : digits;
    setWaNumber(normalizedWa);
    updateAppSettings({
      adminWhatsappNumber: normalizedWa,
      upiId: upiId.trim() || appSettings.upiId,
      upiName: upiName.trim() || appSettings.upiName,
      upiQrImage,
    });
  };

  const handleQrFileUpload = async (file: File) => {
    try {
      const compressed = await compressImageFile(file, 640, 0.85);
      setUpiQrImage(compressed);
      updateAppSettings({ upiQrImage: compressed });
    } catch {
      pushToast('QR Upload Failed', 'Please select a valid PNG or JPG QR image.', 'amber');
    }
  };

  const handleClearQrImage = () => {
    setUpiQrImage(undefined);
    updateAppSettings({ upiQrImage: undefined });
  };

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const handleBrandLogoUpload = async (file: File) => {
    try {
      const base64Logo = await compressLogoFile(file, 256);
      updateAppSettings({ brandLogoImage: base64Logo });
      pushToast(
        'Brand Logo Updated',
        'Your custom logo is now live in the top header and login screens.',
        'teal'
      );
    } catch {
      pushToast('Logo Upload Failed', 'Please choose a valid PNG, JPG, WebP, or SVG image.', 'amber');
    }
  };

  const handleResetBrandLogo = () => {
    updateAppSettings({ brandLogoImage: undefined });
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
    pushToast(
      'Default Logo Restored',
      'Reverted to the built-in QuickCare vector shield logo.',
      'slate'
    );
  };

  const handleSaveFeesAndCashback = (e: React.FormEvent) => {
    e.preventDefault();
    updateAppSettings({
      expressVisitFee: Math.max(0, Math.round(Number(expressFee) || 0)),
      orderCashbackAmount: Math.max(0, Math.round(Number(cashbackAmt) || 0)),
      referralCashbackAmount: Math.max(0, Math.round(Number(referralCashbackAmt) || 0)),
      freeHomeVisitThreshold: Math.max(0, Math.round(Number(freeVisitThreshold) || 0)),
      standardHomeVisitFee: Math.max(0, Math.round(Number(standardVisitFee) || 0)),
    });
  };

  const handleAddPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = promoForm.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) {
      setPromoError('Enter a promo code (e.g. SAVE50).');
      return;
    }
    const val = Math.max(1, Math.round(Number(promoForm.value) || 0));
    const minSub = Math.max(0, Math.round(Number(promoForm.minSubtotal) || 0));
    const maxDisc =
      promoForm.type === 'percent'
        ? Math.max(1, Math.round(Number(promoForm.maxDiscount) || 150))
        : undefined;

    const autoLabelEn =
      promoForm.type === 'percent'
        ? `${val}% Off (up to ₹${maxDisc})`
        : `₹${val} Off on Orders ₹${minSub}+`;

    const res = addPromoCode({
      code: cleanCode,
      type: promoForm.type,
      value: val,
      maxDiscount: maxDisc,
      minSubtotal: minSub,
      labelEn: promoForm.labelEn.trim() || autoLabelEn,
      labelHi: promoForm.labelHi.trim() || autoLabelEn,
      active: true,
    });

    if (!res.ok) {
      setPromoError(res.error || 'Could not add promo code.');
      return;
    }
    setPromoError('');
    setShowPromoForm(false);
    setPromoForm({
      code: '',
      type: 'flat',
      value: '50',
      maxDiscount: '150',
      minSubtotal: '100',
      labelEn: '',
      labelHi: '',
    });
  };

  const openNewAreaForm = () => {
    setEditingAreaId(null);
    setAreaForm({
      labelEn: '',
      labelHi: '',
      defaultPincode: '813213',
      fee: '0',
      detail: '',
      active: true,
    });
    setShowAreaForm(true);
  };

  const openEditAreaForm = (area: ServiceAreaConfig) => {
    setEditingAreaId(area.id);
    setAreaForm({
      labelEn: area.labelEn,
      labelHi: area.labelHi,
      defaultPincode: area.defaultPincode,
      fee: String(area.fee),
      detail: area.detail,
      active: area.active,
    });
    setShowAreaForm(true);
  };

  const handleSaveArea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaForm.labelEn.trim()) return;
    const payload = {
      labelEn: areaForm.labelEn.trim(),
      labelHi: areaForm.labelHi.trim() || areaForm.labelEn.trim(),
      defaultPincode: areaForm.defaultPincode.replace(/\D/g, '').slice(0, 6) || '813213',
      fee: Math.max(0, Math.round(Number(areaForm.fee) || 0)),
      detail: areaForm.detail.trim(),
      active: areaForm.active,
    };

    if (editingAreaId) {
      updateServiceArea({ id: editingAreaId, ...payload });
    } else {
      addServiceArea(payload);
    }
    setShowAreaForm(false);
    setEditingAreaId(null);
  };

  const handleChangeAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setPinSuccess('');
    const activePin = normalizeSixDigitPin(appSettings.adminPin, ADMIN_PIN);
    const cleanCurrent = currentPin.replace(/\D/g, '').slice(0, 6);
    if (cleanCurrent !== activePin) {
      setPinError('Current 6-digit Admin PIN is incorrect.');
      return;
    }
    const cleanNew = newPin.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanNew)) {
      setPinError('New Admin PIN must be exactly 6 numeric digits.');
      return;
    }
    if (cleanNew !== confirmPin.replace(/\D/g, '').slice(0, 6)) {
      setPinError('New 6-digit PIN and confirmation do not match.');
      return;
    }
    updateAppSettings({ adminPin: cleanNew });
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinSuccess('6-digit Admin PIN updated successfully. Use the new PIN on your next login.');
  };

  return (
    <div className="space-y-6">
      {/* SECTION 0: BRAND LOGO & HEADER IDENTITY */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Brand Logo &amp; Header Identity · ब्रांड लोगो सेटिंग्स
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload your custom business logo (PNG, JPG, WebP, or SVG) to sync live across the top header and login screens.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#0f766e] hover:bg-teal-800 text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors">
              <Upload className="w-4 h-4 shrink-0" />
              <span>Change Brand Logo</span>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleBrandLogoUpload(file);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={handleResetBrandLogo}
              disabled={!appSettings.brandLogoImage}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed text-slate-700 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Reset to Default Logo</span>
            </button>
          </div>
        </div>

        {/* Live Header Logo Preview */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark sizeClassName="h-8 w-8" />
            <div>
              <p className="font-display text-base font-extrabold tracking-tight text-[#0f766e] leading-tight">
                QuickCare
              </p>
              <p className="text-[11px] font-medium text-slate-500 leading-tight">
                Live Header Preview · Sultanganj
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            Active mark:{' '}
            <strong className="text-slate-900">
              {appSettings.brandLogoImage
                ? 'Custom Uploaded Image (Saved in LocalStorage)'
                : 'Default QuickCare Vector SVG Shield'}
            </strong>
          </p>
        </div>
      </section>

      {/* SECTION 1: WHATSAPP & UPI PAYMENT CONTROLS */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Admin WhatsApp &amp; UPI Payment Settings · व्हाट्सएप व यूपीआई सेटिंग्स
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes apply instantly across Customer Checkout, Booking Confirmation, and Advance UPI QR screens.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveGlobalPayment} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Desk WhatsApp Number (with 91) *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={waNumber}
                  onChange={(e) => setWaNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="919876543210"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Customers send WhatsApp bookings directly to this number.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business UPI ID *
                </label>
                <input
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="quickcare.sultanganj@okaxis"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UPI Payee / Business Display Name *
              </label>
              <input
                type="text"
                required
                value={upiName}
                onChange={(e) => setUpiName(e.target.value)}
                placeholder="QuickCare Services Sultanganj"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Save WhatsApp &amp; UPI Settings</span>
            </button>
          </div>

          {/* Custom UPI QR Upload Card */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col items-center justify-between gap-3 text-center">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <QrCode className="w-4 h-4 text-teal-700" />
              <span>Checkout UPI QR Code</span>
            </div>

            {upiQrImage ? (
              <img
                src={upiQrImage}
                alt="Custom Business UPI QR"
                className="w-32 h-32 rounded-xl object-contain bg-white border border-slate-200 p-1"
              />
            ) : (
              <div className="w-32 h-32 rounded-xl border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center p-2 text-[11px] text-slate-500">
                <QrCode className="w-8 h-8 text-teal-700 mb-1" />
                <span>Auto-generated QR active</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <label className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-white border border-slate-300 hover:border-teal-600 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-teal-700" />
                <span>{upiQrImage ? 'Change QR' : 'Upload QR'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleQrFileUpload(f);
                  }}
                />
              </label>
              {upiQrImage && (
                <button
                  type="button"
                  onClick={handleClearQrImage}
                  className="min-h-[34px] px-2.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </form>
      </section>

      {/* SECTION 2: EXPRESS FEE, CASHBACK & PROMO CODE MANAGER */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Offers, Home Visit Fee &amp; Referral Cashback · ऑफर, विजिट शुल्क व कैशबैक
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure Free Home Visit threshold, standard visit charge, Express 60-Min fee, order/referral cashback, and promo codes.
              </p>
            </div>
          </div>
        </div>

        {/* Express 60-Min Fee, Free Home Visit & Cashback Form */}
        <form
          onSubmit={handleSaveFeesAndCashback}
          className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Free Home Visit Above (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={freeVisitThreshold}
                onChange={(e) => setFreeVisitThreshold(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Standard Home Visit Fee (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={standardVisitFee}
                onChange={(e) => setStandardVisitFee(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-red-600" />
                  <span>Express 60-Min Fee (₹)</span>
                </span>
              </label>
              <input
                type="number"
                min={0}
                required
                value={expressFee}
                onChange={(e) => setExpressFee(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Order Cashback (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={cashbackAmt}
                onChange={(e) => setCashbackAmt(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refer &amp; Earn Bonus (₹ each)
              </label>
              <input
                type="number"
                min={0}
                required
                value={referralCashbackAmt}
                onChange={(e) => setReferralCashbackAmt(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-slate-500">
              Orders below ₹{freeVisitThreshold || 0} pay ₹{standardVisitFee || 0} home visit fee · Referrer &amp; new customer each earn ₹{referralCashbackAmt || 0} on completion.
            </p>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Update Fees &amp; Cashback</span>
            </button>
          </div>
        </form>

        {/* Promo Codes Manager */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">
              Promo Codes · प्रोमो कोड ({promoCodes.length})
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowPromoForm((v) => !v);
                setPromoError('');
              }}
              className="inline-flex items-center gap-1 min-h-[36px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              {showPromoForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showPromoForm ? 'Close' : 'Add Promo Code'}</span>
            </button>
          </div>

          {showPromoForm && (
            <form
              onSubmit={handleAddPromo}
              className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Promo Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={promoForm.code}
                    onChange={(e) => {
                      setPromoForm((f) => ({ ...f, code: e.target.value.toUpperCase() }));
                      setPromoError('');
                    }}
                    placeholder="e.g. FESTIVE75"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm uppercase focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={promoForm.type}
                    onChange={(e) =>
                      setPromoForm((f) => ({
                        ...f,
                        type: e.target.value as 'flat' | 'percent',
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  >
                    <option value="flat">Flat ₹ Off</option>
                    <option value="percent">Percent % Off</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {promoForm.type === 'percent' ? 'Discount (%) *' : 'Discount (₹) *'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={promoForm.value}
                    onChange={(e) => setPromoForm((f) => ({ ...f, value: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Min Order (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={promoForm.minSubtotal}
                    onChange={(e) =>
                      setPromoForm((f) => ({ ...f, minSubtotal: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {promoForm.type === 'percent' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Max Discount Cap (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={promoForm.maxDiscount}
                      onChange={(e) =>
                        setPromoForm((f) => ({ ...f, maxDiscount: e.target.value }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                )}
                <div className={promoForm.type === 'percent' ? 'sm:col-span-2' : 'sm:col-span-3'}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Offer Label (Optional)
                  </label>
                  <input
                    type="text"
                    value={promoForm.labelEn}
                    onChange={(e) => setPromoForm((f) => ({ ...f, labelEn: e.target.value }))}
                    placeholder="e.g. ₹75 Off on Lab Tests ₹300+"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              {promoError && <p className="text-xs font-semibold text-red-700">{promoError}</p>}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Create Promo Code</span>
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {promoCodes.map((promo) => (
              <div
                key={promo.code}
                className={`rounded-xl border p-3.5 flex items-start justify-between gap-2 ${
                  promo.active
                    ? 'border-slate-200 bg-white'
                    : 'border-slate-200 bg-slate-50 opacity-70'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-teal-800">{promo.code}</span>
                    <button
                      type="button"
                      onClick={() => togglePromoCodeActive(promo.code)}
                      className={`text-[11px] font-bold cursor-pointer hover:underline ${
                        promo.active ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {promo.active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700">{promo.labelEn}</p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {promo.type === 'percent'
                      ? `${promo.value}% (max ${formatINR(promo.maxDiscount || 150)})`
                      : `Flat ${formatINR(promo.value)}`}{' '}
                    · Min {formatINR(promo.minSubtotal)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => deletePromoCode(promo.code)}
                  aria-label={`Delete promo ${promo.code}`}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: SERVICEABLE AREAS & PINCODES MANAGER */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Serviceable Areas &amp; Visit Fees · सेवा क्षेत्र व विजिट शुल्क ({serviceAreas.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Add villages, towns, or pincodes and customize doorstep visit fees shown at checkout.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewAreaForm}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Area / Village</span>
          </button>
        </div>

        {showAreaForm && (
          <form
            onSubmit={handleSaveArea}
            className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-teal-900">
                {editingAreaId ? 'Edit Service Area' : 'Add New Serviceable Area / Village'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAreaForm(false);
                  setEditingAreaId(null);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Area / Town Name *
                </label>
                <input
                  type="text"
                  required
                  value={areaForm.labelEn}
                  onChange={(e) => setAreaForm((f) => ({ ...f, labelEn: e.target.value }))}
                  placeholder="e.g. Asarganj Market (+₹30 Visit Fee)"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Pincode *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={areaForm.defaultPincode}
                  onChange={(e) =>
                    setAreaForm((f) => ({
                      ...f,
                      defaultPincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                  placeholder="813213"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Visit Fee (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={areaForm.fee}
                  onChange={(e) => setAreaForm((f) => ({ ...f, fee: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hindi Label (Optional)
                </label>
                <input
                  type="text"
                  value={areaForm.labelHi}
                  onChange={(e) => setAreaForm((f) => ({ ...f, labelHi: e.target.value }))}
                  placeholder="उदा. असरगंज बाज़ार (+₹30 विजिट शुल्क)"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Covered Landmarks / Villages
                </label>
                <input
                  type="text"
                  value={areaForm.detail}
                  onChange={(e) => setAreaForm((f) => ({ ...f, detail: e.target.value }))}
                  placeholder="e.g. Main Bazar, Bus Stand, Nearby Tola"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{editingAreaId ? 'Save Area Changes' : 'Add Service Area'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
          {serviceAreas.map((area) => (
            <div
              key={area.id}
              className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                area.active ? 'bg-white' : 'bg-slate-50 opacity-70'
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900">{area.labelEn}</p>
                  <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums">
                    PIN {area.defaultPincode}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-800 tabular-nums">
                    · {area.fee === 0 ? 'Free Visit' : `${formatINR(area.fee)} Visit Fee`}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleServiceAreaActive(area.id)}
                    className={`text-[11px] font-bold cursor-pointer hover:underline ${
                      area.active ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {area.active ? 'Active' : 'Inactive'}
                  </button>
                </div>
                {area.detail && <p className="text-xs text-slate-500">{area.detail}</p>}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditAreaForm(area)}
                  aria-label={`Edit area ${area.labelEn}`}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 hover:text-teal-800 hover:bg-teal-50 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteServiceArea(area.id)}
                  disabled={serviceAreas.length <= 1}
                  aria-label={`Delete area ${area.labelEn}`}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: ADMIN SECURITY (CHANGE ADMIN PIN) */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Admin Security · एडमिन पिन बदलें
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Default Admin PIN is <span className="font-mono font-bold">123456</span>. Change it anytime to a new 6-digit numeric PIN to secure your Super Admin panel.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleChangeAdminPin}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current 6-Digit PIN *
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={currentPin}
              onChange={(e) => {
                setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                setPinError('');
                setPinSuccess('');
              }}
              placeholder="••••••"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.3em] tabular-nums focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New 6-Digit PIN *
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={newPin}
              onChange={(e) => {
                setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                setPinError('');
                setPinSuccess('');
              }}
              placeholder="••••••"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.3em] tabular-nums focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm 6-Digit PIN *
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={confirmPin}
              onChange={(e) => {
                setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                setPinError('');
                setPinSuccess('');
              }}
              placeholder="••••••"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.3em] tabular-nums focus:outline-none focus:border-teal-700"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
          >
            Update Admin PIN
          </button>
        </form>

        {pinError && <p className="text-xs font-semibold text-red-700">{pinError}</p>}
        {pinSuccess && <p className="text-xs font-semibold text-emerald-700">{pinSuccess}</p>}
      </section>

      {/* SECTION 4B: SHOW / HIDE APK & PROJECT DOWNLOAD OPTION */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                APK &amp; Project Download Button · डाउनलोड बटन कंट्रोल
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Hide or show the <strong>APK</strong> (GitHub ZIP &amp; Netlify HTML Download) button in the Admin Panel top bar.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={appSettings.showApkDownloadButton !== false}
            onClick={() => {
              const nextVisible = appSettings.showApkDownloadButton === false;
              updateAppSettings({ showApkDownloadButton: nextVisible });
              pushToast(
                nextVisible ? 'Download Button Visible' : 'Download Button Hidden',
                nextVisible
                  ? 'APK & Project Download button is now shown in the Admin header.'
                  : 'APK & Project Download button is now hidden from the Admin header.',
                'teal'
              );
            }}
            className="inline-flex items-center justify-between sm:justify-start gap-3 min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
              {appSettings.showApkDownloadButton !== false ? 'Visible · दिख रहा है' : 'Hidden · छुपा हुआ है'}
            </span>
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                appSettings.showApkDownloadButton !== false ? 'bg-teal-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                  appSettings.showApkDownloadButton !== false ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </div>
      </section>

      {/* SECTION 5: DATA BACKUP & RESTORE */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Data Backup &amp; Restore · डेटा बैकअप व रिस्टोर
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Download a full JSON backup of all Bookings, Categories, Services, Customers, Staff, Shops, Promo Codes, Areas, Wallets, and App Settings, or restore from a previous backup file.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadFullBackup}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download Full Backup (.json)</span>
          </button>

          <label className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 hover:border-teal-600 text-slate-800 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer">
            <Upload className="w-4 h-4 text-teal-700 shrink-0" />
            <span>Restore Backup (.json)</span>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleSelectRestoreFile(file);
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {restoreError && (
          <p role="alert" className="text-xs font-semibold text-red-700">
            {restoreError}
          </p>
        )}

        {/* Last Backup Downloaded Indicator */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <Clock className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              <strong className="text-slate-900">Last Backup Downloaded:</strong>{' '}
              {lastBackupAt ? (
                <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                  {formatTimestamp(lastBackupAt)}
                </span>
              ) : (
                <span className="font-semibold text-amber-700">
                  No backup downloaded yet — take weekly backups for safety
                </span>
              )}
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Saved locally · Weekly backup recommended
          </span>
        </div>
      </section>

      {/* SECTION 6: AUTOMATED SMS AUTOMATION & LOGS */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSmsCenter((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <MessageSquareText className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Automated SMS Triggers &amp; Delivery Logs ({smsLogs.length})
              </p>
              <p className="text-xs text-slate-500">
                Configure automatic booking/assignment SMS alerts and view message history
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-teal-800 shrink-0">
            {showSmsCenter ? 'Hide SMS Center' : 'Open SMS Center'}
          </span>
        </button>

        {showSmsCenter && (
          <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/50">
            <AdminSmsPanel />
          </div>
        )}
      </section>

      {/* RESTORE CONFIRMATION MODAL */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => !isRestoring && setPendingRestore(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="restore-confirm-title"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 id="restore-confirm-title" className="text-base font-bold text-slate-900">
                  Restore Backup Data?
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  This will overwrite current app data with the backup file. Continue?
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">File</span>
                <span className="font-mono font-semibold text-slate-900 truncate">
                  {pendingRestore.filename}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Exported At</span>
                <span className="font-mono text-slate-800 tabular-nums">
                  {formatTimestamp(pendingRestore.payload.exportedAt)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 font-mono tabular-nums text-[11px] text-slate-700">
                <span>Bookings: <strong>{pendingRestore.payload.counts.bookings}</strong></span>
                <span>Customers: <strong>{pendingRestore.payload.counts.customers}</strong></span>
                <span>Services: <strong>{pendingRestore.payload.counts.services}</strong></span>
                <span>Staff: <strong>{pendingRestore.payload.counts.staff}</strong></span>
                <span>Shops: <strong>{pendingRestore.payload.counts.shops}</strong></span>
                <span>Promos: <strong>{pendingRestore.payload.counts.promoCodes}</strong></span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isRestoring}
                onClick={() => setPendingRestore(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRestoring}
                onClick={handleConfirmRestore}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isRestoring ? 'Restoring...' : 'Yes, Restore Backup'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
