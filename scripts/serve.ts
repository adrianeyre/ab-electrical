// `pnpm serve`: serves the built site (dist/, from `pnpm build`) at
// http://localhost:4173, or on the port in PORT.
import { join } from "node:path";

import { createSiteServer } from "./server.ts";

const root = join(import.meta.dirname, "..", "dist");
const port = Number(process.env["PORT"] ?? 4173);
createSiteServer(root).listen(port, "127.0.0.1", () => {
  console.log(`Serving ${root} at http://localhost:${String(port)}`);
});
