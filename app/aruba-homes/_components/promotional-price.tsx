"use client"

import { formatAwg, getStartingPackagePricing, type ResidenceSlug } from "@/lib/commercial-pricing"
import { useResidence } from "./funnel-interactions"

export function PromotionalPrice({ slug }: { slug: ResidenceSlug }) {
  const { promotionActive } = useResidence()
  const { startingPackage, promotionalPackage } = getStartingPackagePricing(slug, promotionActive)

  if (promotionalPackage === null) {
    return <p className="text-sm font-semibold text-foreground">From {formatAwg(startingPackage)}</p>
  }

  return (
    <div className="space-y-0.5">
      <p className="text-sm text-muted-foreground">From <s className="font-medium decoration-red-900/70">{formatAwg(startingPackage)}</s></p>
      <p className="font-heading text-2xl leading-tight font-semibold text-emerald-900">Now {formatAwg(promotionalPackage)}</p>
    </div>
  )
}
