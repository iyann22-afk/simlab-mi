export type FacilityLabCode = 'SW1' | 'SW2';

export const VERIFIED_FACILITY_SOURCE =
  'Transkripsi Spesifikasi Sistem dan Perangkat Lab Software Polinela-pembaruan-2026-12-03.pdf';

export const VERIFIED_PC_SPECIFICATIONS = {
  model: 'Acer Veriton X',
  processor: 'Intel Core i5-14400',
  memory: '8 GB',
  storage: '477 GB',
  graphics: 'Intel UHD Graphics 730',
  operatingSystem: 'Windows 11 Home Single Language 64-bit',
  monitor: 'Acer 21.5 inci',
} as const;

export const VERIFIED_LAB_FACILITIES = [
  {
    code: 'SW1',
    name: 'Laboratorium Software 1',
    computerCount: 10,
    switch: {
      model: 'TL-SG1024D',
      brand: 'TP-Link',
      quantity: 2,
      ports: 24,
    },
    television: {
      model: 'PLD 75UG5959',
      brand: 'Polytron',
      quantity: 1,
    },
  },
  {
    code: 'SW2',
    name: 'Laboratorium Software 2',
    computerCount: 30,
    switch: {
      model: 'TL-SG1048',
      brand: 'TP-Link',
      quantity: 2,
      ports: 48,
    },
    television: {
      model: 'PLD 75UG5959',
      brand: 'Polytron',
      quantity: 1,
    },
  },
] as const;

export const VERIFIED_SHARED_NETWORK = {
  router: {
    brand: 'Acer',
    model: 'AC-1200 Smart Dual-Band WiFi Router',
    ports: 4,
    quantity: null,
    laboratory: null,
  },
  internetProvider: 'Telekomunikasi Indonesia',
} as const;

export function summarizeVerifiedFacilities(labCode?: FacilityLabCode) {
  const labs = labCode
    ? VERIFIED_LAB_FACILITIES.filter((lab) => lab.code === labCode)
    : VERIFIED_LAB_FACILITIES;
  let computerCount = 0;
  let switchCount = 0;
  let televisionCount = 0;
  for (const lab of labs) {
    computerCount += lab.computerCount;
    switchCount += lab.switch.quantity;
    televisionCount += lab.television.quantity ?? 0;
  }

  return {
    computerCount,
    goodComputerCount: computerCount,
    switchCount,
    televisionCount,
    countedUnitCount: computerCount + switchCount + televisionCount,
  };
}
