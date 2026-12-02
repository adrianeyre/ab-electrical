// @vitest-environment jsdom
//
// assets/script.js, the site's only script, run against the real page
// (index.html) in jsdom. Each test loads a fresh copy of the page and runs
// the script again, with the browser features jsdom lacks
// (matchMedia, IntersectionObserver, <dialog>'s showModal) stubbed as the
// test needs them.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

const root = join(import.meta.dirname, "..");
const page = readFileSync(join(root, "index.html"), "utf8");
// A variable, so TypeScript does not type-check the plain browser script.
const script = join(root, "assets", "script.js");

/** IntersectionObserver as a test drives it: `trigger` reports an entry. */
class FakeObserver {
  static instances: FakeObserver[] = [];
  readonly observed = new Set<Element>();
  readonly callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeObserver.instances.push(this);
  }
  observe(el: Element): void {
    this.observed.add(el);
  }
  unobserve(el: Element): void {
    this.observed.delete(el);
  }
  disconnect(): void {
    this.observed.clear();
  }
  trigger(target: Element, isIntersecting = true): void {
    this.callback(
      [{ target, isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

interface Options {
  /** localStorage before the script runs. */
  readonly storage?: Readonly<Record<string, string>>;
  /** What `prefers-reduced-motion: reduce` answers. */
  readonly reducedMotion?: boolean;
  /** Whether IntersectionObserver exists. */
  readonly observer?: boolean;
  /** Whether <dialog> has a working showModal(). */
  readonly showModal?: boolean;
  /** Whether localStorage throws, as it can in a private window. */
  readonly storageThrows?: boolean;
}

const dialogProto = HTMLDialogElement.prototype as Partial<
  Pick<HTMLDialogElement, "showModal" | "close">
>;

async function load(options: Options = {}): Promise<void> {
  vi.resetModules();
  localStorage.clear();
  for (const [key, value] of Object.entries(options.storage ?? {})) {
    localStorage.setItem(key, value);
  }
  if (options.storageThrows === true) {
    const fail = (): never => {
      throw new Error("storage disabled");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(fail);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(fail);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(fail);
  }

  const parsed = new DOMParser().parseFromString(page, "text/html");
  document.replaceChild(
    document.importNode(parsed.documentElement, true),
    document.documentElement,
  );
  // Browsers expose a form's controls as its named properties
  // (`form.email`); jsdom does not, so the test gives the form them.
  const form = document.getElementById("contactForm") as HTMLFormElement;
  for (const name of ["name", "email", "message"]) {
    Object.defineProperty(form, name, {
      value: form.elements.namedItem(name),
      configurable: true,
    });
  }
  // As index.html's inline script does before first paint.
  if (options.storage?.["ab-motion"] === "reduce") {
    document.documentElement.setAttribute("data-motion", "reduce");
  }
  const theme = options.storage?.["ab-theme"];
  if (theme !== undefined) {
    document.documentElement.setAttribute("data-theme", theme);
  }

  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: options.reducedMotion ?? false })),
  );
  FakeObserver.instances = [];
  vi.stubGlobal(
    "IntersectionObserver",
    options.observer === false ? undefined : FakeObserver,
  );
  if (options.observer === false) {
    Reflect.deleteProperty(window, "IntersectionObserver");
  }
  if (options.showModal === true) {
    dialogProto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    dialogProto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  } else {
    delete dialogProto.showModal;
    delete dialogProto.close;
  }

  await import(/* @vite-ignore */ script);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function byId(id: string): HTMLElement;
function byId<T extends HTMLElement>(id: string, type: new () => T): T;
function byId(
  id: string,
  type: new () => HTMLElement = HTMLElement,
): HTMLElement {
  const el = document.getElementById(id);
  if (!(el instanceof type)) {
    throw new Error(`#${id} is not on the page, or not a ${type.name}`);
  }
  return el;
}
const html = (): HTMLElement => document.documentElement;
const key = (target: EventTarget, init: KeyboardEventInit): void => {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
  );
};

describe("theme toggle", () => {
  it("cycles system, light, dark and back, remembering the choice", async () => {
    await load();
    const button = byId("themeBtn");
    expect(html().hasAttribute("data-theme")).toBe(false);
    expect(button.getAttribute("aria-label")).toContain("system");

    button.click();
    expect(html().getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("ab-theme")).toBe("light");

    button.click();
    expect(html().getAttribute("data-theme")).toBe("dark");
    expect(button.getAttribute("title")).toBe("Theme: dark (click to change)");

    button.click();
    expect(html().hasAttribute("data-theme")).toBe(false);
    expect(localStorage.getItem("ab-theme")).toBeNull();
  });

  it("starts from the stored theme", async () => {
    await load({ storage: { "ab-theme": "dark" } });
    expect(byId("themeBtn").getAttribute("aria-label")).toBe(
      "Colour theme: dark. Click to change.",
    );
  });

  it("still works when storage is unavailable", async () => {
    await load({ storageThrows: true });
    const button = byId("themeBtn");
    button.click();
    expect(html().getAttribute("data-theme")).toBe("light");
    button.click();
    button.click();
    expect(html().hasAttribute("data-theme")).toBe(false);
  });
});

describe("header and back-to-top", () => {
  it("shadows the header and shows back-to-top as the page scrolls", async () => {
    await load();
    const header = byId("siteHeader");
    const toTop = byId("toTop");
    expect(header.classList.contains("scrolled")).toBe(false);

    vi.stubGlobal("scrollY", 100);
    window.dispatchEvent(new Event("scroll"));
    expect(header.classList.contains("scrolled")).toBe(true);
    expect(toTop.classList.contains("show")).toBe(false);

    vi.stubGlobal("scrollY", 900);
    window.dispatchEvent(new Event("scroll"));
    expect(toTop.classList.contains("show")).toBe(true);
  });

  it("scrolls back to the top smoothly, or at once when motion is reduced", async () => {
    await load();
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    byId("toTop").click();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "smooth" });

    html().setAttribute("data-motion", "reduce");
    byId("toTop").click();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "auto" });
  });
});

describe("mobile menu", () => {
  it("opens, focuses its first link, and closes on a link or Escape", async () => {
    await load();
    const button = byId("menuBtn");
    const panel = byId("mobilePanel");

    button.click();
    expect(panel.classList.contains("open")).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-label")).toBe("Close menu");
    const first = panel.querySelector("a");
    expect(document.activeElement).toBe(first);

    first?.click();
    expect(panel.classList.contains("open")).toBe(false);

    button.click();
    key(document, { key: "Enter" });
    expect(panel.classList.contains("open")).toBe(true);
    key(document, { key: "Escape" });
    expect(panel.classList.contains("open")).toBe(false);
    expect(document.activeElement).toBe(button);

    // Escape with the menu shut does nothing.
    key(document, { key: "Escape" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes on a click inside the panel that is not a link only when it is", async () => {
    await load();
    byId("menuBtn").click();
    byId("mobilePanel").click();
    expect(byId("mobilePanel").classList.contains("open")).toBe(true);
  });
});

describe("scroll reveal, counters and active nav link", () => {
  it("reveals sections and counts up as they come into view", async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame"] });
    await load();
    const [reveal, counters, sections] = FakeObserver.instances;
    const section = document.querySelector(".reveal");
    if (!reveal || !counters || !sections || section === null) {
      throw new Error("observers or sections missing");
    }

    reveal.trigger(section, false);
    expect(section.classList.contains("in")).toBe(false);
    reveal.trigger(section);
    expect(section.classList.contains("in")).toBe(true);
    expect(reveal.observed.has(section)).toBe(false);

    const counter = document.querySelector<HTMLElement>("[data-suffix]");
    const plain = document.querySelector<HTMLElement>("[data-plain]");
    if (counter === null || plain === null) {
      throw new Error("counters missing");
    }
    counters.trigger(counter, false);
    counters.trigger(counter);
    counters.trigger(plain);
    expect(plain.textContent).toBe("Domestic & commercial");
    vi.advanceTimersByTime(700);
    expect(Number.parseInt(counter.textContent, 10)).toBeGreaterThan(0);
    vi.advanceTimersByTime(1000);
    expect(counter.textContent).toBe("25+");

    const about = byId("about");
    sections.trigger(about);
    expect(
      document.querySelector('.nav-links a[href="#about"]')?.classList,
    ).toContain("active");
    sections.trigger(byId("contact"));
    expect(
      document.querySelector('.nav-links a[href="#about"]')?.classList,
    ).not.toContain("active");
    sections.trigger(byId("contact"), false);
    sections.trigger(document.body);
  });

  it("shows everything at once when motion is reduced", async () => {
    await load({ reducedMotion: true });
    const counters = FakeObserver.instances[0];
    const counter = document.querySelector<HTMLElement>("[data-suffix]");
    if (counters === undefined || counter === null) {
      throw new Error("counters missing");
    }
    for (const el of document.querySelectorAll(".reveal")) {
      expect(el.classList).toContain("in");
    }
    counters.trigger(counter);
    expect(counter.textContent).toBe("25+");
  });

  it("shows everything without IntersectionObserver", async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame"] });
    await load({ observer: false });
    for (const el of document.querySelectorAll(".reveal")) {
      expect(el.classList).toContain("in");
    }
    vi.advanceTimersByTime(2000);
    for (const el of document.querySelectorAll<HTMLElement>("[data-suffix]")) {
      expect(el.textContent).toBe("25+");
    }
  });
});

describe("contact form", () => {
  const form = (): HTMLFormElement => byId("contactForm", HTMLFormElement);
  const field = (id: string): HTMLInputElement | HTMLTextAreaElement => {
    const el = byId(id);
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      return el;
    }
    throw new Error(`#${id} is not a form field`);
  };
  const submit = (): void => {
    form().dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
  };

  it("flags every empty field, summarises them and focuses the first", async () => {
    await load();
    submit();
    expect(byId("formErrors").textContent).toBe(
      "There are 3 problems with this form. Please check the highlighted fields.",
    );
    for (const id of ["name", "email", "message"]) {
      expect(byId(`f-${id}`).classList).toContain("invalid");
      expect(field(id).getAttribute("aria-invalid")).toBe("true");
    }
    expect(document.activeElement).toBe(field("name"));
    expect(byId("formStatus").classList).not.toContain("show");
  });

  it("flags a single bad email address", async () => {
    await load();
    field("name").value = "Sam";
    field("email").value = "not-an-address";
    field("message").value = "A new socket, please.";
    submit();
    expect(byId("formErrors").textContent).toBe(
      "There is 1 problem with this form. Please check the highlighted field.",
    );
    expect(document.activeElement).toBe(field("email"));
  });

  it("flags only the missing message", async () => {
    await load();
    field("name").value = "Sam";
    field("email").value = "sam@example.com";
    submit();
    expect(document.activeElement).toBe(field("message"));
  });

  it("composes an email when everything is filled in", async () => {
    await load();
    // jsdom cannot follow a mailto: link; it reports that, and nothing else.
    const errors = vi.spyOn(console, "error").mockImplementation(() => {
      // jsdom's "Not implemented: navigation".
    });
    field("name").value = " Sam ";
    field("email").value = "sam@example.com";
    field("message").value = "A new socket, please.";
    submit();
    expect(byId("formErrors").textContent).toBe("");
    expect(byId("formStatus").classList).toContain("show");
    expect(form().querySelectorAll(".invalid")).toHaveLength(0);
    errors.mockRestore();
  });

  it("checks each field again as it is left", async () => {
    await load();
    submit();
    field("name").value = "Sam";
    field("name").dispatchEvent(new Event("blur"));
    expect(byId("f-name").classList).not.toContain("invalid");

    field("message").dispatchEvent(new Event("blur"));
    expect(byId("f-message").classList).toContain("invalid");

    field("email").value = "nope";
    field("email").dispatchEvent(new Event("blur"));
    expect(byId("f-email").classList).toContain("invalid");
    field("email").value = "sam@example.com";
    field("email").dispatchEvent(new Event("blur"));
    expect(byId("f-email").classList).not.toContain("invalid");
  });

  it("works without the error summary", async () => {
    await load();
    byId("formErrors").remove();
    submit();
    expect(document.activeElement).toBe(field("name"));
    field("name").value = "Sam";
    field("email").value = "sam@example.com";
    field("message").value = "Hi";
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    submit();
    expect(byId("formStatus").classList).toContain("show");
  });
});

describe("footer year", () => {
  it("shows this year", async () => {
    await load();
    expect(byId("year").textContent).toBe(String(new Date().getFullYear()));
  });
});

describe("cookie banner and map consent", () => {
  it("shows the banner until it is acknowledged", async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame"] });
    await load();
    const banner = byId("cookieBanner");
    expect(banner.hidden).toBe(false);
    vi.advanceTimersByTime(20);
    expect(banner.classList).toContain("show");

    byId("cookieAccept").click();
    expect(banner.hidden).toBe(true);
    expect(localStorage.getItem("ab-cookie-consent")).toBe("acknowledged");
  });

  it("stays hidden once acknowledged", async () => {
    await load({ storage: { "ab-cookie-consent": "acknowledged" } });
    expect(byId("cookieBanner").hidden).toBe(true);
  });

  it("loads the map only after it is enabled, and remembers that", async () => {
    await load();
    const frame = byId("mapWrap").querySelector("iframe");
    expect(frame?.getAttribute("src")).toBeNull();
    byId("enableMap").click();
    expect(frame?.getAttribute("src")).toBe(frame?.getAttribute("data-src"));
    expect(byId("mapWrap").classList).toContain("consented");
    expect(localStorage.getItem("ab-maps-consent")).toBe("granted");

    await load({ storage: { "ab-maps-consent": "granted" } });
    expect(byId("mapWrap").classList).toContain("consented");
  });

  it("copes with the banner, button and map missing", async () => {
    await load();
    for (const id of ["cookieBanner", "cookieAccept", "mapWrap", "enableMap"]) {
      document.getElementById(id)?.remove();
    }
    // The script runs again on the trimmed page.
    vi.resetModules();
    await import(/* @vite-ignore */ script);
    expect(document.getElementById("cookieBanner")).toBeNull();
  });
});

describe("reduce motion setting", () => {
  it("turns motion off and on, remembering the choice", async () => {
    await load();
    const toggle = byId("motionToggle", HTMLInputElement);
    expect(toggle.checked).toBe(false);
    expect(byId("motionState").textContent).toBe("Off");

    toggle.checked = true;
    toggle.dispatchEvent(new Event("change"));
    expect(html().getAttribute("data-motion")).toBe("reduce");
    expect(byId("motionState").textContent).toBe("On");
    expect(localStorage.getItem("ab-motion")).toBe("reduce");
    for (const el of document.querySelectorAll(".reveal")) {
      expect(el.classList).toContain("in");
    }

    toggle.checked = false;
    toggle.dispatchEvent(new Event("change"));
    expect(html().hasAttribute("data-motion")).toBe(false);
    expect(localStorage.getItem("ab-motion")).toBeNull();
  });

  it("starts on when it was saved, even without storage to clear", async () => {
    await load({ storage: { "ab-motion": "reduce" } });
    expect(byId("motionToggle", HTMLInputElement).checked).toBe(true);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });
    const toggle = byId("motionToggle", HTMLInputElement);
    toggle.checked = false;
    toggle.dispatchEvent(new Event("change"));
    expect(byId("motionState").textContent).toBe("Off");
  });
});

describe("dialogs", () => {
  const dialogs = [
    ["cookie", "cookieDialog"],
    ["a11y", "a11yDialog"],
    ["privacy", "privacyDialog"],
    ["terms", "termsDialog"],
  ] as const;

  it.each(dialogs)(
    "opens and closes the %s dialog with showModal()",
    async (name, id) => {
      await load({ showModal: true });
      const dialog = byId(id);
      const opener = document.querySelector<HTMLElement>(`[data-${name}-open]`);
      opener?.click();
      expect(dialog.hasAttribute("open")).toBe(true);
      expect(dialog.hasAttribute("data-fallback")).toBe(false);
      // Opening an open dialog again does nothing.
      opener?.click();

      dialog.querySelector<HTMLElement>(`[data-${name}-close]`)?.click();
      expect(dialog.hasAttribute("open")).toBe(false);

      opener?.click();
      dialog.click();
      expect(dialog.hasAttribute("open")).toBe(false);
    },
  );

  it("falls back to a modal of its own when showModal() does not open", async () => {
    await load({ showModal: true });
    dialogProto.showModal = () => undefined;
    const dialog = byId("privacyDialog");
    document.querySelector<HTMLElement>("[data-privacy-open]")?.click();
    expect(dialog.hasAttribute("data-fallback")).toBe(true);
  });

  it("without showModal(), traps focus, inerts the page and restores focus", async () => {
    await load();
    const opener = document.querySelector<HTMLElement>("[data-a11y-open]");
    const dialog = byId("a11yDialog");
    if (opener === null) {
      throw new Error("no opener");
    }
    opener.focus();
    opener.click();

    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(byId("main").hasAttribute("inert")).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);

    // jsdom has no layout, so give every control a size for the trap.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(10);
    const items = dialog.querySelectorAll<HTMLElement>(
      "a[href], button:not([disabled]), input:not([disabled])",
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (first === undefined || last === undefined) {
      throw new Error("no controls in the dialog");
    }
    last.focus();
    key(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    key(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    // Tab elsewhere in the dialog and other keys are left alone.
    first.focus();
    key(dialog, { key: "Tab" });
    key(dialog, { key: "a" });
    expect(document.activeElement).toBe(first);

    key(dialog, { key: "Escape" });
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(byId("main").hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it("stacks fallback dialogs, keeping only the top one interactive", async () => {
    await load();
    const cookie = byId("cookieDialog");
    const privacy = byId("privacyDialog");
    document.querySelector<HTMLElement>("[data-cookie-open]")?.click();
    // The cookie policy links to the privacy policy.
    const link = cookie.querySelector<HTMLElement>("[data-privacy-open]");
    const opener =
      link ?? document.querySelector<HTMLElement>("[data-privacy-open]");
    opener?.click();
    expect(privacy.hasAttribute("open")).toBe(true);
    expect(cookie.hasAttribute("inert")).toBe(true);

    privacy.querySelector<HTMLElement>("[data-privacy-close]")?.click();
    expect(privacy.hasAttribute("open")).toBe(false);
    expect(cookie.hasAttribute("inert")).toBe(false);
    expect(byId("main").hasAttribute("inert")).toBe(true);

    cookie.querySelector<HTMLElement>("[data-cookie-close]")?.click();
    expect(byId("main").hasAttribute("inert")).toBe(false);
  });

  it("does not trap focus in a dialog with nothing to focus", async () => {
    await load();
    const dialog = byId("termsDialog");
    document.querySelector<HTMLElement>("[data-terms-open]")?.click();
    key(dialog, { key: "Tab" });
    expect(dialog.hasAttribute("open")).toBe(true);
  });
});
