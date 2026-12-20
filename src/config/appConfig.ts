export interface AppConfig {
  appName: string;
  defaultCompanyName: string;
  subtitle: string;
  adminEmailDefault: string;
  supportWhatsApp: string;
  supportWhatsAppDisplay: string;
  defaultLogoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  moduleName: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  companyWebsite: string;
  footerText: string;
  usageYear: string;
  qrAppCode: string;
  roleLabels: Record<string, string>;
}

const BASE_APP_CONFIG: AppConfig = {
  appName: import.meta.env.VITE_APP_NAME || 'Guardika K3 V1.1',
  defaultCompanyName: import.meta.env.VITE_COMPANY_NAME || 'Perusahaan',
  subtitle: 'Sistem Manajemen Keselamatan dan Kesehatan Kerja',
  adminEmailDefault: import.meta.env.VITE_ADMIN_BOOTSTRAP_EMAIL || '',
  supportWhatsApp: '',
  supportWhatsAppDisplay: '',
  defaultLogoUrl: import.meta.env.VITE_APP_LOGO_URL || '/assets/guardika-k3.webp',
  faviconUrl: import.meta.env.VITE_APP_FAVICON_URL || '/favicon.ico',
  primaryColor: import.meta.env.VITE_PRIMARY_COLOR || '#0B3A53',
  secondaryColor: import.meta.env.VITE_SECONDARY_COLOR || '#0EA5E9',
  accentColor: import.meta.env.VITE_ACCENT_COLOR || '#F59E0B',
  moduleName: 'Sistem Manajemen K3',
  companyAddress: '',
  companyEmail: '',
  companyPhone: '',
  companyWebsite: '',
  footerText: 'Guardika K3 V1.1',
  usageYear: String(new Date().getFullYear()),
  qrAppCode: 'GuardikaK3',
  roleLabels: {
    'Administrator': 'Administrator',
    'Penanggung Jawab K3': 'Penanggung Jawab K3',
    'Ketua Tim K3': 'Ketua Tim K3',
    'Sekretaris Tim K3': 'Sekretaris Tim K3',
    'Koordinator': 'Koordinator',
    'Anggota Tim K3': 'Anggota Tim K3',
    'Kepala Unit': 'Kepala Unit',
    'Direksi / Manajemen': 'Direksi / Manajemen',
  },
};

const STORAGE_KEY = 'guardika_k3_app_settings';

function readSavedConfig(): Partial<AppConfig> {
  if (typeof window === 'undefined') return {};
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return {};
    const config = JSON.parse(saved) as Partial<AppConfig>;
    if (config.appName === 'Guardika K3') config.appName = 'Guardika K3 V1.1';
    if (config.footerText === 'Guardika K3') config.footerText = 'Guardika K3 V1.1';
    return config;
  } catch {
    return {};
  }
}

export const APP_CONFIG: AppConfig = {
  ...BASE_APP_CONFIG,
  ...readSavedConfig(),
};

export function updateAppConfig(updates: Partial<AppConfig>): void {
  Object.assign(APP_CONFIG, updates);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(APP_CONFIG));
    window.dispatchEvent(new CustomEvent('guardika-app-config-change'));
  }
}

export function resetAppConfig(): void {
  Object.assign(APP_CONFIG, BASE_APP_CONFIG);
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('guardika-app-config-change'));
  }
}
