import { getTodayISO } from '../data/seedData';

export const BACKUP_APP_SIGNATURE = 'QuickCare_Services_Backup';
export const BACKUP_SCHEMA_VERSION = 1;
export const LAST_BACKUP_STORAGE_KEY = 'quickcare_last_backup_at_v1';

export const BACKUP_STORAGE_KEY_MAP = {
  bookings: 'quickcare_bookings_v1',
  categories: 'quickcare_categories_v1',
  services: 'quickcare_services_v1',
  customers: 'quickcare_customers_v1',
  staff: 'quickcare_staff_v1',
  shops: 'quickcare_shops_v1',
  promoCodes: 'quickcare_promo_codes_v1',
  partnerReferralCodes: 'quickcare_partner_referrals_v1',
  serviceAreas: 'quickcare_service_areas_v1',
  appSettings: 'quickcare_app_settings_v1',
  settlements: 'quickcare_settlements_v1',
  familyByMobile: 'quickcare_family_v1',
  walletsByMobile: 'quickcare_wallets_v1',
  smsLogs: 'quickcare_sms_v1',
  smsConfig: 'quickcare_sms_config_v1',
} as const;

export type BackupDataKey = keyof typeof BACKUP_STORAGE_KEY_MAP;

export interface QuickCareBackupPayload {
  app: typeof BACKUP_APP_SIGNATURE;
  version: number;
  exportedAt: string;
  counts: {
    bookings: number;
    categories: number;
    services: number;
    customers: number;
    staff: number;
    shops: number;
    promoCodes: number;
    serviceAreas: number;
  };
  data: Partial<Record<BackupDataKey, unknown>>;
}

function readLocalKey(storageKey: string): unknown {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return undefined;
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function getLastBackupTimestamp(): string | null {
  try {
    return window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function buildFullBackupPayload(): QuickCareBackupPayload {
  const data: Partial<Record<BackupDataKey, unknown>> = {};
  (Object.keys(BACKUP_STORAGE_KEY_MAP) as BackupDataKey[]).forEach((field) => {
    const val = readLocalKey(BACKUP_STORAGE_KEY_MAP[field]);
    if (val !== undefined) {
      data[field] = val;
    }
  });

  const arrayLen = (key: BackupDataKey): number =>
    Array.isArray(data[key]) ? (data[key] as unknown[]).length : 0;

  return {
    app: BACKUP_APP_SIGNATURE,
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    counts: {
      bookings: arrayLen('bookings'),
      categories: arrayLen('categories'),
      services: arrayLen('services'),
      customers: arrayLen('customers'),
      staff: arrayLen('staff'),
      shops: arrayLen('shops'),
      promoCodes: arrayLen('promoCodes'),
      serviceAreas: arrayLen('serviceAreas'),
    },
    data,
  };
}

export function downloadFullBackupJson(): {
  filename: string;
  exportedAt: string;
  payload: QuickCareBackupPayload;
} {
  const payload = buildFullBackupPayload();
  const today = getTodayISO();
  const filename = `QuickCare_Backup_${today}.json`;

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  try {
    window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, payload.exportedAt);
  } catch {
    // Ignore storage error
  }

  return { filename, exportedAt: payload.exportedAt, payload };
}

export function parseAndValidateBackupJson(
  rawText: string
): { ok: true; payload: QuickCareBackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON file. Please choose a valid QuickCare .json backup file.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup file format is unrecognized.' };
  }

  const candidate = parsed as Partial<QuickCareBackupPayload>;
  if (candidate.app !== BACKUP_APP_SIGNATURE) {
    return {
      ok: false,
      error:
        'This file is not a QuickCare Services backup. Please select a QuickCare_Backup_YYYY-MM-DD.json file.',
    };
  }

  if (!candidate.data || typeof candidate.data !== 'object') {
    return { ok: false, error: 'Backup file is missing its data payload.' };
  }

  const dataObj = candidate.data as Partial<Record<BackupDataKey, unknown>>;
  const arrayKeys: BackupDataKey[] = [
    'bookings',
    'categories',
    'services',
    'customers',
    'staff',
    'shops',
    'promoCodes',
    'serviceAreas',
    'settlements',
    'smsLogs',
  ];

  let recognizedKeys = 0;
  for (const key of Object.keys(BACKUP_STORAGE_KEY_MAP) as BackupDataKey[]) {
    const val = dataObj[key];
    if (val !== undefined) {
      if (arrayKeys.includes(key) && !Array.isArray(val)) {
        return {
          ok: false,
          error: `Backup file corrupted: "${key}" must be a list.`,
        };
      }
      recognizedKeys += 1;
    }
  }

  if (recognizedKeys === 0) {
    return {
      ok: false,
      error: 'Backup file contains no restorable QuickCare records.',
    };
  }

  const arrayLen = (key: BackupDataKey): number =>
    Array.isArray(dataObj[key]) ? (dataObj[key] as unknown[]).length : 0;

  return {
    ok: true,
    payload: {
      app: BACKUP_APP_SIGNATURE,
      version: typeof candidate.version === 'number' ? candidate.version : 1,
      exportedAt:
        typeof candidate.exportedAt === 'string'
          ? candidate.exportedAt
          : new Date().toISOString(),
      counts: {
        bookings: arrayLen('bookings'),
        categories: arrayLen('categories'),
        services: arrayLen('services'),
        customers: arrayLen('customers'),
        staff: arrayLen('staff'),
        shops: arrayLen('shops'),
        promoCodes: arrayLen('promoCodes'),
        serviceAreas: arrayLen('serviceAreas'),
      },
      data: dataObj,
    },
  };
}

export function applyBackupToLocalStorage(payload: QuickCareBackupPayload): number {
  let restoredKeys = 0;
  (Object.keys(BACKUP_STORAGE_KEY_MAP) as BackupDataKey[]).forEach((field) => {
    const val = payload.data[field];
    if (val !== undefined) {
      window.localStorage.setItem(BACKUP_STORAGE_KEY_MAP[field], JSON.stringify(val));
      restoredKeys += 1;
    }
  });
  try {
    window.localStorage.setItem('quickcare_superapp_seed_v1', '1');
  } catch {
    // Ignore storage error
  }
  return restoredKeys;
}
