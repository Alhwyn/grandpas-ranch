# Grandpa's Ranch

A first-person browser game: inherit a ranch, grow and sell crops, open a stand, hire people, and finish grandpa's balloon.

- `npm install`, then `npm run dev` to play it locally, `npm run build` for the release in `dist/`
- `src/economy.js` has every crop, price, job and balloon part
- `src/story.js` has grandpa's letters, the words in the sky and the first goals
- `src/tuning.js` has the numbers behind the feel; press T in the game to change them live
- `src/look.js` has the colours, `src/place.js` says where everything stands
- `src/produce.js` builds the crops, `src/ranch.js` the buildings, people and balloon, `src/models.js` the trees and house
- `src/people.js` moves the neighbors and the crew, `src/garden.js` grows the fields
- `src/taxman.js` has the tax man, what he says, his collections and tags; `NOTES` in `src/economy.js` is grandpa's debt
- `src/valley.js` has the five neighboring farms that come back as the debt is paid
- `src/wishes.js` has the neighbors' wishes
- `node single.mjs <file.html>` makes a one-file preview
- `test/bot.mjs` plays the whole game by itself against `npx vite --port 5199`; add `hasty` to make it pick at once instead of waiting for full-grown crops; it needs Playwright
