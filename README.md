# Cereora Cognitive Lab

Cereora is an installable web arcade with 40 training games and six multiplayer games. Players can train as guests or create a username and password to keep their programme, preferences, training history and personal records across devices.

## Game guides and search discovery

The English guides at `/games/` and `/games/<slug>/` are static HTML. Each one leads to the existing arcade route. Access checks, trial eligibility, accounts and saved games stay in the app. The sitemap contains only the home page, directory and current games. A campaign shares one guide with its classic exercise. Invitations, profile and payment screens, session history, inactive games and hash routes are excluded. The guides use fixed `https://cereora.com` canonicals even when tested locally. They are online documents outside the service worker’s offline arcade library.

Use Node 24 or later. To change a guide, edit `scripts/game-guides.mjs`. Keep slugs stable. The generator takes names, default instructions, editions, tiers and launch IDs from the game catalogue and multiplayer room list. Supply campaign instructions when a title opens a different experience from its classic version. Review stale directories individually if a game retires. Edit the shared layout in `scripts/build-guides.mjs` and `games/guide.css`. Regenerate and check in the HTML and XML alongside their sources.

```sh
node scripts/build-guides.mjs
node scripts/update-offline.mjs
node scripts/build-guides.mjs --check
node scripts/update-offline.mjs --check
node --test --test-concurrency=1 --test-timeout=90000
python3 -B -m unittest discover -s test -p 'test_*.py'
```

For a local review with disposable storage, run `DATA_DIR="$(mktemp -d)" NF_BILLING_MODE=preview node server.mjs` and open [the directory](http://localhost:3000/games/). Check [Lightspeed](http://localhost:3000/games/lightspeed/), [The Mimic](http://localhost:3000/games/neural-scanner/), [Skyspell](http://localhost:3000/games/skyspell/), [robots.txt](http://localhost:3000/robots.txt) and [the sitemap](http://localhost:3000/sitemap.xml). Local preview billing opens Pro content. Membership checks still apply in live mode.

### Future VentraIP release

The domain’s Apache forwarding rules live outside this repository. Before release, confirm that the root forwards the new paths internally to the existing Passenger app. Preserve the other apps, existing rules and any site-wide robots directives. If the domain uses an explicit route list, the following is a narrowly scoped example for the Cereora document root with rewriting already enabled. Use the existing domain guard and placement before any fallback. Do not replace the entire configuration.

```apache
RewriteRule ^(robots\.txt|sitemap\.xml|games/guide\.css|games(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?/?)$ /cereora-runtime/$1 [L]
```

After an authorised deployment, check the public root paths as an anonymous visitor. Expect 200, correct XML, text, CSS and HTML types, canonical HTTPS links, and 404 on an unknown game. Ensure the domain serves the intended release, with no login or challenge in front of these pages. Check that other application paths still work. Keep this change off the auto-deploy branch until ready.

### Search Console after release

Retain the Google site verification meta tag in the static homepage head. It verifies the HTTPS URL-prefix property without loading any Google scripts or depending on an analytics choice.

1. Open [Google Search Console](https://search.google.com/search-console) with owner access to the verified `cereora.com` domain or `https://cereora.com/` URL-prefix property.
2. Use URL Inspection and **Test live URL** on the sitemap, directory and a sample guide. Check successful fetches and the rendered content. Inspect the selected canonical after indexing.
3. In **Sitemaps**, add `https://cereora.com/sitemap.xml`. Enter only `sitemap.xml` if the property prefix is already shown. Select **Submit** once and check the processing status. This is a discovery hint. Indexing and ranking are not guaranteed.
4. Monitor **Page indexing** for exclusions and filter **Performance** by URLs containing `/games/` for impressions, search queries and clicks. Compare equivalent date ranges. Fix fetch or canonical issues before requesting another crawl.

Google documents the [Sitemaps report](https://support.google.com/webmasters/answer/7451001) and [URL Inspection](https://support.google.com/webmasters/answer/9012289).

## Brand assets

`assets/arcade/mark.svg` and `wordmark.svg` contain the Cereora logo and lettering. The app ships with ready-to-use icons. To regenerate them from the mark, run `node scripts/brand-icons.cjs` in a design environment with Sharp installed, then run `node scripts/update-offline.mjs`. The social preview image loads separately from the first-visit app shell.

Keep the production hostname, persistent data path, app ID, cache prefix and browser storage keys stable across releases. They let existing installations update and retain saved training.

To build a current source ZIP from a committed revision, run `git archive --format=zip --output=../Cereora.zip HEAD`. Keep release archives outside the source tree.

## Multiplayer

Open **Multiplayer** from the navigation bar or visit `/#/multiplayer` to jump to all six games. On a phone, swipe the covers or use the arrows below them. Select a game to invite friends. To accept an invitation, select **Join with code** and paste the link, or choose the game and enter its six-character code. Skyspell and Rift Duel ask you to confirm inside the game. Online rooms require a connection.

## Run locally

Use Node.js 24 or later. Extract the archive, open a terminal in the folder containing `server.mjs`, and run the following command.

```sh
node server.mjs
```

Open **http://localhost:3000**. Select **Sign in → Create account** to create a player. Usernames are case-insensitive. Passwords must contain at least 12 characters. The app uses Node’s built-in SQLite support and requires no package installation.

## The Omega Paradox

Open [the flight recorder](https://cereora.com/cereora-runtime/omega) from **Hangar → Bay 07** or visit `/#/omega`. Restore seven memories in any order. Each game has five levels. A completed Alien Intelligence campaign already counts. Access to the recorder is independent of Omega’s flight key.

| Game | Campaign | What to do |
| --- | --- | --- |
| Focus Endurance | The Last Signal | Watch for exact distress codes aboard a sleeping ship. |
| Auditory Stream Navigator | Voices of the Abyss | Isolate an animal’s call in a chorus and listen for repeats. |
| Rule Architect | Alien Intelligence | Design experiments, then teach Sora a rule through examples. |
| Dual-Task Control | Split Consciousness | Combine shapes and sound across two timelines. |
| Attentional Zoom | Infinite Universe | Read whole patterns and their smallest parts, from galaxy to atom. |
| Audio Radar | The Invisible Hunter | Follow footsteps, interpret echoes and predict the next passage. |
| Information Compression | The Lost Civilisation | Decide which records survive. Your choices shape the next generation. |

Select a level to see its goal. In the three listening missions, check both headphone channels before you start. The mission log explains your recent decisions. Pause to return to levels. Completed rounds save automatically and resuming restarts the unfinished round. Classic exercises are available from each title screen.

After restoring all seven, select **Reconstruct the pilot**. The pilot echo compares your cumulative score with your best completed run at the same level of that campaign. Fresh puzzles can differ between attempts. The comparison covers the six scored missions. Sora’s teaching rounds remain separate.

## Rule Architect · Alien Intelligence

Open [Alien Intelligence](https://cereora.com/cereora-runtime/alien) or select **Rule Architect** in Cognitive Flexibility. Classic sorting remains at `/#/exercise/25/classic`.

Build a specimen by changing shape, colour, size, motion or charge. Offer two specimens, compare decisions in the notebook, then make three correct predictions in a row. Try changing only one trait between tests. Sora starts with a single rule, combines two traits in Hidden Laws and compares each object with the last in Evolution. In Intelligence, Sora uses your least explored trait and tests shortcuts suggested by your predictions.

In The Architect, build a secret rule using one or two traits. Sora chooses a specimen that splits the possible rules, then narrows them down using only your replies. The game checks for accidental contradictions before passing them on. The solver runs on your device. Submitted experiments save automatically, and completed encounters appear under Alien Intelligence in training history.

## Neural Scanner · The Mimic

Open [The Mimic](https://cereora.com/cereora-runtime/mimic) or choose **Neural Scanner** in the lab. Classic Scanner remains available from the title screen and at `/#/exercise/20/classic`.

Watch for the exact order of three symbols. Press **1** for Present or **2** for Absent. Watch each row separately when two channels appear. Press **X** to inspect one pulse for one energy, or **B** to risk two energy for a chance to gain three. Press **Esc** to pause. The game saves each decision.

Each of the five encounters has three opening scans and three boss calls. Get at least two boss calls right and finish with energy to collect a specimen. The fingerprint uses up to 96 recent campaign decisions to choose decoys. It shows your misses, false alarms and median time on correct, unassisted calls. Each complete set of six goes into training history under **The Mimic**.

Find your specimens in **Hangar → Neural Reactor**. Defeat The Mirror to open Bay 07 and inspect Omega. Flying the ship still requires the 40 fragments earned across the lab.

## DRAW OR DIE! · Stage 3 · Chaos Circuit

Pick **Draw & race** for rotating Architects or **Sprint** to start on a ready-made track. The selection applies to Invite friends, Quick match and Race bots. Quick match pairs players in the same mode. A shared link joins the host’s mode and world. In Quick match the first player sets the world. Pick Neon Tokyo, Solar Storm, Frozen Europa or The Singularity. Each has its own Sprint course. Europa has longer jumps and less grip.

**Race controls.** Tap Launch or press Space in the last 0.4 seconds of the countdown to start with a boost. Hold Drift or Shift while steering through bends to earn nitro. Follow closely to slipstream, then pass close alongside a rival to earn a near-miss charge. Ramps launch the car automatically. Tap Roll or press R in the air, then land on track to gain speed and charge. If the top two cross within 400 ms, the finish camera replays the crossing from the recorded race. Reduced motion offers a still.

**Split roads.** In Draw & race, select Split and drag or tap to draw one green shortcut per turn. Arrow keys on the pad can place it too. It rejoins the main road automatically. Redraw before the entry locks. The narrow line trades ring opportunities for speed during the final race.

**Ghost Architects.** The red line on the progress bar is the collapsing road. Falling behind it ends your drive and gives you three strokes to shape the remaining race. Select a tool, then tap or drag ahead of the lead driver. Use the keyboard arrows and Enter on the map if preferred. Everyone can use the green shortcut, amber boost strip, pink alternate lane, violet gravity tunnel or cyan emergency bridge. Bridges protect a driver while on them. New strokes close on the final approach.

In a Sprint or revenge race, tap **Nitro** or press Space with all three bars lit for a 1.4-second boost. Leaving the road cuts the boost short. A ring adds one bar, or two for a centre hit or a streak of at least three. Charge carries from the drawing turns into the revenge race. Sprint starts everyone with a full tank.

Open [DRAW OR DIE!](https://cereora.com/#/draw) from **Multiplayer** or visit `/#/draw`. Each player takes one turn as the Architect. Everyone else drives on the road as it appears.

- Choose **Race bots** to play solo against computer drivers or **Quick match** to race another person.
- Choose **Invite friends** to create a private room. Friends can use **Join by code** with the invite link or six-character code. The host can start with two to six people. Bots fill any spare seats.
- If you lose your connection during play, return to the same tab. A computer takes over after 12 seconds without contact. You can reclaim your seat for up to 35 seconds from your last connection.

**As the Architect**, start drawing during the four-second countdown. Keep drawing ahead of the cars for the next 15 seconds. Drag on the drawing pad, or use ↑ and ↓ to move the pencil, ← and → to bend the road and Space to centre it. The road locks as the cars approach. Draw as much of the road as you can and add bends to earn design points. Keep the turns driveable to avoid losing points when drivers miss checkpoints.

**As a driver**, drag left or right, tap the steering strip or hold the arrow keys. Each half-second checkpoint you reach on the road earns one point. Passing through a gold ring earns six more.

**In the revenge round**, the game joins every section in turn order. After a five-second preview, everyone races the whole course, including their own bends. Gold rings boost your speed and leaving the road slows you down. First place earns 120 points. Everyone else has up to six seconds to finish. Other bonuses depend on finishing position and how far you get before time runs out. The highest combined design, driving and race score wins.

## Skyspell

Open **Skyspell** from Cognitive Lab or visit `/#/skyspell`. A 60-second battle uses a shared 5 × 5 board. Try a solo flight against Cadet, Captain or Admiral, share one device with a second player, invite a friend or enter Quick Match. Two players can touch their separate boards simultaneously. On a portrait phone, sit at opposite ends.

- Drag through three to nine adjacent letters, then release. Diagonals count. You can also tap the tiles and press **Cast**, or type a word and press Enter. For two people on one computer, the keyboard controls Zephyr, while Solstice uses pointer input.
- Each word is available once per match. A word banks its length minus two. The first crew to trace the current clue word banks five more. **Hint** marks the first two tiles.
- A traced word claims its tiles, even if the rival already holds them. Each tile adds one point while you hold it. Connect your home edge to the crown through your tiles to add five more. Breaking the connection removes that bonus.
- The highest total wins. Explore missed words after the flight or challenge the same player to a rematch. Solo bests are local to this browser and difficulty. Competitive results stay separate from training records.

The game uses a modified SCOWL US English dictionary. See `credits/skyspell-words.txt` for attribution and terms. Run `python3 scripts/skyspell-words.py` with the Debian `hunspell-en-us` package to regenerate the bank. The production build already includes the generated file. Changes to the dictionary require regenerating the offline manifest and restarting the server.

Skyspell uses the same temporary room service and reconnect window as Rift Duel, with separate queues and room credentials. The server validates word paths and scores in arrival order. Network delays can affect close calls.

## MINE!

Open **MINE!** in Cognitive Lab or go to `/mine`. You have five seconds to pick a treasure by tapping it or pressing 1, 2 or 3. An uncontested pick always pays. For a shared target, the highest key bid wins outright. If the top bids tie, nobody takes that prize. Bluff with Q, W or E to announce a target without changing your private pick. Unclaimed treasures gain half their starting value each round. The seventh round pays double.

Every thief starts with three keys. Tap Save, 1 or 2 (A, S or D on a keyboard) to choose a secret bid. It follows your pick if you switch. Only the final confirmed bid is spent, including on losses and uncontested jumps. If you miss a pick, you keep your keys. The markers under each player show their available keys and last two picks, newest on the right. During the reveal they show the amount spent. The Locksmith award counts successful bids against another thief.

Before rounds 2, 4 and 7, take up to 5.5 seconds to offer another thief a private split. Tap either prize to change it, swap the pair or send the displayed offer by tapping a thief. Both players still get five seconds to pick independently. Only accepted deals appear at the reveal. A different pick breaks a promise. A missed pick counts neither way. If both partners keep their promises on rounds 2 and 4, each recovers one key after spending, capped at three. Keys reset on a rematch. The crew sees reputations for the current match, and your personal kept and broken counts are in the wardrobe.

After round seven, watch the standout jump at half speed or open Awards and Round recap. Reduced motion shows a still recap. A successful bluff means you signalled one treasure and collected a different one. Shared losses count each contested prize once per pair.

**Play now** starts a solo match. Select your thief to choose a crew size and equip earned outfits. **Practice** has no time limit and never saves results. **Invite friends** opens a private room for two to six people. The host can fill spare seats with computer players. **Find rival** pairs two players automatically.

The server accepts the last private choice received before the round deadline. Production workers share short-lived rooms on one host. After twelve seconds without contact a computer takes over, and the original tab can reclaim the seat within thirty-five seconds. A restart can interrupt a match. Completed matches, outfits and best hauls use the adventure save system, separate from training records.

## Rift Duel

Open **Rift Duel** in Cognitive Lab or go to `/#/rift`. Guests can play without signing in.

- **Invite a friend** creates a private room. Share the link or six-character code with one other player. Both players select **Ready to duel** to start.
- **Quick Match** waits for another person in the public queue. Players can send six preset reactions, mute reactions and request a rematch.
- **Share one screen** lets Frost use A S D F and Ember use ← ↑ ↓ → on one keyboard. On a portrait phone, sit opposite one another with Ember at the top. Both players can tap at once.
- **Solo practice** lets you try the same rules against a simulated opponent.

Race through the same runes. Follow the arrows and skip crossed-out symbols. Each miss costs a step. The first to finish scores a star. If time runs out after eight seconds, the player further ahead scores. Equal progress and finishes less than 100 ms apart replay the round. Five stars win the duel.

The server judges online inputs by arrival time, so network latency can affect a close race. For the most even timing, share one screen. Rooms use a separate SQLite file on the production host and memory in the default local configuration. A tab can reclaim its seat after a refresh using session storage. After 12 seconds without contact the server pauses play. It closes the room after 35 seconds without contact, eight minutes of inactivity, an explicit exit or a server restart. Duel scores stay separate from training history and personal records.

## Owner panel

On the managed Cereora production host, a fingerprint pins the panel to one verified account UUID and username. Other hosts have no owner by default. To override the owner, set `NF_ADMIN_USER_ID` in the private server environment to the immutable UUID of one verified account and restart all application workers. Set the variable to `off` and restart to disable access. Removing the override restores the production pin. Keep identifiers and credentials out of source control. A new account with a reused username cannot inherit access.

Sign in on the primary site and choose **Account → Admin panel** (`/#/admin`). Confirm the current account password. The panel locks after ten minutes, on exit or when you choose **Lock**. Sign out when leaving a shared device.

- **Players** searches all registered accounts. Filter by activity or access and sort by last play, username or session count. The active count covers the past seven days. Chart dates use UTC. Statistics cover saved sessions, excluding unsynced guest activity. Accuracy uses scored answers outside practice.
- **Complimentary Pro** gives a player 7, 30, 90 or 365 days of access, or access with no expiry. Review the username, duration and reason before confirming. Changing the duration starts a new period immediately. Revoke a grant to end complimentary access. Players can refresh to see the change. The server checks access again at launch.
- **History** records grants, changes and revocations. Deleted accounts lose their name in this history. The panel does not expose credentials, billing details, written responses or raw trials. Grants never create or edit Stripe subscriptions. A player with paid access or a managed subscription cannot receive a new grant.

## Production on VentraIP

[Open Cereora](https://cereora.com/). cPanel runs Node.js 24 through the managed application at `/cereora-runtime`. The domain rules send the homepage, game links, assets and API to that application. Keep other applications under their own paths. The application only opens an existing training database in a private directory outside the document root.

Push changes to `main`. The cPanel schedule checks GitHub at minutes 05, 20, 35 and 50 each hour. A new commit must be a fast-forward and pass the syntax, offline manifest and regression checks. The updater rechecks the branch, switches the release symlink and signals a restart. Failed checks leave the previous release in place. Check the private deploy log and compare the first twelve characters of the Git commit with the `X-Cereora-Release` response header or [application status](https://cereora.com/cereora-runtime/status). Revert faulty changes with a new commit on `main`. Never roll back the training database as part of a code rollback.

The launcher and updater are installed separately from web releases. After reviewing changes to either bootstrap script, install the matching copy in cPanel and restart the application. Keep the application root, release directory, backups and database outside every document root. Only trusted maintainers should have write access to the production branch.

For a verified backup, run the following in the hosting terminal using the configured Node.js 24 environment.

```sh
cd "$HOME/cereora-service" && \
  DATA_DIR="$PWD/data" NF_BACKUP_DIR="$PWD/backups" node current/scripts/backup.mjs
```

Keep verified backups private. To restore, stop the application, preserve the full current data directory including any SQLite sidecars, then restore the verified training snapshot to a clean private data directory. Start the application and check the release, account history and progress before allowing new writes. The separate room database holds transient matches only.

## Host on a public domain

Run one instance of the Node server on a persistent disk. Put an HTTPS reverse proxy in front of it and serve the app at the root of the domain. Set the public origin to the exact address players use. For a reverse proxy on the same host, an example service command is below.

```sh
PUBLIC_ORIGIN=https://training.example.com \
DATA_DIR=/var/lib/neuroforge \
TRUSTED_PROXY_IP=127.0.0.1 \
PORT=3000 node server.mjs
```

Give the service user write access to the private data directory. The default database is `private/training.sqlite` beside the server. Use a volume that survives service restarts and redeployments. The data directory holds password hashes, login sessions, training trials and written reflections. Keep its contents and backups private. Use an SQLite-consistent online backup or stop the service before copying the whole directory.

A Caddy configuration for the example domain is below. Replace the domain with yours and point its DNS record at your host.

```
training.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

The server accepts the host in `PUBLIC_ORIGIN`. On Render it also accepts the service's own `RENDER_EXTERNAL_HOSTNAME` over HTTPS so existing links and installed apps keep working. JSON writes must come from the exact origin serving the request. Keep the original Host when proxying. Set `TRUSTED_PROXY_IP` only to the direct proxy that writes or appends the client address to `X-Forwarded-For`. The default listen address is `127.0.0.1`. Set `BIND_HOST` if the proxy connects over a private container network. Serve the project through the Node handler so private files stay outside the public routes.

The Render Blueprint is historical. Do not provision a fresh copy for the live domain. The previous service redirects visitors to the new homepage and refuses account writes. Check Blueprint management before deleting a service because a later sync can recreate it. Guest progress stays in the browser at the address where it was earned.

## Player data

- Guest training is stored in the current browser. From a signed-in account, **Import guest progress from this device** copies guest sessions and fills empty adventure saves. It keeps checkpoints already on the account. Repeating an import keeps a single copy of each record. To import history from an earlier edition, use the same browser and web origin where it was recorded.
- An active signed-in game can queue results during a network interruption. The app retries when connectivity returns. **Training account → Sync now** refreshes the account on demand. A fresh offline launch uses guest training until the server is reachable.
- Personal records compare completed scored runs of the same game, mode and setup. Higher accuracy wins. Faster median correct response time breaks a tie. Partial sessions still appear in Training History. Baseline assessments stay separate from training records.
- **Training History → Export CSV** downloads trial measurements. The **Install app** button uses the supported browser’s install prompt or displays device instructions.
- Choose **Forgot password?** at sign-in, including during checkout, or visit `/#/account/recover`. Save the single-use backup code offered at registration or first sign-in without one. In **Training account**, confirm your current password to replace the code or set up a recovery email. When local mail is available, verify the address in the same browser within 15 minutes. An email reset code also expires after 15 minutes. Older Pro players without a verified recovery email can choose **Use a Pro receipt** at `/#/account/receipt`. Enter your username and the receipt or invoice number from your latest paid subscription invoice. An eligible match sends a code to the inbox on the invoice. Use `/#/account/code` to enter a code directly. Successful resets invalidate outstanding codes and sign out every device. Sign in again to resume your saved progress and membership. **Privacy & data** includes export and account deletion.

## Lost Signal · The Other You

Choose **Find your double** in The Other You or Universe, or open `/#/other/signal`. A new player can start immediately. A returning player’s latest eligible training session and selected timeline influence the route. New sessions leave an active route unchanged.

1. On Aurelia, match the clue to a skill, select that region and scan it. An incorrect scan gives a compass direction. **Hint** names the region.
2. Choose three worlds on the star map. Match the first constellation, rotate the next one by 180° and reflect the last one left to right. Start with the largest star. You can follow the pattern by the accessible position labels.
3. Pick a gate your double did not predict. Escape three times in five turns, then choose a home in the city or in orbit. Ask **Where are you?** in Talk to locate the double again. New searches leave a beacon in each city you visit.

The gate opponent looks for repeated transitions within the current round, then favours the most frequent gate and uses the route to break ties. The game saves the departure, city scan, each star, round result and home choice in the separate `signal` adventure. Leaving a gate round restarts its five turns. This game never awards training sessions, XP, mission progress or Pro access.

## Universe and the six campaigns

**Universe** opens the living planet Aurelia at `/#/universe`. Drag or use the arrow keys to rotate, pinch or use + and − to zoom, press Home to reset and Space to pause. Select a region, then tap its beacon to inspect the city. Tour visits all six regions. The lighting control switches between a cycle, daylight and night.

Each of the 40 active games powers one region. Helios grows with attention training, Meridian with speed, Lyra with language, Atlas with memory, Prism with flexibility and Haven with Steady Observer. The in-app guide lists the games for each city. Buildings appear at 1, 3, 7 and 15 sessions. The planet reflects training history and makes no estimate of ability. Tutorials, practice, assessments and unfinished sessions are excluded. Existing completed sessions count automatically.

Select the delivery on a result to visit the city it powered. **Planet history** replays city growth and lets you inspect any session without writing to your history or changing rewards. The ship and earned satellites show your current equipment and missions. The planet loads on demand, includes a software renderer for devices without WebGL and supports the saved offline library.

Choose **Star map** or visit `/#/universe/map` to reach the original six destinations. Existing numbered map links still work. Choose an objective to open a game. Finish three objectives to put a satellite in orbit and unlock that world's trail. Change or remove the trail on the same panel. Choose **My planet** to return to Aurelia. Arrow keys move between worlds. **Next stop** suggests an unfinished mission you can advance today. The basic offline chart keeps the missions available before the full artwork downloads.

| Destination | Trail | Mission |
| --- | --- | --- |
| The Observatory | Aurora | Complete Neural Flanker, Signal Hunter and Impulse Firewall |
| Velocity City | Solar wind | Complete the three speed games shown on the map |
| The Infinite Archive | Stardust | Finish Lexical Reactor, Context Decoder and the third language objective |
| Quantum District | Prism | Complete the three rule-switching and reasoning games |
| Sanctuary | Moon blossom | Practise on three different local days |
| Celestial Vault | Eclipse | Reach Gold or higher in Neural Flanker, Lightspeed and Lexical Reactor |

In **Impulse Firewall**, route open packets and wait out both locks in each boss wave. Aim for six correct decisions per wave. **Lightspeed** gives a flight seal for two clean launches per planet. The ships race after your response. **Neural Flanker** adds changing formations and three waypoints. **Signal Hunter** gives a specimen for three correct scans in each biome. **Lexical Reactor** combines Fuse, Invert and Decode to evolve the core. Discoveries accumulate across completed runs. **Context Decoder** offers two cases with choices after clues 2 and 6. A ghost race follows the original route. Standard mode keeps the newsroom edition.

## Victory screens, boss trophies and the Hangar

After a completed training run, choose one of three games near the score. One pick responds to your skill or mistakes, another offers a world goal or adventure chapter, and the third reserves your next daily exercise. If the programme is complete you can wind down or change activity. **Run details** jumps to your measurements and unlocks. A personal best compares like-for-like records, and a ghost rematch has its own score. XP and prizes come from saved results. Reopening the page grants nothing extra.

Open **Hangar** in the navigation or go to `/#/hangar/ships`. Choose a ship and an engine trail independently. Both are visual and sync with account settings. The default Kestrel comes with Plasma. Earn all three Lightspeed seals in one session for Manta, then do it in three sessions across at least two days for Spectre. Ten clean launches unlock Aurora. Stopping two distinct bosses earns Pulse. A weekly crown earns Solar flare. The Lightspeed photo finish shows the two ships and their score-based positions. Correct launches outrank speed.

**Hangar → Bosses** shows permanent trophies and elite crests. Wisp loses its cloak to four consecutive correct decisions. Mirage loses its shields when you clear three of the four consecutive pairs. Overlord loses its armour at six hits, with one repair per mistake until broken. The original requirement of six correct decisions including both locks still applies. Stop all three in one run and meet Sovereign’s weekly objective to earn a crown. It rotates each local Monday between 22 correct decisions, two elite crests and a chain of eight. One crown can be earned per week.

**Hangar → Adventure** opens Escape from Velocity City. Complete Lightspeed, Signal Hunter, Impulse Firewall and Rapid Comparison in that order. Other games between chapters are fine. The first escape unlocks Phoenix. Each escape starts a new route. Existing completed runs and ghost races count when eligible, including past victories. Assessments, tutorials and partial sessions do not advance the adventure.

### Hangar 2.0

Drag a spacecraft or focus it and use the arrow keys. Use + and − to zoom and Home to reset. **Inspect systems** highlights each component and previews its next upgrade without changing saved equipment. Each system gains parts at 1, 5 and 15 completed sessions from its group of games. Older sessions count. Tutorials, practice, assessments and incomplete runs do not.

**Neural Reactor** maps those sessions to six systems. Rotate the network, filter by system or choose a dated run to inspect its results. **Echo Fleet** groups eligible ghost races by game and mode. Origin and Recent replay the earliest and latest runs, Prime favours correct answers and Shadow revisits the run with most misses. The fleet uses the existing ghost race rules.

**Bay 07** holds a fragment for each of the 40 active games. Complete a session in each game to unlock Omega and fly **Eclipse Run** from that bay. Your regular Lightspeed ship stays equipped. Both cockpit courses last 36 seconds. Tap or drag to steer, or use the arrow keys. Press P to pause or Escape to leave. Practice flights leave scores and training history unchanged.

The Hangar loads on demand. Saving the offline library includes its assets, the local Three.js module (MIT licence in `credits/three.txt`) and a software renderer for devices without WebGL. Reduced motion disables idle rotation and moving gates.

## Membership preview

Billing defaults to `preview`. All games and plans are open. Select **Daily programme → Build a session** to choose a focus and length. Review each recommendation before applying the new programme. Select **Preview Pro** on the home screen to try the three rivals and compare launch prices of A$9.99 per month or A$46.99 per year. Plan interest does not create a subscription. See [Commercial readiness](COMMERCIAL-READINESS.md) for configuration, safeguards, backup and launch checks.

## First flight and Pro interest

The home screen offers a one-tap scored Lightspeed session and an invitation to meet the double. Existing training sessions keep the regular home screen. Public preview remains open. Players can disable browser usage counts under Account. Global Privacy Control and Do Not Track also disable them.

Run the read-only report in the private hosting terminal with the service’s Node.js environment.

```sh
cd "$HOME/cereora-service" && DATA_DIR="$PWD/data" node current/scripts/launch-report.mjs
```

Counts are grouped by UTC day. Each browser reports an event at most once until site data is cleared. The events cover an initial home visit, seeing the first flight prompt, finishing that flight from the prompt, first return to the home screen on a later local day, opening Pro, and interest in each plan. A browser can consider both plans. The app stores daily counts only, without joining them to accounts or game history. Offline visits can be missed and browsers are not unique people. Treat the totals as estimates of interest. They do not measure paid conversion or retention for a particular cohort.

## Optional Google Analytics

The arcade on `https://cereora.com` loads Google Tag Manager container `GTM-K8QGLF3R` only after the visitor opts in. Its published Google tag sends to GA4 stream `G-ND4KXPDJ6M`. Keep this as the only installer. Adding another Google tag to the page can duplicate visits.

The homepage, public game entries and guides offer the same optional cookie choice. **Decline** persists, and **Not now** dismisses the prompt in this tab without consent. Visitors can change their choice in **Account → Privacy & data**. Turning off usage counts also withdraws Google Analytics consent. Do Not Track, Global Privacy Control and unavailable browser storage take precedence. The existing first-party totals above remain separate.

The optional module loads the tag in an empty same-origin document, so the tag's automatic form and history listeners see no arcade forms or navigation. The app supplies public page names from its catalogue and strips referral paths and queries. Account, checkout, personal performance and result pages are excluded. Review any container change before publishing because the container runs with same-origin access.

When a player accepts, guides send one page view for the canonical guide and a `select_content` event for the Play link using just the public game slug. A Play click is an intention to launch, not a completed round. The next game screen has its own page view. No activity before consent is replayed.

For social links, use a complete campaign from the fixed lists in `assets/modules/site-analytics.js`. Examples include [the MINE! guide](https://cereora.com/games/mine/?utm_source=instagram&utm_medium=social&utm_campaign=mine_five_seconds) and [direct play](https://cereora.com/?utm_source=instagram&utm_medium=social&utm_campaign=mine_five_seconds#/mine). Put the query before the hash. Unknown, repeated or incomplete campaign fields are discarded. Referral paths, click IDs and extra parameters stay out of analytics. On the first consented view only, a player coming straight from a guide can retain the three approved labels when the browser supplies its same-site referrer. No pre-consent attribution is stored.

To verify a release, start with a fresh browser profile. Check for no Google requests before choosing **Allow**, one page view on the home screen, then one on opening a game. Confirm the stream in Analytics Realtime. Withdraw consent in Account and check that the Cereora analytics cookies disappear and further navigation makes no Google requests.

## Player profile and ghost races

Open **Player profile** to track weekly missions, mastery and XP. Every completed training session earns 40 XP plus up to 40 for accuracy. The first daily session earns 10 extra XP, each weekly mission earns 30, and a ghost win earns 20. Every 200 XP grants a level. Missions reset on Monday using local training dates. Players can pin badges and choose card finishes. Both selections sync with account settings.

XP, mastery and rewards are calculated from session IDs and saved trials. No migration is required. Reloading or importing the same session does not duplicate rewards. Assessments, tutorial rounds and unfinished sessions do not earn XP. Scored games award Bronze at 70%, Silver at 85% and Gold at 95%. Three Gold runs unlock Platinum. Five Gold runs across three or more days unlock Diamond. For detection games with both targets and non-targets, the hit and hold rates have equal weight.

For a quick race, complete **Lightspeed → Visual** and select **Race your ghost** on the results screen. A race repeats the mode, setup and recorded difficulty levels with fresh prompts where applicable. Detective cases replay the same evidence. Accuracy decides the winner, then median time on correct responses. A race saves its own trials and a reference to the original session. It contributes to activity, XP and mastery while keeping adaptive difficulty and personal records separate. The replay shows the scores after each round. Older records missing the required round details stay in history.

Open **Performance → Track your training** to compare up to 12 completed runs with the same game, mode, variant and colour cue setting. Select accuracy, median time or time spread, then tap a point or move the slider to inspect a result. The comparison uses the first and last runs shown. Average level provides context when the game has adapted. Missing times are never counted as zero. Time spread is the sample standard deviation of at least three timed correct responses.

Races are available in 33 games. Focus Endurance, Attention Training Technique, Rule Architect and the six reflection, writing and self-rated exercises lack a comparable fixed course or objective score. A change to colour cues can also make a previous run ineligible.

## Special events

Open **Cognitive Lab → Special events**, or find an event in the Hangar. The home banner resumes the most recently advanced unfinished adventure. The daily programme has its own checklist.

- **Lightspeed Grand Prix** at `#/prix` runs five circuits against five simulated rivals. Wait for LAUNCH, then tap or press Space. Early and missed starts cost 1,800 ms. The best nine-gate total on each planet earns 12, 9, 7, 5, 3 or 1 point. Ties in points go to the lower total time. Lead after five tracks to collect a monthly trophy. A new UTC month clears track standings and retains trophies, best sector splits and pilot memories.
- **Impulse Firewall · Boss Universe** at `#/gauntlet` offers six encounters. Read the lane rule before each packet. Tap the indicated lanes, use keys 1–3, or press Space on a single lane. Five correct decisions in six earn a crest. Eclipse and The Architect have a high and low sound test and an equivalent visual mode. After six crests, Endless Survival gives three lives and shortens the response window each time all six bosses return.
- **Planetary Cups** at `#/circuit` is a visual Lightspeed championship. Tap on LAUNCH or press Space. Each sector uses the mean of three clean launches. A miss or anticipation loses the sector. Win two sectors to unlock the next planet. Cups three and five award Tempest and Solstice.
- **Sovereign’s Revenge** at `#/revenge` is a standalone duel. Follow the marked lane. Tap OPEN in the first two phases, then tap LOCK in the final phase. A checkpoint requires five correct decisions out of six and both decoys left untouched. The weekly Firewall crown still follows its original rules.
- **The Last Transmission** at `#/transmission` is a five-chapter investigation. Select a tape and use the Evidence folder to verify a verdict. Reopening the case keeps the endings you collected.

These five events save separate account preferences or guest checkpoints. They do not affect training XP, personal records, adaptive levels, daily goals or ghost comparisons. Choosing **Fly now** equips the ship and starts a normal Visual Lightspeed session. Closing a running event discards its partial phase, race or chapter.

Game covers load in the library as compressed WebP files. Mastery adds engravings, metallic borders and animated foil to individual cards. Reduced motion removes animation. Run details and previously earned rewards remain available in Training History.

## Mission badges and sound

Multi-Object Tracking, Frequency Sentinel, Rhythm Decoder, Neural Scanner, Mental Arithmetic Reactor, Matrix Atlas and Orbital Balance award a mission badge for at least 80% correct in a completed session. Steady Observer awards one for completing a garden walk. The profile builds this collection from saved training history, including earlier sessions. Reactor heat is visual feedback and has no scoring penalty.

Settings includes master volume, independent music, effect and voice levels, stereo panning and optional vibration. Music accompanies world selection and briefings. Required tone cues follow master volume so muting music or reward sounds preserves the listening tasks. Pitch and rhythm comparisons are revealed after answering. In practice, replay each track separately.

## Offline play and release size

The first visit saves the home screen. Games and recordings are cached as players use them. To take the full arcade offline, open **Settings → Save games offline** while connected and wait for confirmation. Installing the app also requests the full library.

After changing a public asset, run `node scripts/update-offline.mjs` to refresh the versioned offline file list. Run `node scripts/update-offline.mjs --check` before packaging a release. The regression tests include a 1 MB budget for the first-visit offline cache.

## Run the regression tests

```sh
node --test
```

The account tests launch a loopback server with a temporary database. They check registration, session ownership, retry behaviour, preference ordering, logout, and persistence across a server restart. The progress tests cover personal bests, assessment exclusions and programme completion.
