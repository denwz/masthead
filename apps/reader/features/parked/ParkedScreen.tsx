import {
  mostParkedPrinted,
  type Parked,
  type ParkedLink,
  park,
  parkedAddress,
  pastLinks,
  takeOutLink,
  waitingLinks,
} from "@slowpaper/core";
import { type EditorAction, EditorField, EditorHeading, EditorRow, Rule, space, TextLink, Type } from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import { EditorPage } from "../edit/EditorPage";
import { doneLabel } from "../edit/EditWords";
import { readTitles } from "./PageTitle";
import { type ParkedStore, parkedStore, useParked } from "./ParkedStore";
import {
  keepAgainLabel,
  notAnAddress,
  nothingWaits,
  parkAddressLabel,
  parkedHeadline,
  parkedLine,
  parkedNow,
  parkedPages,
  parkedPagesLine,
  parkLabel,
  pastHeading,
  printedLine,
  takeOutLabel,
  tenAtMost,
  titleReading,
  waitingHeading,
} from "./ParkedWords";
import { sharedInbox } from "./SharedInbox";
import { shareInstead } from "./ShareWords";
import { useParkedPages } from "./useParkedPages";

function Pages({
  links,
  line,
  action,
  onOpen,
  notice,
}: {
  links: ParkedLink[];
  line: (link: ParkedLink) => string;
  action: { label: string; onPress: (link: ParkedLink) => void };
  onOpen: (link: ParkedLink) => void;
  notice: { line: string; url: string | null } | undefined;
}): React.JSX.Element {
  const actionOn = (link: ParkedLink): EditorAction => ({
    label: action.label,
    accessibilityLabel: `${action.label}: ${parkedHeadline(link)}`,
    onPress: () => action.onPress(link),
  });
  return (
    <View>
      {links.map((link, index) => (
        <View key={link.url}>
          {index > 0 ? <Rule /> : null}
          <EditorRow
            title={parkedHeadline(link)}
            detail={line(link)}
            onPress={() => onOpen(link)}
            action={actionOn(link)}
          />
          {notice?.url === link.url ? <Type role="summary">{notice.line}</Type> : null}
        </View>
      ))}
    </View>
  );
}

/** The pages the reader parked (docs/specs/021-your-whole-morning.md, step 1): one more, what waits, and what was printed. */
export function ParkedScreen({
  store = parkedStore,
  readNewTitles = readTitles,
  hasShareButton = sharedInbox.isHere(),
}: {
  store?: ParkedStore;
  /** Tests pass their own, so that no page is opened. */
  readNewTitles?: (store: ParkedStore) => Promise<void>;
  hasShareButton?: boolean;
}): React.JSX.Element {
  const parked: Parked = useParked(store);
  const { notice, say, open, change, keep } = useParkedPages(store, "list");
  const [typed, setTyped] = useState("");
  const waiting = waitingLinks(parked);
  const past = pastLinks(parked);

  const parkTyped = async (): Promise<void> => {
    if (typed.trim() === "") {
      return;
    }
    const url = parkedAddress(typed);
    if (url === null) {
      say(notAnAddress);
      return;
    }
    if (await change((current) => park(current, { url, title: null, at: Date.now() }))) {
      setTyped("");
      say(parkedNow);
      await readNewTitles(store);
    }
  };

  return (
    <EditorPage
      back={{ label: doneLabel, onPress: () => router.back() }}
      title={parkedPages}
      line={parkedPagesLine}
      testID="parked"
    >
      <View style={styles.field}>
        <Type role="byline" tone="muted">
          {parkAddressLabel}
        </Type>
        <EditorField
          label={parkAddressLabel}
          holds="webAddress"
          autoFocus={false}
          value={typed}
          onChangeText={(value) => {
            setTyped(value);
            say(undefined);
          }}
          onSubmit={parkTyped}
        />
        {notice?.url === null ? <Type role="summary">{notice.line}</Type> : null}
        <TextLink label={parkLabel} role="button" onPress={parkTyped} />
        {hasShareButton ? <Type role="summary">{shareInstead}</Type> : null}
        <Type role="credit" tone="muted">
          {titleReading}
        </Type>
      </View>
      <EditorHeading title={waitingHeading} />
      {waiting.length === 0 ? (
        <Type role="summary" tone="muted" style={styles.note}>
          {nothingWaits}
        </Type>
      ) : (
        <Pages
          links={waiting}
          line={parkedLine}
          action={{ label: takeOutLabel, onPress: ({ url }) => change((current) => takeOutLink(current, url), url) }}
          onOpen={open}
          notice={notice}
        />
      )}
      {waiting.length > mostParkedPrinted ? (
        <Type role="summary" tone="muted" style={styles.note}>
          {tenAtMost}
        </Type>
      ) : null}
      {past.length === 0 ? null : (
        <>
          <EditorHeading title={pastHeading} />
          <Pages
            links={past}
            line={printedLine}
            action={{ label: keepAgainLabel, onPress: (link) => keep(link, true) }}
            onOpen={open}
            notice={notice}
          />
        </>
      )}
    </EditorPage>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.l, gap: space.s },
  note: { marginTop: space.s },
});
