// Same pattern as apps/customer/lib/i18n — a separate, independent i18n
// setup since the two apps don't share code. Pass 1 scope: auth flow,
// Home (idle + incoming-order + connection toggle), Profile, and the
// application-status screens — the highest-traffic runner screens.
// Everything else (Jobs list, chat, account settings, error messages)
// stays English until a follow-up pass.
export const en = {
  common: {
    cancel: "Cancel",
    retry: "Try Again",
    loading: "Loading…",
    locationNotSet: "Location not set",
  },
  welcome: {
    tagline: "Deliver errands around Addis Ababa and get paid for it.",
    featureEarn: "Earn on\nYour Schedule",
    featureJobs: "Jobs Near\nYou",
    featurePaid: "Paid\nSecurely",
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
    resendIn: "Resend code in {{time}}",
    resendCode: "Resend Code",
  },
  home: {
    connected: "Connected",
    offline: "Offline",
    demand: "Demand",
    newOrder: "New Order",
    orderDetails: "Order Details",
    youllEarn: "You'll earn",
    reject: "Reject",
    accept: "Accept",
    locationOffWarning: "Location access is off — enable it in Settings so customers can see you on the map.",
  },
  profile: {
    headerTitle: "Pro",
    rating: "Rating",
    floatBalance: "Float Balance",
    jobs: "Jobs",
    earnings: "Earnings",
    vehicle: "Vehicle",
    accountSettings: "Account Settings",
    language: "Language",
    signOut: "Sign Out",
    signOutConfirmTitle: "Sign out?",
    signOutConfirmMessage: "You'll need to verify your phone number again to sign back in.",
    whatDoYouRide: "What do you ride?",
    motorbike: "Motorbike",
    bicycle: "Bicycle",
    onFoot: "On Foot",
    car: "Car",
  },
  apply: {
    greeting: "Hi, {{name}}",
    greetingFallback: "Welcome",
    becomeARunner: "Become a Runner",
    reapplyAsARunner: "Reapply as a Runner",
    rejectedBanner: "Your last application wasn't approved. You can apply again below.",
    whatDoYouRide: "What do you ride?",
    submitApplication: "Submit Application",
    pendingTitle: "Application Pending",
    pendingSubtitle: "We're reviewing your runner application. This usually doesn't take long — check back soon.",
    checkAgain: "Check again",
    checking: "Checking...",
    signOut: "Sign out",
  },
} as const;

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type TranslationKeys = Widen<typeof en>;
