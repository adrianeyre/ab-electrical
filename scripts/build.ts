// `pnpm build`: assembles the website in dist/, the folder the Pages
// workflow publishes and the end-to-end tests serve.
import { join } from "node:path";

import { buildSite } from "./site.ts";

const root = join(import.meta.dirname, "..");
const out = await buildSite(root, join(root, "dist"));
console.log(`Built the site in ${out}.`);
