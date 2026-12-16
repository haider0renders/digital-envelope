import type { LetterFont, ThemeId } from '../shared/types.js';

export interface SampleSpec {
  theme: ThemeId;
  to: string;
  from: string;
  letter: string;
  font: LetterFont;
  loveMeter: number;
  motif: Parameters<typeof import('./lib/placeholder').makePlaceholderPhoto>[3];
  colors: [string, string, string];
  captions: string[];
}

/** One warm, pre-written sample per theme so every animation is reachable. */
export const SAMPLES: SampleSpec[] = [
  {
    theme: 'love',
    to: 'Ayesha',
    from: 'Hamza',
    font: 'caveat',
    loveMeter: 100,
    motif: 'heart',
    colors: ['#ffb6cf', '#f7d9c4', '#ff5f8f'],
    captions: ['that golden afternoon', 'your laugh, mid-sentence', 'us, being silly'],
    letter:
      "My dearest Ayesha,\n\nSome feelings are too big for a text message. So I folded them into this little envelope instead.\n\nEvery ordinary day feels like a small celebration because you're in it. Thank you for your laugh, your patience, and the way you make the whole world softer.\n\nKeep this one. It's yours.\n\nAlways,\nHamza",
  },
  {
    theme: 'birthday',
    to: 'Zara',
    from: 'Mariam',
    font: 'dancing',
    loveMeter: 100,
    motif: 'cake',
    colors: ['#ffe59a', '#ffb4d1', '#ff7a59'],
    captions: ['cake number one', 'the confetti war', 'best day, best people'],
    letter:
      'Happy birthday, Zara!\n\nAnother year of you being the loudest laugh in every room and the first person to show up for everyone else.\n\nI hope today is full of too much cake, terrible dancing, and people who adore you.\n\nBiggest hug,\nMariam',
  },
  {
    theme: 'eid',
    to: 'Ammi',
    from: 'Ali',
    font: 'caveat',
    loveMeter: 100,
    motif: 'moon',
    colors: ['#4157a3', '#c9a44c', '#ffd889'],
    captions: ['chand raat at home', 'the good china', 'sweetest morning'],
    letter:
      'Eid Mubarak, Ammi!\n\nThere is no Eid without your kitchen smelling like it does, and no joy that feels quite as complete without you in the room.\n\nThank you for every little thing you do before anyone even notices. I hope this year gives some of that kindness back to you.\n\nWith all my love,\nAli',
  },
  {
    theme: 'sorry',
    to: 'Sana',
    from: 'Bilal',
    font: 'kalam',
    loveMeter: 100,
    motif: 'flower',
    colors: ['#8e9eb5', '#c9d3e2', '#7f9bc4'],
    captions: ['the quiet walk home', 'still our bench', 'I kept your note'],
    letter:
      "Sana,\n\nI've rewritten this letter four times because none of the words felt big enough.\n\nI was careless with something that matters to me: you. I'm sorry for the way it landed, not just for the moment itself.\n\nYou don't owe me an answer today. I just wanted you to know that I see it, I'm sorry, and I'd like to do better.\n\nBilal",
  },
  {
    theme: 'anniversary',
    to: 'Baba & Ammi',
    from: 'The kids',
    font: 'dancing',
    loveMeter: 100,
    motif: 'rings',
    colors: ['#e8b7a0', '#c98c74', '#f6d9c2'],
    captions: ['the old album', 'still holding hands', 'tea for two'],
    letter:
      'Happy anniversary, Baba & Ammi!\n\nTwenty-five years of shared tea, shared worries, and a shared life built one ordinary morning at a time.\n\nThank you for showing us what patience looks like when nobody is watching. We are all better for it.\n\nWe love you more than we say,\nThe kids',
  },
  {
    theme: 'thankyou',
    to: 'Faiza',
    from: 'Hina',
    font: 'homemade',
    loveMeter: 100,
    motif: 'sun',
    colors: ['#ffd9a0', '#ffe9c8', '#ffae72'],
    captions: ['the flowers you sent', 'morning light', 'my thank-you bouquet'],
    letter:
      'Faiza,\n\nYou probably think you did nothing special. That is the whole point of this letter.\n\nYou listened, you checked in, and you stayed, on a day when it would have been easier not to. I noticed all of it.\n\nThank you, really.\n\nHina',
  },
  {
    theme: 'missyou',
    to: 'Noor',
    from: 'Daniyal',
    font: 'kalam',
    loveMeter: 100,
    motif: 'moon',
    colors: ['#1e2a5a', '#0f1738', '#8ea8ff'],
    captions: ['the city at 2am', 'your seat, still empty', 'the moon, last tuesday'],
    letter:
      'Noor,\n\nIt is 2:04 in the morning and the city has gone quiet, so here I am writing to you.\n\nSome days I miss your voice more than I miss home. I keep finding little things I want to tell you first.\n\nThe distance is temporary. Us, not.\n\nGoodnight from my side of the moon,\nDaniyal',
  },
  {
    theme: 'congrats',
    to: 'Usman',
    from: 'The whole team',
    font: 'caveat',
    loveMeter: 100,
    motif: 'star',
    colors: ['#ffe28a', '#ffc25c', '#ffb43e'],
    captions: ['the 3am build', 'finally, launch day', 'gold star, well earned'],
    letter:
      'Usman!\n\nYou passed! Honestly, nobody in this group chat is surprised, but we are all extremely proud.\n\nMonths of 3am notes, tiny print, and a coffee ration that broke several health guidelines, and you still made it look easy.\n\nNow put the books down and celebrate properly.\n\nThe whole team',
  },
  {
    theme: 'getwell',
    to: 'Ayesha Khala',
    from: 'Mina',
    font: 'caveat',
    loveMeter: 100,
    motif: 'flower',
    colors: ['#cfe8b0', '#fff0b3', '#9fcf86'],
    captions: ['tea, sunshine, paperback', 'flowers from the garden', 'sending you every smile'],
    letter:
      'Ayesha Khala,\n\nSending you a small army of sunshine, flowers, and gentle days.\n\nRest properly, drink something warm, and let everyone fuss over you for once. The world can wait; you have always been far more important than the to-do list.\n\nWe will come by with soup soon.\n\nWith love,\nMina',
  },
  {
    theme: 'christmas',
    to: 'Zara',
    from: 'Bilal',
    font: 'caveat',
    loveMeter: 100,
    motif: 'gift',
    colors: ['#d7b56d', '#1f5a44', '#f4e7c8'],
    captions: ['the tree, finally up', 'cocoa and cold windows', 'one more year together'],
    letter:
      'Zara,\n\nMerry Christmas to the person who makes the whole winter feel shorter.\n\nI keep thinking about last year: the burnt cookies, the lopsided star, the way you laughed until you cried. I would happily do all of it again, exactly the same.\n\nI hope today smells of cinnamon and pine, and ends with you asleep on the sofa beside me.\n\nWith all my heart,\nBilal',
  },
  {
    theme: 'ramadan',
    to: 'Ammi',
    from: 'Sana',
    font: 'kalam',
    loveMeter: 100,
    motif: 'moon',
    colors: ['#eac576', '#2a3566', '#f6ecd4'],
    captions: ['iftaar, ready before the azaan', 'the quiet after taraweeh', 'dates and dua'],
    letter:
      'Ammi,\n\nRamadan Mubarak. I do not say this enough, but the whole house feels like Ramadan because of you.\n\nThe kitchen you keep going all day, the plates you send to the neighbours, the duas you make for all of us without ever mentioning it, none of it goes unnoticed.\n\nMay this month be as gentle with you as you are with everyone else.\n\nWith all my love and duaa,\nSana',
  },
  {
    theme: 'shabebarat',
    to: 'Nani',
    from: 'Hira',
    font: 'kalam',
    loveMeter: 100,
    motif: 'star',
    colors: ['#cfd9ff', '#222a52', '#ffe7a8'],
    captions: ['the candles you always lit', 'sweet halwa, warm hands', 'you, in every dua'],
    letter:
      'Nani,\n\nShab-e-Barat Mubarak. Every year I remember the candles you lit and the way you prayed for all of us before you ever mentioned your own name.\n\nI am grown now, but on a quiet night like this I still want to sit beside you and listen.\n\nMay the year ahead be gentler than the last, and may every prayer you have ever made come back to you somewhere warm.\n\nYou are in mine tonight,\nHira',
  },
];
