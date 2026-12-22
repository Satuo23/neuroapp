// The published container configures this single GA4 destination.
const containerId = "GTM-K8QGLF3R";
const id = "G-ND4KXPDJ6M";
const origin = "https://cereora.com";
const choiceKey = "nf.gaConsent";
const laterKey = "nf.gaLater";
const started = new WeakSet();

// Accept only complete campaigns with one known value per field. Do not pass
// through search text, click IDs, room codes or arbitrary tracking parameters.
const campaigns = {
  utm_source:["instagram","tiktok","youtube","facebook","reddit","whatsapp"],
  utm_medium:["social","organic_social","referral"],
  utm_campaign:["mind_heist","lightspeed","first_flight","mine","mine_five_seconds",
    "mine_reel","draw_or_die","neural_flanker","cereora"]
};
function campaignQuery(fromGuide) {
  let query = location.search;
  // A guest can go from a tagged guide to the game before making a choice.
  // Only after opt-in, recover the same three labels from that one hop.
  if (!query && fromGuide && document.referrer) {
    try {
      const previous = new URL(document.referrer);
      if (previous.origin === origin && /^\/games\/(?:[a-z0-9-]+\/)?$/.test(previous.pathname))
        query = previous.search;
    } catch {}
  }
  const input = new URLSearchParams(query);
  const output = new URLSearchParams();
  for (const [key, allowed] of Object.entries(campaigns)) {
    const values = input.getAll(key);
    if (values.length !== 1 || !allowed.includes(values[0])) return "";
    output.set(key, values[0]);
  }
  return "?" + output;
}

export function consentState(browser) {
  try {
    if (browser.navigator.globalPrivacyControl || browser.navigator.doNotTrack === "1" ||
        browser.doNotTrack === "1" || browser.localStorage.getItem("nf.noPulse") === "1") return "blocked";
    const choice = browser.localStorage.getItem(choiceKey);
    return choice === "yes" || choice === "no" ? choice : "ask";
  } catch {
    return "blocked";
  }
}

// Use catalogue entries, never the live title, URL, search text or account data.
export function publicScreen(hash, {activeGames, labs, duelNames}) {
  const route = hash.replace(/^#\/?/, "") || "home";
  const [page, part] = route.split("/");
  if (page === "membership" && route !== page) return null;
  if (page === "exercise") {
    const game = activeGames.find(g => String(g.id) === part);
    return game ? {path: "/exercise/" + game.id, title: game.name} : null;
  }
  if (page === "lab") {
    const lab = labs.find(l => l.id === part);
    return lab ? {path: "/lab/" + lab.id, title: lab.name} : null;
  }
  const pages = {
    home:"Cognitive Lab", multiplayer:"Multiplayer", ...duelNames,
    universe:"Universe", hangar:"Hangar", other:"The Other You", omega:"The Omega Paradox",
    mimic:"The Mimic", alien:"Alien Intelligence", programme:"Daily programme",
    library:"Knowledge Library", membership:"Cereora Pro", prix:"Grand Prix",
    gauntlet:"Gauntlet", circuit:"Circuit", revenge:"Revenge", transmission:"Transmission"
  };
  if (!Object.hasOwn(pages, page)) return null;
  return {path: page === "home" ? "/" : "/" + page, title: pages[page]};
}

function referral() {
  try {
    const url = new URL(document.referrer);
    if (url.protocol === "https:" && url.origin !== origin) return url.origin + "/";
  } catch {}
  return "";
}

export function startAnalytics(catalogue) {
  start(() => publicScreen(location.hash, catalogue));
}

export function startGuideAnalytics() {
  if (location.origin !== origin) return;
  // The static generator writes this literal. Never derive a guide URL from a
  // search term, a fragment, an arbitrary pathname or the live document title.
  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href");
  if (!canonical || !/^https:\/\/cereora\.com\/games\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?$/.test(canonical)) return;
  const path = canonical.slice(origin.length);
  const label = path.split("/")[2].replaceAll("-", " ").replace(/\b[a-z]/g, letter => letter.toUpperCase());
  const title = label ? label + " guide" : "Game guides";
  start(() => location.pathname === path ? {path, title} : null, true);
}

function start(currentScreen, guide = false) {
  if (location.origin !== origin || started.has(document)) return;
  started.add(document);
  let frame, send, last, notice, referrer, saveFailed = false, later = false;
  let firstView = Boolean(currentScreen());
  const consent = () => saveFailed ? "blocked" : consentState(window);

  const undecidedEntry = !guide && consent() === "ask";

  function stop(clearCookies) {
    if (frame) {
      // Normal navigation can finish pending public views. A revoked choice
      // must stop the tag before its pagehide handler runs.
      if (consent() !== "yes") {
        try { frame.contentWindow["ga-disable-" + id] = true; } catch {}
      }
      frame.remove();
      frame = send = last = null;
      referrer = "";
    }
    if (!clearCookies) return;
    try {
      for (const name of document.cookie.split(";").map(pair => pair.trim().split("=")[0])) {
        if (/^cereora_ga(?:_[A-Z0-9]+)?$/.test(name))
          document.cookie = name + "=; Path=/; Max-Age=0; Secure; SameSite=Lax";
      }
    } catch {}
  }

  // A separate, empty document prevents enhanced measurement from observing
  // the arcade's hash changes, account forms, searches and checkout clicks.
  function openFrame() {
    const el = document.createElement("iframe");
    // Give the empty document a small viewport so enhanced measurement
    // does not count a zero-height document as a completed scroll.
    el.setAttribute("aria-hidden","true");
    el.tabIndex = -1;
    el.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;border:0;visibility:hidden;pointer-events:none";
    el.title = "Cereora analytics";
    el.referrerPolicy = "no-referrer";
    el.src = "/assets/measurement.html";
    el.onload = () => {
      if (el !== frame) return;
      if (consent() !== "yes") return stop(true);
      if (!currentScreen() || navigator.onLine === false ||
          el.contentDocument?.location.pathname !== el.getAttribute("src"))
        return stop(false);
      referrer ??= referral();
      el.contentDocument.body.style.minHeight = "100px";
      const target = el.contentWindow;
      target.dataLayer = [];
      send = function () { target.dataLayer.push(arguments); };
      send("consent", "default", {analytics_storage:"granted", ad_storage:"denied",
        ad_user_data:"denied", ad_personalization:"denied"});
      send("set", {
        send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false,
        cookie_prefix:"cereora", cookie_domain:"none", cookie_expires:15552000,
        page_location:origin + "/", page_title:"Cereora", page_referrer:referrer
      });
      target.dataLayer.push({"gtm.start":Date.now(), event:"gtm.js"});
      const script = el.contentDocument.createElement("script");
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtm.js?id=" + containerId;
      script.onerror = () => { if (el === frame) stop(false); };
      el.contentDocument.head.append(script);
      measure();
    };
    frame = el;
    document.body.append(el);
  }

  function measure() {
    const state = consent();
    if (state !== "yes") return stop(state === "no" || state === "blocked");
    const screen = currentScreen();
    if (!screen || navigator.onLine === false) return stop(false);
    if (!frame) return openFrame();
    if (!send || screen.path === last) return;
    const url = origin + screen.path;
    const landing = firstView ? campaignQuery(undecidedEntry) : "";
    firstView = false;
    const page = {page_location:url + landing, page_title:screen.title + " · Cereora", page_referrer:referrer};
    send("set", page);
    send("event", "page_view", {send_to:id, ...page});
    last = screen.path;
    referrer = url;
  }

  function choose(value) {
    if (value === "later") {
      // Suppress the prompt in this tab only. This is never an opt-in.
      later = true;
      try { window.sessionStorage.setItem(laterKey, "1"); } catch {}
      return refresh();
    }
    if (value !== "yes" && value !== "no") return;
    later = false;
    try { window.sessionStorage.removeItem(laterKey); } catch {}
    try { localStorage.setItem(choiceKey, value); }
    catch {
      saveFailed = true;
      try { localStorage.removeItem(choiceKey); } catch {}
    }
    refresh();
  }

  function refresh() {
    const state = consent();
    // A guide may be restored from the back-forward cache after the visitor
    // dismissed the prompt on a different page in the same tab.
    if (!later) {
      try { later = window.sessionStorage.getItem(laterKey) === "1"; } catch {}
    }
    const settings = document.querySelector("[data-analytics-settings]");
    if (settings) {
      if (!settings.firstChild) {
        settings.innerHTML = `<h3>Google Analytics</h3>
          <p>With your permission, Google Analytics uses cookies to count visits and report referring sites, campaigns, device types, guides and games opened. Cookies last up to 180 days after a visit. We exclude account details, answers, scores and payment information. Advertising features are off.</p>
          <label><input type="checkbox"> Allow Google Analytics on this browser</label>
          <small role="status" data-analytics-note></small>`;
      }
      const box = settings.querySelector("input");
      box.checked = state === "yes";
      box.disabled = state === "blocked";
      box.onchange = () => choose(box.checked ? "yes" : "no");
      settings.querySelector("small").textContent = saveFailed ? "Unable to save your choice. Analytics is off for this tab." :
        box.disabled ? "Off because of your privacy settings." :
        box.checked ? "Analytics is on. You can turn it off here at any time." : "Analytics is off.";
    }
    const screen = currentScreen();
    const prompt = state === "ask" && navigator.onLine !== false && !later && screen && (guide || screen.path === "/" ||
      (screen.path !== "/membership" && location.hash.replace(/^#\/?/, "") === screen.path.slice(1)));
    if (!prompt) {
      notice?.remove();
      notice = null;
    } else if (!notice) {
      if (!guide && !document.querySelector('link[href="/assets/account/analytics-choice.css"]')) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "/assets/account/analytics-choice.css";
        document.head.append(css);
      }
      notice = document.createElement("div");
      notice.setAttribute("role", "region");
      notice.className = "nf-analytics";
      notice.setAttribute("aria-label", "Analytics cookies");
      notice.innerHTML = `<button type="button" class="nf-analytics-close" value="later" aria-label="Not now" title="Not now">×</button>
        <p>Allow Google Analytics cookies to see how players find Cereora and which games they open? Change in <a href="/#/account">Account</a>.</p>
        <div><button type="button" value="no">Decline</button><button type="button" value="yes">Allow</button></div>`;
      for (const button of notice.querySelectorAll("button")) button.onclick = () => choose(button.value);
      document.body.prepend(notice);
    }
    if (notice) notice.setAttribute("data-placement", screen.path === "/" ? "home" : "entry");
    measure();
  }

  if (guide) {
    // Record the explicit Play action, never the link URL, label or event target.
    document.querySelector("a.play")?.addEventListener("click", () => {
      const screen = currentScreen();
      if (!send || consent() !== "yes" || !screen || screen.path !== last || navigator.onLine === false) return;
      const slug = screen.path.split("/")[2];
      if (slug) send("event", "select_content", {send_to:id, content_type:"game", item_id:slug});
    });
  }
  document.addEventListener("change", event => {
    if (event.target.matches("[data-no-pulse]")) {
      if (event.target.checked) choose("no");
      else refresh();
    }
  });
  window.addEventListener("storage", event => {
    if (!event.key || event.key === choiceKey || event.key === "nf.noPulse") refresh();
  });
  window.addEventListener("hashchange", refresh);
  window.addEventListener("online", refresh);
  window.addEventListener("offline", refresh);
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  refresh();
}
