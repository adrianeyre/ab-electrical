// The build (scripts/site.ts) and the static server (scripts/server.ts)
// behind `pnpm build`, `pnpm serve` and the end-to-end tests.
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  contentType,
  createSiteServer,
  resolvePath,
} from "../scripts/server.ts";
import { buildSite, siteFiles } from "../scripts/site.ts";

const root = join(import.meta.dirname, "..");

const scratch: string[] = [];
const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.close();
  }
  for (const path of scratch.splice(0)) {
    await rm(path, { recursive: true, force: true });
  }
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "ab-site-"));
  scratch.push(dir);
  return dir;
}

describe("buildSite", () => {
  it("copies the site's files, and only those, into a fresh folder", async () => {
    const out = join(await tempDir(), "dist");
    await buildSite(root, out);
    await writeFile(join(out, "stale.txt"), "left over");
    await buildSite(root, out);

    expect((await readdir(out)).sort()).toEqual([...siteFiles].sort());
    expect(await readFile(join(out, "index.html"), "utf8")).toBe(
      await readFile(join(root, "index.html"), "utf8"),
    );
    expect(await readdir(join(out, "assets"))).toContain("script.js");
  });

  it("names every file the page links to", async () => {
    const page = await readFile(join(root, "index.html"), "utf8");
    const local = [
      ...page.matchAll(/(?:href|src)="(?![a-z]+:)([^"#?]+)[^"]*"/g),
    ]
      .map((match) => match[1] ?? "")
      .filter((path) => path !== "" && !path.startsWith("//"));
    expect(local.length).toBeGreaterThan(0);
    for (const path of local) {
      const top = path.split("/")[0] ?? "";
      expect(siteFiles as readonly string[]).toContain(top);
    }
  });
});

describe("the static server", () => {
  it("gives each kind of file its content type", () => {
    expect(contentType("index.html")).toBe("text/html; charset=utf-8");
    expect(contentType("assets/STYLES.CSS")).toBe("text/css; charset=utf-8");
    expect(contentType("site.webmanifest")).toBe("application/manifest+json");
    expect(contentType("blob.bin")).toBe("application/octet-stream");
  });

  it("resolves only paths under its root", () => {
    expect(resolvePath("/site", "/")).toBe("/site/index.html");
    expect(resolvePath("/site", "/assets/a.css?v=2")).toBe(
      "/site/assets/a.css",
    );
    // The URL parser drops dot segments; an encoded slash survives it.
    expect(resolvePath("/site", "/%2e%2e/secret")).toBe("/site/secret");
    expect(resolvePath("/site", "/..%2f..%2fsecret")).toBeUndefined();
    expect(resolvePath("/site/", "/a")).toBe("/site/a");
    expect(resolvePath("/site", "/%E0%A4%A")).toBeUndefined();
  });

  it("serves files, folders' index pages, 404s and refuses escapes", async () => {
    const dir = await tempDir();
    await writeFile(join(dir, "index.html"), "<p>home</p>");
    const server = createSiteServer(dir);
    servers.push(server);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${String(port)}`;

    const home = await fetch(`${base}/`);
    expect(home.status).toBe(200);
    expect(home.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await home.text()).toBe("<p>home</p>");

    expect((await fetch(`${base}/missing.css`)).status).toBe(404);
    expect((await fetch(`${base}/..%2f..%2fetc/passwd`)).status).toBe(400);

    // A folder named without its trailing slash.
    const nested = join(dir, "nested");
    await import("node:fs/promises").then(({ mkdir }) => mkdir(nested));
    await writeFile(join(nested, "index.html"), "nested");
    expect(await (await fetch(`${base}/nested`)).text()).toBe("nested");
    // A folder with no index page ends the response without a body.
    await import("node:fs/promises").then(({ mkdir }) =>
      mkdir(join(dir, "empty")),
    );
    expect(await (await fetch(`${base}/empty`)).text()).toBe("");
  });
});
