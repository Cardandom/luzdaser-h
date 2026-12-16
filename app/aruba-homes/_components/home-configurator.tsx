"use client"

import { useState } from "react"
import { ArrowRight } from "lucide-react"
import { commercialPricing, emptyUpgrades, formatAwg, getConfiguration, residenceModels, residenceUpgrades, type ResidenceSlug, type UpgradeSelection } from "@/lib/commercial-pricing"
import { useResidence } from "./funnel-interactions"

export function HomeConfigurator() {
  const { residence, selectResidence, setConfigurationSelection, promotionActive } = useResidence()
  const [selection, setSelection] = useState<UpgradeSelection>(emptyUpgrades)
  const slug = (residence?.toLowerCase() ?? "luca") as ResidenceSlug
  const pricing = commercialPricing[slug]
  const configuration = getConfiguration(slug, selection, promotionActive)

  function updateSelection(next: UpgradeSelection) {
    setSelection(next)
    setConfigurationSelection(null)
  }

  return (
    <section id="build-your-home" tabIndex={-1} aria-labelledby="build-title" className="scroll-mt-8 bg-stone-100 py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <p className="luxury-eyebrow">Make It Yours</p>
        <h2 id="build-title" className="luxury-title-sm mt-3">Build Your Reina Sophia</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">Start with your residence and personalize the features that matter to you.</p>
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <fieldset className="rounded-3xl border border-luxury-border bg-white p-5 sm:p-6">
              <legend className="sr-only">Choose your residence</legend>
              <h3 className="font-heading text-xl">01 · Choose Your Residence</h3>
              <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
                {residenceModels.map((model) => <label key={model} className={`cursor-pointer rounded-xl border px-3 py-3 text-center text-sm font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-luxury-gold-ink ${slug === model ? "border-luxury-gold bg-luxury-gold-soft/30" : "border-luxury-border hover:bg-stone-50"}`}>
                  <input className="sr-only" type="radio" name="residence-model" value={model} checked={slug === model} onChange={() => selectResidence(commercialPricing[model].name)} />
                  {commercialPricing[model].name}
                </label>)}
              </div>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">Starting package includes the base home and the smallest available freehold lot ({configuration.lotAreaM2} m²).</p>
            </fieldset>
            <fieldset className="rounded-3xl border border-luxury-border bg-white p-5 sm:p-6">
              <legend className="sr-only">Personalize your home</legend>
              <h3 className="font-heading text-xl">02 · Personalize Your Home</h3>
              <div className="mt-4 grid gap-2">
                {residenceUpgrades.map(({ key, label }) => (
                  <label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-luxury-border p-4 text-sm hover:bg-stone-50">
                    <span className="flex items-center gap-3"><input type="checkbox" className="size-4 accent-stone-800" checked={selection[key]} onChange={(event) => updateSelection({ ...selection, [key]: event.target.checked })} />{label}</span>
                    <span className="shrink-0 font-semibold">+ {formatAwg(pricing[key])}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="h-fit rounded-3xl bg-foreground p-6 text-white lg:sticky lg:top-6">
            <p className="text-xs uppercase tracking-widest text-luxury-gold-soft">Your Residence</p>
            <h3 className="mt-3 font-heading text-2xl">{pricing.name}</h3>
            <div aria-live="polite">
              <dl className="mt-4 space-y-2 border-t border-white/20 pt-4 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-stone-300">{configuration.promotionalPackage === null ? "Base package" : "Original base package"}</dt>
                  <dd className="shrink-0 text-stone-300">
                    {configuration.promotionalPackage === null ? formatAwg(configuration.startingPackage) : (
                      <s className="decoration-red-300/75">{formatAwg(configuration.startingPackage)}</s>
                    )}
                  </dd>
                </div>
                {configuration.promotionalPackage !== null && (
                  <>
                    <div className="flex items-baseline justify-between gap-3 font-semibold text-emerald-200">
                      <dt>Promotional base package</dt>
                      <dd className="shrink-0">{formatAwg(configuration.promotionalPackage)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 text-stone-300">
                      <dt>Savings on base construction</dt>
                      <dd className="shrink-0">{formatAwg(configuration.promotionalBonus)}</dd>
                    </div>
                  </>
                )}
              </dl>
              <div className="mt-4 border-t border-white/20 pt-4">
                <p className="text-xs font-medium tracking-wider text-stone-300 uppercase">Selected upgrades</p>
                {configuration.upgrades.length > 0 ? (
                  <ul className="mt-2 space-y-2 text-sm text-stone-200">
                    {configuration.upgrades.map(({ label, price }) => (
                      <li key={label} className="flex justify-between gap-3"><span>{label}</span><span className="shrink-0">+ {formatAwg(price)}</span></li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-stone-300">None selected</p>}
              </div>
              <div className="mt-4 border-t border-white/20 pt-4">
                <p className="text-xs tracking-wider text-stone-300 uppercase">Estimated total</p>
                <p className="mt-1 font-heading text-3xl">{formatAwg(configuration.total)}</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-stone-200">
              {configuration.promotionalPackage !== null && "The promotional bonus applies to base construction only. "}
              Selected upgrades are added at regular pricing.
            </p>
            <p className="mt-2 text-xs leading-5 text-stone-300">Final pricing depends on selected lot, availability, specifications and definitive purchase documentation. Listed prices exclude applicable transfer taxes, deed transfer fees, notarial, banking and closing costs.</p>
            <a href="#request-prices" onClick={() => {
              if (!residence) selectResidence(pricing.name)
              setConfigurationSelection({ slug, upgrades: selection })
            }} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-linear-to-b from-luxury-gold-soft to-luxury-gold px-5 py-3 text-sm font-semibold text-stone-950">Get My Personalized Offer <ArrowRight className="size-4" aria-hidden="true" /></a>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Renders may show optional upgrades.</p>
      </div>
    </section>
  )
}
