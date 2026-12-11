import test from "node:test";
import assert from "node:assert/strict";
import {bindChoiceControls} from "../assets/modules/choice-controls.js";

// Exercise the same key and pointer listeners used by the trial and tutorial.
function surface(t, count) {
  const keyboard = new EventTarget(), area = new EventTarget();
  const classes = () => ({add() {}, remove() {}});
  area.classList = classes();
  area.closest = selector => selector.startsWith("#stim") ? area : null;
  globalThis.document = keyboard;
  t.after(() => { delete globalThis.document; });
  const selected = [];
  const buttons = Array.from({length:count}, (_, i) => ({
    classList:classes(), hasAttribute:() => true, setAttribute() {},
    click:() => selected.push(i),
  }));
  const controller = new AbortController();
  let ready = true;
  bindChoiceControls(area, buttons, () => ready, controller.signal);
  t.after(() => controller.abort());
  const key = (name, extras = {}) => keyboard.dispatchEvent(Object.assign(
    new Event("keydown", {cancelable:true}), {key:name, ...extras}));
  const pointer = (type, x, y) => area.dispatchEvent(Object.assign(new Event(type),
    {pointerType:"touch", isPrimary:true, pointerId:1, clientX:x, clientY:y}));
  return {key, pointer, selected, setReady:value => {ready=value;}, controller, keyboard};
}

test("arrows select the visual pair once and respect timing, focus and shortcuts", t => {
  const input = surface(t, 2);
  input.setReady(false);
  input.key("ArrowLeft");
  input.setReady(true);
  for (const modifier of ["repeat","shiftKey","altKey","ctrlKey","metaKey","isComposing"]) {
    input.key("ArrowRight", {[modifier]:true});
  }
  input.keyboard.isContentEditable = true;
  input.key("ArrowRight");
  input.keyboard.isContentEditable = false;
  input.key("ArrowUp");
  input.key("ArrowLeft");
  input.key("ArrowRight");
  input.controller.abort();
  input.key("ArrowRight");
  assert.deepEqual(input.selected, [0,1]);
});

test("horizontal swipes choose their side, while short, vertical or cancelled gestures do not score", t => {
  const {pointer, selected} = surface(t, 2);
  for (const [dx,dy] of [[-80,0],[80,9],[22,1],[56,80]]) {
    pointer("pointerdown",100,100);
    pointer("pointermove",100+dx,100+dy);
    pointer("pointerup",100+dx,100+dy);
  }
  pointer("pointerdown",100,100);
  pointer("pointercancel",150,100);
  pointer("pointerup",180,100);
  assert.deepEqual(selected,[0,1]);
});

test("larger answer sets do not accept directional keys or board-wide swipes", t => {
  const {key,pointer,selected} = surface(t, 4);
  key("ArrowLeft");
  pointer("pointerdown",100,100);
  pointer("pointerup",180,100);
  assert.deepEqual(selected,[]);
});
