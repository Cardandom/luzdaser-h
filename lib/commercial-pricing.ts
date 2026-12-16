export const residenceModels = ["luca", "oliver", "audrey"] as const
export type ResidenceSlug = (typeof residenceModels)[number]
export type UpgradeSelection = { pool: boolean; terrace: boolean; kitchen: boolean; closets: boolean }
export type AvailableLot = { lotNumber: number; areaM2: number; sector: number; model: ResidenceSlug; landPrice: number; packagePrice: number }

export const landPricePerSquareMeter = 873
const residencePricing = {
  luca: { name: "Luca", baseHouse: 746544, pool: 41800, terrace: 17600, kitchen: 55000, closets: 8000 },
  oliver: { name: "Oliver", baseHouse: 990209, pool: 60500, terrace: 22000, kitchen: 55000, closets: 8000 },
  audrey: { name: "Audrey", baseHouse: 1099687, pool: 60500, terrace: 22000, kitchen: 55000, closets: 8000 },
} as const

// Fixed AWG bonuses apply only to base construction.
const constructionBonuses: Partial<Record<ResidenceSlug, number>> = {
  luca: 149278,
  oliver: 198041,
  audrey: 219936,
}

function createLot(lotNumber: number, areaM2: number, sector: number, model: ResidenceSlug): AvailableLot {
  const landPrice = areaM2 * landPricePerSquareMeter
  return { lotNumber, areaM2, sector, model, landPrice, packagePrice: residencePricing[model].baseHouse + landPrice }
}

export const availableLots: AvailableLot[] = [
  ...[20, 21, 22, 23, 24, 25, 31, 32, 35, 36].map((lotNumber) => createLot(lotNumber, 227, 4, "luca")),
  createLot(5, 432, 1, "oliver"),
  createLot(6, 482, 2, "oliver"),
  createLot(11, 375, 3, "oliver"),
  createLot(12, 376, 3, "oliver"),
  createLot(13, 472, 3, "oliver"),
  createLot(14, 451, 3, "oliver"),
  createLot(15, 371, 3, "oliver"),
  createLot(2, 464, 1, "audrey"),
  createLot(7, 496, 2, "audrey"),
  createLot(8, 524, 2, "audrey"),
  createLot(9, 412, 2, "audrey"),
  createLot(10, 589, 2, "audrey"),
  createLot(16, 372, 3, "audrey"),
  createLot(17, 372, 3, "audrey"),
  createLot(18, 407, 3, "audrey"),
]

function getSmallestLot(slug: ResidenceSlug) {
  return availableLots.filter((lot) => lot.model === slug).reduce((smallest, lot) =>
    lot.areaM2 < smallest.areaM2 ? lot : smallest,
  )
}

export function getPackagePricing(lot: AvailableLot, promotionActive: boolean) {
  const promotionalBonus = promotionActive ? constructionBonuses[lot.model] ?? 0 : 0
  return {
    startingPackage: lot.packagePrice,
    promotionalBonus,
    promotionalPackage: promotionalBonus > 0 ? residencePricing[lot.model].baseHouse - promotionalBonus + lot.landPrice : null,
  }
}

export function getStartingPackagePricing(slug: ResidenceSlug, promotionActive: boolean) {
  const lot = getSmallestLot(slug)
  return { ...getPackagePricing(lot, promotionActive), lotAreaM2: lot.areaM2 }
}

export const commercialPricing = {
  luca: { ...residencePricing.luca, startingPackage: getSmallestLot("luca").packagePrice },
  oliver: { ...residencePricing.oliver, startingPackage: getSmallestLot("oliver").packagePrice },
  audrey: { ...residencePricing.audrey, startingPackage: getSmallestLot("audrey").packagePrice },
}

export const residenceUpgrades = [
  { key: "pool", label: "Private Pool" },
  { key: "terrace", label: "Terrace" },
  { key: "kitchen", label: "Full Kitchen & Equipment" },
  { key: "closets", label: "Closets" },
] as const
export const emptyUpgrades: UpgradeSelection = { pool: false, terrace: false, kitchen: false, closets: false }
export const formatAwg = (amount: number) => `AWG ${amount.toLocaleString("en-US")}`

export function getConfiguration(slug: ResidenceSlug, selection: UpgradeSelection, promotionActive: boolean) {
  const pricing = commercialPricing[slug]
  const packagePricing = getStartingPackagePricing(slug, promotionActive)
  const upgrades = residenceUpgrades
    .filter(({ key }) => selection[key])
    .map(({ key, label }) => ({ label, price: pricing[key] }))
  const base = packagePricing.promotionalPackage ?? packagePricing.startingPackage
  const total = upgrades.reduce((sum, upgrade) => sum + upgrade.price, base)
  return { slug, residence: pricing.name, ...packagePricing, upgrades, total }
}
export type Configuration = ReturnType<typeof getConfiguration>
