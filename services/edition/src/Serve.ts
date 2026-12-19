import { folderStorage } from "./FolderStorage.ts";
import { editionsDir } from "./Options.ts";
import { createEditionServer } from "./Server.ts";

const port = Number(process.env.EDITION_PORT ?? 8090);
const storage = folderStorage(editionsDir);

// The Morning Brief takes The Masthead Daily's place at the spec 004 address (spec 007, decision 3).
createEditionServer(storage, "morning-brief").listen(port, "localhost", () => {
  console.log(`Serving Editions from ${storage.description} at http://localhost:${port}/papers/<paper>/latest.json`);
  console.log(`Start the reader with EXPO_PUBLIC_EDITIONS_URL=http://localhost:${port}`);
});
