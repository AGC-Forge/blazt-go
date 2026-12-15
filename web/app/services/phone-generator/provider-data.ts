export interface ProviderConfig {
  /** Nama provider (lowercase key) */
  key: string
  /** Label yang ditampilkan ke user */
  label: string
  /** Prefix lokal (diawali 0) */
  prefixes: string[]
  /** Panjang subscriber (digit setelah prefix, tanpa 0) */
  subscriberLengths: number[]
}

/**
 * Data provider per negara.
 * Key = ISO alpha-2 (uppercase), value = array provider.
 */
export const countryProviders: Record<string, ProviderConfig[]> = {
  ID: [
    {
      key: 'telkomsel',
      label: 'Telkomsel',
      prefixes: ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'],
      subscriberLengths: [7, 8],
    },
    {
      key: 'indosat',
      label: 'Indosat Ooredoo',
      prefixes: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'],
      subscriberLengths: [7, 8],
    },
    {
      key: 'xl',
      label: 'XL Axiata',
      prefixes: ['0817', '0818', '0819', '0859', '0877', '0878'],
      subscriberLengths: [7, 8],
    },
    {
      key: 'axis',
      label: 'AXIS',
      prefixes: ['0831', '0832', '0833', '0838'],
      subscriberLengths: [7, 8],
    },
    {
      key: 'tri',
      label: 'Tri (3)',
      prefixes: ['0895', '0896', '0897', '0898', '0899'],
      subscriberLengths: [7, 8],
    },
    {
      key: 'smartfren',
      label: 'Smartfren',
      prefixes: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'],
      subscriberLengths: [7, 8],
    },
  ],
  US: [
    {
      key: 'att',
      label: 'AT&T',
      prefixes: ['212', '213', '310', '312', '404', '415', '469', '713', '786', '917'],
      subscriberLengths: [8],
    },
    {
      key: 'verizon',
      label: 'Verizon',
      prefixes: ['201', '202', '215', '347', '480', '512', '617', '646', '702', '914'],
      subscriberLengths: [8],
    },
    {
      key: 'tmobile',
      label: 'T-Mobile',
      prefixes: ['206', '253', '305', '323', '425', '602', '650', '703', '818', '929'],
      subscriberLengths: [8],
    },
    {
      key: 'mint',
      label: 'Mint Mobile',
      prefixes: ['214', '303', '407', '503', '619', '720', '832', '949'],
      subscriberLengths: [8],
    },
    {
      key: 'metro',
      label: 'Metro by T-Mobile',
      prefixes: ['313', '346', '470', '678', '754', '813', '954'],
      subscriberLengths: [8],
    },
    {
      key: 'cricket',
      label: 'Cricket Wireless',
      prefixes: ['210', '281', '443', '510', '609', '773', '901'],
      subscriberLengths: [8],
    },
  ],
}

/** Ambil daftar provider untuk suatu negara (default: kosong) */
export function getProvidersForCountry(isoCode: string): ProviderConfig[] {
  return countryProviders[isoCode.toUpperCase()] ?? []
}

/** Cari provider berdasarkan negara + key */
export function findProvider(isoCode: string, providerKey: string): ProviderConfig | undefined {
  return getProvidersForCountry(isoCode).find((p) => p.key === providerKey.toLowerCase())
}
