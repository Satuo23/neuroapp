// The published container configures this single GA4 destination.
const containerId = "GTM-K8QGLF3R";
const id = "G-ND4KXPDJ6M";
const origin = "https://cereora.com";
const choiceKey = "nf.gaConsent";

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
  if (location.origin !== origin) return;
  let frame, send, last, notice, saveFailed = false;
  const consent = () => saveFailed ? "blocked" : consentState(window);
  let referrer = referral();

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
      if (consent() !== "yes" || el.contentDocument?.location.pathname !== el.getAttribute("src"))
        return stop(false);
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
    const screen = publicScreen(location.hash, catalogue);
    if (!screen || navigator.onLine === false) return stop(false);
    if (!frame) return openFrame();
    if (!send || screen.path === last) return;
    const url = origin + screen.path;
    const page = {page_location:url, page_title:screen.title + " · Cereora", page_referrer:referrer};
    send("set", page);
    send("event", "page_view", {send_to:id, ...page});
    last = screen.path;
    referrer = url;
  }

  function choose(value) {
    try { localStorage.setItem(choiceKey, value); }
    catch {
      saveFailed = true;
      try { localStorage.removeItem(choiceKey); } catch {}
    }
    refresh();
  }

  function refresh() {
    const state = consent();
    const settings = document.querySelector("[data-analytics-settings]");
    if (settings) {
      if (!settings.firstChild) {
        settings.innerHTML = `<h3>Google Analytics</h3>
          <p>With your permission, Google Analytics uses cookies to count visits and report referring sites, device types and games opened. Cookies last up to 180 days after a visit. We exclude account details, answers, scores and payment information. Advertising features are off.</p>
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
    notice?.remove();
    if (state === "ask" && publicScreen(location.hash, catalogue)?.path === "/") {
      notice = document.createElement("div");
      notice.setAttribute("role", "region");
      notice.className = "nf-analytics";
      notice.setAttribute("aria-label", "Analytics cookies");
      notice.innerHTML = `<strong>Help improve Cereora?</strong>
        <p>Allow Google Analytics cookies to measure visits and see which games people open? Change this anytime in <a href="#/account">Account</a>.</p>
        <div><button type="button" value="no">Decline</button><button type="button" value="yes">Allow</button></div>`;
      for (const button of notice.querySelectorAll("button")) button.onclick = () => choose(button.value);
      document.body.append(notice);
    }
    measure();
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
  window.addEventListener("online", measure);
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  refresh();
}
