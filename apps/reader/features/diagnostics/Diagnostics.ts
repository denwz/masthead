/**
 * Whether this build collects MetricKit readings and has the diagnostics screen: development builds and the TestFlight
 * profile, which sets EXPO_PUBLIC_DIAGNOSTICS. App Store builds do neither (spec 005, item 8).
 */
export const diagnosticsEnabled = __DEV__ || process.env.EXPO_PUBLIC_DIAGNOSTICS === "1";
