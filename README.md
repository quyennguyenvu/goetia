<h1 align="center">
  <img src="media/banner.svg" alt="Goetia" width="680">
</h1>

<p align="center">
  <a href="https://github.com/quyennguyenvu/goetia/releases"><img
    src="https://img.shields.io/github/v/release/quyennguyenvu/goetia?label=release&color=E8590C" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-1A1F28"
    alt="Platforms: macOS and Windows">
  <img src="https://img.shields.io/badge/Electron-43-47848F" alt="Electron 43">
  <img src="https://img.shields.io/badge/telemetry-none-2F9E44" alt="No telemetry">
</p>

Your chat apps in one window — native notifications, unread badges, and **nothing but the chat**. No feeds, no shops, no menus. Electron + TypeScript + React, local only: no server, no account, no telemetry. macOS and Windows.

**In the circle so far:** WhatsApp, Messenger, Instagram, Telegram, Discord, Slack, Microsoft Teams, Zalo, TikTok, and Shopee. Each one is a self-contained recipe, so the roster grows without the rest noticing.

## Why Goetia

**Chat only.** Every other multi-service client embeds the whole site, feed and all. Goetia hides the host chrome, and any service that is more than chat gets pinned to its chat paths — route away from chat and the view snaps back. A link in a chat that leads off it (a shared post, a profile, a reel) opens in your browser instead.

**Local only.** No server, no account, no telemetry. Each service gets its own isolated `persist:<id>` session, so no two logins ever see each other.

**Badges that don't lie.** One unread recipe per service, each locked to a DOM fixture in the test suite. When a service redesigns, its tile shows a grey stale dot instead of a confident zero.

**Notifications done properly.** Native banners carrying each service's own icon, mute per service or globally, quiet hours on a schedule, a per-service rate limit so a page can't spam you — plus synthetic notifications for the services that never fire one in-page. Click a banner and you land in that conversation, not just the app — even if the service was asleep when it fired. Banners stack per chat, and they clear themselves once you've read that chat.

**Pin a message, get a todo list.** Select any message, press ⌘/Ctrl+⇧+S (or right-click → Pin Message), and it lands on Home's pinboard: the top pin is the one in progress, drag to reprioritize, mark it Done when it's done, or put a clock on it — in an hour, or tomorrow at 08:00 — and Goetia reminds you once it's due. Clicking a pin drops you back into the exact conversation it came from — and pins survive banishing the service and even purging its login.

**Sign in without the browser dance.** "Continue with Facebook" and its cousins open as a hardened in-app popup instead of bouncing you to a browser that doesn't share your logins. If you're signed in to Messenger, Goetia can even lend that Facebook session to the popup for a one-click sign-in — after Touch ID (or your password) approves it, every single time, and the loan is taken back seconds after the popup closes.

**Passkeys, no browser required.** Goetia ships its own software authenticator: accept a site's passkey offer once and every later sign-in is a Touch ID tap (a native confirm elsewhere). Keys live encrypted on your device, survive login purges, and are listed — and forgotten — in Settings → Passkeys.

**Lock it.** Set a passcode in Settings → Lock and Goetia opens behind Touch ID or that passcode at launch and whenever you press ⌘/Ctrl+⇧+L. While locked, banners say only which service they came from. The same credential can be asked before anyone summons a service, purges a login, forgets a passkey or clears the download history — even while unlocked.

**Light Sleep.** Idle services give up their renderer but never go dark — each one wakes hidden every few minutes just long enough to refresh its badge and fire any banner, then sleeps again. Nine chats without nine browsers' worth of RAM; Keep Awake stays a per-service opt-out.

**Hardened further than a hobby app usually bothers.** Electron fuses (no run-as-node, no `NODE_OPTIONS`, no CLI inspect; cookie encryption and asar integrity on), a sandboxed shell, an IPC sender policy that stops one service frame from impersonating another, origin-checked permissions, a locked-down renderer CSP, and a build-provenance attestation on every installer.

**Not just the usual suspects.** Zalo, Shopee, and TikTok sit beside WhatsApp and Slack — the services the big clients cover badly or not at all. Adding one is a recipe, a fixture, and a row in the test suite; nothing else has to move.

## A look around

Nothing loads until you pick — a fresh install starts with every service off. Home is one screen for every state: a hero column whose ember gauge fills as picks approach the nine-service cap (one seat per ⌘/Ctrl 1…9 shortcut), and the board beside it keeping the summoned apart from the unbound. The board is the edit: clicking an unbound tile moves it into Summoned, clicking a summoned tile sends it back, and dragging arranges the summoned row — all staged. Nothing runs or stops until the button, which spells out the change first (**Summon 1 · Banish 1** below, or **Apply new order** for a pure rearrange), commits adds, banishes and the new order in one go. **Discard** — it appears only while an edit is staged — throws the whole edit away. The unbound row filters by name:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/welcome-dark.png">
    <img src="media/welcome-light.png" width="760"
      alt="Goetia's Home screen: the hero column with the summon gauge at left, summoned and unbound bands at right">
  </picture>
</p>

Pinned messages sit above the board — the top pin wears the "in progress" badge, a pin whose reminder came due says so in accent, a pin from a banished service dims but keeps its place, and clicking one reopens the exact conversation it was pinned in:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/pins-dark.png">
    <img src="media/pins-light.png" width="760"
      alt="Home's pinboard: four pinned messages from Slack, WhatsApp, Zalo and Discord, the first marked in progress with its reminder due, the last dimmed because its service is banished">
  </picture>
</p>

Unread counts land on the rail, on the dock or taskbar, and in the tray tooltip. Muted services keep counting quietly:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/rail-badges-dark.png">
    <img src="media/rail-badges-light.png" width="620"
      alt="The service rail: an unread badge of 3 on one tile, another muted">
  </picture>
</p>

<kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>K</kbd> fuzzy-jumps to any service — or straight back into a conversation: the chats you opened most recently sit on top of the list, and picking one lands in that exact thread, not just the app:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/quick-switcher-dark.png">
    <img src="media/quick-switcher-light.png" width="560"
      alt="The quick switcher filtering as you type: three recent conversations above the matching services">
  </picture>
</p>

Theme, menu position, and everything else the app lets you set:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/settings-dark.png">
    <img src="media/settings-light.png" width="720"
      alt="Goetia's settings panel, showing the Appearance section">
  </picture>
</p>

Every passkey Goetia has made on this device, one row each — signing in becomes a Touch ID tap, and Forget is the only way one leaves:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/passkeys-dark.png">
    <img src="media/passkeys-light.png" width="720"
      alt="Settings → Passkeys: three passkeys listed with the service each was created in and a Forget button per row">
  </picture>
</p>

Notifications follow a schedule: quiet hours pause banners and page sounds on the nights you pick, while badges keep counting:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/notifications-dark.png">
    <img src="media/notifications-light.png" width="720"
      alt="Settings → Notifications: mute all, the notification sound, and quiet hours from 22:00 to 07:00 on weekdays">
  </picture>
</p>

With a passcode set, Goetia opens behind it, or Touch ID, at launch and whenever you press ⌘/Ctrl+⇧+L:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/lock-dark.png">
    <img src="media/lock-light.png" width="360"
      alt="The lock screen: Goetia is locked, with a passcode field and an Unlock button">
  </picture>
</p>

A service waking up gets Goetia's own loading screen, not a white flash:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/waking-dark.png">
    <img src="media/waking-light.png" width="300"
      alt="The ember-portal loading screen shown while a service wakes">
  </picture>
</p>

> These show Goetia's own interface only. The app is never captured signed in to anything, so no real conversation appears in this repo — the pins, recent conversations and passkeys above are staged demo data, and you can regenerate the whole set yourself with `pnpm media`.

## How an unread count reaches you

```mermaid
flowchart LR
  page["service page<br/>DOM or IndexedDB"]
  recipe["recipe count()<br/>src/preload/recipes"]
  runner["runner<br/>~2s, de-duped"]
  state["MainState"]
  rail["rail badge"]
  dock["dock / taskbar"]
  tray["tray tooltip"]
  stale["grey stale dot"]

  page --> recipe --> runner
  runner -->|"unread:update"| state
  state --> rail
  state --> dock
  state --> tray
  runner -.->|"count() threw"| stale
```

Counts are reported only when they change, so a hidden service costs almost nothing while it sits there.

## Install (for everyone)

Goetia is a normal desktop app — no account, no sign-up, nothing to set up. Download it, install it, open it. One heads-up first:

Goetia isn't signed with a paid Apple or Microsoft certificate (it's a personal project, not a company). So the **first** time you open it, your computer pops up a scary-looking warning. **The app is safe** — the warning only means "the developer didn't buy a certificate," not that anything is wrong. Here's how to get past it, once.

Grab the installer for your computer from the [Releases page](https://github.com/quyennguyenvu/goetia/releases).

### On a Mac

1. Download the right `.dmg` (see "Which Mac file?" just below), double-click it, and drag the **Goetia** icon onto the **Applications** folder.
2. Open **Goetia** from your Applications folder. macOS blocks this first launch with a warning — on macOS 15 and newer it reads **"Apple could not verify 'Goetia' is free of malware"**; older versions say *"damaged"* or *"cannot be opened because Apple cannot check it"*. All of them mean the same thing: nobody paid Apple for a certificate.
3. **Click "Done" — not "Move to Trash".** Move to Trash is the highlighted button, and it deletes the app.
4. Allow it once, using either method below. Goetia then opens normally from here on.

**Without Terminal (recommended).** Open **System Settings → Privacy & Security** and scroll down to the **Security** section. It now offers to open the app that was just blocked: click **Open Anyway**, confirm with Touch ID or your login password, then click **Open Anyway** again in the dialog that follows. (This button only appears *after* step 2, so don't go looking for it before then.)

**With Terminal.** Press ⌘+Space, type `Terminal`, press Return, then copy-paste this exact line and press Return:

```sh
xattr -dr com.apple.quarantine /Applications/Goetia.app
```

Now open Goetia again. (If Terminal replies "permission denied", type `sudo`, a space, then the same command again, and enter your Mac login password when asked; the password stays invisible as you type.)

> Right-click → **Open** used to be the escape hatch here. Apple removed it in macOS 15 — use one of the two methods above instead.

**Which Mac file?** Use `Goetia-<version>-arm64.dmg` for Apple Silicon (M1/M2/M3/M4 — most Macs since 2020), or `Goetia-<version>-x64.dmg` for older Intel Macs. Not sure? Apple menu (top-left) → **About This Mac**: a "Chip" that starts with "Apple" means arm64; "Intel" means x64.

### On Windows

1. Download `Goetia.Setup.<version>.exe` and run it.
2. Windows shows a blue box, **"Windows protected your PC."** Click **More info**, then **Run anyway**. (This shows only because the app isn't signed with a paid certificate — it's safe.)
3. It installs and opens on its own, and afterwards launches from the Start menu like any other app.

### Checking the download is genuine (optional)

Both steps above amount to telling your computer "trust this file", so it is reasonable to check that your download is the file that was published. Every release ships a `SHA256SUMS.txt`. In the folder holding it and the installer:

```sh
shasum -a 256 -c SHA256SUMS.txt --ignore-missing
```

### The first time you open it

You'll see every service waiting under **Unbound** beside the hero column. Click the ones you want — they light up but stay put — then press **Summon** to bring them in. Now log in to each the normal way: scan the QR code (WhatsApp, Zalo) or type your username and password. **You only log in once per service**; Goetia remembers each account separately, even after you quit and reopen.

Closing the window does **not** quit Goetia — it keeps running in the menu bar (Mac) or the system tray next to the clock (Windows) so notifications still arrive. To fully quit, click that icon → **Quit**, or press ⌘Q (Mac) / Ctrl+Q (Windows).

### Handy to know

- **Service icons sit in a top bar** by default (each chat app already has its own left-hand column, so a second left rail would double up). Want them on the side? **Settings → Appearance → Menu position**.
- **Add or drop services later**: press ⌘/Ctrl+⇧+G, or click the ember sigil at the head of the icon bar, for **Home**. Clicking a tile moves it between **Summoned** and **Unbound**, dragging arranges the summoned row, and nothing takes effect until you press **Summon**/**Banish**/**Apply new order** — add, drop and reorder in one go; **Discard** throws the staged edit away. Nine services can be summoned at once — one per ⌘/Ctrl 1…9 shortcut; banish one to make room. Banishing keeps the login — summon it back and you're still signed in. ⌘/Ctrl+F jumps to the box that filters the unbound row by name.
- **Shortcuts** (they work inside every chat page, even where the site uses the same keys — the full list, with the mouse gestures beside the keys, is in Settings → Shortcuts, where the switcher, Home, Pin, Downloads, Mute All, Lock and the two conversation chords can be rebound: click the key cap and press the new chord):
  - *Navigate*: ⌘/Ctrl+1…9 jump to a service, ⌘/Ctrl+K opens a quick switcher (the conversations you opened most recently on top — kept encrypted on this device, so they survive a restart), ⌘/Ctrl+⇧+G opens Home, Esc leaves it.
  - *Pins*: select text and press ⌘/Ctrl+⇧+S to pin it (or right-click → Pin Message). Home and Pin are left-hand chords on purpose — your right hand is on the mouse. On Home, a pin's clock sets a reminder and its copy button puts the message on the clipboard, ready for the service's own search.
  - *App*: ⌘/Ctrl+⇧+D opens Settings → Downloads, ⌘/Ctrl+⇧+L locks Goetia (once a passcode is set).
  - *Service page*: ⌘/Ctrl + / − / 0 zoom the current service (remembered per service), ⌘/Ctrl+R (or F5) reloads it, ⌥⌘I / Ctrl+⇧+I opens its developer tools.
  - *Conversations*: ⌘/Ctrl+⇧+] and ⌘/Ctrl+⇧+[ step down and up the quick switcher's recent list — one press of ⌘/Ctrl+⇧+] is "back to the chat I was just in", and pressing again within a few seconds keeps going back.
  - *Notifications and rail*: ⌘/Ctrl+⇧+M mutes everything (right-click the bell for an hour or until tomorrow morning), right-click an icon to mute a service — for an hour, until tomorrow morning, or until you unmute it — or banish it, drag icons to reorder. Hover an icon and it says what a dot or a dimmed face means: unread only in groups or channels, a page that stopped responding, or a service that is asleep.
- **Purging a login**: Settings → Services → `Purge login…` clears one service's saved login on this device; Home's `Purge all logins…` clears every service's, summoned and unbound alike — the only way to reach a banished service's credentials. Neither revokes the session on the service's own servers: the site keeps listing this device until the token expires there. Purging never changes which services are summoned, and banishing never touches a login.
- **"Continue with Facebook / Google / Apple" works in-app**: identity-provider sign-in popups open in their own hardened Goetia window instead of your browser (which doesn't share Goetia's logins), and they close with the service. When a site offers **Continue with Facebook** and you're signed in to Messenger, Goetia can lend that Facebook session to the popup so the sign-in is one click — it asks first with Touch ID (or a native confirm) every time, and takes the session back moments after the popup closes.
- **Passkeys**: when a service offers to create a passkey after you sign in, accept it — Goetia keeps its own passkey for that site (Touch ID on a Mac, a confirm elsewhere), and the next sign-in is one tap, no password or code. It's a separate passkey from the ones on your phone or in iCloud Keychain, and those can't be used inside Goetia — Apple only allows real browsers to. Passkeys survive `Purge login`; forget them in **Settings → Passkeys**. Deleting Goetia's data folder loses them: sign in with your password once and accept the offer again.
- **Right-click in a chat** to fix a misspelled word (English and Vietnamese), copy and paste, copy or save a photo, or copy a link and open it in your browser. On a link that stays inside the service, **Pin Message** pins where it leads. Where a service shows its own right-click menu, that one still wins.
- **Files a chat sends you** save straight into your Downloads folder — no dialog. When one lands, a small toast at the top of the window names it (a banner instead when Goetia is in the background); click it to see the file in Finder or Explorer. Goetia only ever shows you the file, never opens it. **Settings → Downloads** (⌘/Ctrl+⇧+D) picks a different folder or goes back to asking every time, and keeps a searchable history of your last 200 downloads across restarts — Show in Finder, Cancel while one is running, and remove rows you no longer want listed.
- **Take your preferences to another Mac**: **Settings → General → Backup → Export…** writes them to a small JSON file (rail order, mutes, quiet hours, zoom, theme and the rest), and **Import…** reads one back. Logins, pins, recent conversations, download history, passkeys and the lock never leave the machine — sign in again on the new one.
- **Calls work like in the browser**: voice and video calls, and screen sharing, work wherever the service's web app supports them (macOS asks once each for microphone, camera, and screen recording). Services that open calls in a pop-up get their own Goetia call window. If Facebook's **Incoming call sounds** switch is off, Messenger silently drops every call; Goetia marks the Messenger icon when that happens, and right-click → **Turn On Incoming Calls** fixes it.
- **Photos and videos**: a video's fullscreen button works in every service, and Messenger's photo viewer zooms — pinch or ⌘/Ctrl-scroll, drag to pan, double-click to reset.
- **Muting means silence, not blindness**: a muted service raises no banner and its page is silenced too, so the site's own alert sound stops as well — but its unread badge keeps counting, so you can still see what came in. A conversation you muted on the site itself is the opposite: it never adds to the badge or raises a banner. Muting also silences that service's calls and voice notes while it's muted. **Quiet hours** (Settings → Notifications) do the same on a schedule — pick the hours and days, and unmuting mid-window keeps that night loud until the next window starts. For a one-off, right-click the bell (or open **Mute All Notifications** in the menu bar or tray) to mute everything for an hour or until tomorrow morning; when it runs out, quiet hours — if they're on — carry on as scheduled.
- **On a Mac, allow notifications the first time**: System Settings → Notifications → **Goetia** → turn on **Allow Notifications**. If notifications, the microphone or the camera are ever blocked for Goetia, a warning sign appears on its menu bar (or tray) icon, and the top of that icon's menu opens the right settings page.
- **Updates check themselves**: when a newer version is published, a small notice appears for a few seconds and a dot lands on the settings icon and on the menu bar (or tray) icon. The settings icon then opens straight on **Settings → Updates**; the notice, or the version item in the tray menu, opens the download page, [lemegeton.app/goetia](https://lemegeton.app/goetia/) — Goetia can't install its own update, because it isn't code-signed. Turn the check off in **Settings → Updates → Automatic updates**.

### If something looks off

**First, grab the evidence**: open **Settings → Diagnostics** and press **Copy report**. It puts a short text on your clipboard — Goetia's version, which services you use, and the last things Goetia noticed going wrong (a badge counter that stopped, a login page it had to contain, a page that crashed). Paste that into your message to me; it never includes a chat message, a name or a file.

<details>
<summary>Known rough edges of a free, unsigned personal app</summary>

None of these mean the app is broken — they're the known rough edges of a free, unsigned personal app:

- **The "could not verify … free of malware" / "damaged" (Mac) or SmartScreen (Windows) warning** is expected; follow the install steps above. It only appears the first time.
- **Mac asks to use "confidential information stored in Goetia Safe Storage"**: click **Always Allow**. Goetia locks your saved logins with a key kept in your Mac's keychain, and because the app isn't signed with a paid certificate macOS treats each new version as a different app — so it asks again after every update. Clicking **Deny** leaves those saved logins locked and you'd have to sign in to every service again.
- **A service shows new messages in its own window but the icon has no red badge** (or shows a small grey dot): that service tweaked its website and Goetia's unread counter for it needs a small update. Chatting still works — only the badge is out of date. Tell me and I'll push a fix.
- **A service logs you out after a while**: some services do that on their own; just log back in. Your other services stay logged in.
- **A site's passkey prompt says no passkey was found**: you haven't made a Goetia passkey for it on this computer yet. Press Back, choose **Other ways to sign in**, and use your password; if the site then offers to create a passkey, accept it. Some sites never make that offer once your account has a passkey anywhere else (Microsoft) — there, the password is the way in, and Goetia stays a chat app rather than walking you through the site's account settings.
- **Notifications from a service never appear**: open that service once and check its own notification setting is on, and (Mac) that Goetia is allowed to notify in System Settings.

</details>
