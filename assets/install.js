globalThis.NeuroforgeInstall = (() => {
  let promptEvent, installed = false;
  const standalone = matchMedia("(display-mode: standalone)");
  const isInstalled = () => installed || standalone.matches || navigator.standalone === true;
  function sync() {
    for (const button of document.querySelectorAll("[data-install]")) button.hidden = isInstalled();
  }
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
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
      copy = "Open the hosted HTTPS version of NeuroForge on your phone to install it on your home screen.";
    } else if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
      copy = "In Safari, tap Share, choose Add to Home Screen, then tap Add. If you see Open as Web App, leave it enabled.";
    } else if (/Android/.test(navigator.userAgent)) {
      copy = "Open this page in Chrome on your phone. Tap the browser menu, then Install app or Add to Home screen.";
    } else {
      copy = "Open this page on your phone. In Android Chrome, choose Install app or Add to Home screen from the menu. In iPhone Safari, tap Share, then Add to Home Screen.";
    }
    dialog.innerHTML = '<img src="./assets/arcade/icon-192.png" alt=""><h2 id="arc-install-title">Install NeuroForge</h2><p></p><button class="arc-line-btn">Got it</button>';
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
  if ("serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Offline cache unavailable", error)));
  }
  return {sync};
})();
