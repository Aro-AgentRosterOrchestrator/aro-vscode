import * as vscode from "vscode";

import {
  createIdleRouteReadinessViewModel,
  createLoadingRouteReadinessViewModel,
  createRouteReadinessErrorViewModel,
  createRouteReadinessViewModel,
  routeReadinessSections,
  type RouteReadinessExtensionMessage,
  type RouteReadinessViewModel,
  type RouteReadinessWebviewMessage,
} from "./route-readiness-model";

export type RouteReadinessRunResult =
  | {
      readonly kind: "result";
      readonly input: unknown;
      readonly result: unknown;
      readonly fileName: string;
    }
  | {
      readonly kind: "error";
      readonly fileName: string | null;
      readonly code: string;
      readonly detail: string;
    }
  | { readonly kind: "cancelled" };

export class RouteReadinessViewProvider
  implements vscode.WebviewViewProvider {
  public static readonly viewType = "aro.routeReadiness";

  private view: vscode.WebviewView | undefined;

  public constructor(
    private readonly runFixture: () => Promise<RouteReadinessRunResult>,
  ) {}

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [],
    };
    webviewView.webview.html = this.html();
    webviewView.webview.onDidReceiveMessage((message: unknown) => {
      if (isExtensionMessage(message) && message.type === "selectFixture") {
        void this.selectFixture();
      }
    });
    this.postModel(createIdleRouteReadinessViewModel());
  }

  private async selectFixture(): Promise<void> {
    this.postModel(createLoadingRouteReadinessViewModel());
    try {
      const run = await this.runFixture();
      if (run.kind === "cancelled") {
        this.postModel(createIdleRouteReadinessViewModel());
        return;
      }
      if (run.kind === "error") {
        this.postModel(
          createRouteReadinessErrorViewModel(
            run.fileName,
            run.code,
            run.detail,
          ),
        );
        return;
      }
      this.postModel(
        createRouteReadinessViewModel(run.input, run.result, run.fileName),
      );
    } catch (error: unknown) {
      const detail =
        error instanceof Error ? error.message : "An unknown error occurred.";
      this.postModel(
        createRouteReadinessErrorViewModel(null, "PANEL_ERROR", detail),
      );
    }
  }

  private postModel(model: RouteReadinessViewModel): void {
    const message: RouteReadinessWebviewMessage = {
      type: "render",
      model,
      sections: routeReadinessSections(model),
    };
    void this.view?.webview.postMessage(message);
  }

  private html(): string {
    const nonce = createNonce();
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <title>Route Readiness</title>
  <style nonce="${nonce}">
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      font: var(--vscode-font-weight) var(--vscode-font-size) var(--vscode-font-family);
    }
    main { min-width: 0; padding: 14px; }
    h1, h2, p { margin: 0; }
    h1 { font-size: 1.15rem; font-weight: 600; }
    h2 { font-size: .82rem; text-transform: uppercase; letter-spacing: .04em; color: var(--vscode-descriptionForeground); }
    .shell {
      min-width: 0;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--vscode-panel-border);
    }
    .header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .context { margin-top: 4px; color: var(--vscode-descriptionForeground); line-height: 1.35; }
    .header-actions { flex: 0 0 auto; }
    button {
      max-width: 100%;
      border: 1px solid var(--vscode-button-border, transparent);
      border-radius: 2px;
      padding: 7px 10px;
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      font: inherit;
      cursor: pointer;
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }
    .section-nav {
      position: sticky;
      top: 0;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin: 0 -4px 4px;
      padding: 8px 4px 6px;
      background: var(--vscode-sideBar-background);
    }
    .section-nav a {
      min-width: 0;
      padding: 3px 6px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 10px;
      color: var(--vscode-descriptionForeground);
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    .section-nav a:hover, .section-nav a[aria-current="location"] {
      color: var(--vscode-foreground);
      border-color: var(--vscode-focusBorder);
      background: var(--vscode-list-hoverBackground);
    }
    .section-nav a:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
    .card {
      min-width: 0;
      margin-top: 10px;
      padding: 11px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 4px;
      overflow-wrap: anywhere;
    }
    [data-section] { scroll-margin-top: 48px; }
    .overview { border-color: var(--vscode-focusBorder); }
    .overview h2 {
      margin-top: 2px;
      color: var(--vscode-foreground);
      font-size: 1rem;
      letter-spacing: normal;
      text-transform: none;
    }
    .status {
      display: inline-block;
      margin-bottom: 7px;
      padding: 2px 6px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 10px;
      color: var(--vscode-descriptionForeground);
      font-size: .78rem;
    }
    .approved { color: var(--vscode-testing-iconPassed, var(--vscode-foreground)); }
    .planning { color: var(--vscode-editorWarning-foreground); }
    .error { color: var(--vscode-errorForeground); }
    dt, .filename { color: var(--vscode-descriptionForeground); }
    .filename { margin-bottom: 6px; font-size: .82rem; overflow-wrap: anywhere; }
    .detail { margin-top: 5px; line-height: 1.45; }
    dl { display: grid; grid-template-columns: minmax(5.5rem, 0.42fr) minmax(0, 1fr); gap: 5px 10px; margin: 9px 0 0; }
    dt, dd { min-width: 0; }
    dd { margin: 0; overflow-wrap: anywhere; }
    ul, ol { margin: 8px 0 0; padding-left: 18px; }
    li + li { margin-top: 6px; }
    .notice {
      margin-top: 12px;
      padding: 9px 11px;
      border-left: 3px solid var(--vscode-testing-iconPassed, var(--vscode-focusBorder));
      background: var(--vscode-textBlockQuote-background);
      font-weight: 600;
    }
    .notice::before { content: "Read-only result · "; color: var(--vscode-descriptionForeground); font-weight: 400; }
    .loader { color: var(--vscode-descriptionForeground); }
    @media (max-width: 340px) {
      main { padding: 10px; }
      .header { align-items: stretch; flex-direction: column; }
      .header-actions, .header-actions button { width: 100%; }
      dl { grid-template-columns: 1fr; gap: 1px; }
      dd + dt { margin-top: 5px; }
    }
  </style>
</head>
<body>
  <main>
    <header class="shell">
      <div class="header">
        <h1>Route Readiness</h1>
        <div class="header-actions">
          <button id="choose" type="button">Choose JSON fixture</button>
        </div>
      </div>
      <p class="context">Read-only pre-dispatch check and its recorded lifecycle.</p>
      <section id="dispatch-notice" class="notice" aria-label="Dispatch statement">Nothing was dispatched</section>
    </header>
    <div id="content" aria-live="polite"></div>
  </main>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const content = document.getElementById("content");
    const choose = document.getElementById("choose");
    const dispatchNotice = document.getElementById("dispatch-notice");
    const text = (name, value) => {
      const node = document.createElement(name);
      node.textContent = value;
      return node;
    };
    const section = (id, title) => {
      const node = document.createElement("section");
      node.className = "card";
      node.id = id;
      node.dataset.section = id;
      const heading = text("h2", title);
      heading.id = id + "-title";
      node.setAttribute("aria-labelledby", heading.id);
      node.append(heading);
      return node;
    };
    const fields = (items) => {
      const list = document.createElement("dl");
      for (const [label, value] of items) {
        list.append(text("dt", label));
        list.append(text("dd", value));
      }
      return list;
    };
    const render = (model, sections) => {
      content.replaceChildren();
      choose.disabled = model.status === "loading";
      choose.textContent = model.status === "loading" ? "Checking…" : "Choose JSON fixture";
      dispatchNotice.textContent = model.dispatchNotice;
      const hero = document.createElement("section");
      hero.className = "card overview";
      hero.id = "overview";
      hero.dataset.section = "overview";
      hero.setAttribute("aria-labelledby", "overview-title");
      const badge = text("span", model.status);
      badge.className = "status " + model.status;
      hero.append(badge);
      if (model.fileName) {
        const file = text("div", model.fileName);
        file.className = "filename";
        hero.append(file);
      }
      const headline = text("h2", model.headline);
      headline.id = "overview-title";
      hero.append(headline);
      const detail = text("p", model.detail);
      detail.className = "detail" + (model.status === "loading" ? " loader" : "");
      hero.append(detail);
      if (model.outcome) hero.append(fields([["Outcome", model.outcome]]));
      if (model.errorCode) hero.append(fields([["Error code", model.errorCode]]));
      content.append(hero);

      if (model.request || model.task) {
        const summary = section("input", "Request and task");
        const items = [];
        if (model.request) items.push(
          ["Request", model.request.id],
          ["Intent", model.request.intent],
          ["Expected output", model.request.expectedOutput],
        );
        if (model.task) items.push(
          ["Task", model.task.id],
          ["Domain", model.task.domain],
          ["Objective", model.task.objective],
          ["Risk", model.task.risk],
        );
        summary.append(fields(items));
        content.append(summary);
      }

      if (model.route) {
        const route = section("route", "Approved route");
        route.append(fields([
          ["Route", model.route.id],
          ["Specialist", model.route.specialistId],
          ["State", model.route.state],
          ["Reason", model.route.reason],
        ]));
        content.append(route);
      }

      if (model.capabilityGaps.length || model.reasons.length) {
        const planning = section("planning", "Route reasons and capability gaps");
        if (model.reasons.length) {
          const reasons = document.createElement("ul");
          for (const reason of model.reasons) reasons.append(text("li", reason));
          planning.append(reasons);
        }
        for (const gap of model.capabilityGaps) {
          const card = document.createElement("div");
          card.className = "card";
          card.append(text("strong", gap.kind));
          card.append(text("p", gap.detail));
          if (gap.preventionProposal) card.append(text("p", gap.preventionProposal));
          planning.append(card);
        }
        content.append(planning);
      }

      if (model.status === "approved" || model.status === "planning") {
        const lifecycle = section("lifecycle", "Lifecycle progress");
        if (model.lifecycle.length) {
          const steps = document.createElement("ol");
          for (const state of model.lifecycle) steps.append(text("li", state));
          lifecycle.append(steps);
        } else {
          lifecycle.append(text("p", "No lifecycle transitions were created."));
        }
        content.append(lifecycle);
      }

      if (model.persistence) {
        const receipt = section("receipt", "Persistence receipt");
        receipt.append(fields([
          ["Ledger event", model.persistence.eventId],
          ["Sequence", String(model.persistence.sequence)],
          ["Attempt", model.persistence.attemptId],
          ["Attempt number", String(model.persistence.attemptNumber)],
          ["Duplicate", model.persistence.duplicate ? "yes" : "no"],
        ]));
        content.append(receipt);
      }

      if (sections.length > 1) {
        const nav = document.createElement("nav");
        nav.className = "section-nav";
        nav.setAttribute("aria-label", "Route readiness sections");
        for (const item of sections) {
          const link = text("a", item.label);
          link.href = "#" + item.id;
          link.dataset.target = item.id;
          link.addEventListener("click", () => {
            for (const current of nav.querySelectorAll("[aria-current]")) current.removeAttribute("aria-current");
            link.setAttribute("aria-current", "location");
          });
          nav.append(link);
        }
        nav.firstElementChild?.setAttribute("aria-current", "location");
        content.prepend(nav);
      }
    };
    choose.addEventListener("click", () => {
      vscode.postMessage({ type: "selectFixture" });
    });
    window.addEventListener("message", (event) => {
      const message = event.data;
      if (
        message &&
        message.type === "render" &&
        message.model &&
        Array.isArray(message.sections)
      ) {
        render(message.model, message.sections);
      }
    });
  </script>
</body>
</html>`;
  }
}

function isExtensionMessage(value: unknown):
  value is RouteReadinessExtensionMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return message.type === "selectFixture" &&
    Object.keys(message).length === 1;
}

function createNonce(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
