// Grandpa's bill: one letter in the mailbox, paid once. Nothing you grow or own is ever taken, and nobody hurries you.
import { BILL } from './economy.js';

export const DEMAND = { title: 'Tax Department', text: `You signed. Good. We already took everything that was not nailed down: the tractor, the stand, the pumpkins, the good chairs. It came to nothing. It always does.

So there is $${BILL.toLocaleString('en-US')} left. One payment. Not parts, not promises.

Leave it in this mailbox when you have it. We will know.`, answer: 'He did the right thing' };
export const RECEIPT = { title: 'Paid in full', text: `Zero. We checked it four times.

The ranch is yours. Really yours. Nobody can come and take anything from it ever again.

Something was in the envelope with the old papers. It has your name on it, in your grandpa's hand. It only says: "I knew you would wait with it."`, answer: 'Back to the ranch' };

// What people say as a farm wakes up.
export const HOME = [
  'Nora\'s farm is awake. The first light in that window in nine years.',
  'Kofi\'s farm is awake. He says the corn can hear you if you sing.',
  'Edith\'s farm is awake. She is baking for the whole road.',
  'Omar\'s farm is awake. His kids have already lost a ball on the roof.',
  'The whole valley is in color again.',
];

// The bill comes when there is a stand and something new to grow: one thing at a time.
export const due = (game) => !game.debt.heard && !game.flown && game.stand && (game.seeds > 1 || game.earned >= 1000);
export const started = (game) => game.debt.heard > 0;
