# Grandpa's Ranch Co-op

A first-person browser game: inherit a ranch, grow and sell crops, open a stand, hire people, and finish grandpa's balloon.

- `npm install`, then `npm run dev` to play it locally, `npm run build` for the release in `dist/`
- `src/economy.js` has every crop, price, job and balloon part
- `src/story.js` has grandpa's letters, the words in the sky and the first goals
- `src/tuning.js` has the numbers behind the feel; press T in the game to change them live
- `src/look.js` has the colours, `src/place.js` says where everything stands
- `art/*.py` model the crops (`crops.py`), the fruit (`fruits.py`), the seed cart, tractor and sprinkler (`machines.py`), the pickup (`truck.py`), the neighbors, Mr. Pinch and his desk in Blender and save them to `src/art/*.bin`; run them with Python 3.13 and `pip install bpy scikit-image`, for example `python art/crops.py src/art -- tomato` or `python art/pinch.py src/art`
- `src/produce.js` puts the crops together, `src/ranch.js` builds the buildings and balloon and dresses the neighbors from the pieces of `art/people.py`, `src/models.js` the trees, the house and `skinMaterial` (gloss, pores and sun through leaves)
- `src/people.js` moves the neighbors and the crew, `src/garden.js` draws the fields
- `src/rules/` has the farm's rules without any drawing, so that they also run outside a browser: `src/rules/beds.js` digs, plants, waters, grows, joins giants and picks, and `Garden` in `src/garden.js` builds on it. Nothing in there may use three.js or the page; `node test/beds.mjs` checks the bed rules in plain Node
- `src/intro.js` is the opening: a story book on a table whose pages pop up from the game's own models; its words are `TALE` in `src/story.js`. The book, candle, last seed and stamp come from `art/book.py`. Your own arms and the tools they hold come from `art/hands.py`
- `src/bill.js` has grandpa's bill and what the Tax Department writes; `BILL` in `src/economy.js` is the debt, paid in one go at the mailbox
- `art/gui.py` renders the wood, paper and rope the interface is made of into `src/gui`
- `src/voice` holds the lines read aloud, one file for each line of the story
- `art/barnyard.py` models the rooster, horse, goat, dog and cat
- `src/squeeze.js` packs the models smaller for the one-file build
- `src/wake.js` and `awake` in `src/look.js` decide how far the land has its color; `src/tree.js` is the tree from grandpa's last seed
- `src/valley.js` has the five neighboring farms, which wake up as the ranch earns more (`WAKES` in `src/economy.js`) and when the bill is paid
- `src/wishes.js` has the neighbors' wishes
- `src/cart.js` is the seed cart and its changing stock (odds and prices in `src/economy.js`), `src/machines.js` the sprinklers and the tractor
- The long fields: once the tractor is bought, the sign by the road (`OUT` in `src/place.js`) leads to six huge fields, one for each farm, each with its own machine (grandpa's grows wheat, which only lives there: `WHEAT` in `src/acres.js`; at Nora's a grape harvester straddles the vines, and a planter sets young ones after). `src/acres.js` has the fields, machines and prices, `src/rules/acres.js` what counts as worked, what it pays, the seed loads, the growing and where the golden patches stand (`goldsOf`, a new place each harvest), without any drawing. `src/outing.js` has the buttons, the farms map and the store; it loads `src/longfield.js` (the field, on a canvas of its own, always WebGL), `src/fleet.js` (the machines, modeled in `art/fleet.py`), `src/rows.js` (the game's crops in rows) and `src/ear.js` (their sounds) on the first visit. `node test/acres.mjs` checks the rules in plain Node, `node test/field.mjs <folder> 0,1` works fields in the browser `node test/coop-field.mjs <folder>` with two friends and `node test/phone.mjs <folder> 390x844` by touch
- `node single.mjs <file.html>` makes a one-file preview
- `test/bot.mjs` plays the whole game by itself against `npx vite --port 5199`; add `hasty` to make it pick at once instead of waiting for full-grown crops, then the game minutes and real seconds to stop at (`patient 200 1400` reaches the ending); it needs Playwright
- `src/gpu.js` chooses how the picture is drawn: WebGPU (`src/webgpu/`) in Chrome and Edge on a computer with a real graphics card, WebGL everywhere else, and back to WebGL when WebGPU fails or stays slow. A shader changed for one has to be changed for the other. `?draw=webgpu` and `?draw=webgl` force one; players choose under Settings
- `src/barn.js` is the barn at its three stages (modeled in `art/barn.py`), `src/robot.js` the robots and their work (`art/robot.py`); prices are `BARNS` and `ROBOTS` in `src/economy.js`
- `art/stand.py` models the stand and its three upgrades (`SHOPS` in `src/economy.js`); `src/folk.js` has the special helpers, where they stand and what they say (`FOLK` in `src/economy.js`)
- `src/kitchen.js` cooks: the pot, the belt, the drone and the table at the stand; recipes are `DISHES` in `src/economy.js`, models `art/dishes.py`
- `src/book.js` is the collection book; `STAMPS` in `src/economy.js` are its stamps
- `src/pets.js` has the animals, the nest and what each animal does to help; `EGGS` and `ANIMALS` in `src/economy.js`
- `src/beast.js` draws an animal: one skin over bones, with real fur near by; `art/animals.py` models the seven, `art/beast.py` has the tools for it, `art/nest.py` makes the nest and eggs
- `src/weather.js` has the wild weather, `MARKS` in `src/economy.js` what it does to prices
- `src/progress.js` watches the farm and tells Patch's private analytics when a player reaches something new (`patch.track`), such as the first sale or the bill paid; add a line to `ONCE` or `COUNTED` for another. `long_field` says how far a player got on each long field, by the steps in `STEPS`. Off Patch it does nothing
- `src/rules/presents.js` has grandpa's daily presents: whose turn it is, when the next one is due and what is in it. `src/account.js` asks Patch who is playing and keeps the last present in their Patch account, so that a new browser or a new farm brings no second one. `src/gifts.js` draws the parcel, the crate and the golden scarecrow, modeled in `art/gifts.py`; the crate stands near the start of a farm until it is opened, the parcel never appears while the player looks at its place, and off Patch and in co-op both stay away
- `src/pace.js` keeps the frame rate up; `art/lighter.py` makes the light versions of finished models, run it again after changing one it lists

## Playing together

Friends share a farm through Patch's rooms (`window.patch.rooms`). They see each other and dig, plant, water, pick and sell on the same farm, with one pot of money and a basket each. The same customers, helpers and robots are there for everyone, and friends fill the stand, serve and cook together. Animals, neighbors, weather, the tractor, the shops and the ending are shared too.

- `src/net.js` opens, joins and leaves the room and packs a player's place into 13 bytes, sent 15 times a second. `src/friends.js` draws the friends a moment in the past so that they walk smoothly, timed by when their updates arrive because two players' room clocks can be half a second apart
- `server/room.js` runs on Patch's game server, one for each room, and has the last word: it grows the crops, and a page only asks to plant, water, pick, dig or sell. `src/rules/farm.js` decides what an ask does and lists what changed. `src/shared.js` is the page's side: it asks, takes over the changes and lets the crops grow on between two messages
- The farm lives in the room. It starts as the inviter's farm; a guest's own ranch is set aside and comes back when they leave. `OWN` in `src/rules/farm.js` lists what each player keeps for themselves, such as the seed in hand
- `src/rules/people.js`, `robots.js` and `stove.js` decide what customers, helpers, robots and the pot do. Alone, they move the drawn figures of `src/people.js` and `src/robot.js`; in the room, `src/rules/staff.js` runs them with plain bodies and sends where everyone is, ten times a second in at most 1 KB. `src/cast.js` draws them on each page a moment in the past, like the friends
- `src/rules/herd.js`, `hosts.js` and `sky.js` do the same for the animals, the five neighbors and the weather; `src/pets.js`, `src/neighbors.js` and `src/weather.js` build on them and draw. Neighbors and animals look at the nearest player, whose place each page tells the room a few times a second. A neighbor's words go only to the one who asked
- Shops, hiring, eggs and the balloon's pieces are one ask, `buy`, decided in the room so that nothing is sold twice. Everyone pays from one pot; the seed in hand and the letters read stay with each player. `src/rules/moments.js` runs what happens once for all: the daily seed store, wishes, farms waking up, the bill and the balloon. Alone, `src/main.js` uses the same helpers. A page shows a big moment when it can, so nobody is pulled off the tractor
- The farm belongs to whoever invited, and it is only ever in one place: in the room while it is open to friends, or at home after its owner takes it there. When the owner closes the game, friends keep farming, and the game looks for the room before the owner can play, so they go on with the newer farm. "Take the farm home" closes the room, brings the farm back with whatever friends still carried, and sends friends to their own ranches
- Patch keeps an empty room for a day. So `server/room.js` also stores the farm in the game's shared data when the last player leaves, and every two minutes while someone plays, under a secret key that only the owner's browser has (`ranch-friends` in local storage). When the room is gone, or runs an older version of the game, the owner's next visit opens a new room with that farm, and the older room closes by itself
- A stored farm changes rooms in one step (`room.shared.update`), carries the game's version so that an older page can't take it, and is brought up to date by `renewed` in `src/rules/farm.js`. If the store can't be read, no farm opens and the menu offers to try again. After "Take the farm home" the stored copy stays until the owner's page says it has the farm (`kept`)
- A lost connection is looked for five times in 15 seconds; then the menu offers to try again or to play alone. A friend who closed the game finds "Back to ...'s farm" in the menu for a day, with their basket and seed as they left them. One of the four places is kept for the owner
- The balloon waits 20 seconds after the first friend climbs in, or lifts off as soon as everyone is aboard. Who is aboard sees the ending; the others can watch it rise and fly later
- The tractor and the horse each have one seat. A page asks for it (`ride`), the room gives it to one player and takes it back when they climb down or leave; the others see the rider through the friend's own updates. The room does the tractor's picking (`mow`), so nothing is picked twice
- In a long field each page paints its own strip and sends the path it drove a few times a second (`till`). The room counts the ground covered no faster than the machine can drive, pays for it and turns the field when it is done; which squares are worked (`turf`) stays out of the usual news and is sent when a player drives in
- `node test/farm.mjs` and `node test/staff.mjs` check the room's rules in plain Node: nobody gets a carrot twice, no customer is served twice, one pot, late joiners, odd messages, a room that restarts
- On Patch the menu offers "Single player" and "Co-op"; anywhere else the game has no rooms and keeps a plain menu. `npm run build` bundles the game server into `dist/server`, and Patch runs it for every room
- `node test/shops.mjs` checks shops, wishes, the bill and the balloon in the room without a browser, and `node test/coop-shops.mjs <folder>` plays them with two friends
- `node test/back.mjs` checks in plain Node how a farm is stored, moved and taken home, and `node test/coop-back.mjs <folder>` plays closing the game, coming back and losing the connection
- `node test/coop.mjs <folder>` plays two friends against `npx vite --port 5199`, with `test/rooms.js` standing in for Patch's rooms, and saves pictures
- `node test/presents.mjs` checks the presents in plain Node, and `node test/gifts.mjs <folder>` plays them as a guest, signed in, past midnight, with a lost connection and in co-op, with `test/account.js` standing in for Patch's sign-in
- With Patch's real rooms: `NODE_ENV=development npx vite build --mode development --outDir <folder>`, then `pch dev alhwyn/grandpas-ranch <folder>`, and open `?test=1` and `?test=2`

## Sounds

`src/sound.js` plays the recordings in `src/sound/`. `art/sounds.py` cuts them from two free libraries, and plays the two guitar tunes note by note.

- "Oculus Audio Pack 01" by Oculus VR, LLC (https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under CC BY 4.0. Trimmed, filtered and mixed: leaves, footsteps, water, wind and birds, rain, some coins, animals, chimes and guitar flourishes. The credit in the settings menu has to stay.
- Nylon guitar notes from Meta Open Sound (https://github.com/facebookincubator/meta-open-sound), CC0.
- Some sounds made with ElevenLabs Sound Effects v3: pull, tug, pluck, basket, golden, giant, strike, star, frost, cow and snow. They are not made by `art/sounds.py`.
- Mud, coins, books, bells and thunder from CC0 packs, some by Kenney, gathered in https://github.com/robj1925/free-sfx-library.

## The first field

It opens one bed at a time: `BEDS` and `BED_PRICES` in `src/economy.js`. `turnedUp` there says when each page of the catalogue appears, and `FIRST` in `src/story.js` holds the first goals.

## Working by hand, and what takes over

Every job is done by holding the button until the ring is full: `WORK` in `src/economy.js` has the seconds, `TOOLS` the three steps for picking, planting and watering (faster, then wider, then by itself). `work()` and `labor()` in `src/main.js` run it, and each bed's `hole`, `pull` and `damp` in `src/garden.js` show how far it has got, for you, the helpers and the robots alike. The tools, the sprout and the soil are modeled by `art/tools.py`, the gloves by `art/hands.py`.

## On Patch

- `patch.json` names the project (alhwyn/grandpas-ranch), the version and the channel. For a new version: raise `version`, `npm run build`, `pch check dist`, then `pch publish`. Channel `private` is for trying it; `public` puts it out for everyone and cannot be deleted afterwards
- `public/share.jpg` is the picture for shared links, `art/covers` the covers on Patch; `node test/cover.mjs <folder>` takes all three from the opening
- `public/CREDITS.md` ships with the game and has to stay

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
