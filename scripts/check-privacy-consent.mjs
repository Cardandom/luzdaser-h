import assert from "node:assert/strict"
import fs from "node:fs"
import vm from "node:vm"
import ts from "typescript"

function loadTypeScript(file, dependencies, globals) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  const context = {
    exports: {},
    ...globals,
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`)
      return dependencies[name]
    },
  }
  vm.runInNewContext(outputText, context, { filename: file })
  return context.exports
}

let cookie = ""
let cookiesBlocked = false
const document = new EventTarget()
Object.defineProperty(document, "cookie", {
  get: () => cookie,
  set: value => {
    if (!cookiesBlocked) cookie = value.split(";")[0]
  },
})
const window = new EventTarget()
window.location = { protocol: "https:", pathname: "/aruba-homes" }
const globals = { document, window, CustomEvent, Event }

const consent = loadTypeScript("lib/privacy-consent.ts", {}, globals)
const {
  getPrivacyDialogOwner,
  getInitialPrivacyDialogOwner,
  subscribePrivacyDialogOwner,
  claimPrivacyDialog,
  releasePrivacyDialog,
  completePromotionDialog,
  resetPromotionDialog,
} = consent

const owners = []
const unsubscribe = subscribePrivacyDialogOwner(() => owners.push(getPrivacyDialogOwner()))
assert.equal(getInitialPrivacyDialogOwner(), null)
assert.equal(getPrivacyDialogOwner(), null)
assert.equal(claimPrivacyDialog("cookie-consent"), false)
assert.equal(claimPrivacyDialog("availability"), false)
assert.equal(claimPrivacyDialog("promotion"), true)
assert.equal(claimPrivacyDialog("cookie-consent"), false)
assert.equal(claimPrivacyDialog("availability"), false)
releasePrivacyDialog("cookie-consent")
assert.equal(getPrivacyDialogOwner(), "promotion")
completePromotionDialog()
assert.equal(claimPrivacyDialog("cookie-consent"), true)
assert.equal(claimPrivacyDialog("promotion"), false)
releasePrivacyDialog("cookie-consent")
assert.equal(claimPrivacyDialog("availability"), true)
releasePrivacyDialog("availability")
assert.deepEqual(owners, ["promotion", null, "cookie-consent", null, "availability", null])

const notificationsBeforeReset = owners.length
resetPromotionDialog()
assert.equal(owners.length, notificationsBeforeReset + 1)
assert.equal(claimPrivacyDialog("cookie-consent"), false)
completePromotionDialog() // The promotion was skipped.
assert.equal(owners.at(-1), null)
assert.equal(claimPrivacyDialog("cookie-consent"), true)
releasePrivacyDialog("cookie-consent")

resetPromotionDialog()
window.location.pathname = "/privacy-policy"
assert.equal(claimPrivacyDialog("cookie-consent"), true)
releasePrivacyDialog("cookie-consent")
window.location.pathname = "/aruba-homes"
assert.equal(claimPrivacyDialog("cookie-consent"), false)
assert.equal(claimPrivacyDialog("promotion"), true)
completePromotionDialog()
unsubscribe()

// Exercise the actual bootstrap from the root layout before the GTM component mounts.
const layout = fs.readFileSync("app/layout.tsx", "utf8")
const bootstrapTemplate = layout.match(/const googleConsentBootstrap = (`[\s\S]*?`)/)?.[1]
assert.ok(bootstrapTemplate)
const bootstrap = vm.runInNewContext(bootstrapTemplate, {
  PRIVACY_CONSENT_COOKIE_NAME: consent.PRIVACY_CONSENT_COOKIE_NAME,
  PRIVACY_CONSENT_VERSION: consent.PRIVACY_CONSENT_VERSION,
})
function runBootstrap() {
  window.dataLayer = []
  delete window.gtag
  vm.runInNewContext(bootstrap, globals)
}
function lastSignal() {
  return JSON.parse(JSON.stringify(Array.from(window.dataLayer.at(-1))))
}
function assertSignals(command, analytics, advertising) {
  assert.deepEqual(lastSignal(), ["consent", command, {
    analytics_storage: analytics,
    ad_storage: advertising,
    ad_user_data: advertising,
    ad_personalization: advertising,
  }])
}

assert.equal(consent.readPrivacyConsent(), null)
runBootstrap()
assertSignals("default", "denied", "denied")

let pathname = "/aruba-homes"
let cleanup
function GTM() {}
const { GoogleConsentMode } = loadTypeScript("components/site/google-consent-mode.tsx", {
  "@next/third-parties/google": { GoogleTagManager: GTM },
  "next/navigation": { usePathname: () => pathname },
  react: { useEffect: effect => { cleanup = effect() } },
  "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
  "@/lib/privacy-consent": consent,
}, globals)

assert.equal(GoogleConsentMode().props.gtmId, "GTM-KCXR38RF")
assertSignals("update", "denied", "denied")
consent.acceptAllPrivacyConsent()
assertSignals("update", "granted", "granted")
assert.equal(consent.readPrivacyConsent().externalMedia, true)
consent.rejectAllPrivacyConsent()
assertSignals("update", "denied", "denied")
assert.equal(consent.readPrivacyConsent().externalMedia, false)

consent.savePrivacyConsent({ analytics: true, advertising: false, externalMedia: false })
assertSignals("update", "granted", "denied")
consent.savePrivacyConsent({ analytics: false, advertising: true, externalMedia: false })
assertSignals("update", "denied", "granted")
consent.grantExternalMediaConsent()
assertSignals("update", "denied", "granted")

cleanup()
runBootstrap()
assertSignals("default", "denied", "granted")
pathname = "/privacy-policy"
GoogleConsentMode()
assertSignals("update", "denied", "granted")

cookie = `${consent.PRIVACY_CONSENT_COOKIE_NAME}=invalid`
window.dispatchEvent(new Event(consent.PRIVACY_CONSENT_CHANGED_EVENT))
assert.equal(consent.readPrivacyConsent(), null)
assertSignals("update", "denied", "denied")
cookie = ""
cookiesBlocked = true
consent.acceptAllPrivacyConsent()
assert.equal(consent.readPrivacyConsent(), null)
assertSignals("update", "denied", "denied")
cookiesBlocked = false
consent.acceptAllPrivacyConsent()
assertSignals("update", "granted", "granted")
cookie = ""
document.dispatchEvent(new Event("visibilitychange"))
assertSignals("update", "denied", "denied")

cleanup()
pathname = "/admin"
assert.equal(GoogleConsentMode(), null)
console.log("PASS: exclusive dialog ownership, denied-before-consent bootstrap, saved and granular preferences, invalid or blocked cookies, route reconciliation, and GTM route exclusions.")
