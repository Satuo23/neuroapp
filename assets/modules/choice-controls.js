// Two answers are laid out left-to-right. Larger sets keep their swipe-on-card gesture.
export function bindChoiceControls(area, buttons, isReady, signal, {tapOnRelease = false, compass = false} = {}) {
  const paired = buttons.length === 2;
  const options = {signal};
  area.classList.add("swipe-enabled");
  if (paired || compass) {
    area.classList.add(compass ? "compass-choices" : "paired-choices");
    const keys = compass ? ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"] : ["ArrowLeft","ArrowRight"];
    buttons.forEach((button, index) => {
      const key = keys[index];
      button.setAttribute("aria-keyshortcuts", button.hasAttribute("data-choice") ? key + " " + (index + 1) : key);
    });
    document.addEventListener("keydown", event => {
      if (!keys.includes(event.key)) return;
      if (!isReady() || event.defaultPrevented || event.repeat || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          event.target.isContentEditable || event.target.closest?.("input,textarea,select,[role=slider]")) return;
      const button = buttons[keys.indexOf(event.key)];
      if (button.disabled) return;
      event.preventDefault();
      button.click();
    }, options);
  }

  let gesture, preview, suppressClick = false;
  function clearPreview() {
    preview?.classList.remove("swipe-candidate");
    preview = null;
  }
  area.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (event.pointerType !== "touch" || !isReady()) return;
    if (!event.isPrimary) {
      gesture = null;
      clearPreview();
      return;
    }
    const target = event.target;
    const button = target.closest("button");
    if (target.isContentEditable || target.closest("input,textarea,select,a,summary,[data-orb],[data-node],[data-word]")) return;
    if (button ? !buttons.includes(button) || button.disabled :
        (!paired && !compass) || !target.closest("#stim,#responses,#prompt,.cue-check")) return;
    gesture = {id:event.pointerId, x:event.clientX, y:event.clientY, button};
  }, options);

  function swipedButton(event, threshold) {
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (compass && Math.abs(dy) >= threshold && Math.abs(dy) >= 1.4 * Math.abs(dx)) return buttons[dy < 0 ? 2 : 3];
    if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.4) return null;
    return paired || compass ? buttons[dx < 0 ? 0 : 1] : gesture.button;
  }
  area.addEventListener("pointermove", event => {
    if (gesture?.id !== event.pointerId) return;
    const candidate = swipedButton(event, 20);
    if (candidate === preview) return;
    clearPreview();
    preview = candidate;
    preview?.classList.add("swipe-candidate");
  }, options);
  area.addEventListener("pointercancel", () => {
    gesture = null;
    clearPreview();
  }, options);
  area.addEventListener("pointerup", event => {
    if (gesture?.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y);
    let button = swipedButton(event, 55);
    // Timed Flanker taps share the swipe release timestamp, including after a previous drag.
    if (tapOnRelease && gesture.button && distance < 10 &&
        gesture.button.contains(document.elementFromPoint(event.clientX,event.clientY))) {
      button = gesture.button;
    }
    // A drag starting on an answer can also generate a native click on release.
    suppressClick = Boolean(button) || distance >= 20;
    gesture = null;
    clearPreview();
    if (button && isReady()) button.click();
  }, options);
  area.addEventListener("click", event => {
    if (suppressClick && event.detail > 0) {
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }, {capture:true, signal});
}
