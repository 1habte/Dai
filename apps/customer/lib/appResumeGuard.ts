// A native system dialog (location permission prompt, etc.) briefly steals
// focus, which fires the exact same background→active AppState transition
// as actually switching away from the app — which is what app/_layout.tsx's
// "reset to Home on resume" effect listens for. Code that's about to show
// one of those dialogs sets this flag first so that effect knows to ignore
// the transition it's about to cause.
export const resumeGuard = { suppressed: false };
