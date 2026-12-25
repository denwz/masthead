import { Redirect } from "../features/app-shell/Router";

/** The diagnostics screen, in development and TestFlight builds only (spec 005, decision 6). */
export default function DiagnosticsRoute(): React.JSX.Element {
  // diagnosticsEnabled, written out so that an App Store build leaves the screen out of its bundle.
  if (__DEV__ || process.env.EXPO_PUBLIC_DIAGNOSTICS === "1") {
    const { DiagnosticsScreen } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would put it in every build
      require("../features/diagnostics/DiagnosticsScreen") as typeof import("../features/diagnostics/DiagnosticsScreen");
    return <DiagnosticsScreen />;
  }
  return <Redirect href="/" />;
}
