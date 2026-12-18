import { Redirect } from "expo-router";

import { diagnosticsEnabled } from "../features/diagnostics/Diagnostics";
import { DiagnosticsScreen } from "../features/diagnostics/DiagnosticsScreen";

/** The diagnostics screen, in development and TestFlight builds only (spec 005, decision 6). */
export default function DiagnosticsRoute(): React.JSX.Element {
  return diagnosticsEnabled ? <DiagnosticsScreen /> : <Redirect href="/" />;
}
