import styles from "../funnel.module.css"

export function LimitedOfferRibbon({ inModal = false }: { inModal?: boolean }) {
  return (
    <div data-modal-ribbon={inModal || undefined} className={`${styles.offerRibbon} pointer-events-none absolute top-0 left-0 z-10 size-28 overflow-hidden`}>
      <span className={`${styles.offerRibbonBand} absolute top-11 left-11 flex h-6 w-40 -translate-1/2 -rotate-45 items-center justify-center border-y border-luxury-gold/60 bg-stone-950/90 text-xs font-semibold tracking-widest whitespace-nowrap text-luxury-gold-soft uppercase`}>
        Limited Offer
      </span>
    </div>
  )
}
