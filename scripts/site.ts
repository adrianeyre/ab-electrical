// The files that make up the website, as published: everything else in the
// repository (tooling, tests, docs) stays out of the GitHub Pages artifact.
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

/** The site's files and folders, relative to the repository's root. */
export const siteFiles = [
  "index.html",
  "assets",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  "site.webmanifest",
  "CNAME",
] as const;

/** Copies the site from `root` into a fresh `out` and returns `out`. */
export async function buildSite(root: string, out: string): Promise<string> {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const file of siteFiles) {
    await cp(join(root, file), join(out, file), { recursive: true });
  }
  return out;
}
