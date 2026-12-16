import assert from "node:assert/strict"
import fs from "node:fs"
import vm from "node:vm"
import ts from "typescript"

// Run the actual adapter and endpoint with an isolated, fake email transport.
// This check cannot read .env.local, send email or access a database.
const deliveries = []
let transportError = false
function loadTypeScript(file, dependencies = {}, globals = {}) {
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText
  const context = {
    exports: {},
    Request,
    Response,
    URL,
    process: { env: { RESEND_API_KEY: "test-only" } },
    console: { error() {} },
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`)
      return dependencies[name]
    },
    ...globals,
  }
  vm.runInNewContext(source, context, { filename: file })
  return context.exports
}

const pricing = loadTypeScript("lib/commercial-pricing.ts")
const { commercialPricing, availableLots, emptyUpgrades, getConfiguration, getPackagePricing, getStartingPackagePricing, formatAwg } = pricing
const campaign = loadTypeScript("app/aruba-homes/_lib/promotion.ts")
const { isPromotionActive, promotionStartsAt, promotionExpiresAt } = campaign
assert.equal(promotionExpiresAt, Date.parse("2027-01-31T22:00:00Z"))
assert.equal(isPromotionActive(promotionStartsAt - 1), false)
assert.equal(isPromotionActive(promotionStartsAt), true)
assert.equal(isPromotionActive(promotionExpiresAt - 1), true)
assert.equal(isPromotionActive(promotionExpiresAt), false)

const expectedPackages = [
  { model: "luca", area: 227, regular: 944715, promotion: 795437, upgrades: 122400 },
  { model: "oliver", area: 371, regular: 1314092, promotion: 1116051, upgrades: 145500 },
  { model: "audrey", area: 372, regular: 1424443, promotion: 1204507, upgrades: 145500 },
]
const allUpgrades = { pool: true, terrace: true, kitchen: true, closets: true }
for (const { model, area, regular, promotion, upgrades } of expectedPackages) {
  const base = getConfiguration(model, emptyUpgrades, true)
  const full = getConfiguration(model, allUpgrades, true)
  const expired = getConfiguration(model, allUpgrades, isPromotionActive(promotionExpiresAt))
  assert.equal(base.lotAreaM2, area)
  assert.equal(base.startingPackage, regular)
  assert.equal(base.promotionalBonus, regular - promotion)
  assert.equal(base.promotionalPackage, promotion)
  assert.equal(base.total, promotion)
  assert.equal(full.promotionalPackage, promotion)
  assert.equal(full.total, base.total + upgrades)
  assert.equal(expired.promotionalBonus, 0)
  assert.equal(expired.promotionalPackage, null)
  assert.equal(expired.total, regular + upgrades)
  for (const upgrade of Object.keys(emptyUpgrades)) {
    const selection = { ...emptyUpgrades, [upgrade]: true }
    assert.equal(getConfiguration(model, selection, true).total, base.total + commercialPricing[model][upgrade])
  }
  const lots = availableLots.filter(lot => lot.model === model)
  assert.equal(Math.min(...lots.map(lot => lot.areaM2)), area)
  assert.equal(getStartingPackagePricing(model, true).startingPackage, regular)
  for (const lot of lots) {
    assert.equal(lot.landPrice, lot.areaM2 * 873)
    assert.equal(lot.packagePrice, lot.landPrice + commercialPricing[model].baseHouse)
    assert.equal(getPackagePricing(lot, true).promotionalPackage, lot.packagePrice - (regular - promotion))
    assert.equal(getPackagePricing(lot, false).promotionalPackage, null)
  }
}
for (const [lotNumber, landPrice, promoPrice] of [[16, 324756, 1204507], [17, 324756, 1204507], [2, 405072, 1284823]]) {
  const lot = availableLots.find(item => item.model === "audrey" && item.lotNumber === lotNumber)
  assert.equal(lot.landPrice, landPrice)
  assert.equal(getPackagePricing(lot, true).promotionalBonus, 219936)
  assert.equal(getPackagePricing(lot, true).promotionalPackage, promoPrice)
}
console.log("PASS: regular and promotional prices for all models and lots, fixed construction bonuses, regular upgrade rates and campaign expiry.")
assert.equal(availableLots.length, 25)
assert.equal(availableLots.find(lot => lot.model === "oliver" && lot.lotNumber === 5).packagePrice, 1367345)
assert.equal(availableLots.find(lot => lot.model === "audrey" && lot.lotNumber === 2).packagePrice, 1504759)
assert.match(fs.readFileSync("lib/projects.ts", "utf8"), /slug: "audrey"[\s\S]*?160 m² Home/)
const configured = getConfiguration("oliver", allUpgrades, true)
assert.equal(getConfiguration("luca", { ...emptyUpgrades, pool: true }, true).total, 837237)
assert.equal(formatAwg(944715), "AWG 944,715")
const availabilitySource = fs.readFileSync("app/aruba-homes/_components/availability-dialog.tsx", "utf8")
assert.match(availabilitySource, /Dialog\.Root/)
assert.match(availabilitySource, /availableLots\.filter/)
assert.match(availabilitySource, /current-availability/)
const buyingSource = fs.readFileSync("app/aruba-homes/_components/buying-process.tsx", "utf8")
assert.match(buyingSource, /non-refundable reservation deposit/i)
assert.doesNotMatch(buyingSource, /10% \+ 20%|security deposit|initial land payment|initial construction payment/i)
const { createFunnelContactPayload } = loadTypeScript("app/aruba-homes/_lib/contact-payload.ts", { "@/lib/commercial-pricing": pricing })
const { getWhatsAppUrl } = loadTypeScript("lib/contact-config.ts")
const { POST } = loadTypeScript("app/api/contact/route.ts", {
  resend: {
    Resend: class {
      emails = {
        async send(message) {
          deliveries.push(message)
          return { error: transportError ? { name: "TestError" } : null }
        },
      }
    },
  },
})

const fields = new FormData()
fields.set("name", " Test Visitor ")
fields.set("email", " visitor@example.com ")
fields.set("phone", " +297 000 0000 ")
const request = (payload) => new Request("http://localhost/api/contact", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
})

for (const residence of [null, "Oliver", "Luca", "Audrey"]) {
  const payload = createFunnelContactPayload(fields, residence, "request-prices")
  const response = await POST(request(payload))
  assert.equal(response.status, 200)
  assert.equal((await response.json()).success, true)
  const message = deliveries.at(-1)
  assert.equal(message.replyTo, "visitor@example.com")
  assert.ok(message.text.includes("Buyer Pack requested for Reina Sophia Residences."))
  assert.ok(message.text.includes(`Interested in: ${residence ?? "All residence models"}.`))
  assert.ok(message.text.includes("Marketing consent: No"))
  assert.ok(message.text.includes("Source: /aruba-homes (request-prices)."))
}

const selectedPayload = createFunnelContactPayload(fields, "Audrey", "request-prices")
const personalizedPayload = createFunnelContactPayload(fields, "Oliver", "request-prices", "buyer-pack", configured)
assert.match(personalizedPayload.comments, /Residence: Oliver/)
assert.match(personalizedPayload.comments, /Original base home \+ freehold land: AWG 1,314,092/)
assert.match(personalizedPayload.comments, /Promotional base home \+ freehold land: AWG 1,116,051/)
assert.match(personalizedPayload.comments, /Estimated starting configuration: AWG 1,261,551/)
assert.match(personalizedPayload.comments, /Full Kitchen & Equipment: AWG 55,000/)
assert.match(personalizedPayload.comments, /Preferred contact: WhatsApp/)
fields.set("contactPreference", "Email")
assert.match(createFunnelContactPayload(fields, "Oliver", "request-prices", "buyer-pack", configured).comments, /Preferred contact: Email/)
fields.delete("contactPreference")
assert.doesNotMatch(personalizedPayload.comments, /Appliance Set/)
assert.equal((await POST(request(personalizedPayload))).status, 200)
assert.ok(deliveries.at(-1).text.includes(personalizedPayload.comments))

const consultationPayload = createFunnelContactPayload(fields, "Oliver", "consultation-form", "video-consultation")
assert.equal(consultationPayload.marketingConsent, false)
assert.equal(consultationPayload.website, "")
assert.equal(consultationPayload.comments, [
  "Private video consultation requested.",
  "Interested in: Oliver.",
  "Source: /aruba-homes (video-consultation).",
].join("\n"))
assert.equal((await POST(request(consultationPayload))).status, 200)
assert.ok(deliveries.at(-1).text.includes(consultationPayload.comments))
assert.ok(deliveries.at(-1).text.includes("Marketing consent: No"))

const sentBeforeInvalid = deliveries.length
assert.equal((await POST(request({ ...selectedPayload, email: "invalid" }))).status, 400)
assert.equal((await POST(request({ ...selectedPayload, name: " " }))).status, 400)
assert.equal(deliveries.length, sentBeforeInvalid)
assert.equal((await POST(request({ ...selectedPayload, website: "spam.example" }))).status, 200)
assert.equal(deliveries.length, sentBeforeInvalid, "Honeypot must not send email")
assert.equal((await POST(request({ ...consultationPayload, website: "spam.example" }))).status, 200)
assert.equal(deliveries.length, sentBeforeInvalid, "Consultation honeypot must not send email")

transportError = true
assert.equal((await POST(request(selectedPayload))).status, 502)
transportError = false

// Existing long-form submissions keep the same contract.
assert.equal((await POST(request({
  name: "Existing Visitor", email: "existing@example.com", phone: "",
  city: "Paradera", comments: "Please send information about the residences.",
  marketingConsent: true, website: "",
}))).status, 200)
assert.ok(deliveries.at(-1).text.includes("Marketing consent: Yes"))

const oldUrl = new URL("https://wa.me/2976992222")
oldUrl.searchParams.set("text", "Hello, I'm interested in Reina Sophia Residences. I'd like more information.")
assert.equal(getWhatsAppUrl(), oldUrl.toString(), "Existing floating WhatsApp URL must stay identical")
const funnelMessage = "Hi, I'm interested in Reina Sophia Residences. I'd like to receive current pricing and availability."
const funnelUrl = new URL(getWhatsAppUrl(funnelMessage))
assert.equal(funnelUrl.pathname, "/2976992222")
assert.equal(funnelUrl.searchParams.get("text"), funnelMessage)
console.log("PASS: short form contract, all models, validation, honeypot, delivery errors, existing form and WhatsApp compatibility. No email sent.")

// Run the actual client submit handler with controlled hooks and a fake fetch.
// This checks API-success/event ordering without a browser or network transport.
function createFormHarness({ requestType = "buyer-pack", response, trackingThrows = false, configurationSelection = null, now = promotionStartsAt } = {}) {
  const events = []
  const statuses = []
  const submissions = []
  const selections = []
  const fakeForm = { resetCount: 0, reset() { this.resetCount++ } }
  const jsx = (type, props) => ({ type, props })
  const { FunnelForm, RequestAvailabilityLink } = loadTypeScript("app/aruba-homes/_components/funnel-interactions.tsx", {
    react: {
      createContext() { return {} },
      useContext() { return { residence: "Audrey", selectResidence: value => selections.push(value), configurationSelection, promotionActive: true } },
      useState(initial) { return [initial, value => statuses.push(value)] },
      useRef(initial) { return { current: initial } },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "lucide-react": { ArrowRight() {}, Check() {}, ChevronDown() {}, MessageCircleMore() {} },
    "@next/third-parties/google": {
      sendGTMEvent({ event }) {
        events.push(event)
        if (trackingThrows && event === "lead_form_success") throw new Error("Tracking unavailable")
      },
    },
    "../_lib/contact-payload": { createFunnelContactPayload },
    "../_lib/promotion": campaign,
    "@/lib/commercial-pricing": pricing,
  }, {
    Date: { now() { return now } },
    AbortSignal: { timeout() { return undefined } },
    FormData: class {
      constructor(form) {
        assert.equal(form, fakeForm)
        return fields
      }
    },
    async fetch(url, options) {
      assert.equal(url, "/api/contact")
      assert.equal(options.method, "POST")
      submissions.push(JSON.parse(options.body))
      return typeof response === "function" ? response() : response
    },
  })
  const form = FunnelForm({ id: requestType === "buyer-pack" ? "request-prices" : "video-consultation", requestType, whatsappHref: funnelUrl.toString() })
  assert.equal(form.type, "form")
  const cardLink = RequestAvailabilityLink({ residence: "Luca" })
  assert.equal(cardLink.props.href, "#build-your-home")
  cardLink.props.onClick()
  assert.deepEqual(selections, ["Luca"])
  return {
    events, statuses, submissions, fakeForm,
    submit: () => form.props.onSubmit({ preventDefault() {}, currentTarget: fakeForm }),
  }
}

const buyerSuccess = createFormHarness({ response: Response.json({ success: true }) })
await buyerSuccess.submit()
assert.deepEqual(buyerSuccess.events, ["lead_form_success"])
assert.deepEqual(buyerSuccess.statuses, ["submitting", "success"])
assert.equal(buyerSuccess.fakeForm.resetCount, 1)
assert.ok(buyerSuccess.submissions[0].comments.includes("Buyer Pack requested for Reina Sophia Residences."))
assert.ok(buyerSuccess.submissions[0].comments.includes("Interested in: Audrey."))
assert.equal(buyerSuccess.submissions[0].marketingConsent, false)

const audreySelection = { slug: "audrey", upgrades: allUpgrades }
const audreyOffer = createFormHarness({ response: Response.json({ success: true }), configurationSelection: audreySelection })
await audreyOffer.submit()
const audreyComments = audreyOffer.submissions[0].comments
for (const line of [
  "Residence: Audrey",
  "Original base home + freehold land: AWG 1,424,443",
  "Base construction bonus: AWG 219,936",
  "Promotional base home + freehold land: AWG 1,204,507",
  "Private Pool: AWG 60,500",
  "Terrace: AWG 22,000",
  "Full Kitchen & Equipment: AWG 55,000",
  "Closets: AWG 8,000",
  "Estimated starting configuration: AWG 1,350,007",
]) assert.ok(audreyComments.includes(line), line)
assert.equal((await POST(request(audreyOffer.submissions[0]))).status, 200)
assert.ok(deliveries.at(-1).text.includes(audreyComments))

const expiredAudrey = createFormHarness({ response: Response.json({ success: true }), configurationSelection: audreySelection, now: promotionExpiresAt })
await expiredAudrey.submit()
assert.match(expiredAudrey.submissions[0].comments, /Base home \+ freehold land: AWG 1,424,443/)
assert.match(expiredAudrey.submissions[0].comments, /Estimated starting configuration: AWG 1,569,943/)
assert.doesNotMatch(expiredAudrey.submissions[0].comments, /bonus|Promotional base/)

for (const response of [Response.json({ error: "Delivery failed" }, { status: 502 }), Response.json({ success: false })]) {
  const failure = createFormHarness({ response })
  await failure.submit()
  assert.deepEqual(failure.events, [], "Unconfirmed requests must not report conversion success")
  assert.deepEqual(failure.statuses, ["submitting", "error"])
  assert.equal(failure.fakeForm.resetCount, 0)
}

const consultationSuccess = createFormHarness({ requestType: "video-consultation", response: Response.json({ success: true }), trackingThrows: true })
await consultationSuccess.submit()
assert.deepEqual(consultationSuccess.events, ["lead_form_success", "video_consultation_request"])
assert.deepEqual(consultationSuccess.statuses, ["submitting", "success"], "Tracking failures must not change a successful delivery into an error")
assert.ok(consultationSuccess.submissions[0].comments.includes("Private video consultation requested."))
assert.ok(consultationSuccess.submissions[0].comments.includes("Source: /aruba-homes (video-consultation)."))

let resolveSubmission
const deferredResponse = new Promise(resolve => { resolveSubmission = resolve })
const lockedSubmission = createFormHarness({ response: () => deferredResponse })
const pendingSubmission = lockedSubmission.submit()
await lockedSubmission.submit()
assert.equal(lockedSubmission.submissions.length, 1, "A second click during a pending request must not send a duplicate")
resolveSubmission(Response.json({ success: true }))
await pendingSubmission
assert.deepEqual(lockedSubmission.events, ["lead_form_success"])
console.log("PASS: actual Buyer Pack/consultation submit handlers, selected model, backend-success gating, independent conversion events and duplicate-submission lock. No network requests.")

// Exercise the actual visibility effect with controlled observer entries.
// This validates logic and cleanup; it does not claim browser/layout coverage.
let mobileEffect
let mobileVisible = false
let breakpointChanged
const focusListeners = new Map()
const observers = []
const media = {
  matches: true,
  addEventListener(event, callback) {
    assert.equal(event, "change")
    breakpointChanged = callback
  },
  removeEventListener() { breakpointChanged = undefined },
}
class FakeElement {
  constructor(id, input = false) { this.id = id; this.input = input }
  matches() { return this.input }
}
const elements = Object.fromEntries(
  ["funnel-hero", "request-prices", "funnel-closing", "funnel-footer"].map(id => [id, new FakeElement(id)]),
)
const fakeDocument = {
  activeElement: null,
  getElementById(id) { return elements[id] },
  addEventListener(event, callback) { focusListeners.set(event, callback) },
  removeEventListener(event) { focusListeners.delete(event) },
}
class FakeObserver {
  targets = []
  disconnected = false
  constructor(callback) { this.callback = callback; observers.push(this) }
  observe(element) { this.targets.push(element) }
  disconnect() { this.disconnected = true }
  publish(id, isIntersecting, bottom = 0) {
    this.callback([{ target: elements[id], isIntersecting, boundingClientRect: { bottom } }])
  }
}
const { MobileFunnelActions } = loadTypeScript("app/aruba-homes/_components/mobile-funnel-actions.tsx", {
  react: {
    useState(initial) { return [initial, (value) => { mobileVisible = value }] },
    useEffect(effect) { mobileEffect = effect },
  },
  "react/jsx-runtime": { jsx() {}, jsxs() {} },
  "lucide-react": { ArrowUp() {}, MessageCircleMore() {} },
  "../funnel.module.css": { default: { mobileActions: "mobile-actions" } },
}, {
  document: fakeDocument,
  window: { matchMedia: () => media, IntersectionObserver: FakeObserver },
  IntersectionObserver: FakeObserver,
  HTMLElement: FakeElement,
})
MobileFunnelActions({ whatsappHref: funnelUrl.toString() })
const unmountMobileActions = mobileEffect()
const observer = observers.at(-1)
assert.equal(observer.targets.length, 4)
assert.equal(mobileVisible, false)
observer.publish("funnel-hero", true, 200)
observer.publish("request-prices", false, 800)
observer.publish("funnel-closing", false, 2000)
observer.publish("funnel-footer", false, 2200)
assert.equal(mobileVisible, false, "Hero visible: no sticky CTA")
observer.publish("funnel-hero", false, 2000)
assert.equal(mobileVisible, false, "Hero below viewport: do not mistake it for passed")
observer.publish("funnel-hero", false, -1)
assert.equal(mobileVisible, true, "Past hero: show quick actions")
observer.publish("request-prices", true, 150)
assert.equal(mobileVisible, false, "Never cover the form")
observer.publish("request-prices", false, -1)
assert.equal(mobileVisible, true)
fakeDocument.activeElement = new FakeElement("focused-input", true)
focusListeners.get("focusin")()
assert.equal(mobileVisible, false, "Hide while entering details")
fakeDocument.activeElement = null
focusListeners.get("focusout")()
assert.equal(mobileVisible, true)
observer.publish("funnel-closing", true, 600)
assert.equal(mobileVisible, false, "Do not duplicate the closing CTA")
observer.publish("funnel-closing", false, 1500)
observer.publish("funnel-footer", true, 600)
assert.equal(mobileVisible, false, "Never cover the footer")
observer.publish("funnel-footer", false, 1800)
assert.equal(mobileVisible, true)
media.matches = false
breakpointChanged()
assert.equal(mobileVisible, false, "No sticky CTA on desktop")
assert.equal(observer.disconnected, true)
assert.equal(focusListeners.size, 0)
media.matches = true
breakpointChanged()
assert.equal(observers.length, 2, "Resume observing when returning to mobile")
unmountMobileActions()
assert.equal(observers.at(-1).disconnected, true)
assert.equal(focusListeners.size, 0)
assert.equal(breakpointChanged, undefined)
console.log("PASS: mobile CTA visibility, hero direction, form/focus/closing/footer exclusions, responsive changes and cleanup (simulated observers).")

// Optional HTTP smoke checks against a running local development/production server.
if (process.argv[2]) {
  const baseUrl = new URL(process.argv[2])
  const promotionActive = isPromotionActive(Date.now())
  assert.ok(["localhost", "127.0.0.1"].includes(baseUrl.hostname), "Only local servers are allowed")
  for (const route of ["/", "/aruba-homes", "/projects/oliver", "/projects/luca", "/projects/audrey"]) {
    const response = await fetch(new URL(route, baseUrl))
    assert.equal(response.status, 200, route)
    const html = await response.text()
    const visibleMarkup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    assert.doesNotMatch(visibleMarkup, /beachfront|oceanfront|living by the sea/i, `Misleading location copy on ${route}`)
    assert.doesNotMatch(html, /id="construction-progress"/, "Construction section must stay hidden without assigned photos")
    if (route === "/aruba-homes") {
      assert.match(html, /name="robots" content="noindex, follow"/)
      assert.doesNotMatch(html, /<iframe\b/)
      const heroVideos = [...html.matchAll(/<video\b[^>]*>/g)]
      assert.equal(heroVideos.length, 1, "Only the hero may contain a video")
      assert.match(heroVideos[0][0], /poster="\/videos\/reina-sophia-funnel-hero-v3-poster.webp"/)
      assert.match(heroVideos[0][0], /preload="metadata"/)
      assert.doesNotMatch(heroVideos[0][0], /\ssrc=/, "Viewport selection must happen through source media")
      assert.match(html, /src="\/videos\/reina-sophia-funnel-hero-mobile.mp4"[^>]*media="\(prefers-reduced-motion: no-preference\) and \(max-width: 767px\)"/)
      assert.match(html, /src="\/videos\/reina-sophia-funnel-hero-desktop.mp4"[^>]*media="\(prefers-reduced-motion: no-preference\) and \(min-width: 768px\)"/)
      assert.doesNotMatch(html, /reina-sophia-funnel-hero(?:-poster)?\.(?:mp4|webp)/, "Removed v2-derived assets must not be referenced")
      assert.equal((html.match(/<form\b/g) ?? []).length, 1, "Only the primary Buyer Pack form is rendered")
      assert.deepEqual([...html.matchAll(/data-funnel-block="([^"]+)"/g)].map(match => match[1]), [
        "hero", "models", "request", "ownership", "purchase-process", "conversion",
      ], "The form precedes the compact ownership and purchase process sections")
      assert.match(html, /id="request-prices"/)
      assert.match(html, /id="build-your-home"/)
      assert.ok(html.indexOf('id="build-your-home"') < html.indexOf('data-funnel-block="request"'))
      assert.match(html, /id="buying-in-aruba"/)
      assert.match(html, /href="#buying-in-aruba"/)
      assert.doesNotMatch(html, /id="request-information"|href="#request-information"/)
      assert.doesNotMatch(html, /funnel_model_view/)
      assert.match(html, /New Freehold Homes in Central Aruba/)
      assert.match(html, /Own the home\./)
      assert.match(html, /Own the land\./)
      if (promotionActive) {
        assert.match(visibleMarkup, /Limited-time promotional pricing available/)
        assert.match(visibleMarkup, /Get Promotional Prices/)
        assert.match(visibleMarkup, /Promotion applies to base home \+ freehold land only/)
      } else {
        assert.match(visibleMarkup, /Get Current Prices/)
        assert.doesNotMatch(visibleMarkup, /Limited-time promotional pricing available|Get Promotional Prices/)
      }
      assert.match(visibleMarkup, /Selected upgrades are added at regular pricing/)
      assert.match(html, /Get the Current Reina Sophia Buyer Pack/)
      assert.match(html, /Send Me the Buyer Pack/)
      for (const benefit of ["Current Price List", "Available Residences", "Floorplans", "Payment Structure", "What&#x27;s Included"]) {
        assert.ok(html.includes(benefit), `Missing Buyer Pack benefit ${benefit}`)
      }
      assert.doesNotMatch(visibleMarkup, /id="video-consultation"|Personal Guidance|data-funnel-block="(?:lifestyle|consultation|reasons)"/)
      assert.match(visibleMarkup, /Why Reina Sophia/)
      assert.match(visibleMarkup, /Southern Caribbean Location/)
      assert.match(visibleMarkup, /Central Paradera/)
      assert.match(visibleMarkup, /Get My Personalized Offer/)
      assert.match(visibleMarkup, /View Current Lot Availability/)
      assert.doesNotMatch(visibleMarkup, /10% \+ 20%|security deposit|initial land payment|initial construction payment/i)
      assert.match(html, /aria-label="Quick contact" hidden=""/)
      for (const event of ["funnel_primary_cta", "funnel_whatsapp_click", "funnel_form_start", "funnel_form_submit", "funnel_model_interest"]) {
        assert.ok(html.includes(`data-funnel-event="${event}"`), event)
      }
      const cards = [...html.matchAll(/<article\b[\s\S]*?<\/article>/g)]
      assert.equal(cards.length, 3, "Exactly three comparison cards")
      for (const [index, card] of cards.entries()) {
        const { model: slug, regular, promotion } = expectedPackages[index]
        const cardMarkup = card[0].replaceAll("<!-- -->", "")
        assert.equal((card[0].match(/<img\b/g) ?? []).length, 1)
        assert.equal((card[0].match(/href="#build-your-home"/g) ?? []).length, 1)
        assert.equal((card[0].match(/<li\b/g) ?? []).length, 2, `${slug} has two architectural details`)
        assert.ok(card[0].includes("Base home + freehold land"))
        assert.ok(card[0].includes(formatAwg(regular)), `${slug} regular price is shown`)
        assert.doesNotMatch(cardMarkup, /Regular price shown\. Ask about offer eligibility/)
        if (promotionActive) {
          assert.match(cardMarkup, /-rotate-45[^>]*>Limited Offer/, `${slug} has the diagonal offer ribbon`)
          assert.ok(cardMarkup.includes(`Now ${formatAwg(promotion)}`), `${slug} promotional price is shown`)
          assert.match(card[0], /<s\b/, `${slug} regular price is struck through`)
        } else {
          assert.doesNotMatch(cardMarkup, /Now AWG|Limited Offer|<s\b/)
        }
        assert.doesNotMatch(card[0], /View Floorplan|View photos|Personalize with|Optional upgrades|href="\/projects\//, `${slug} stays compact and inside the funnel`)
        assert.ok(card[0].includes(`data-residence="${slug[0].toUpperCase()}${slug.slice(1)}"`), `${slug} selected-residence tracking`)
        assert.ok(card[0].includes(`Customize ${slug[0].toUpperCase()}${slug.slice(1)}`))
      }
      assert.ok(cards[2][0].includes("160 m² Home"))
      assert.doesNotMatch(cards[2][0], /130\s*m/)
      assert.doesNotMatch(html, /name="city"|name="comments"|name="marketingConsent"/)
      assert.doesNotMatch(html, /Open WhatsApp chat/)
    } else {
      assert.match(html, /Open WhatsApp chat/, `Existing floating WhatsApp missing on ${route}`)
      assert.doesNotMatch(html, /name="robots" content="noindex, follow"/)
      if (route.startsWith("/projects/")) assert.match(html, /id="blueprint-sheets-heading"/, `Floorplan target missing on ${route}`)
      if (route === "/projects/audrey") assert.doesNotMatch(visibleMarkup, /130\s*m/)
      if (route === "/") {
        assert.match(html, /Your own home\./)
        assert.match(html, /Your own land\./)
        assert.match(html, /In the heart of Aruba\./)
        assert.match(html, /href="\/aruba-homes#request-prices"/)
      }
    }
    assert.doesNotMatch(visibleMarkup, /1,140,545|1,804,539|2,189,211|US\$|\bUSD\b|\$(?:573|813|917)K/)
    console.log(`PASS: ${route} HTTP 200`)
  }
  for (const model of ["luca", "oliver", "audrey"]) {
    const html = await (await fetch(new URL(`/aruba-homes?model=${model}`, baseUrl))).text()
    const radios = [...html.matchAll(/<input\b[^>]*name="residence-model"[^>]*>/g)].map(match => match[0])
    assert.ok(radios.some(radio => radio.includes(`value="${model}"`) && radio.includes("checked")), `${model} must be preselected`)
  }
  console.log("PASS: residence links preselect each requested model")
}
