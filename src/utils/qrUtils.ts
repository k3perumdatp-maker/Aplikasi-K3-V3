import QRCode from 'qrcode';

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
    app: '1TirtaPatriotK3',
    instansi: 'Perumda Air Minum Tirta Patriot',
    tipe: type,
    kode: code,
    lokasi: label,
  });
}
