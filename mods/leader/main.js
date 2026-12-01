import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, focused, layout, panes, nextCommand, theme } from "herdr";

const DIR = { h: "left", j: "down", k: "up", l: "right" };
const HJKL = ["h", "j", "k", "l"];
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

const find = (node, id) => {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = find(child, id);
    if (hit) return hit;
  }
  return null;
};

function togglePanel(id) {
  const root = layout();
  const panel = find(root, "panel");
  if (panel && !panel.hidden && find(root, "panel-body")?.active === id) return run("layout.hide", { id: "panel" });
  run("layout.select", { stack: "panel-body", child: id });
  run("layout.show", { id: "panel" });
}

function nextPane() {
  const all = panes();
  const here = all.find((p) => p.pane === focused()?.pane);
  const tab = all.filter((p) => p.tab === here?.tab);
  if (tab.length > 1) run("pane.focus", { pane: tab[(tab.indexOf(here) + 1) % tab.length].pane });
}

// Root follows Helix window mode (ctrl-w): h j k l, w, s, v, q, o.
// Row: keys, shown (default: the keys), label, then one of
//   cmd: (key) => [command, args]   fn: (key) => void   mode: "<name>"
// stay: the list stays open so the key can be repeated.
// Keys are lowercase only: shift is often still held from shift-space.
const MODES = {
  root: {
    title: "Leader",
    rows: [
      { keys: HJKL, label: "Focus pane", stay: true, cmd: (k) => ["pane.go", { direction: DIR[k] }] },
      { keys: ["w"], label: "Next pane", stay: true, fn: nextPane },
      { keys: ["n"], label: "Next tab", stay: true, cmd: () => ["tab.next"] },
      { keys: ["p"], label: "Previous tab", stay: true, cmd: () => ["tab.prev"] },
      { keys: DIGITS, shown: "1-9", label: "Go to tab", cmd: (k) => ["tab.select", { index: Number(k) }] },
      { keys: ["s"], label: "Split down", cmd: () => ["pane.split", { direction: "down" }] },
      { keys: ["v"], label: "Split right", cmd: () => ["pane.split", { direction: "right" }] },
      { keys: ["q", "x"], shown: "q", label: "Close pane", cmd: () => ["pane.close"] },
      { keys: ["o", "z"], shown: "o", label: "Only this pane (zoom)", cmd: () => ["pane.zoom"] },
      { keys: ["m"], label: "Move pane", mode: "move" },
      { keys: ["r"], label: "Resize pane", mode: "resize" },
      { keys: ["t"], label: "Tab", mode: "tab" },
      { keys: ["u"], label: "Space", mode: "space" },
      { keys: ["a"], label: "Agent", mode: "agent" },
      { keys: ["b"], label: "Toggle sidebar", cmd: () => ["layout.toggle", { id: "sidebar" }] },
      { keys: ["f"], label: "Files panel", fn: () => togglePanel("files") },
      { keys: ["d"], label: "Changes panel", fn: () => togglePanel("changes") },
      { keys: ["c"], label: "Command palette", cmd: () => ["app.palette"] },
      { keys: ["g"], label: "Lazygit", cmd: () => ["mod.open", { name: "lazygit" }] },
      { keys: ["e"], label: "Helix", cmd: () => ["mod.open", { name: "helix" }] },
      { keys: ["y"], label: "Yazi", cmd: () => ["mod.open", { name: "yazi" }] },
    ],
  },
  move: {
    title: "Move pane",
    rows: [{ keys: HJKL, label: "Swap with neighbour", stay: true, cmd: (k) => ["pane.swap", { direction: DIR[k] }] }],
  },
  resize: {
    title: "Resize pane",
    rows: [{ keys: HJKL, label: "Move border", stay: true, cmd: (k) => ["pane.resize", { direction: DIR[k] }] }],
  },
  tab: {
    title: "Tab",
    rows: [
      { keys: ["n"], label: "New tab", cmd: () => ["tab.new"] },
      { keys: ["r"], label: "Rename tab", cmd: () => ["tab.rename"] },
      { keys: ["q", "x"], shown: "q", label: "Close tab", cmd: () => ["tab.close"] },
      { keys: ["h"], label: "Move tab left", stay: true, cmd: () => ["tab.move", { by: -1 }] },
      { keys: ["l"], label: "Move tab right", stay: true, cmd: () => ["tab.move", { by: 1 }] },
    ],
  },
  space: {
    title: "Space",
    rows: [
      { keys: ["j"], label: "Next space", stay: true, cmd: () => ["space.next"] },
      { keys: ["k"], label: "Previous space", stay: true, cmd: () => ["space.prev"] },
      { keys: DIGITS, shown: "1-9", label: "Go to space", cmd: (k) => ["space.select", { index: Number(k) }] },
      { keys: ["n"], label: "New space", cmd: () => ["space.new"] },
      { keys: ["r"], label: "Rename space", cmd: () => ["space.rename"] },
      { keys: ["q", "x"], shown: "q", label: "Close space", cmd: () => ["space.close"] },
    ],
  },
  agent: {
    title: "Agent",
    rows: [
      { keys: ["j"], label: "Next agent", stay: true, cmd: () => ["agent.next"] },
      { keys: ["k"], label: "Previous agent", stay: true, cmd: () => ["agent.prev"] },
      { keys: DIGITS, shown: "1-9", label: "Go to agent", cmd: (k) => ["agent.select", { index: Number(k) }] },
    ],
  },
};

const MODIFIERS = ["shift", "control", "alt", "platform", "function"];

// Lives in the layout as a floating block instead of an overlay: closing an
// overlay in the same moment another mod starts drops that mod's pending
// exec/hc calls, which left the lazygit launcher stuck over the window.
export default class Leader extends View {
  init(_props, cx) {
    this.mode = null;
    this.pane = null;
    this.handle = cx.focus_handle();
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "open") this.mode ? this.hide() : this.show();
        else if (command.startsWith("key-")) this.press(command.slice(4), cx);
        cx.notify();
      }
    });
  }

  show() {
    this.pane = focused()?.pane ?? null;
    this.mode = "root";
    this.handle.focus();
  }

  hide() {
    this.mode = null;
    const pane = focused()?.pane ?? this.pane;
    if (pane) run("pane.focus", { pane });
  }

  act(row, key) {
    if (row.fn) return row.fn(key);
    const [name, args] = row.cmd(key);
    run(name, args ?? {});
  }

  press(key, cx) {
    if (!this.mode) return;
    const row = MODES[this.mode].rows.find((r) => r.keys.includes(key));
    if (key === "backspace" && this.mode !== "root") this.mode = "root";
    else if (!row) this.hide();
    else if (row.mode) this.mode = row.mode;
    else if (row.stay) {
      this.act(row, key);
      // The command can hand the keyboard to a pane; take it back to keep repeating.
      this.handle.focus();
      cx.timer?.after(40, () => this.mode && this.handle.focus());
    } else {
      this.hide();
      this.act(row, key);
    }
    cx.notify();
  }

  render() {
    const t = theme();
    const root = v_flex()
      .id("leader")
      .track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (!this.mode || MODIFIERS.includes(e.key)) return;
        cx.stop_propagation();
        this.press(e.key.toLowerCase(), cx);
      })
      .on_mouse_down_out((_e, cx) => {
        if (!this.mode) return;
        this.mode = null;
        cx.notify();
      });
    if (!this.mode) return root;
    const mode = MODES[this.mode];
    const sub = this.mode !== "root";
    return root
      .w(230)
      .px(6)
      .text_size(12.5)
      .child(
        h_flex().h(24).px(8).items_center().justify_between().text_size(11).text_color(t.dim)
          .child(div().font_semibold().child(mode.title))
          .child(sub ? "⌫ back · esc" : "esc"),
      )
      .children(
        mode.rows.map((r) =>
          h_flex()
            .id(`leader-${this.mode}-${r.keys[0]}`)
            .h(24)
            .px(8)
            .gap(10)
            .items_center()
            .rounded(5)
            .when(r.keys.length <= 2, (el) =>
              el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.press(r.keys[0], cx)))
            .child(div().w(46).flex_none().font_semibold().text_color(t.accent).child(r.shown ?? r.keys.join(" ")))
            .child(div().flex_1().truncate().text_color(t.foreground).child(r.label))
            .when(Boolean(r.mode), (el) => el.child(div().text_color(t.dim).child("›"))),
        ),
      );
  }
}
