export type ResidenceSlug = "luca" | "oliver" | "audrey"
export type UpgradeSelection = { pool: boolean; terrace: boolean; kitchen: boolean; closets: boolean }
export type AvailableLot = { lotNumber: number; areaM2: number; sector: number; model: ResidenceSlug; landPrice: number; packagePrice: number }

export const landPricePerSquareMeter = 873
export const commercialPricing = {
  luca: { name: "Luca", baseHouse: 746544, startingPackage: 944715, pool: 41800, terrace: 17600, kitchen: 55000, closets: 8000 },
  oliver: { name: "Oliver", baseHouse: 990209, startingPackage: 1314092, pool: 60500, terrace: 22000, kitchen: 55000, closets: 8000 },
  audrey: { name: "Audrey", baseHouse: 1099687, startingPackage: 1424443, pool: 60500, terrace: 22000, kitchen: 55000, closets: 8000 },
} as const

export const availableLots: AvailableLot[] = [
  ...[20, 21, 22, 23, 24, 25, 31, 32, 35, 36].map((lotNumber): AvailableLot => ({ lotNumber, areaM2: 227, sector: 4, model: "luca", landPrice: 198171, packagePrice: 944715 })),
  { lotNumber: 5, areaM2: 432, sector: 1, model: "oliver", landPrice: 377136, packagePrice: 1367345 },
  { lotNumber: 6, areaM2: 482, sector: 2, model: "oliver", landPrice: 420786, packagePrice: 1410995 },
  { lotNumber: 11, areaM2: 375, sector: 3, model: "oliver", landPrice: 327375, packagePrice: 1317584 },
  { lotNumber: 12, areaM2: 376, sector: 3, model: "oliver", landPrice: 328248, packagePrice: 1318457 },
  { lotNumber: 13, areaM2: 472, sector: 3, model: "oliver", landPrice: 412056, packagePrice: 1402265 },
  { lotNumber: 14, areaM2: 451, sector: 3, model: "oliver", landPrice: 393723, packagePrice: 1383932 },
  { lotNumber: 15, areaM2: 371, sector: 3, model: "oliver", landPrice: 323883, packagePrice: 1314092 },
  { lotNumber: 2, areaM2: 464, sector: 1, model: "audrey", landPrice: 405072, packagePrice: 1504759 },
  { lotNumber: 7, areaM2: 496, sector: 2, model: "audrey", landPrice: 433008, packagePrice: 1532695 },
  { lotNumber: 8, areaM2: 524, sector: 2, model: "audrey", landPrice: 457452, packagePrice: 1557139 },
  { lotNumber: 9, areaM2: 412, sector: 2, model: "audrey", landPrice: 359676, packagePrice: 1459363 },
  { lotNumber: 10, areaM2: 589, sector: 2, model: "audrey", landPrice: 514197, packagePrice: 1613884 },
  { lotNumber: 16, areaM2: 372, sector: 3, model: "audrey", landPrice: 324756, packagePrice: 1424443 },
  { lotNumber: 17, areaM2: 372, sector: 3, model: "audrey", landPrice: 324756, packagePrice: 1424443 },
  { lotNumber: 18, areaM2: 407, sector: 3, model: "audrey", landPrice: 355311, packagePrice: 1454998 },
]

export const emptyUpgrades: UpgradeSelection = { pool: false, terrace: false, kitchen: false, closets: false }
export const formatAwg = (amount: number) => `AWG ${amount.toLocaleString("en-US")}`

export function getConfiguration(slug: ResidenceSlug, selection: UpgradeSelection) {
  const pricing = commercialPricing[slug]
  const upgrades: { label: string; price: number }[] = []
  if (selection.pool) upgrades.push({ label: "Private Pool", price: pricing.pool })
  if (selection.terrace) upgrades.push({ label: "Terrace", price: pricing.terrace })
  if (selection.kitchen) upgrades.push({ label: "Kitchen & Equipment", price: pricing.kitchen })
  if (selection.closets) upgrades.push({ label: "Closets", price: pricing.closets })
  return { slug, residence: pricing.name, startingPackage: pricing.startingPackage, upgrades, total: upgrades.reduce<number>((sum, upgrade) => sum + upgrade.price, pricing.startingPackage) }
}
export type Configuration = ReturnType<typeof getConfiguration>
