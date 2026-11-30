// UI conformance suite for the Project Knowledge Hub portal (dist/) against
// visual-engineering/UI-LAYOUT-INTERACTION@1.0.0. Controls resolve by role and
// accessible name; waits are web-first; actions compare observed pre/post
// state. No coordinates, no fixed sleeps. tests/site/portal.browser.mjs keeps
// its own checks (Forma, theme order, Folio print); this suite produces the
// contract's evidence.
import { expect, test } from "@playwright/test";
import {
  CONTRACT_WIDTHS,
  expectActionOutcome,
  expectLabelIntact,
  expectNoOverflow,
  inventoryActions,
  measureAlignment,
  recordTabSequence,
  scaleDefaultText,
  settleFontsAndFrames,
  wasFocusedDuringSequence
} from "./forma-conformance/index.mjs";
import { CHROME, ROUTES, SURFACES, declaredActionsFor } from "./surfaces.mjs";

const TOTAL = ROUTES.filter(route => route.kind === "article").length;
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const annotate = (type, description) => test.info().annotations.push({ type, description });
const urlOf = (path, query = "") => new RegExp(`^https?://[^/]+${escape(path)}${escape(query)}$`);
const SCOPES = Object.freeze({
  "banner-brand": page => page.getByRole("banner"),
  nav: page => page.getByRole("banner").getByRole("navigation"),
  main: page => page.getByRole("main")
});
const scoped = (page, scope) => (scope ? SCOPES[scope](page) : page);
const control = (page, action) => scoped(page, action.scope).getByRole(action.control.role, { name: action.control.name, exact: true });
const searchbox = page => page.getByRole("searchbox", { name: "Search the knowledge hub" });
const status = page => page.locator(".forma-search__status");
const routeById = id => ROUTES.find(route => route.id === id);
const resolve = (from, href) => new URL(href, `http://x${from}`).pathname;

// --- Every route at every contract width -------------------------------------

for (const width of CONTRACT_WIDTHS) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const route of ROUTES) {
      test(`${route.path} renders without overflow, with intact navigation labels`, async ({ page }) => {
        annotate("uli-surface", route.id);
        annotate("uli-surface", "chrome");
        await page.goto(route.path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoOverflow(page);
        const nav = SCOPES.nav(page).getByRole("link");
        await expect(nav).toHaveCount(5);
        for (const index of [...Array(await nav.count()).keys()]) await expectLabelIntact(nav.nth(index));
      });

      test(`${route.path} renders only declared actions`, async ({ page }) => {
        annotate("uli-surface", route.id);
        await page.goto(route.path);
        await settleFontsAndFrames(page);
        const declared = declaredActionsFor(route);
        const rendered = await inventoryActions(page.locator("body"));
        const matches = item => declared.some(action => (action.kind === "class"
          ? item.role === "link" && action.hrefPattern.test(item.href ?? "")
          : action.control.role === item.role && action.control.name === item.name));
        expect(rendered.filter(item => !matches(item)).map(item => `${item.role} "${item.name}" -> ${item.href}`), "ULI-A10: enabled actions without a declared contract").toEqual([]);
        expect(rendered.filter(item => !item.name), "ULI-A06: actions without an accessible name").toEqual([]);
      });
    }
  });

  test.describe(`at ${width}px with 200% text`, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const route of ROUTES) {
      test(`${route.path} reflows without overflow`, async ({ page }) => {
        annotate("uli-surface", route.id);
        await page.goto(route.path);
        await scaleDefaultText(page, 2);
        await expectNoOverflow(page);
        const nav = SCOPES.nav(page).getByRole("link");
        for (const index of [...Array(await nav.count()).keys()]) await expectLabelIntact(nav.nth(index));
      });
    }
  });
}

// --- One document outline: a single h1 per page ------------------------------

for (const route of ROUTES) {
  test(`${route.path} has exactly one level-one heading`, async ({ page }) => {
    annotate("uli-surface", route.id);
    await page.goto(route.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.heading);
  });
}

// --- ULI-L01/L10: declared groups ---------------------------------------------

for (const surface of SURFACES) {
  for (const group of surface.groups) {
    for (const width of group.widths) {
      test.describe(`${surface.id} group ${group.id} at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 } });
        test(`peers align at the ${group.edge} edge`, async ({ page }) => {
          annotate("uli-group", `${surface.id}/${group.id}@${width}`);
          await page.goto(routeById(surface.id).path);
          if (group.prepare) await group.prepare(page);
          const report = await measureAlignment(page, { ruleId: group.ruleId, id: group.id, edge: group.edge, toleranceCssPx: 1, peers: group.peers });
          expect(report.status, JSON.stringify(report)).toBe("PASS");
        });
      });
    }
  }
}

// --- Destinations of every declared link -------------------------------------

for (const route of ROUTES) {
  test.describe(`${route.path} link destinations`, () => {
    for (const action of declaredActionsFor(route).filter(item => item.control.role === "link")) {
      test(`${action.surfaceId}/${action.id} is valid`, async ({ page, request }) => {
        annotate("uli-destination", `${action.surfaceId}/${action.id}`);
        await page.goto(route.path);
        if (action.kind === "class") {
          const hrefs = (await SCOPES.main(page).locator("a[href]").evaluateAll(elements => elements.map(element => element.getAttribute("href"))))
            .filter(href => action.hrefPattern.test(href));
          expect(hrefs.length, `${action.id} has instances`).toBeGreaterThan(0);
          for (const href of hrefs) expect((await request.get(resolve(route.path, href))).status(), href).toBe(200);
          return;
        }
        const located = control(page, action);
        await expect(located).toHaveCount(1);
        expect(resolve(route.path, await located.getAttribute("href")) + (action.target ?? ""), action.id)
          .toBe(action.destination + (action.target && !action.destination.endsWith(action.target) ? action.target : ""));
        expect((await request.get(action.destination.split("#")[0])).status(), action.destination).toBe(200);
        if (action.target) await expect(page.request.get(action.destination.split("#")[0]).then(response => response.text())).resolves.toContain(`id="${action.target.slice(1)}"`);
      });
    }
  });
}

// --- ULI-A02/A06: navigation outcomes ----------------------------------------

const ARTICLE = routeById("howto-add-knowledge").path;

for (const width of [390, 1280]) {
  test.describe(`navigation outcomes at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    // Header links start on an article page, so every link is a real transition.
    for (const action of CHROME.filter(item => item.kind === "navigate")) {
      test(`chrome: ${action.id}`, async ({ page }) => {
        annotate("uli-action", `chrome/${action.id}`);
        await page.goto(ARTICLE);
        await expectActionOutcome(page, { ruleId: "ULI-A02", action: { ...action.control, scope: scoped(page, action.scope) }, outcome: { kind: "url", expected: urlOf(action.destination) } });
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(routeById("home").heading);
        if (action.target) await expect(page.locator(action.target)).toBeInViewport();
      });
    }

    // Every card, not a sample: each lands on the page its title names.
    for (const route of ROUTES.filter(item => item.kind === "article")) {
      test(`home: card -> ${route.path}`, async ({ page }) => {
        annotate("uli-action", "home/card");
        await page.goto("/index.html");
        const card = SCOPES.main(page).getByRole("link", { name: new RegExp(`^${escape(route.heading)}(\\s|$)`) });
        await expectActionOutcome(page, { ruleId: "ULI-A02", action: { role: "link", name: new RegExp(`^${escape(route.heading)}(\\s|$)`), scope: SCOPES.main(page) }, outcome: { kind: "url", expected: urlOf(route.path) } });
        await expect(card).toHaveCount(0);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.heading);
      });
    }

    for (const route of ROUTES.filter(item => item.kind === "article")) {
      test(`${route.id}: related`, async ({ page }) => {
        annotate("uli-action", `${route.id}/related`);
        await page.goto(route.path);
        const first = SCOPES.main(page).locator("a[href^='../']").first();
        const href = await first.getAttribute("href");
        const name = (await first.textContent()).replace(/\s+/g, " ").trim();
        const destination = resolve(route.path, href);
        await expectActionOutcome(page, { ruleId: "ULI-A02", action: { role: "link", name, scope: SCOPES.main(page) }, outcome: { kind: "url", expected: urlOf(destination) } });
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(routeById(ROUTES.find(item => item.path === destination).id).heading);
      });
    }
  });
}

// --- Search and Clear: real engine state, honest empty state (ULI-A02/A07) ---

test.describe("search", () => {
  test("with no query every card shows and the empty state does not", async ({ page }) => {
    annotate("uli-action", "chrome/search");
    await page.goto("/index.html");
    await expect(status(page)).toHaveText(`${TOTAL} pages`);
    await expect(SCOPES.main(page).locator("a.card:visible")).toHaveCount(TOTAL);
    await expect(page.getByRole("heading", { name: "No pages match every search term" })).toBeHidden();
  });

  test("typing on the home page filters the cards and reports the count", async ({ page }) => {
    annotate("uli-action", "chrome/search");
    await page.goto("/index.html");
    await expect(status(page)).toHaveText(`${TOTAL} pages`);
    await searchbox(page).fill("authoring");
    await expect(status(page)).toHaveText(/^[1-9] of 5 pages match$/);
    const count = Number((await status(page).textContent()).match(/^(\d+)/)[1]);
    await expect(SCOPES.main(page).locator("a.card:visible")).toHaveCount(count);
    await expect(SCOPES.main(page).getByRole("link", { name: /^Knowledge authoring reference\b/ })).toBeVisible();
  });

  test("a query with no match reports zero matches and shows the empty state", async ({ page }) => {
    annotate("uli-action", "chrome/search");
    await page.goto("/index.html");
    await searchbox(page).fill("zzzz-no-such-term");
    await expect(status(page)).toHaveText("0 of 5 pages match");
    await expect(SCOPES.main(page).locator("a.card:visible")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "No pages match every search term" })).toBeVisible();
  });

  test("Enter on an article page submits the query to the home page", async ({ page }) => {
    annotate("uli-action", "chrome/search");
    await page.goto(ARTICLE);
    await searchbox(page).fill("authoring");
    await searchbox(page).press("Enter");
    await expect(page).toHaveURL(urlOf("/index.html", "?q=authoring"));
    await expect(searchbox(page)).toHaveValue("authoring");
    await expect(status(page)).toHaveText(/^[1-9] of 5 pages match$/);
  });

  test("Clear empties the query, restores every card and disables itself", async ({ page }) => {
    annotate("uli-action", "home/clear");
    await page.goto("/index.html?q=zzzz-no-such-term");
    await expect(status(page)).toHaveText("0 of 5 pages match");
    const clear = page.getByRole("button", { name: "Clear" });
    await expect(clear).toBeEnabled();
    // Pre-state: the honest empty state is shown. Clear must hide it.
    await expectActionOutcome(page, { ruleId: "ULI-A02", action: { role: "button", name: "Clear" }, outcome: { kind: "visible", target: { role: "heading", name: "No pages match every search term" }, expected: false } });
    await expect(searchbox(page)).toHaveValue("");
    await expect(status(page)).toHaveText(`${TOTAL} pages`);
    await expect(SCOPES.main(page).locator("a.card:visible")).toHaveCount(TOTAL);
    await expect(clear).toBeDisabled();
  });
});

// --- ULI-A08: keyboard reachability ------------------------------------------

for (const route of [routeById("home"), routeById("howto-add-knowledge")]) {
  test(`every action on ${route.path} is reachable by keyboard`, async ({ page }) => {
    annotate("uli-surface", route.id);
    annotate("uli-surface", "chrome");
    await page.goto(route.path);
    const links = SCOPES.main(page).locator("a[href]");
    await recordTabSequence(page, CHROME.length + (await links.count()) + 4);
    for (const action of CHROME) expect(await wasFocusedDuringSequence(control(page, action)), `chrome/${action.id}`).toBe(true);
    for (const index of [...Array(await links.count()).keys()]) expect(await wasFocusedDuringSequence(links.nth(index)), `main link ${index + 1}`).toBe(true);
  });
}
