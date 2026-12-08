// Which brand a parent sees. "Vaccine.pk" is Doctor 1's own brand: every other doctor's parents see
// Vaccination Centre and get no contact buttons, so no doctor feels Vaccine.pk is taking their clients.
// Unknown doctor = Vaccination Centre.
export const DOCTOR1_KEY = 'IsDoctor1'; // kept in Ionic Storage, so signing out clears it

export const VPK_LOGO = 'assets/vaccine-pk-logo.png';
export const VC_LOGO = 'assets/vaccination-centre-logo.png';

// Before sign-in the doctor is not known, so the logo follows the app that is installed.
export function appLogo(): string {
  return isVaccinationCentreApp() ? VC_LOGO : VPK_LOGO;
}

// The Vaccination Centre phone app never shows Vaccine.pk or contact buttons, whoever signs in.
export function isVaccinationCentreApp(): boolean {
  const bridge = (window as any).VpkDownload;
  return !!(bridge && bridge.packageName && bridge.packageName() === 'com.vaccinationcentre.app');
}
