"use client"

import { Dialog } from "@base-ui/react/dialog"
import { ArrowRight, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { claimPrivacyDialog, getPrivacyDialogOwner, readPrivacyConsent, releasePrivacyDialog, subscribePrivacyDialogOwner } from "@/lib/privacy-consent"
import { availableLots, commercialPricing, formatAwg, getPackagePricing, residenceModels, type ResidenceSlug } from "@/lib/commercial-pricing"
import { promotionDisclaimer } from "../_lib/promotion"
import { useResidence } from "./funnel-interactions"

export function AvailabilityDialog() {
  const { residence, selectResidence, promotionActive } = useResidence()
  const [model, setModel] = useState<ResidenceSlug>("luca")
  const [open, setOpen] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const goToForm = useRef(false)
  const pendingOpen = useRef(false)
  const lots = availableLots.filter((lot) => lot.model === model).map((lot) => ({ ...lot, ...getPackagePricing(lot, promotionActive) }))

  useEffect(() => {
    let openFrame: number

    function openPendingAvailability() {
      if (!pendingOpen.current || getPrivacyDialogOwner() !== null || !readPrivacyConsent()) return

      pendingOpen.current = false
      if (!claimPrivacyDialog("availability")) {
        pendingOpen.current = true
        return
      }

      openFrame = requestAnimationFrame(() => {
        goToForm.current = false
        setOpen(true)
      })
    }

    const openFromHash = () => {
      pendingOpen.current = window.location.hash === "#current-availability"
      openPendingAvailability()
    }
    const unsubscribeDialogs = subscribePrivacyDialogOwner(openPendingAvailability)
    const frame = requestAnimationFrame(openFromHash)
    window.addEventListener("hashchange", openFromHash)
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(openFrame)
      unsubscribeDialogs()
      window.removeEventListener("hashchange", openFromHash)
      releasePrivacyDialog("availability")
    }
  }, [])

  return (
    <Dialog.Root open={open} modal onOpenChange={(next, eventDetails) => {
      if (next) {
        setModel((residence?.toLowerCase() as ResidenceSlug | undefined) ?? "luca")
        goToForm.current = false
        if (!readPrivacyConsent() || !claimPrivacyDialog("availability")) {
          pendingOpen.current = true
          eventDetails.cancel()
          return
        }
      }
      setOpen(next)
    }} onOpenChangeComplete={(next) => {
      if (!next) {
        if (goToForm.current) {
          const form = document.getElementById("request-prices")
          form?.focus({ preventScroll: true })
          form?.scrollIntoView({ block: "start" })
        }
        releasePrivacyDialog("availability")
      }
    }}>
      <Dialog.Trigger id="current-availability" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-luxury-gold-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-luxury-gold-ink">
        View Current Lot Availability <ArrowRight className="size-4" aria-hidden="true" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Popup initialFocus={closeRef} finalFocus={() => goToForm.current ? document.getElementById("request-prices") : true} className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-luxury-border bg-white text-foreground shadow-2xl sm:inset-x-6 sm:bottom-auto sm:top-1/2 sm:w-auto sm:-translate-y-1/2 sm:rounded-3xl">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-luxury-border px-5 py-4 sm:px-6">
            <div><Dialog.Title className="font-heading text-2xl sm:text-3xl">Current Lot Availability</Dialog.Title><Dialog.Description className="mt-1 text-xs leading-5 text-muted-foreground">Official availability based on the November 22, 2026 price list.</Dialog.Description></div>
            <Dialog.Close ref={closeRef} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-luxury-border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-luxury-gold-ink"><X className="size-4" aria-hidden="true" /> Close</Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
            <fieldset className="grid grid-cols-3 gap-2"><legend className="sr-only">Choose a residence</legend>{residenceModels.map((item) => <label key={item} className={`cursor-pointer rounded-xl border px-2 py-3 text-center text-sm font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-luxury-gold-ink ${model === item ? "border-luxury-gold bg-luxury-gold-soft/30" : "border-luxury-border"}`}><input type="radio" className="sr-only" name="availability-model" checked={model === item} onChange={() => setModel(item)} />{commercialPricing[item].name}</label>)}</fieldset>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              {lots.some((lot) => lot.promotionalPackage !== null) ? promotionDisclaimer : "Regular package prices include the base home + freehold land. Optional amenities are priced separately."}
            </p>
            <div aria-hidden="true" className="mt-4 hidden grid-cols-5 gap-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:grid"><span>Lot</span><span>Area</span><span>Sector</span><span className="col-span-2 text-right">Base Package</span></div>
            <ul aria-label={`${commercialPricing[model].name} available lots`} className="mt-4 divide-y divide-luxury-border border-y border-luxury-border sm:mt-2">
              {lots.map((lot) => (
                <li key={lot.lotNumber} className="grid grid-cols-2 gap-x-3 gap-y-1 py-3 text-sm sm:grid-cols-5 sm:items-center">
                  <span className="font-semibold">Lot {lot.lotNumber}</span>
                  <span><span className="sr-only">Area: </span>{lot.areaM2} m²</span>
                  <span className="text-muted-foreground">Sector {lot.sector}</span>
                  <div className="sm:col-span-2 sm:text-right">
                    {lot.promotionalPackage === null ? (
                      <p className="font-semibold"><span className="sr-only">Base package: </span>{formatAwg(lot.startingPackage)}</p>
                    ) : (
                      <>
                        <p className="text-xs text-muted-foreground"><span className="sr-only">Original base package: </span><s className="decoration-red-900/70">{formatAwg(lot.startingPackage)}</s></p>
                        <p className="font-semibold text-emerald-900">Now {formatAwg(lot.promotionalPackage)}</p>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">Availability and pricing are subject to change until execution of the applicable purchase or reservation agreement.</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Regular pricing is based on the official price list issued November 22, 2026 and valid through March 31, 2027, subject to availability and applicable agreements.</p>
          </div>
          <div className="shrink-0 border-t border-luxury-border p-4 sm:px-6"><a href="#request-prices" onClick={() => { selectResidence(commercialPricing[model].name); goToForm.current = true; setOpen(false); window.setTimeout(() => document.getElementById("request-prices")?.focus({ preventScroll: true }), 100) }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-linear-to-b from-luxury-gold-soft to-luxury-gold px-5 text-sm font-semibold text-stone-950">Get My Personalized Offer <ArrowRight className="size-4" aria-hidden="true" /></a></div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
