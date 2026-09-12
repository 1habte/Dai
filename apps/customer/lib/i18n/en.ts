// Pass 1 scope: auth flow (welcome/phone/verify), Home, Orders, and the
// order-tracking screen — the highest-traffic screens. Everything else
// (chat, wallet, business ordering, error messages, admin-ish screens)
// stays English until a follow-up pass; react-i18next falls back to this
// file for any key missing from am.ts, so a partially-translated app never
// shows a raw key instead of text.
export const en = {
  common: {
    cancel: "Cancel",
    retry: "Try Again",
    loading: "Loading…",
  },
  welcome: {
    headline1: "Request Anything.",
    headline2: "We'll Get It.",
    featureFastDelivery: "Fast\nDelivery",
    featureSafeReliable: "Safe &\nReliable",
    featureAnywhere: "Anywhere\nin Your City",
    featureTrustedEnvoys: "Trusted\nEnvoys",
    getStarted: "Get Started",
    login: "Login",
  },
  phone: {
    title: "Enter your phone number",
    subtitle: "We'll send a verification code.",
    sendCode: "Send Code",
  },
  verify: {
    title: "Enter the code",
    subtitle: "We sent a 6-digit code to {{phone}}.",
    verify: "Verify",
    useDifferentNumber: "Use a different number",
  },
  home: {
    deliverTo: "DELIVER TO",
    addDeliveryAddress: "Add a delivery address",
    searchPlaceholder: "What do you need?",
    shopsNearYou: "Shops near you",
    whatDoYouNeedDone: "What do you need done?",
  },
  orders: {
    title: "Orders",
    noOrdersYet: "No orders yet",
    noOrdersSubtitle: "Everything you request shows up here.",
    makeARequest: "Make a Request",
    statusRequested: "Requested",
    statusEscrowHeld: "Payment Held",
    statusRunnerAssigned: "Envoy Assigned",
    statusSourcing: "Sourcing",
    statusAwaitingApproval: "Awaiting Approval",
    statusPurchased: "Purchased",
    statusEnRoute: "On The Way",
    statusDelivered: "Delivered",
    statusCompleted: "Completed",
    statusCancelled: "Cancelled",
    statusDisputed: "Disputed",
  },
  tracking: {
    headerTitle: "Order Tracking",
    statusRequested: "Requested",
    statusInProgress: "In Progress",
    statusOnTheWay: "On The Way",
    statusDelivered: "Delivered",
    statusCancelled: "Cancelled",
    statusDisputed: "Disputed",
    stepRequestReceived: "Request Received",
    stepItemPickup: "Item Pickup",
    stepOnTheWay: "On the Way",
    stepDelivered: "Delivered",
    phase0Headline: "Your request has been received",
    phase0Subtitle: "We're finding the best envoy for you.",
    phase1Headline: "Your request is being served",
    phase1Subtitle: "Our envoy is on the way to fetch your item.",
    phase2Headline: "Your item is on the way",
    phase2Subtitle: "Our envoy is delivering to you.",
    phase3Headline: "Delivered!",
    phase3Subtitle: "Enjoy your item.",
    cancelledHeadline: "Request cancelled",
    cancelledSubtitle: "This request was cancelled.",
    disputedHeadline: "Request under dispute",
    disputedSubtitle: "Our support team is reviewing this request.",
    shareTrip: "Share Trip",
    shareTripSubtitle: "Send a live tracking link — no login needed",
    needHelp: "Need Help?",
    contactSupport: "Contact our support team",
    cancelRequest: "Cancel Request",
  },
} as const;

// Same nested key shape as `en`, but widened to plain `string` values — `en`
// itself stays literal (via `as const`) so a typo'd key elsewhere in the
// app is still caught, but am.ts obviously isn't ever assigning the exact
// same English string back.
type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type TranslationKeys = Widen<typeof en>;
