# Leader for Herdr

A [Herdr](https://herdr.dev) mod that adds a leader key. Press the leader, see the keys in a small list at the window edge, then press one more key. The main list follows Helix window mode (`ctrl-w`).

## Keys

| Key | Action |
|---|---|
| `h j k l` | focus pane (repeatable) |
| `w` | next pane (repeatable) |
| `n` / `p` | next / previous tab (repeatable) |
| `1-9` | go to tab |
| `s` / `v` | split down / right |
| `q` | close pane |
| `o` | zoom pane |
| `m` then `h j k l` | swap pane |
| `r` then `h j k l` | resize pane |
| `t` then `n r q h l` | tab: new, rename, close, move left / right |
| `u` then `j k 1-9 n r q` | space: next, previous, go to, new, rename, close |
| `a` then `j k 1-9` | agent: next, previous, go to |
| `b` / `f` / `d` | sidebar / Files panel / Changes panel |
| `c` | command palette |
| `g` / `e` / `y` | lazygit / Helix / Yazi (need those mods) |

Repeatable keys keep the list open. Backspace goes back from a sub-menu. Esc, an unknown key or a click outside closes the list.

Keys are lowercase only, because shift is often still held from `shift-space`.

## Install

Clone this repository and link the mod into Herdr's home.

```sh
git clone <this repo> herdr-leader
ln -s "$PWD/herdr-leader/mods/leader" ~/.config/herdr-app/mods/leader
```

On Windows (PowerShell):

```powershell
New-Item -ItemType Junction -Path "$HOME\.config\herdr-app\mods\leader" -Target "$PWD\herdr-leader\mods\leader"
```

Merge [`keys.json`](keys.json) into `~/.config/herdr-app/keys.json`.

The mod must sit in your layout as a floating block. Shipped layouts are read-only, so clone one first (`herdr-app do layout.clone '{"name":"main","as":"my-main"}'`), then add this to the root of `layouts/my-main.json`:

```json
"floating": [
  { "id": "leader", "content": { "mod": "leader" }, "edge": "right", "align": "end" }
]
```

## Change the keys

Edit the `MODES` table at the top of [`mods/leader/main.js`](mods/leader/main.js). Herdr reloads the mod on save.

## Why a floating block

An overlay would be simpler, but closing an overlay in the same moment another mod starts makes Herdr drop that mod's pending `exec` and `hc` calls. A floating block never opens or closes an overlay.
