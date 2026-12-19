globalThis.NeuroforgeInstall = (() => {
  let promptEvent, installed = false;
  const standalone = matchMedia("(display-mode: standalone)");
  const isInstalled = () => installed || standalone.matches || navigator.standalone === true;
  let updateReady=false;
  function sync() {
    // Offer the new release on the home screen. A background update must
    // never reload a game, an open form, or unsaved answers.
    const home=updateReady && document.querySelector("#main .arc-hub");
    if (home && !home.querySelector("[data-refresh-release]")) {
      const refresh=document.createElement("button");
      refresh.className="btn secondary";
      refresh.dataset.refreshRelease="";
      refresh.textContent="New version ready · Refresh Cereora";
      refresh.onclick=()=>location.reload();
      home.prepend(refresh);
    }
    for (const button of document.querySelectorAll("[data-install]")) button.hidden = isInstalled();
  }
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    if (offlineSupported) void saveForInstall();
    promptEvent = null;
    document.querySelector("#arc-install-dialog")?.close();
    sync();
  });
  standalone.addEventListener?.("change", sync);
  function instructions() {
    if (document.querySelector("#arc-install-dialog")) return;
    const dialog = document.createElement("dialog");
    dialog.id = "arc-install-dialog";
    dialog.setAttribute("aria-labelledby", "arc-install-title");
    let copy;
    if (!["http:", "https:"].includes(location.protocol) || !window.isSecureContext) {
      copy = "Open the hosted HTTPS version of Cereora on your phone to install it on your home screen.";
    } else if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
      copy = "In Safari, tap Share, choose Add to Home Screen, then tap Add. If you see Open as Web App, leave it enabled.";
    } else if (/Android/.test(navigator.userAgent)) {
      copy = "Open this page in Chrome on your phone. Tap the browser menu, then Install app or Add to Home screen.";
    } else {
      copy = "Open this page on your phone. In Android Chrome, choose Install app or Add to Home screen from the menu. In iPhone Safari, tap Share, then Add to Home Screen.";
    }
    dialog.innerHTML = '<img src="./assets/arcade/icon-cereora-192.png" alt=""><h2 id="arc-install-title">Install Cereora</h2><p></p><button class="arc-line-btn">Got it</button>';
    dialog.querySelector("p").textContent = copy;
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.addEventListener("close", () => dialog.remove(), {once:true});
    document.body.append(dialog);
    dialog.showModal();
  }
  document.addEventListener("click", async event => {
    if (!event.target.closest("[data-install]") || isInstalled()) return;
    if (!promptEvent) return instructions();
    const pending = promptEvent;
    promptEvent = null;
    try {
      await pending.prompt();
      await pending.userChoice;
    } catch {
      instructions();
    }
  });
  const offlineSupported = "serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol);
  if (offlineSupported) {
    let controlled=!!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange",()=>{
      if (controlled && navigator.serviceWorker.controller) {updateReady=true;sync();}
      controlled=!!navigator.serviceWorker.controller;
    });
  }
  const registration = offlineSupported ? new Promise(resolve => {
    const register = () => resolve(navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"}).catch(() => null));
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, {once:true});
  }) : Promise.resolve(null);

  async function offlineRequest(message) {
    const registered = await registration;
    if (!registered) throw Error("Offline storage unavailable");
    const worker = (await navigator.serviceWorker.ready).active;
    const channel = new MessageChannel();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish("error"), 180000);
      function finish(result) {
        clearTimeout(timer);
        channel.port1.close();
        if (result === "error") reject(Error("Download incomplete"));
        else resolve(result);
      }
      channel.port1.onmessage = event => finish(event.data);
      worker.postMessage(message, [channel.port2]);
    });
  }
  async function saveForInstall() {
    try { await offlineRequest("SAVE_LIBRARY"); } catch { /* Retry on the next online launch. */ }
  }
  if (offlineSupported && isInstalled()) void saveForInstall();
  function connectOffline() {
    const button = document.querySelector("[data-save-library]");
    if (!button) return;
    const status = document.querySelector("[data-offline-status]");
    function showSaved() {
      status.textContent = "All games are ready to play offline.";
      button.textContent = "Saved on this device";
      button.disabled = true;
    }
    let requested = false;
    offlineRequest("LIBRARY_STATUS").then(result => {
      if (!requested && result === "saved") showSaved();
    }).catch(() => {});
    button.onclick = async () => {
      requested = true;
      button.disabled = true;
      status.textContent = "Downloading the game library…";
      try {
        await offlineRequest("SAVE_LIBRARY");
        showSaved();
      } catch {
        button.disabled = false;
        button.textContent = "Retry download";
        status.textContent = "Check your connection and available storage, then try again.";
      }
    };
  }
  return {sync, offlineSupported, connectOffline};
})();
