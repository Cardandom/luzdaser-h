import Image from "next/image"
import { useId, type CSSProperties } from "react"

import { DiscountTag } from "./discount-tag"
import styles from "./promotion-dialog.module.css"

const desktopEdge = "C 120 64 54 175 25 286 C -18 473 47 659 272 750"
const desktopCutout = `M 202 0 ${desktopEdge} C 407 716 538 650 665 692 V 0 Z`
const mobileCutout = "M 0 0 H 400 V 169 C 322 151 264 187 187 201 C 105 218 42 206 0 181 Z"
const ribbonTop = "M -18 311 C 93 236 178 327 265 327 C 369 326 382 212 485 187 C 549 171 617 171 686 198"
const ribbonShape = `${ribbonTop} L 686 262 C 622 235 565 227 510 245 C 415 274 372 344 270 351 C 169 358 102 319 -18 383 Z`

function GoldRibbon({ id }: { id: string }) {
  return (
    <>
      <defs>
        <clipPath id={`${id}-shape`}><path d={ribbonShape} /></clipPath>
        <filter id={`${id}-soft-sheen`}><feGaussianBlur stdDeviation="4" /></filter>
        <linearGradient id={`${id}-satin`} x1="0" y1="0" x2="1" y2="0.8" gradientUnits="objectBoundingBox">
          <stop stopColor="#AC7529" />
          <stop offset=".23" stopColor="#E4B95D" />
          <stop offset=".48" stopColor="#AA7226" />
          <stop offset=".68" stopColor="#FFDB86" />
          <stop offset="1" stopColor="#99601E" />
        </linearGradient>
        <linearGradient id={`${id}-sheen`}>
          <stop stopColor="#D9A755" />
          <stop offset=".17" stopColor="#FCE0A0" />
          <stop offset=".36" stopColor="#C79038" />
          <stop offset=".53" stopColor="#FFE9AB" />
          <stop offset=".79" stopColor="#FFF1C0" />
          <stop offset="1" stopColor="#B57A2F" />
        </linearGradient>
        <linearGradient id={`${id}-shadow`}>
          <stop stopColor="#8A541B" stopOpacity=".15" />
          <stop offset=".26" stopColor="#714614" stopOpacity=".45" />
          <stop offset=".48" stopColor="#714614" stopOpacity="0" />
          <stop offset=".83" stopColor="#714614" stopOpacity=".62" />
          <stop offset="1" stopColor="#714614" stopOpacity=".25" />
        </linearGradient>
      </defs>
      <path d={ribbonShape} fill={`url(#${id}-satin)`} />
      <g clipPath={`url(#${id}-shape)`}>
        <g filter={`url(#${id}-soft-sheen)`}>
          <path d="M -18 318 C 94 247 177 330 263 329 C 364 328 384 221 488 192 C 553 176 621 179 686 205 L 686 219 C 618 192 557 192 493 211 C 399 239 363 341 269 341 C 181 343 94 271 -18 347 Z" fill={`url(#${id}-sheen)`} />
          <path d="M -18 349 C 99 269 177 339 270 339 C 371 339 405 243 501 215 C 559 198 624 201 686 221 L 686 247 C 622 222 562 221 506 241 C 424 268 375 350 270 350 C 178 352 99 300 -18 376 Z" fill={`url(#${id}-shadow)`} />
          <path d="M -17 358 C 94 282 169 344 270 346 C 373 348 422 268 506 238 C 567 217 623 224 686 249" fill="none" stroke={`url(#${id}-sheen)`} strokeOpacity=".8" strokeWidth="7" />
        </g>
      </g>
      <path d={ribbonTop} fill="none" stroke="#FFE6AB" strokeOpacity=".8" strokeWidth="1.5" />
    </>
  )
}

export function PromotionArtwork() {
  const id = useId()
  const desktopMask = `${id}-desktop-photo`
  const mobileMask = `${id}-mobile-photo`
  const desktopTrim = `${id}-desktop-trim`
  const mobileTrim = `${id}-mobile-trim`

  return (
    <div className={styles.artwork} style={{
      "--desktop-cutout": `url(#${desktopMask})`,
      "--mobile-cutout": `url(#${mobileMask})`,
    } as CSSProperties}>
      <div className={styles.photo}>
        <Image
          src="/gallery/Panoramica%20Lateral%20Der%2C%20Proyecto.webp"
          alt="Aerial architectural rendering of the Reina Sophia residential community in Aruba"
          fill
          sizes="(max-width: 799px) calc(100vw - 24px), (max-width: 1288px) calc(111vw - 54px), 1380px"
          className="object-cover"
        />
      </div>
      <svg aria-hidden="true" className={styles.desktopGold} viewBox="0 0 665 774" preserveAspectRatio="none">
        <defs>
          <clipPath id={desktopMask} clipPathUnits="objectBoundingBox">
            <path d={desktopCutout} transform="scale(0.00150376 0.00129199)" />
          </clipPath>
          <clipPath id={`${desktopMask}-ribbon`}><path d={desktopCutout} /></clipPath>
          <linearGradient id={desktopTrim} x1="0" x2="0.82" y1="0" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="#A77328" />
            <stop offset=".29" stopColor="#FFDE83" />
            <stop offset=".59" stopColor="#DCAA44" />
            <stop offset=".78" stopColor="#B57A24" />
            <stop offset=".9" stopColor="#FFF1AE" />
            <stop offset="1" stopColor="#D7A645" />
          </linearGradient>
          <linearGradient id={`${desktopTrim}-bottom`}>
            <stop stopColor="#BD8730" stopOpacity="0" />
            <stop offset=".19" stopColor="#BD8730" />
            <stop offset=".67" stopColor="#FFF1AE" />
            <stop offset=".9" stopColor="#E1AF4D" />
            <stop offset="1" stopColor="#BD8730" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${desktopMask}-ribbon)`}><GoldRibbon id={`${id}-desktop-ribbon`} /></g>
        <path d={`M 211 -7 L 202 0 ${desktopEdge}`} fill="none" stroke={`url(#${desktopTrim})`} strokeWidth="14" />
        <path d="M 75 778 C 148 776 208 767 272 750 C 407 716 538 650 670 694" fill="none" stroke={`url(#${desktopTrim}-bottom)`} strokeWidth="12" />
      </svg>
      <svg aria-hidden="true" className={styles.mobileGold} viewBox="0 0 400 214" preserveAspectRatio="none">
        <defs>
          <clipPath id={mobileMask} clipPathUnits="objectBoundingBox">
            <path d={mobileCutout} transform="scale(0.0025 0.0046729)" />
          </clipPath>
          <clipPath id={`${mobileMask}-ribbon`}><path d={mobileCutout} /></clipPath>
          <linearGradient id={mobileTrim}>
            <stop stopColor="#BD8730" />
            <stop offset=".37" stopColor="#F8DC91" />
            <stop offset=".65" stopColor="#E1AF4D" />
            <stop offset="1" stopColor="#BD8730" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${mobileMask}-ribbon)`}>
          <g transform="translate(0 -37) scale(.6 .46)"><GoldRibbon id={`${id}-mobile-ribbon`} /></g>
        </g>
        <path d="M -3 179 C 42 206 105 218 187 201 C 264 187 322 151 403 170" fill="none" stroke={`url(#${mobileTrim})`} strokeWidth="6" />
      </svg>
      <DiscountTag className={styles.discountTag} />
    </div>
  )
}
