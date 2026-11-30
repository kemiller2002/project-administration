// Declared conformance inventory for visual-engineering/UI-LAYOUT-INTERACTION@1.0.0
// (pinned at visual-engineering 8da8fbc) for the Project Knowledge Hub portal
// that `python3 scripts/knowledge.py build` writes to dist/: the home page with
// Limen search, and one page per published content entry. Presentation comes
// from Forma 1.0.1 with the Echelon theme, print layout from Folio. Data only.

export const STANDARD = Object.freeze({ id: "visual-engineering/UI-LAYOUT-INTERACTION", version: "1.0.0", source: "kemiller2002/visual-engineering@8da8fbc" });

const link = name => ({ role: "link", name });

// Every published page. The portal is small enough to exercise them all.
export const ROUTES = Object.freeze([
  { id: "home", path: "/index.html", heading: "Work across projects with confidence.", kind: "home" },
  { id: "project-knowledge-hub", path: "/projects/knowledge-hub.html", heading: "Project Knowledge Hub", kind: "article" },
  { id: "howto-add-knowledge", path: "/how-tos/add-knowledge.html", heading: "Add or update knowledge", kind: "article" },
  { id: "guide-find-documentation", path: "/guides/find-the-right-documentation.html", heading: "Find the right project documentation", kind: "article" },
  { id: "faq-where-content-lives", path: "/faqs/where-should-content-live.html", heading: "Where should documentation live?", kind: "article" },
  { id: "ref-authoring-guide", path: "/reference/authoring-guide.html", heading: "Knowledge authoring reference", kind: "article" }
]);

const section = (id, name, hash) =>
  ({ id, control: link(name), kind: "navigate", scope: "nav", destination: `/index.html#${hash}`, target: `#${hash}`, intent: `Show the ${name} section of the home page`, expectedOutcome: `URL becomes /index.html#${hash} and the section is in view` });

// The header renders on every page; links are relative to the page, so the
// destinations below are the resolved paths.
export const CHROME = Object.freeze([
  { id: "brand-home", control: link("Project Knowledge Hub"), kind: "navigate", scope: "banner-brand", destination: "/index.html", intent: "Go to the home page", expectedOutcome: "URL becomes /index.html and its level-one heading is shown" },
  section("nav-projects", "Projects", "project"),
  section("nav-how-tos", "How-tos", "how-to"),
  section("nav-guides", "Guided paths", "guide"),
  section("nav-faqs", "FAQs", "faq"),
  section("nav-reference", "Reference", "reference"),
  { id: "search", control: { role: "searchbox", name: "Search the knowledge hub" }, kind: "search", intent: "Find pages by title, topic, project or audience", expectedOutcome: "On the home page typing filters the cards through the Limen engine and the status reports \"N of 5 pages match\"; on an article page Enter submits to /index.html?q=<query>, which opens with the query applied", resetStrategy: "Clear the query (the Clear button on the home page) or reload; nothing persists" }
]);

const cardClass = Object.freeze({ id: "card", control: { role: "link", name: "/^(projects|how-tos|guides|faqs|reference)\\/[^/]+\\.html$/ (href)" }, kind: "class", hrefPattern: /^(projects|how-tos|guides|faqs|reference)\/[^/]+\.html$/, intent: "Open a knowledge page from its card", expectedOutcome: "Every card has an accessible name and its href resolves (HTTP 200); each card is clicked and lands on the page whose level-one heading the card names" });

const relatedClass = Object.freeze({ id: "related", control: { role: "link", name: "/^\\.\\.\\/(projects|how-tos|guides|faqs|reference)\\/[^/]+\\.html$/ (href)" }, kind: "class", hrefPattern: /^\.\.\/(projects|how-tos|guides|faqs|reference)\/[^/]+\.html$/, intent: "Follow a link to a related knowledge page", expectedOutcome: "Every instance has an accessible name and its href resolves (HTTP 200); the first instance is clicked and lands on its destination" });

export const SURFACES = Object.freeze([
  { id: "chrome", path: "/* (shared header on every page)", kind: "catalog", actions: CHROME, groups: [] },
  { id: "home", path: "/index.html", kind: "catalog", actions: [
    { id: "clear", control: { role: "button", name: "Clear" }, kind: "clear", intent: "Clear the search query", expectedOutcome: "The query empties, every card shows again, the status returns to \"5 pages\" and Clear is disabled again (it is disabled while the query is empty: there is nothing to clear)", resetStrategy: "Terminal: an empty query is the initial state" },
    cardClass
  ], groups: [
    { id: "search-row", relation: "top-edge", edge: "top", ruleId: "ULI-L01", widths: [768, 1280], peers: [{ role: "searchbox", name: "Search the knowledge hub" }, { role: "button", name: "Clear" }], rationale: "The query field and its Clear button share one row in Forma's search control and align at their top edges" },
    { id: "search-stack", relation: "left-edge", edge: "left", ruleId: "ULI-L10", widths: [320, 390], peers: [{ role: "searchbox", name: "Search the knowledge hub" }, { role: "button", name: "Clear" }], rationale: "At phone widths Forma's search control stacks Clear under the field, full width, on a shared left edge" }
  ] },
  ...ROUTES.filter(route => route.kind === "article").map(route =>
    ({ id: route.id, path: route.path, kind: "catalog", actions: [relatedClass], groups: [] }))
]);

export const surfaceForRoute = route => SURFACES.find(surface => surface.id === route.id);

export const declaredActionsFor = route => [
  ...CHROME.map(action => ({ ...action, surfaceId: "chrome" })),
  ...(surfaceForRoute(route)?.actions ?? []).map(action => ({ ...action, surfaceId: route.id }))
];

// Shared Forma/Folio/Limen defects are reported upstream, not patched here.
export const UPSTREAM_DEFECTS = Object.freeze({});
