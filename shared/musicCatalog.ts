import type { ThemeId } from './types.js';

/**
 * Curated, original background loops bundled with the app.
 *
 * Every track is synthesised from scratch by `scripts/gen-audio.mjs` (no
 * third-party recordings or samples), compressed to a small mono MP3 and
 * grouped by envelope category. Keeping this table tiny and dependency-free
 * lets both the server (validation) and the client (picker/player) share one
 * source of truth.
 */
export interface CatalogTrack {
  /** Stable id stored inside a `library` music selection. */
  id: string;
  theme: ThemeId;
  title: string;
  /** Short mood hint shown under the title in the picker. */
  vibe: string;
  /** Public path, relative to the app root. */
  src: string;
  /** Approximate loop length in seconds (for UI metadata only). */
  loopSeconds: number;
}

export const MUSIC_CATALOG: readonly CatalogTrack[] = [
  // Love
  {
    id: 'love-golden-hour',
    theme: 'love',
    title: 'Golden Hour',
    vibe: 'warm acoustic pop · slow glow',
    src: '/audio/love/golden-hour.mp3',
    loopSeconds: 18,
  },
  {
    id: 'love-slow-dance',
    theme: 'love',
    title: 'Slow Dance in the Kitchen',
    vibe: 'dreamy lo-fi · soft keys',
    src: '/audio/love/slow-dance.mp3',
    loopSeconds: 18,
  },
  {
    id: 'love-paper-hearts',
    theme: 'love',
    title: 'Paper Hearts',
    vibe: 'sweet bedroom pop · bright plucks',
    src: '/audio/love/paper-hearts.mp3',
    loopSeconds: 18,
  },
  {
    id: 'love-feel-like-home',
    theme: 'love',
    title: 'You Feel Like Home',
    vibe: 'tender piano · cosy night',
    src: '/audio/love/feel-like-home.mp3',
    loopSeconds: 18,
  },

  // Birthday
  {
    id: 'birthday-make-a-wish',
    theme: 'birthday',
    title: 'Make a Wish',
    vibe: 'happy ukulele pop · sunny',
    src: '/audio/birthday/make-a-wish.mp3',
    loopSeconds: 18,
  },
  {
    id: 'birthday-confetti-sky',
    theme: 'birthday',
    title: 'Confetti Sky',
    vibe: 'playful marimba · upbeat',
    src: '/audio/birthday/confetti-sky.mp3',
    loopSeconds: 18,
  },
  {
    id: 'birthday-cake-on-the-floor',
    theme: 'birthday',
    title: 'Cake on the Floor',
    vibe: 'bouncy party pop · joyful',
    src: '/audio/birthday/cake-on-the-floor.mp3',
    loopSeconds: 18,
  },
  {
    id: 'birthday-best-day',
    theme: 'birthday',
    title: 'Best Day Ever',
    vibe: 'sparkling bells · celebration',
    src: '/audio/birthday/best-day.mp3',
    loopSeconds: 18,
  },

  // Eid
  {
    id: 'eid-moonlit-mubarak',
    theme: 'eid',
    title: 'Moonlit Mubarak',
    vibe: 'golden lanterns · gentle oud plucks',
    src: '/audio/eid/moonlit-mubarak.mp3',
    loopSeconds: 18,
  },
  {
    id: 'eid-gold-lanterns',
    theme: 'eid',
    title: 'Gold Lanterns',
    vibe: 'warm festive sway · soft strings',
    src: '/audio/eid/gold-lanterns.mp3',
    loopSeconds: 18,
  },
  {
    id: 'eid-eidi-morning',
    theme: 'eid',
    title: 'Eidi Morning',
    vibe: 'bright celebration · sweet plucks',
    src: '/audio/eid/eidi-morning.mp3',
    loopSeconds: 18,
  },
  {
    id: 'eid-sweet-crescent',
    theme: 'eid',
    title: 'Sweet Crescent',
    vibe: 'starry lullaby · handpan bells',
    src: '/audio/eid/sweet-crescent.mp3',
    loopSeconds: 18,
  },

  // Sorry
  {
    id: 'sorry-truly',
    theme: 'sorry',
    title: "I'm Sorry, Truly",
    vibe: 'soft piano · heartfelt',
    src: '/audio/sorry/truly.mp3',
    loopSeconds: 18,
  },
  {
    id: 'sorry-rain-on-the-window',
    theme: 'sorry',
    title: 'Rain on the Window',
    vibe: 'mellow lo-fi · quiet rain',
    src: '/audio/sorry/rain-on-the-window.mp3',
    loopSeconds: 18,
  },
  {
    id: 'sorry-if-i-could-rewind',
    theme: 'sorry',
    title: 'If I Could Rewind',
    vibe: 'tender strings · reflective',
    src: '/audio/sorry/if-i-could-rewind.mp3',
    loopSeconds: 18,
  },
  {
    id: 'sorry-softer-tomorrow',
    theme: 'sorry',
    title: 'Softer Tomorrow',
    vibe: 'hopeful guitar · slow sunrise',
    src: '/audio/sorry/softer-tomorrow.mp3',
    loopSeconds: 18,
  },

  // Anniversary
  {
    id: 'anniversary-still-choosing-you',
    theme: 'anniversary',
    title: 'Still Choosing You',
    vibe: 'romantic waltz · warm strings',
    src: '/audio/anniversary/still-choosing-you.mp3',
    loopSeconds: 18,
  },
  {
    id: 'anniversary-years-like-these',
    theme: 'anniversary',
    title: 'Years Like These',
    vibe: 'nostalgic piano · rose gold',
    src: '/audio/anniversary/years-like-these.mp3',
    loopSeconds: 18,
  },
  {
    id: 'anniversary-two-rings',
    theme: 'anniversary',
    title: 'Two Rings',
    vibe: 'tender music box · sparkling',
    src: '/audio/anniversary/two-rings.mp3',
    loopSeconds: 18,
  },
  {
    id: 'anniversary-our-slow-song',
    theme: 'anniversary',
    title: 'Our Slow Song',
    vibe: 'intimate guitar · candlelight',
    src: '/audio/anniversary/our-slow-song.mp3',
    loopSeconds: 18,
  },

  // Thank You
  {
    id: 'thankyou-really',
    theme: 'thankyou',
    title: 'Thank You, Really',
    vibe: 'warm acoustic · grateful',
    src: '/audio/thankyou/really.mp3',
    loopSeconds: 18,
  },
  {
    id: 'thankyou-bouquet',
    theme: 'thankyou',
    title: 'A Bouquet for You',
    vibe: 'sunny plucks · kind-hearted',
    src: '/audio/thankyou/a-bouquet-for-you.mp3',
    loopSeconds: 18,
  },
  {
    id: 'thankyou-warm-cup-of-kindness',
    theme: 'thankyou',
    title: 'Warm Cup of Kindness',
    vibe: 'cosy lo-fi · soft bells',
    src: '/audio/thankyou/warm-cup-of-kindness.mp3',
    loopSeconds: 18,
  },
  {
    id: 'thankyou-little-things',
    theme: 'thankyou',
    title: 'Little Things You Did',
    vibe: 'gentle piano · bright hope',
    src: '/audio/thankyou/little-things.mp3',
    loopSeconds: 18,
  },

  // Miss You
  {
    id: 'missyou-2am',
    theme: 'missyou',
    title: '2:04 AM',
    vibe: 'moonlit lo-fi · distant city',
    src: '/audio/missyou/2am.mp3',
    loopSeconds: 18,
  },
  {
    id: 'missyou-same-moon',
    theme: 'missyou',
    title: 'Same Moon',
    vibe: 'dreamy pads · slow stars',
    src: '/audio/missyou/same-moon.mp3',
    loopSeconds: 18,
  },
  {
    id: 'missyou-across-the-distance',
    theme: 'missyou',
    title: 'Across the Distance',
    vibe: 'soft piano · late-night letter',
    src: '/audio/missyou/across-the-distance.mp3',
    loopSeconds: 18,
  },
  {
    id: 'missyou-postcard-home',
    theme: 'missyou',
    title: 'Postcard Home',
    vibe: 'nostalgic cassette · warm hum',
    src: '/audio/missyou/postcard-home.mp3',
    loopSeconds: 18,
  },

  // Congratulations
  {
    id: 'congrats-you-did-it',
    theme: 'congrats',
    title: 'You Did It',
    vibe: 'triumphant pop · bright horns',
    src: '/audio/congrats/you-did-it.mp3',
    loopSeconds: 18,
  },
  {
    id: 'congrats-gold-star',
    theme: 'congrats',
    title: 'Gold Star',
    vibe: 'sparkling fanfare · upbeat',
    src: '/audio/congrats/gold-star.mp3',
    loopSeconds: 18,
  },
  {
    id: 'congrats-victory-lap',
    theme: 'congrats',
    title: 'Victory Lap',
    vibe: 'feel-good groove · sunny bounce',
    src: '/audio/congrats/victory-lap.mp3',
    loopSeconds: 18,
  },
  {
    id: 'congrats-look-at-you-now',
    theme: 'congrats',
    title: 'Look at You Now',
    vibe: 'proud piano pop · confetti',
    src: '/audio/congrats/look-at-you-now.mp3',
    loopSeconds: 18,
  },

  // Get Well Soon
  {
    id: 'getwell-sunshine-soon',
    theme: 'getwell',
    title: 'Sunshine Soon',
    vibe: 'gentle ukulele · healing',
    src: '/audio/getwell/sunshine-soon.mp3',
    loopSeconds: 18,
  },
  {
    id: 'getwell-gentle-garden',
    theme: 'getwell',
    title: 'Gentle Garden',
    vibe: 'music-box flowers · calm',
    src: '/audio/getwell/gentle-garden.mp3',
    loopSeconds: 18,
  },
  {
    id: 'getwell-warm-soup',
    theme: 'getwell',
    title: 'Warm Soup',
    vibe: 'cosy lullaby · soft hum',
    src: '/audio/getwell/warm-soup.mp3',
    loopSeconds: 18,
  },
  {
    id: 'getwell-take-your-time',
    theme: 'getwell',
    title: 'Take Your Time',
    vibe: 'slow breathing pads · restful',
    src: '/audio/getwell/take-your-time.mp3',
    loopSeconds: 18,
  },

  // Christmas
  {
    id: 'christmas-snowlight',
    theme: 'christmas',
    title: 'Snowlight',
    vibe: 'cozy bells · snowy midnight',
    src: '/audio/christmas/snowlight.mp3',
    loopSeconds: 18,
  },
  {
    id: 'christmas-pine-and-cinnamon',
    theme: 'christmas',
    title: 'Pine & Cinnamon',
    vibe: 'warm fireplace folk · holly jolly',
    src: '/audio/christmas/pine-and-cinnamon.mp3',
    loopSeconds: 18,
  },
  {
    id: 'christmas-mistletoe-waltz',
    theme: 'christmas',
    title: 'Mistletoe Waltz',
    vibe: 'twinkling waltz · music box',
    src: '/audio/christmas/mistletoe-waltz.mp3',
    loopSeconds: 18,
  },
  {
    id: 'christmas-home-for-christmas',
    theme: 'christmas',
    title: 'Home for Christmas',
    vibe: 'soft carol · candlelit piano',
    src: '/audio/christmas/home-for-christmas.mp3',
    loopSeconds: 18,
  },

  // Ramadan
  {
    id: 'ramadan-lanterns-at-iftar',
    theme: 'ramadan',
    title: 'Lanterns at Iftar',
    vibe: 'peaceful oud · golden evening',
    src: '/audio/ramadan/lanterns-at-iftar.mp3',
    loopSeconds: 18,
  },
  {
    id: 'ramadan-quiet-dua',
    theme: 'ramadan',
    title: 'Quiet Dua',
    vibe: 'soft ney flute · serene',
    src: '/audio/ramadan/quiet-dua.mp3',
    loopSeconds: 18,
  },
  {
    id: 'ramadan-crescent-nights',
    theme: 'ramadan',
    title: 'Crescent Nights',
    vibe: 'starry handpan · gentle sway',
    src: '/audio/ramadan/crescent-nights.mp3',
    loopSeconds: 18,
  },
  {
    id: 'ramadan-night-of-mercy',
    theme: 'ramadan',
    title: 'Night of Mercy',
    vibe: 'ambient strings · quiet devotion',
    src: '/audio/ramadan/night-of-mercy.mp3',
    loopSeconds: 18,
  },

  // Shab-e-Barat
  {
    id: 'shabebarat-whispered-prayers',
    theme: 'shabebarat',
    title: 'Whispered Prayers',
    vibe: 'soft piano · candlelit dua',
    src: '/audio/shabebarat/whispered-prayers.mp3',
    loopSeconds: 18,
  },
  {
    id: 'shabebarat-candlelit-dua',
    theme: 'shabebarat',
    title: 'Candlelit Dua',
    vibe: 'warm pads · quiet night',
    src: '/audio/shabebarat/candlelit-dua.mp3',
    loopSeconds: 18,
  },
  {
    id: 'shabebarat-midnight-mercy',
    theme: 'shabebarat',
    title: 'Midnight Mercy',
    vibe: 'dreamy bells · silver moonlight',
    src: '/audio/shabebarat/midnight-mercy.mp3',
    loopSeconds: 18,
  },
  {
    id: 'shabebarat-light-in-the-dark',
    theme: 'shabebarat',
    title: 'Light in the Dark',
    vibe: 'hopeful strings · gentle rise',
    src: '/audio/shabebarat/light-in-the-dark.mp3',
    loopSeconds: 18,
  },
];

const TRACK_BY_ID = new Map(MUSIC_CATALOG.map((track) => [track.id, track]));

export function getCatalogTrack(id: string): CatalogTrack | undefined {
  return TRACK_BY_ID.get(id);
}

export function tracksForTheme(theme: ThemeId): CatalogTrack[] {
  return MUSIC_CATALOG.filter((track) => track.theme === theme);
}
