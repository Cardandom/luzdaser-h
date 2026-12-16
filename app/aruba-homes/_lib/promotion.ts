// Aruba is UTC−04:00 throughout the campaign.
export const promotionStartsAt = Date.parse("2026-12-08T00:00:00-04:00")
export const promotionExpiry = "2027-01-31T18:00:00-04:00"
export const promotionExpiresAt = Date.parse(promotionExpiry)
export const promotionDisclaimer = "Promotion applies to base home + freehold land only. Optional amenities are priced separately."

export function isPromotionActive(now: number) {
  return now >= promotionStartsAt && now < promotionExpiresAt
}
