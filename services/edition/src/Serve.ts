import { folderStorage } from "./FolderStorage.ts";
import { editionsDir } from "./Options.ts";
import { mastheadDaily } from "./Paper.ts";
import { createEditionServer, editionPath } from "./Server.ts";

const port = Number(process.env.EDITION_PORT ?? 8090);
const storage = folderStorage(editionsDir);

createEditionServer(storage, mastheadDaily.id).listen(port, "localhost", () => {
  console.log(`Serving Editions from ${storage.description} at http://localhost:${port}/papers/<paper>/latest.json`);
  console.log(`Start the reader with EXPO_PUBLIC_EDITION_URL=http://localhost:${port}${editionPath}`);
});
