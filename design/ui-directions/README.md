# Looks for FlickWheel

Design studies for the ring and the Settings window. Nothing in this folder changes the app.

**To see them:** download this folder and open `index.html` in Edge or Chrome. No server or internet is needed. Every look is live there. In a full-size prototype, click anywhere to open the ring at the pointer; the dark bar at the bottom switches between resting and clicking, light and dark, 2 to 20 items, three backgrounds, less motion and, where a look has it, sound. That bar is not part of any design.

## Third round: six new looks, each with its own Settings window

All six run live on one page: [`index.html`](index.html). All six have been chosen and built; the app’s versions are in `src/looks` and `src/settings/rooms`.

| | Idea | Choosing | Its Settings window | Trade-off | Effort |
|---|---|---|---|---|---|
| [**15 Umbra**](15-umbra.html) | Your pointer is the light; shadows turn away from it | The item fills with light | A plaster model: what stands up is on, a shadow's length is the rest time | Long shadows add movement on a busy screen | Small |
| [**16 Patch**](16-patch.html) | A synthesizer panel | A springy cable plugs in, current runs through it | A rack; cables show which item leads to which folder | Long names are shortened | Medium |
| [**17 Pond**](17-pond.html) | Lily pads on still water | A koi swims there, a lotus opens | A pond per folder; a bamboo spout tips at the rest time | Never quite still, unless animations are off | Medium |
| [**18 Draft**](18-draft.html) | A blueprint that measures your pointer | Hatching fills the sector, a stamp confirms | Drawings, a parts list, dimensions you pull, revisions | Thin lines, less suited to small sizes | Small to medium |
| [**19 Mobile**](19-mobile.html) | A hanging sculpture that tips towards you | A weight slides along the wire, the shape drops | The whole menu hangs and balances | Very large menus scroll sideways | Small to medium |
| [**20 Stitch**](20-stitch.html) | Felt patches on linen | A needle sews around the item | A quilt, a zip, a tape measure, buttons | Cheerful, not for every office | Small to medium |

**First choices: Umbra, Patch and Pond.**

Checked in Chromium with an automated run of every look: resting chooses, a fast pass doesn't, folders, Back, Esc, keyboard, a failing item, an empty folder, 2, 8, 12 and 20 items, a screen corner, reduced motion; and in Settings renaming, type, icon, copying, deleting, adding, Undo, Save, dragging to reorder and into a folder, and every option. No script errors and no network requests. Drawing one frame takes well under 1 ms of script, in Pond now and then 3 to 4. Looked at in light and dark, at 1180 × 736 and 900 × 600. Not checked: WebView2 or a real Windows desktop, several monitors, display scaling, touch and screen readers.

Not in the samples, as in the second round: picking a look and its customization options, pictures and emoji, extra command options, several shortcuts, updates, help and the settings file. The app already has shared forms for these (`src/settings/rooms/kit.tsx`).

## Second round: eight new looks

Pebble, Rose, Departures, Quest, Riot and Astrolabe are in the app now. The live gallery of this round is [`round-2.html`](round-2.html).

| | Idea | Choosing | Trade-off | Effort |
|---|---|---|---|---|
| [**07 Pebble**](07-pebble.html) | A ring no bigger than a coin; names grow out of it | A name bubble swings around the pebble and fills up | Icons only until you point | Small |
| [**08 Atlas**](08-atlas.html) | An island on a relief map | A mountain rises under your pointer, then a flag | The heaviest to draw | Medium |
| [**09 Origami**](09-origami.html) | Folded paper that opens like a flower | The petal lifts, its tip folds over | Busy screens show through the gaps | Medium |
| [**10 Rose**](10-rose.html) | A stained glass rose window | Light shines through the pane | Strong character, its own colours | Medium |
| [**11 Departures**](11-departures.html) | A station board with clattering letters | Letters flip to the name, lamps count down | Names over 11 letters are shortened | Small to medium |
| [**12 Quest**](12-quest.html) | The ring menu of a 16-bit game | The item hops, a hand points, a bar fills | Pure nostalgia | Small to medium |
| [**13 Riot**](13-riot.html) | A torn, photocopied punk zine | The shard bursts out in yellow | The loudest of all | Small to medium |
| [**14 Astrolabe**](14-astrolabe.html) | A brass instrument with a turning window | The window shows what is inside before you open it | Fine lettering | Medium |

FlickWheel can switch between looks, so these don't compete: any number can be added next to the five it has.

**First choices: Rose, Pebble and Astrolabe.** A rose window is already a ring of panes, so Rose looks as if it was made for this. Pebble does something none of the present looks can: it leaves almost the whole screen visible. Astrolabe is the only one that shows what is in a folder before you open it.

How each one opens, reacts, chooses and closes, with timings, is in the gallery and in [`src/directions.mjs`](src/directions.mjs). Screenshots are in `shots/`: `-ring`, `-hover`, `-folder`, `-settings` and `-alt` (the other colour mode, twelve items, busy screen).

### Their Settings windows

Pebble, Rose, Departures, Quest, Riot and Astrolabe have been chosen for the app. Each has a Settings window with its own way of working, not one layout in six colours. All six can be used on one page: [`settings.html`](settings.html). Pictures: `shots/overview-settings.png`, and `-settings` and `-settings-2` per look.

| | Idea | The menu | The options |
|---|---|---|---|
| **Pebble** | A conversation | A big pebble; the chosen item grows out of it | One paragraph whose words you change |
| **Rose** | A building | The ring is the rose window, every folder a window below it | A bell, a candle, the sky and small candles |
| **Departures** | A timetable | A departures board; choosing a row prints its ticket | The station clock, signals and a train on a platform |
| **Quest** | A role-playing game | An inventory with chests | A battle config, and save slots for earlier versions |
| **Riot** | A punk zine | A gig poster, first on the ring at the top of the bill | Rules with the unwanted options scratched out |
| **Astrolabe** | A star map | Every folder is a constellation, all on one screen | Brass dials below the map |

Working in all six: choosing, renaming, type and target, icons, adding, folders, copying, deleting, dragging to reorder and into folders, the shortcut, mouse button, press or hold, resting or clicking, rest time, size, light and dark, the on/off options, Undo, Revert and Save. Checked with an automated run, and looked at from 1180 × 736 down to 900 × 600.

Not in the samples, and still to be given a place in each design: picking a look and its many customization options, pictures and emoji, arguments and terminal options of a command, several shortcuts at once, updates, help, and the settings file. The idea is that each window gets its own frame for these, while the rarely used ones keep one shared form.

### Adding one to the app

The prototypes draw through the same calls as the looks in `src/looks/` (open, highlight, level, fire, close, error, frame). One new look means: its file in `src/looks/`, registering it in `src/lib/looks.ts` and `LookRing.tsx`, colours in `looks.css`, a frame and skin for Settings (`Shell.tsx`, `skins.css`), its options in `options.json`, its name in the command line help (`app/Launcher.Cli`), and the guide. Still to design for each: pictures and emoji as icons, and which of the existing customization options apply.

### What was checked, and what wasn't

Checked in Chromium with an automated run of every look: resting chooses, a fast pass doesn't, clicking, folders, Back, Esc, keyboard, a failing item, an empty folder, 2, 8, 12 and 20 items, a screen corner, reduced motion, and editing in Settings. No script errors and no network requests. Text contrast was measured in Settings; on the rings it was judged by eye.

Not checked: WebView2 or a real Windows desktop, several monitors, display scaling, touch, and screen readers. Atlas needs about 3 ms per frame while the land moves, and up to 11 on a busy machine, so it should be tried on a slow PC before it is built in.

# First round

Quiet, Detent, Headline, Fan and Ferro are in the app now; Flick is still only a prototype. What follows was written before that, when the app was called productivity.larp.

## Recommendation: 02 Detent

Build **Detent**. The ring's main problem is that it gives almost no answer to what you do, and Detent answers everything: a needle that snaps, a key that sinks and lights, lamps that show how long is left. It gets there without changing how you use the ring. It still chooses by direction, and by resting or clicking, so there is nothing to relearn. It is also recognisably its own product, readable on any background because it is solid, and a medium job instead of a large one.

- Choose **03 Flick** instead if speed matters most and you are willing to practise.
- Choose **01 Quiet** instead if you would rather not notice the app at all.

Whichever look you pick, do the five fixes under [Fix in any case](#fix-in-any-case) first. They account for a good part of the bad feeling.

## Why today's UI doesn't feel good

### The ring

1. **It chooses before you do.** 150 ms after the pointer enters a slice, it fires. The timer isn't reset by movement, so "rest" really means "didn't leave quickly enough". You can't look around without risk, which makes the whole thing tense. (`src/overlay/Overlay.tsx`, `onMove`)
2. **Hovering barely answers.** A 2.6 px outline, a slightly lighter fill and a 9 px shift, all in 110 ms with the same plain ease-out. The icon and label don't react. Nothing has weight, and every slice appears and disappears separately, so there is no sense of *one* thing moving with you.
3. **Going into a folder breaks the thread.** The whole ring is rebuilt and fades in from 88% size, whichever slice you chose. Folders look exactly like items, so you can't tell beforehand which one is a door. Then a red Back takes the top place: the strongest colour in the UI marks the least dangerous action, and all other items shift by one.
4. **Choosing isn't confirmed.** The window is hidden in one step after the program has been started, and until then the ring just stands there. You see neither "got it" nor a goodbye. The opening animation has the opposite problem: it starts while the window is still off-screen, so part of it is probably never seen (concluded from `Overlay.tsx` and `OverlayController.cs`, not measured on Windows).
5. **Much surface, little information.** The ring is 428 px wide with 34 px icons and 13 px labels floating in large dark wedges. The centre, where you are looking, is empty except for a 10 px "Esc to close" in faded grey. In a folder it says the same thing twice ("RDP" above "RDP"). When something fails, the reason appears outside the ring in a box that belongs to no theme.

The nine themes don't help, because they change the colours and leave all of this as it is. "Glass" can't work as glass either: the overlay page can't see the desktop behind it, so it can't blur it.

### Settings

1. **It looks like a developer tool.** Grey uppercase labels above every field, thin borders around everything and five equal tabs. "Advanced" is a raw JSON editor that fills the window.
2. **It belongs to another product.** Settings is purple (`#7c5cff`), the ring next to it is blue (`#4f8cff`).
3. **No order of importance.** On the Menu tab the name, the action, the icon, an image, a colour and an internal id all have the same weight. Six small unlabelled arrow and tool icons sit above the tree.
4. **Fear of losing work.** Undo, Revert and Save are always there, some changes need Save and others don't, and the text has to explain which.
5. **Wording speaks for the code.** "Slice", "sub-menu", "trigger", "layer", "mstsc arguments", "Move the cursor back to the centre when a new layer opens".
6. **Most tabs are half empty** at a normal window size, with everything pushed to the left edge.

Screenshots of the current state: [`shots/00-current-*.png`](shots/).

## The six looks

| | Idea | Choosing | Folders | Main trade-off | Effort |
|---|---|---|---|---|---|
| [**01 Quiet**](01-quiet.html) | The ring Windows 11 would have shipped | One highlight slides between items | Contents drill in on the same disc | Correct but not memorable | Small to medium |
| [**02 Detent**](02-detent.html) (recommended) | A machined selector that clicks into place | Needle snaps, key sinks and lights | Dial turns to its next set | Largest solid disc; strong character | Medium |
| [**03 Flick**](03-flick.html) | No ring: draw a short line towards a name | Crossing the line chooses, no waiting | One continuous stroke | Changes a habit; needs practice | Large |
| [**04 Headline**](04-headline.html) | One huge word in the colour of the item | The centre becomes a poster | Centre keeps the folder's colour | No names until you point | Medium |
| [**05 Fan**](05-fan.html) | Paint cards; folders open outside the ring | The card is pulled out of the deck | Open on hover; inwards is back | Wide when open; three levels | Large |
| [**06 Ferro**](06-ferro.html) | A liquid pulled by your pointer | The ring bulges towards you | The drop pulls loose and re-forms | Always moving; can tire | Large |

How opening, hovering, choosing, folders and closing feel in each one, with timings, what its Settings looks like and which files it touches: see the gallery, or [`src/directions.mjs`](src/directions.mjs) as plain text.

Screenshots for each look are in `shots/`: `-ring`, `-hover`, `-folder`, `-settings`, and `-alt` (the other colour mode, twelve items, busy screen).

## Fix in any case

These are in all six prototypes and don't depend on the look:

1. **Resting means resting.** Time only counts while the pointer is slow, and a fast pass resets it. Items need 300 ms, folders 180 ms. A click is always instant. (`Overlay.tsx`; small)
2. **Back moves out of the ring.** It is in the centre (in Flick, the way you came from), so items keep their places and nothing is red. Backspace and right-click work too. (`menuState.ts`, `Overlay.tsx`; small)
3. **Folders look like folders**, and the centre says what an item will do. (`Ring.tsx`; small)
4. **A short goodbye.** The app starts the program at once, and the window stays 100 to 250 ms longer to confirm the choice. Needs a delayed hide in `OverlayController.cs`, and the ring must let go of clicks and the keyboard during that time. (small)
5. **Start the opening animation when the window is visible**, not when the page is drawn. (`Overlay.tsx`, `OverlayController.cs`; small)

Also included: typing a letter jumps to an item, 1 to 9 chooses one, and Settings has no Save button. Changes apply at once and can be undone.

## What a build has to decide

- **Existing themes.** `theme.preset`, the colours, `thickness`, `gap` and `innerRadius` are in `config.json`, the `larp` command and the guide. A new look has to keep reading old files; most of these options would lose their meaning.
- **Icons and images of your own.** The prototypes use line icons only. Images and emoji need a place in the chosen look.
- **Advanced options** such as command arguments, terminal choice and the JSON editor are not in the Settings mock-ups and need a home.

## What was checked, and what wasn't

Checked in Chromium with an automated run of every look: resting chooses, a fast pass doesn't, clicking, folders, Back, Esc, keyboard, a failing item, an empty folder, 2, 8, 12 and 20 items, opening in a screen corner and reduced motion. No script errors and no network requests. Drawing code takes under 1 ms per frame on average and about 2 ms at worst for Ferro.

Not checked: WebView2 or a real Windows desktop, several monitors, display scaling, touch, and screen readers. A browser can't move your pointer, so where the app would put it back in the centre, the prototypes bring the ring to the pointer instead; near a screen edge the pointer and the highlight therefore don't line up exactly. Quiet uses Segoe UI on Windows; the screenshots were made on Linux with a similar font.

## Files

`src/` holds the sources: `core.js` (shared menu, input and demo bar), one `.js` and `.css` per look, `pages.js` (the plain Settings pages of Atlas and Origami), `studio.js` and `*.room.*` (the Settings windows of the six chosen looks) and `directions.mjs` (all texts). After a change, run `npm install` in the repository root and then:

```bash
node design/ui-directions/src/build.mjs && node design/ui-directions/src/gallery.mjs && node design/ui-directions/src/settings-page.mjs
```

Icons are from Lucide (ISC). The embedded fonts, Barlow Semi Condensed, Hanken Grotesk, Archivo, Bricolage Grotesque, Rubik, Alegreya Sans, Zen Maru Gothic, Grenze, Grenze Gotisch, Jersey 15 and Marcellus, are under the SIL Open Font License.
