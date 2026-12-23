import NetInfo from "@react-native-community/netinfo";

// The library's own check asks a Google address again and again whether the internet works. Only the phone's
// answer is used here, so that check never runs: the app calls nobody the reader didn't ask for (tenet 9).
NetInfo.configure({ reachabilityShouldRun: () => false });

/** Whether the device has a network at all. Only then may the screen say the reader is offline. */
export type NetworkCheck = () => Promise<boolean>;

export async function deviceHasNetwork(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return state.isConnected !== false;
}
