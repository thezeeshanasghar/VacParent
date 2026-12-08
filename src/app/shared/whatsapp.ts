import { isVaccinationCentreApp } from './brand';

// "WhatsApp the clinic" links. wa.me needs digits only in international form; clinic numbers are typed freehand.
export function whatsAppUrl(phone: any, message: string): string {
  if (isVaccinationCentreApp()) { return ''; }
  const first = String(phone || '').split(/[,\/;|]/)[0];
  let digits = first.replace(/\D/g, '');
  if (digits.indexOf('00') === 0) {
    digits = digits.substring(2);
  } else if (digits.charAt(0) === '0') {
    digits = '92' + digits.substring(1);
  } else if (digits.length === 10 && digits.charAt(0) === '3') {
    digits = '92' + digits;
  }
  return digits.length >= 10 ? 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message) : '';
}

export function openExternal(url: string): void {
  const bridge = (window as any).VpkDownload;
  if (bridge && bridge.openExternal && bridge.openExternal(url)) { return; } // phone app
  window.open(url, '_blank');
}
