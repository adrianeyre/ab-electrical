// A small static file server for the built site, for local previews and
// the end-to-end tests. It serves only what is under its root, and answers
// a folder with its index.html.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { extname, join, normalize, sep } from "node:path";

const types: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};

/** The content type for `path`, by its extension. */
export function contentType(path: string): string {
  return types[extname(path).toLowerCase()] ?? "application/octet-stream";
}

/**
 * The file under `root` that `url` names, or `undefined` when it names
 * something outside `root`.
 */
export function resolvePath(root: string, url: string): string | undefined {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return undefined;
  }
  const path = normalize(join(root, pathname));
  const base = normalize(root.endsWith(sep) ? root : root + sep);
  if (path !== normalize(root) && !path.startsWith(base)) {
    return undefined;
  }
  return pathname.endsWith("/") ? join(path, "index.html") : path;
}

/** A server for the files under `root`; call `listen` to start it. */
export function createSiteServer(root: string): Server {
  return createServer((request, response) => {
    const path = resolvePath(root, request.url ?? "/");
    if (path === undefined) {
      response.writeHead(400).end("Bad request");
      return;
    }
    stat(path).then(
      (stats) => {
        const file = stats.isDirectory() ? join(path, "index.html") : path;
        response.writeHead(200, { "content-type": contentType(file) });
        createReadStream(file)
          .on("error", () => response.end())
          .pipe(response);
      },
      () => response.writeHead(404).end("Not found"),
    );
  });
}
