"use client"

import { Dialog } from "@base-ui/react/dialog"
import { ArrowRight, X } from "lucide-react"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"

import {
  claimPrivacyDialog,
  completePromotionDialog,
  getInitialPrivacyDialogOwner,
  getPrivacyDialogOwner,
  resetPromotionDialog,
  subscribePrivacyDialogOwner,
} from "@/lib/privacy-consent"

import { isPromotionActive, promotionExpiresAt, promotionExpiry } from "../_lib/promotion"
import { useResidence } from "./funnel-interactions"
import { LimitedOfferRibbon } from "./limited-offer-ribbon"
import { PromotionArtwork } from "./promotion-artwork"
import styles from "./promotion-dialog.module.css"

const residencesAnchor = "#residences-title"
const expiryLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Aruba" }).format(promotionExpiresAt)

export function PromotionDialog({ models }: { models: string }) {
  const { promotionActive } = useResidence()
  const dialogOwner = useSyncExternalStore(
    subscribePrivacyDialogOwner,
    getPrivacyDialogOwner,
    getInitialPrivacyDialogOwner,
  )
  const [open, setOpen] = useState(false)
  const hasOpened = useRef(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const goToPrices = useRef(false)
  const previousFocus = useRef<HTMLElement | null>(null)
  const handoffFrame = useRef<number | null>(null)
  const dialogOpen = open && promotionActive

  useEffect(() => {
    if (hasOpened.current) return

    // A skipped or expired promotion must also release the pending cookie notice.
    if (!models || !promotionActive || !isPromotionActive(Date.now()) || window.location.hash === "#current-availability") {
      completePromotionDialog()
      return
    }
    if (dialogOwner !== null) return

    const frame = requestAnimationFrame(() => {
      if (!isPromotionActive(Date.now())) {
        completePromotionDialog()
        return
      }
      if (!claimPrivacyDialog("promotion")) return

      hasOpened.current = true
      const activeElement = document.activeElement
      if (activeElement instanceof HTMLElement && activeElement !== document.body) {
        previousFocus.current = activeElement
      }
      setOpen(true)
    })

    return () => cancelAnimationFrame(frame)
  }, [dialogOwner, models, promotionActive])

  useEffect(() => {
    return () => {
      if (handoffFrame.current !== null) cancelAnimationFrame(handoffFrame.current)
      resetPromotionDialog()
    }
  }, [])

  function showPrices() {
    const target = document.getElementById("residences-title")
    if (!target) return
    if (window.location.hash !== residencesAnchor) {
      window.history.pushState(null, "", residencesAnchor)
    }
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: "start" })
  }

  const description = models === "Luca, Oliver and Audrey"
    ? "Explore limited-time pricing on Luca, Oliver and Audrey."
    : "Explore limited-time promotional pricing on selected Reina Sophia residences."

  return (
    <Dialog.Root open={dialogOpen} modal onOpenChange={setOpen} onOpenChangeComplete={(next) => {
      if (!next && !dialogOpen && hasOpened.current && handoffFrame.current === null) {
        if (goToPrices.current) showPrices()
        // Let Base UI finish unmounting the popup and restoring focus before handing off.
        handoffFrame.current = requestAnimationFrame(completePromotionDialog)
      }
    }}>
      <Dialog.Portal>
        <Dialog.Backdrop className={`${styles.backdrop} fixed inset-0 z-100 transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none`} />
        <Dialog.Viewport className="fixed inset-0 z-100 grid w-screen place-items-center">
          <Dialog.Popup
            aria-modal="true"
            initialFocus={closeRef}
            finalFocus={() => {
              if (goToPrices.current) return false
              if (previousFocus.current?.isConnected) return previousFocus.current
              return document.getElementById("hero-title")
            }}
            className={`${styles.dialog} min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain outline-none transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none`}
          >
            <div className={styles.layout}>
              <PromotionArtwork />
              <LimitedOfferRibbon inModal />
              <Dialog.Close ref={closeRef} aria-label="Close promotional offer" className={`${styles.close} absolute z-10 inline-flex items-center justify-center rounded-full border-2 border-white text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-luxury-gold-soft`}>
                <X className="size-6" aria-hidden="true" />
              </Dialog.Close>
              <div className={styles.content}>
                <p className={styles.eyebrow}>LIMITED-TIME OFFER</p>
                <Dialog.Title className={`${styles.title} font-heading`}>
                  <span className={styles.titleLead}>Promotional Pricing on</span>
                  <em>Reina Sophia <span>Residences</span></em>
                </Dialog.Title>
                <Dialog.Description className={styles.description}>
                  {description} Own your home and freehold land in central Aruba.
                </Dialog.Description>
                <div className={styles.actions}>
                  <a href={residencesAnchor} data-funnel-event="funnel_primary_cta" data-cta-location="promotion-modal" onClick={(event) => {
                    event.preventDefault()
                    goToPrices.current = true
                    setOpen(false)
                  }} className={`${styles.primary} inline-flex w-full items-center justify-center rounded-full text-center font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-luxury-gold-ink`}>
                    View Promotional Prices <ArrowRight className="shrink-0" aria-hidden="true" />
                  </a>
                  <Dialog.Close className={`${styles.secondary} inline-flex min-h-11 items-center justify-center px-3 font-semibold underline underline-offset-4 hover:text-luxury-gold-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-luxury-gold-ink`}>
                    Continue to Site
                  </Dialog.Close>
                </div>
                <p className={`${styles.legal} italic`}>
                  Applies to base home + freehold land packages only.<br />
                  Optional amenities are priced separately. <strong className={styles.expiry}>Offer ends <time dateTime={promotionExpiry}>{expiryLabel}</time>.</strong>
                </p>
              </div>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
