"use client"

import { GoogleTagManager } from "@next/third-parties/google"
import { usePathname } from "next/navigation"
import { useEffect, useSyncExternalStore } from "react"

import {
  PRIVACY_CONSENT_CHANGED_EVENT,
  readPrivacyConsent,
  type PrivacyConsent,
} from "@/lib/privacy-consent"

type GoogleConsentValue = "denied" | "granted"

type GoogleConsentState = {
  analytics_storage: GoogleConsentValue
  ad_storage: GoogleConsentValue
  ad_user_data: GoogleConsentValue
  ad_personalization: GoogleConsentValue
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

function mapGoogleConsent(consent: PrivacyConsent | null): GoogleConsentState {
  const analyticsStorage = consent?.analytics ? "granted" : "denied"
  const advertisingStorage = consent?.advertising ? "granted" : "denied"

  return {
    analytics_storage: analyticsStorage,
    ad_storage: advertisingStorage,
    ad_user_data: advertisingStorage,
    ad_personalization: advertisingStorage,
  }
}

function updateGoogleConsent(consent: PrivacyConsent | null) {
  window.gtag?.("consent", "update", mapGoogleConsent(consent))
}

function isGtmExcludedPath(pathname: string | null) {
  if (!pathname) return true

  return (
    pathname === "/client" ||
    pathname.startsWith("/client/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/client-login" ||
    pathname === "/admin-login"
  )
}

// The hostname is fixed for the lifetime of the document. A false server
// snapshot keeps GTM disabled until React can read the real browser hostname.
function subscribeToHostname() {
  return () => {}
}

function isCommercialMeasurementAllowed() {
  const deploymentEnvironment = process.env.NEXT_PUBLIC_VERCEL_ENV

  return (
    window.location.hostname === "www.jbsseco.com" &&
    process.env.NODE_ENV === "production" &&
    (deploymentEnvironment === undefined || deploymentEnvironment === "production")
  )
}

export function GoogleConsentMode() {
  const pathname = usePathname()
  const isExcludedRoute = isGtmExcludedPath(pathname)
  const isMeasurementAllowed = useSyncExternalStore(
    subscribeToHostname,
    isCommercialMeasurementAllowed,
    () => false,
  )

  useEffect(() => {
    if (isExcludedRoute) return

    const syncConsent = () => {
      updateGoogleConsent(readPrivacyConsent())
    }

    window.addEventListener(PRIVACY_CONSENT_CHANGED_EVENT, syncConsent)
    document.addEventListener("visibilitychange", syncConsent)
    // Reconcile the stored choice even if it changed before this effect mounted.
    syncConsent()

    return () => {
      window.removeEventListener(PRIVACY_CONSENT_CHANGED_EVENT, syncConsent)
      document.removeEventListener("visibilitychange", syncConsent)
    }
  }, [isExcludedRoute])

  if (isExcludedRoute || !isMeasurementAllowed) {
    return null
  }

  return <GoogleTagManager gtmId="GTM-KCXR38RF" />
}
