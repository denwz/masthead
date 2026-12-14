import { useLocalSearchParams } from "expo-router";

import {
  EditionDesign,
  ErrorDesign,
  LoadingDesign,
  NotArrivedDesign,
  OfflineDesign,
  QuietDayDesign,
} from "../features/edition-design/Screens";

const screens = {
  edition: EditionDesign,
  loading: LoadingDesign,
  quiet: QuietDayDesign,
  error: ErrorDesign,
  offline: OfflineDesign,
  "not-arrived": NotArrivedDesign,
} as const;

function isScreenName(value: string | undefined): value is keyof typeof screens {
  return value !== undefined && value in screens;
}

/** The spec 004 design prototype, opened by deep link: masthead://design?screen=edition. Never merged. */
export default function DesignRoute(): React.JSX.Element {
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  const Screen = isScreenName(screen) ? screens[screen] : EditionDesign;
  return <Screen />;
}
