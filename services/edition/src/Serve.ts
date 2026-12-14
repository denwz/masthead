import { latestBundlePath } from "./Options.ts";
import { createEditionServer, editionPath } from "./Server.ts";

const port = Number(process.env.EDITION_PORT ?? 8090);

createEditionServer(latestBundlePath).listen(port, "localhost", () => {
  console.log(`Serving ${latestBundlePath} at http://localhost:${port}${editionPath}`);
  console.log(`Start the reader with EXPO_PUBLIC_EDITION_URL=http://localhost:${port}${editionPath}`);
});
