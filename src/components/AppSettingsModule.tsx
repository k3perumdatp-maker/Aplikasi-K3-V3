import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Image, RotateCcw, Save } from 'lucide-react';
import { APP_CONFIG, resetAppConfig, updateAppConfig } from '../config/appConfig';
import { firebaseProjectId } from '../firebase';
import { USER_ROLES_LIST } from '../types/k3';

interface AppSettingsModuleProps {
  isAdmin: boolean;
  tenantCompanyName: string;
}

export function AppSettingsModule({ isAdmin, tenantCompanyName }: AppSettingsModuleProps) {
  const [appName, setAppName] = useState(APP_CONFIG.appName);
  const [companyName, setCompanyName] = useState(
    tenantCompanyName || APP_CONFIG.defaultCompanyName
  );
  const [subtitle, setSubtitle] = useState(APP_CONFIG.subtitle);
  const [logoUrl, setLogoUrl] = useState(APP_CONFIG.defaultLogoUrl);
  const [faviconUrl, setFaviconUrl] = useState(APP_CONFIG.faviconUrl);
  const [primaryColor, setPrimaryColor] = useState(APP_CONFIG.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(APP_CONFIG.secondaryColor);
  const [accentColor, setAccentColor] = useState(APP_CONFIG.accentColor);
  const [footerText, setFooterText] = useState(APP_CONFIG.footerText);
  const [usageYear, setUsageYear] = useState(APP_CONFIG.usageYear);
  const [companyAddress, setCompanyAddress] = useState(APP_CONFIG.companyAddress);
  const [companyEmail, setCompanyEmail] = useState(APP_CONFIG.companyEmail);
  const [companyPhone, setCompanyPhone] = useState(APP_CONFIG.companyPhone);
  const [companyWebsite, setCompanyWebsite] = useState(APP_CONFIG.companyWebsite);
  const [roleLabels, setRoleLabels] = useState<Record<string, string>>(
    { ...APP_CONFIG.roleLabels }
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setAppName(APP_CONFIG.appName);
    setCompanyName(tenantCompanyName || APP_CONFIG.defaultCompanyName);
    setSubtitle(APP_CONFIG.subtitle);
    setLogoUrl(APP_CONFIG.defaultLogoUrl);
    setFaviconUrl(APP_CONFIG.faviconUrl);
    setPrimaryColor(APP_CONFIG.primaryColor);
    setSecondaryColor(APP_CONFIG.secondaryColor);
    setAccentColor(APP_CONFIG.accentColor);
    setFooterText(APP_CONFIG.footerText);
    setUsageYear(APP_CONFIG.usageYear);
    setCompanyAddress(APP_CONFIG.companyAddress);
    setCompanyEmail(APP_CONFIG.companyEmail);
    setCompanyPhone(APP_CONFIG.companyPhone);
    setCompanyWebsite(APP_CONFIG.companyWebsite);
    setRoleLabels({ ...APP_CONFIG.roleLabels });
  }, [tenantCompanyName]);

  const handleLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 1024 * 1024) {
      alert('Ukuran logo maksimal 1 MB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isAdmin) return;
    updateAppConfig({
      appName: appName.trim() || 'Guardika K3 V1.1',
      defaultCompanyName: companyName.trim() || 'PT Contoh Nusantara',
      subtitle: subtitle.trim(),
      defaultLogoUrl: logoUrl.trim(),
      faviconUrl: faviconUrl.trim(),
      primaryColor,
      secondaryColor,
      accentColor,
      footerText: footerText.trim(),
      usageYear: usageYear.trim(),
      companyAddress: companyAddress.trim(),
      companyEmail: companyEmail.trim(),
      companyPhone: companyPhone.trim(),
      companyWebsite: companyWebsite.trim(),
      roleLabels,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  const handleReset = () => {
    if (!window.confirm('Kembalikan pengaturan aplikasi ke default?')) return;
    resetAppConfig();
    setAppName(APP_CONFIG.appName);
    setCompanyName(tenantCompanyName || APP_CONFIG.defaultCompanyName);
    setSubtitle(APP_CONFIG.subtitle);
    setLogoUrl(APP_CONFIG.defaultLogoUrl);
    setFaviconUrl(APP_CONFIG.faviconUrl);
    setPrimaryColor(APP_CONFIG.primaryColor);
    setSecondaryColor(APP_CONFIG.secondaryColor);
    setAccentColor(APP_CONFIG.accentColor);
    setFooterText(APP_CONFIG.footerText);
    setUsageYear(APP_CONFIG.usageYear);
    setCompanyAddress(APP_CONFIG.companyAddress);
    setCompanyEmail(APP_CONFIG.companyEmail);
    setCompanyPhone(APP_CONFIG.companyPhone);
    setCompanyWebsite(APP_CONFIG.companyWebsite);
    setRoleLabels({ ...APP_CONFIG.roleLabels });
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#0B3A53]">Pengaturan Aplikasi</h2>
        <p className="text-xs text-slate-500">Ubah identitas aplikasi, nama perusahaan, dan logo.</p>
        <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Firebase Project aktif: <strong>{firebaseProjectId}</strong>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-3xl rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Nama Aplikasi</span>
            <input
              value={appName}
              onChange={(event) => setAppName(event.target.value)}
              disabled={!isAdmin}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Nama Perusahaan / PT</span>
            <input
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              disabled
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </label>
          <label className="block space-y-1 md:col-span-2">
            <span className="text-xs font-semibold text-slate-700">Subjudul</span>
            <input
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              disabled={!isAdmin}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Alamat Perusahaan</span>
            <input value={companyAddress} onChange={(event) => setCompanyAddress(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Email Perusahaan</span>
            <input type="email" value={companyEmail} onChange={(event) => setCompanyEmail(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Nomor Kontak</span>
            <input value={companyPhone} onChange={(event) => setCompanyPhone(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Website Perusahaan</span>
            <input value={companyWebsite} onChange={(event) => setCompanyWebsite(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Footer Aplikasi</span>
            <input value={footerText} onChange={(event) => setFooterText(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Tahun Penggunaan</span>
            <input value={usageYear} onChange={(event) => setUsageYear(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <div className="md:col-span-2 rounded-lg border border-slate-200 p-4">
            <div className="mb-3">
              <p className="text-xs font-semibold text-slate-700">Judul Peran pada Matriks Kewenangan</p>
              <p className="mt-1 text-[11px] text-slate-500">Judul dapat disesuaikan tanpa mengubah hak akses teknis RBAC.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {USER_ROLES_LIST.map((roleName) => (
                <label key={roleName} className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600">{roleName}</span>
                  <input
                    value={roleLabels[roleName] || roleName}
                    onChange={(event) =>
                      setRoleLabels((current) => ({
                        ...current,
                        [roleName]: event.target.value,
                      }))
                    }
                    disabled={!isAdmin}
                    maxLength={80}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </label>
              ))}
            </div>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">URL Favicon</span>
            <input value={faviconUrl} onChange={(event) => setFaviconUrl(event.target.value)} disabled={!isAdmin} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">Utama</span><input type="color" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} disabled={!isAdmin} className="h-10 w-full rounded border border-slate-300 p-1" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">Sekunder</span><input type="color" value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} disabled={!isAdmin} className="h-10 w-full rounded border border-slate-300 p-1" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">Aksen</span><input type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} disabled={!isAdmin} className="h-10 w-full rounded border border-slate-300 p-1" /></label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-4 items-center border-t border-slate-100 pt-5">
          <div className="h-36 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
            {logoUrl ? (
              <img src={logoUrl} alt="Pratinjau logo aplikasi" className="max-h-32 max-w-32 object-contain" />
            ) : (
              <Image className="w-8 h-8 text-slate-300" />
            )}
          </div>
          <label className="block space-y-2">
            <span className="text-xs font-semibold text-slate-700">Logo Aplikasi</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleLogo}
              disabled={!isAdmin}
              className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"
            />
            <p className="text-[11px] text-slate-400">Format PNG, JPG, WEBP, atau SVG. Maksimal 1 MB.</p>
          </label>
        </div>

        {isAdmin ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={handleReset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700">
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#0B3A53] px-5 py-2 text-xs font-semibold text-white">
              <Save className="w-3.5 h-3.5" /> Simpan Pengaturan
            </button>
            {saved && <span className="self-center text-xs font-semibold text-emerald-700">Tersimpan</span>}
          </div>
        ) : (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">Hanya Administrator yang dapat mengubah pengaturan aplikasi.</p>
        )}
      </form>
    </div>
  );
}
