import QRCode from 'qrcode';
import { APP_CONFIG } from '../config/appConfig';

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 220,
    margin: 2,
    color: {
      dark: '#0B3A53',
      light: '#FFFFFF',
    },
  });
}

export function buildK3QrPayload(type: 'APAR' | 'AREA', code: string, label: string): string {
  return JSON.stringify({
    app: APP_CONFIG.qrAppCode,
    instansi: APP_CONFIG.defaultCompanyName,
    tipe: type,
    kode: code,
    lokasi: label,
  });
}
