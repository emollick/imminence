// corpus.js — every word in Fairhill lives here.
// Register: plain inventory voice, facts first. When the strangeness shows,
// it is reported flatly, like weather. People get to talk. Nothing dooms.
// Most things have two lines: one for the early evening, one for late,
// after the Eminence has begun to show in the small things.

import { pick } from './util.js';

export const TOWN = 'FAIRHILL';
export const POP = 1214;

export const STREETS = ['Halcyon Drive', 'Sycamore Street', 'Alder Court', 'Foss Lane'];

export const FAMILIES = [
  'Chen', 'Kowalski', 'Reyes', 'Bell', 'Abara', 'Frey', 'Lindqvist', 'Okada', 'Ellison',
  'Palladino', 'Okafor', 'Delgado', 'Harmon', 'Voss', 'Ito', 'Marsh', 'Andrews', 'Oduya',
  'Kim', 'Ferreira', 'Nowak', 'Achebe', 'Solano', 'Byrne', 'Tanaka', 'Whitfield',
  'Iqbal', 'Costa', 'Lindo', 'Petrov'
];

// ------------------------------------------------------------------ props
// each entry: label(ctx), pairs: [ [earlyLine, lateLine], ... ]

const PROP = {
  sprinkler: {
    label: c => `the sprinkler on ${c.street}`,
    pairs: [
      ['An oscillating sprinkler, set for seven to nine. It is halfway through its arc.',
        'The water is coming down a half-second late now, and landing uphill. The sprinkler carries on.'],
      ['Tick, tick, tick, hush. Somebody set it out this morning, same as every morning.',
        'The fan of water is leaning east. On the high end it has stopped coming down at all.']
    ]
  },
  mailbox: {
    label: c => `the ${c.fam}s’ mailbox`,
    pairs: [
      ['Flag up. One letter inside, addressed to a sister in Duluth. The trucks stopped Tuesday.',
        'Flag still up. The letter inside has gone warm, like a stone left in the sun.'],
      ['Empty. Painted to match the house, which took three tries.',
        'Empty, and the little door hangs open. A faint draft comes out of it, going up.']
    ]
  },
  bike: {
    label: c => `a bicycle on ${c.street}`,
    pairs: [
      ['Dropped mid-turn, back wheel still ticking. Somewhere close, a kid is being held.',
        'The back wheel has been turning for an hour. Nobody minds enough to stop it.'],
      ['Training wheels, one week old. A few meters of wobble on the sidewalk, then better.',
        'It is lying in the grass with both wheels turning slowly now, at the same speed.']
    ]
  },
  ball: {
    label: () => 'a ball in the grass',
    pairs: [
      ['A red kickball in the open, which means somebody quit mid-game and nobody argued.',
        'It rests a little too lightly on the grass. A breath would move it.'],
      ['A tennis ball gone green-gray. Property of every dog on the street, in rotation.',
        'It has rolled two feet since you last looked. The ground here is level.']
    ]
  },
  swing: {
    label: () => 'the swing set',
    pairs: [
      ['Two seats. The chains squeak on the forward swing only. Every kid here knows that.',
        'Both seats are swinging evenly now, without wind. Low, like someone small being careful.']
    ]
  },
  kiddiepool: {
    label: c => `the ${c.fam}s’ kiddie pool`,
    pairs: [
      ['Two inches of water gone bathtub-warm. One leaf. The whole sky fits in it, including the new part.',
        'The water is perfectly level, but the leaf has begun, very slowly, to orbit.']
    ]
  },
  flamingo: {
    label: () => 'the plastic flamingo',
    pairs: [
      ['A plastic flamingo, four winters outside, faded to the color of a good eraser.',
        'It is standing very slightly straighter than plastic stands.']
    ]
  },
  laundry: {
    label: c => `the ${c.fam}s’ laundry line`,
    pairs: [
      ['Four shirts and a bedsheet, out since noon. Dry two hours ago. Nobody has come for them.',
        'The sheet lifts, and holds, and settles. There is not that much wind.']
    ]
  },
  hoop: {
    label: c => `the hoop on ${c.street}`,
    pairs: [
      ['A bare rim over the driveway. The backboard has one clean bruise, dead center, from years of practice.',
        'A ball would not come down through it right now. This is a guess, but a confident one.']
    ]
  },
  garden: {
    label: c => `the ${c.fam}s’ garden`,
    pairs: [
      ['Dahlias, rust and gold, planted in April with full knowledge of the forecast.',
        'The dahlias are all facing east now. Dahlias do not do that.'],
      ['Tomatoes, staked and tied. Six ripe tonight. A record year, as it turns out.',
        'The ripe ones have not dropped. They hang a little high on the vine, if anything.']
    ]
  },
  trash: {
    label: () => 'the trash cans',
    pairs: [
      ['Cans out at the curb, lids tight. Pickup is Thursday. Everyone understands this is now optional.',
        'The lids are on tight, and warm to the touch. Both of them. Like the mailboxes. Like the rails.']
    ]
  },
  hose: {
    label: () => 'a garden hose',
    pairs: [
      ['Coiled with actual care. Someone finished the watering and put it away right.',
        'There is still water in it. You can hear it, faintly, running the wrong way.']
    ]
  },
  gnome: {
    label: () => 'the garden gnome',
    pairs: [
      ['A concrete gnome under the hedge. The paint on his hat gets touched up every spring.',
        'His shadow has come back, pointing the other way now, along with everybody else’s.']
    ]
  },
  hydrant: {
    label: c => `the hydrant on ${c.street}`,
    pairs: [
      ['Opened twice in fifty years: one kitchen fire, one heat wave with the whole street in the spray.',
        'If it had a gauge it would be reading high. Everything is rising a little.']
    ]
  },
  stopsign: {
    label: () => 'the stop sign',
    pairs: [
      ['STOP. It has said one word for thirty years and meant it.',
        'The sign is humming, very slightly, like a struck tuning fork settling.']
    ]
  },
  lamp212: {
    label: () => 'streetlight no. 212',
    pairs: [
      ['No. 212. It hums at F. Thirty years, one note.',
        'No. 212 has moved up half a step. It hums at F sharp now. Nothing else about it changed.']
    ]
  },
  lamp: {
    label: c => `a streetlight on ${c.street}`,
    pairs: [
      ['It holds one pool of light steady, every night, whatever the night is doing.',
        'The pool of light under it is wider than the optics allow.']
    ]
  },
  pole: {
    label: () => 'the telephone wires',
    pairs: [
      ['Four wires, sagging exactly to code. The starlings used them all summer.',
        'The wires have gone quiet — no current in them. They are still warm.']
    ]
  },
  car: {
    label: c => `a car on ${c.street}`,
    pairs: [
      ['Locked, out of habit.',
        'Somebody came back out, an hour ago, just to unlock it.'],
      ['Windows down, keys on the seat. An honest car.',
        'Keys on the seat. The dome light has been on for hours and is not draining.']
    ]
  },
  wagoncar: {
    label: () => 'the wood-paneled wagon',
    pairs: [
      ['The wood-paneled wagon. Three road trips a year since 1989, same lake every June.',
        'The wagon’s radio is off. The antenna is up anyway, all the way.']
    ]
  },
  radiocar: {
    label: () => 'the car with the radio on',
    pairs: [
      ['Door open, radio on. It has moved past the weather into songs.',
        'The radio stopped taking the station a while ago. The songs are still coming, and they are still right.']
    ]
  },
  bench: {
    label: () => 'the park bench',
    pairs: [
      ['Rotary Club, 1994. Ten thousand sack lunches, give or take.',
        'The slats are warm on the shaded side too, now.']
    ]
  },
  oak: {
    label: () => 'the big oak',
    pairs: [
      ['Two hundred years, more or less. It has seen the whole town and kept quiet.',
        'Not one leaf on it is moving, in this much breeze.']
    ]
  },
  tree: {
    label: c => `a tree on ${c.street}`,
    pairs: [
      ['A young maple, staked last fall. Two seasons in.',
        'The stake ropes have gone slack. It is standing on its own tonight, or being held.'],
      ['A dogwood that bloomed twice this year. Everyone said it was confused.',
        'It is budding again. Third time. It was never confused.'],
      ['An oak of middle years. A thousand acorns down every fall; a dozen taken seriously.',
        'Acorns are dropping tonight, out of season, and landing point-up. All of them.']
    ]
  },
  birdbath: {
    label: c => `the ${c.fam}s’ birdbath`,
    pairs: [
      ['A concrete birdbath, refilled every morning whether the birds came or not.',
        'The water is still, and holds a pale circle that is not the moon.']
    ]
  },
  casserole: {
    label: () => 'a casserole on the porch',
    pairs: [
      ['A casserole, foil tucked tight, still warm. There is always one more casserole.',
        'Still warm. Warmer than it was, if anything.']
    ]
  },
  trampoline: {
    label: () => 'the trampoline',
    pairs: [
      ['The grass under it went pale years ago. The springs know every kid on this street by weight.',
        'The mat is taut and doming very slightly upward. Nobody is on it.']
    ]
  },
  mat: {
    label: () => 'a welcome mat',
    pairs: [
      ['WELCOME, with the O worn away by years of feet.',
        'It has stopped lying flat at one corner. Under it, just grass, greener than the rest.'],
      ['SHOES PLEASE. The porch shoes are lined up tonight, toes out.',
        'The shoes have not moved. The laces have. All of them point the same way.']
    ]
  },
  sandbox: {
    label: () => 'the sandbox',
    pairs: [
      ['A dump truck, a shovel, a dry moat. Big works, paused at dinnertime.',
        'The sand is smoothing itself, slowly, from the edges in. The truck will be last.']
    ]
  },
  chairs: {
    label: () => 'the folding chairs',
    pairs: [
      ['Every folding chair the church owns, facing east. ALL WELCOME, says the sign. Also: NO SERMON.',
        'The chairs are mostly full now. Nobody is talking. The metal has stopped creaking.']
    ]
  },
  grill: {
    label: () => 'the Andrews’ grill',
    pairs: [
      ['Corn, and the good hot dogs, the ones he was saving. Take one.',
        'The coals have held perfect for two hours without being touched.']
    ]
  },
  kettle: {
    label: c => `the ${c.fam}s’ kitchen window`,
    pairs: [
      ['The kettle is on in there. You can hear it climbing toward its note.',
        'The kettle has been at a full boil for ten minutes and has not screamed. It is holding it.']
    ]
  },
  chimney: {
    label: c => `the ${c.fam}s’ chimney`,
    pairs: [
      ['A fire lit in July, for the smell of it.',
        'The smoke goes up in a perfectly straight line, and does not spread at the top.']
    ]
  },
  sunflowers: {
    label: c => `the ${c.fam}s’ sunflowers`,
    pairs: [
      ['Sunflowers, six of them, planted along the fence in May. They keep the sun’s hours.',
        'They have stopped following the sun. They are following something else now.']
    ]
  },
  kite: {
    label: () => 'the kite in the oak',
    pairs: [
      ['A kite has been in the big oak since March. The string went home; the kite stayed.',
        'The kite is pulling at its branch tonight, evenly, like something is holding the other end again.']
    ]
  },
  dog: {
    label: () => 'Biscuit',
    pairs: [
      ['Biscuit has decided this is a good evening. Biscuit has never once been wrong.',
        'Biscuit is watching it the way he watches you make his dinner.']
    ]
  },
  cat: {
    label: () => 'the roof cat',
    pairs: [
      ['The roof cat. Unimpressed. The shingles are warm, and that is the whole story up there.',
        'She is purring at something you cannot see. Loudly, for her.']
    ]
  }
};

export function propEntry(r, kind, ctx = {}) {
  const p = PROP[kind];
  if (!p) return { label: kind, line: '—', lineLate: '—' };
  const pair = pick(r, p.pairs);
  return { label: p.label(ctx), line: pair[0], lineLate: pair[1] };
}

// picks pair variants without repeating until the pool for that kind runs out
export function makeLinePool(r) {
  const used = new Map();
  return (kind, ctx = {}) => {
    const p = PROP[kind];
    if (!p) return { label: kind, line: '—', lineLate: '—' };
    let bag = used.get(kind);
    if (!bag || bag.length === 0) { bag = p.pairs.map((_, i) => i); used.set(kind, bag); }
    const i = bag.splice(Math.floor(r() * bag.length), 1)[0];
    return { label: p.label(ctx), line: p.pairs[i][0], lineLate: p.pairs[i][1] };
  };
}

// ------------------------------------------------------------------ houses

export const HOUSE_LINES = [
  { fam: 'Chen', line: 'Cards on the kitchen table. The youngest is winning, and everyone is letting her.' },
  { fam: 'Kowalski', line: 'They are eating the good jam. There was never going to be a better occasion.' },
  { fam: 'Reyes', line: 'All four of them on the one couch, under the one blanket, watching nothing at all.' },
  { fam: 'Bell', line: 'Piano practice, still. Scales, up and down. The metronome does not know, and keeps perfect time.' },
  { fam: 'Abara', line: 'The bath is running. Someone intends to meet this clean.' },
  { fam: 'Frey', line: 'They took the photo albums down, but mostly they are just talking.' },
  { fam: 'Lindqvist', line: 'Someone in there is ironing the good shirt. Slowly. Getting it right.' },
  { fam: 'Okada', line: 'The kettle is on. The second kettle.' },
  { fam: 'Ellison', line: 'The porch swing holds one large man and one small dog. Neither is going in.' },
  { fam: 'Ferreira', line: 'Dinner smells: onions, butter, cinnamon for after. The recipe box is out, open to the famous one.' }
];

export function houseLabel(fam) { return `the ${fam} house`; }

// ------------------------------------------------------------------ people

export const PERSON_SPECIALS = [
  { key: 'ada', spot: 'garden', name: 'ADA OKAFOR',
    line: '‘The dahlias went in back in April,’ she says. ‘Glad I bothered. You should always bother.’' },
  { key: 'delgado', spot: 'mower', name: 'FRANK DELGADO',
    line: 'Half the lawn mowed, half to go. ‘I like leaving things even,’ he says. The mower idles.' },
  { key: 'bea', spot: 'water', name: 'BEA MARSH',
    line: 'Watering the hydrangeas, thoroughly. The hose knows the route. The water falls up a little, at the end.' },
  { key: 'coach', spot: 'grill', name: 'COACH ANDREWS',
    line: '‘Everybody’s got to eat,’ he says, turning the corn with real attention.' },
  { key: 'ito', spot: 'telescope', name: 'MR. ITO',
    line: 'The telescope stays capped. ‘Some things you should see at actual size,’ he says.' },
  { key: 'sam', spot: 'walker', name: 'SAM ODUYA',
    line: 'Thirty-one years on this route. Tonight he walks it empty-handed, saying the street names out loud. A roll call.' },
  { key: 'pastor', spot: 'chairs', name: 'PASTOR KIM',
    line: 'She set out every folding chair the church owns. ‘I don’t have a sermon,’ she says. ‘I have chairs.’' },
  { key: 'harmons', spot: 'roof', name: 'JUNE & WERNER HARMON',
    line: 'Cocoa on the roof. ‘We watched the comet from here in ’97,’ June says. ‘This one’s bigger,’ Werner says, satisfied.' },
  { key: 'theo', spot: 'park', name: 'THEO, AGE 9',
    line: 'He is letting his fireflies go one at a time, so each one arrives as itself. Eleven down. Three to go.' },
  { key: 'rosa', spot: 'dance', name: 'ROSA & HER MOTHER',
    line: 'Dancing, very slowly, by the open car door — to the radio, which is playing whatever it wants now.' },
  { key: 'palladino', spot: 'porch', name: 'MRS. PALLADINO',
    line: '‘I painted this rail in April. Two coats.’ She taps it twice, the way you would pat a horse.' }
];

export const PERSON_EXTRAS = [
  { name: 'MARCUS BELL', line: 'He carried the good leather chair out to the middle of the yard. ‘It never once faced the right way inside,’ he says.' },
  { name: 'GRACE OKADA', line: 'Barefoot on the warm driveway. ‘I keep thinking I forgot something,’ she says. ‘I really don’t think I did.’' },
  { name: 'THE VOSS TWINS', line: 'They have agreed to share the good binoculars: thirty seconds each. They are counting honestly for the first time in their lives.' },
  { name: 'OLD MR. FREY', line: 'Asleep in the lawn chair, hat over his eyes. Whatever comes, it will have to introduce itself.' },
  { name: 'NADIA ELLISON', line: 'Home from the city with a suitcase she never unpacked. ‘The train was full of people going the other way,’ she says. ‘Everyone was right.’' },
  { name: 'PRIYA MARSH', line: 'Writing thank-you notes at the porch table, fast. ‘I was behind,’ she admits. The stack is enormous.' },
  { name: 'DEACON REYES', line: 'Carrying his tomato plants out to the sidewalk, pot by pot, so they can see too. Six down. Four to go.' },
  { name: 'LILA ABARA, AGE 6', line: 'Has put on her Halloween costume, which is a star. Nobody told her to. Nobody would dare.' },
  { name: 'EDITH NOWAK', line: 'She hung the wind chimes her sister made where the air can reach them, and is letting them do the talking.' },
  { name: 'TOM BYRNE', line: 'Shirtsleeves, tie on anyway. ‘I dressed for work my whole life,’ he says. ‘This is work.’' }
];

// ------------------------------------------------------------------ vistas

const VISTAS = {
  chalk: { label: 'the chalk circle',
    line: 'Someone chalked STAND HERE on the cul-de-sac and drew a circle. You stand there. It works.' },
  fourcorners: { label: 'the four corners',
    line: 'Halcyon crosses Sycamore. Thirty years of left turns, waved hellos, one parade, and both fender benders.' },
  parkview: { label: 'Fairhill, from the park',
    line: 'Eleven streetlights, sixty-two porch lights, every kettle going. From here it looks like the town is answering back.' }
};
export function vistaEntry(key) { return VISTAS[key]; }

// ------------------------------------------------------------------ timeline text

export const INTRO = [
  { at: 1.2, text: 'FAIRHILL · POP. 1,214', cls: 'title', dur: 3.8 },
  { at: 5.4, text: 'the last evening', cls: '', dur: 3.8 },
  { at: 10.2, text: 'Everyone here grew up knowing this evening would come. Supper was at six, same as always.', cls: '', dur: 6 },
  { at: 17.4, text: 'Nothing is required of you. But it is the custom to see the small things once more, before they are gathered.', cls: '', dur: 7 },
  { at: 25.6, text: 'Hold E to see. Q to sit down. That is all there is.', cls: '', dur: 5.5 }
];

// Broadcast lines carry only what the world cannot show — indoor facts, promises,
// absences. Anything you can see or hear happens instead. Noticing lives in the
// witness lines, which are chosen, not announced.
export const ANNOUNCEMENTS = [
  { f: 0.062, text: 'Someone’s radio is still giving the weather, out of habit. Clear tonight, it says. Then: very clear.' },
  { f: 0.105, text: 'Mr. Delgado is finishing the back half of his lawn. He wants to leave it even.' },
  { f: 0.160, text: 'The streetlights will come on at 8:14, as always. The schedule has been kept for thirty years. It will be kept tonight.' },
  { f: 0.235, text: 'On the wires, the birds are leaving. One after another.' },
  { f: 0.320, text: 'Sunset. The other light is already up.' },
  { f: 0.400, text: 'Kettles on, town-wide. If it wants tea, there is plenty.' },
  { f: 0.620, text: 'The church has put out every folding chair it owns. ALL WELCOME, says the sign. Also: NO SERMON.' },
  { f: 0.760, text: 'Small things have started going up: pollen, one leaf, somebody’s grocery list.' },
  { f: 0.865, text: 'Every light in Fairhill is on. Nobody decided that. Everybody did.' },
  { f: 0.920, text: 'The dogs have stopped barking, all at once, the way they started.' },
  { f: 0.965, text: 'It is here. It was always going to be here. Look up. Look anywhere.' }
];

export function dogFollowsCaption() { return 'Biscuit will come with you now.'; }

// ------------------------------------------------------------------ the Regard

export function youLabel(place) { return `YOU, ${place.toUpperCase()}`; }
export const YOU_LINE_STILL = 'Out here at the very end, holding still, face up.';
export const YOU_LINE_MOVING = 'Out here at the very end, still moving. That is allowed.';
export const SEEN_WORD = 'Seen.';

export function regardStat(moved) {
  return moved
    ? 'At the end, you made it follow you a little. It didn’t mind.'
    : 'At the end, you held still for it.';
}

// ------------------------------------------------------------------ ending

export function endStats(s) {
  const sitM = Math.floor(s.sitTime / 60), sitS = Math.round(s.sitTime % 60);
  const m = Math.max(1, Math.round(s.dist));
  let out = s.dist >= 950
    ? `You walked ${(s.dist / 1000).toFixed(1)} km. `
    : `You walked ${m} meter${m === 1 ? '' : 's'}. `;
  if (s.sitTime > 20) out += sitM > 0 ? `You sat still for ${sitM} minute${sitM > 1 ? 's' : ''}. ` : `You sat still for ${sitS} seconds. `;
  if (s.dogCame) out += 'Biscuit came with you. ';
  return out.trim();
}

export function endFinal(n) {
  if (n === 0) return 'You named nothing, all evening. You watched.<br><b>It saw you all the same.</b>';
  return `You saw ${n} thing${n === 1 ? '' : 's'}.<br><b>And were seen.</b>`;
}

export function litanyFile(items, s, seed) {
  const d = new Date();
  const lines = [];
  lines.push('IMMINENCE — seen, this evening, in Fairhill');
  lines.push(d.toDateString());
  lines.push('');
  for (const it of items) lines.push('  · ' + it.label);
  lines.push('  · you');
  lines.push('');
  lines.push(endStats(s));
  if (items.length === 0) lines.push('You named nothing, all evening. You watched. It saw you all the same.');
  else lines.push(`You saw ${items.length} thing${items.length === 1 ? '' : 's'}. And were seen.`);
  lines.push('');
  lines.push(`the town will still be there: https://the-imminence.netlify.app/?seed=${seed}`);
  return lines.join('\n');
}
