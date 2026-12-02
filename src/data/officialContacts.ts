export interface ContactEntry {
  label: string;
  value: string;
  href?: string;
}

export const GEDUNG_SAKURA_MAPS_URL = 'https://maps.app.goo.gl/Fd6LZ4tiHJaWmLDV8';

export function normalizeBuildingName(building?: string | null): string {
  if (!building || building.trim().toLowerCase() === 'gedung seroja') {
    return 'Gedung Sakura';
  }
  return building;
}

export const PRODI_MI_CONTACTS: ContactEntry[] = [
  { label: 'Email', value: 'mi@polinela.ac.id', href: 'mailto:mi@polinela.ac.id' },
  { label: 'IG', value: 'mi_polinela', href: 'https://www.instagram.com/mi_polinela/' },
  { label: 'Facebook', value: 'Prodi MI Polinela', href: 'https://www.facebook.com/profile.php?id=61561266664602' },
  { label: 'TikTok', value: 'MI Polinela', href: 'https://vm.tiktok.com/ZS95NWGX46Ask-0vjSE/' },
  { label: 'Web', value: 'www.mi.polinela.ac.id', href: 'https://www.mi.polinela.ac.id' },
];

export const HIMA_MI_CONTACTS: ContactEntry[] = [
  { label: 'Gmail', value: 'pointer@polinela.ac.id', href: 'mailto:pointer@polinela.ac.id' },
  { label: 'IG', value: '@polinela_it_center', href: 'https://www.instagram.com/polinela_it_center/' },
];
