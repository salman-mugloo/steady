export const typingUnits = [
  { id: 'home', title: 'Home Row', subtitle: 'Anchor fingers on A S D F and J K L ;' },
  { id: 'top', title: 'Top Row', subtitle: 'Reach up cleanly from home row to Q–P' },
  { id: 'bottom', title: 'Bottom Row', subtitle: 'Curl down from home row to Z–/' },
  { id: 'shift', title: 'Shift & Punctuation', subtitle: 'Capitals, apostrophes, quotes, and marks' },
  { id: 'numbers', title: 'Numbers & Symbols', subtitle: 'Top number row 1–0 and common symbols' },
  { id: 'fluency', title: 'Speed & Fluency', subtitle: 'High-frequency words and full prose' }
];

export const typingLevels = [
  {
    id: 'L01', number: 1, unit: 'home', unitTitle: 'Home Row', title: 'F & J Keys',
    keys: ['f', 'j'], targetWpm: 12, minAccuracy: 92,
    hint: 'Feel the tactile bumps on F and J with your left and right index fingers.',
    passages: [
      'fff jjj fff jjj ff jj fj jf fj jf',
      'f j fj jf ffj jjf fjf jfj fff jjj',
      'fj jf ff jj fjf jfj ffjj jjff fj jf'
    ]
  },
  {
    id: 'L02', number: 2, unit: 'home', unitTitle: 'Home Row', title: 'D & K Keys',
    keys: ['d', 'k'], targetWpm: 14, minAccuracy: 92,
    hint: 'Use your left middle finger for D and right middle finger for K.',
    passages: [
      'ddd kkk ddd kkk dd kk dk kd dk kd',
      'fd jk df kj fjdk kdfj ddd kkk fff jjj',
      'dk kd fj jf fdjk kjdf dkf jkd fjdk'
    ]
  },
  {
    id: 'L03', number: 3, unit: 'home', unitTitle: 'Home Row', title: 'S & L Keys',
    keys: ['s', 'l'], targetWpm: 15, minAccuracy: 92,
    hint: 'Use your left ring finger for S and right ring finger for L.',
    passages: [
      'sss lll sss lll ss ll sl ls sl ls',
      'sd kl ls df jk slf lks dsl fjk sld',
      'sdf jkl sld kfj lsd fjk slf dks lfj'
    ]
  },
  {
    id: 'L04', number: 4, unit: 'home', unitTitle: 'Home Row', title: 'A & ; Keys',
    keys: ['a', ';'], targetWpm: 16, minAccuracy: 92,
    hint: 'Use your left pinky for A and right pinky for ; while keeping index fingers on F and J.',
    passages: [
      'aaa ;;; aaa ;;; aa ;; a; ;a a; ;a',
      'as df jk l; asdf jkl; a; sl dk fj',
      'sad lad ask dad; all fall; a flask; a salad;'
    ]
  },
  {
    id: 'L05', number: 5, unit: 'home', unitTitle: 'Home Row', title: 'G & H Keys',
    keys: ['g', 'h'], targetWpm: 18, minAccuracy: 92,
    hint: 'Reach inward with your left index finger for G and right index finger for H, then return to F and J.',
    passages: [
      'fgf jhj fgf jhj gh hg fg jh fgh jhg',
      'glad half hall dash gash lash flag shag',
      'a glad lad; half a glass; dash and flash;'
    ]
  },
  {
    id: 'L06', number: 6, unit: 'home', unitTitle: 'Home Row', title: 'Home Row Mastery',
    keys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'], targetWpm: 20, minAccuracy: 94,
    hint: 'Keep all eight fingers resting lightly on the home row between strokes.',
    passages: [
      'asdfg hjkl; asdf jkl; fjdk sla; ghfj dksla;',
      'ask a glad lad; a half glass falls; dad has a flask;',
      'ash; dash; flash; salad; shall; glass; half; flags;'
    ]
  },
  {
    id: 'L07', number: 7, unit: 'top', unitTitle: 'Top Row', title: 'E & I Keys',
    keys: ['e', 'i'], targetWpm: 18, minAccuracy: 92,
    hint: 'Reach up with your left middle finger for E and right middle finger for I.',
    passages: [
      'ded kik ded kik ed ik de ki eie iei',
      'see lie die side life like file idea',
      'he likes a safe idea; she slides a file aside;'
    ]
  },
  {
    id: 'L08', number: 8, unit: 'top', unitTitle: 'Top Row', title: 'R & U Keys',
    keys: ['r', 'u'], targetWpm: 20, minAccuracy: 92,
    hint: 'Reach up with your left index finger for R and right index finger for U.',
    passages: [
      'frf juj frf juj ru ur rf uj fur jar',
      'read user rule sure true full fire rush',
      'four dark figures rushed near the quiet lake;'
    ]
  },
  {
    id: 'L09', number: 9, unit: 'top', unitTitle: 'Top Row', title: 'T & Y Keys',
    keys: ['t', 'y'], targetWpm: 21, minAccuracy: 92,
    hint: 'Stretch your left index finger up-right for T and right index finger up-left for Y.',
    passages: [
      'ftf jyj ftf jyj ty yt tf yj try yet',
      'stay they that day study early style truth',
      'they tried daily study; stay steady yet light;'
    ]
  },
  {
    id: 'L10', number: 10, unit: 'top', unitTitle: 'Top Row', title: 'W & O Keys',
    keys: ['w', 'o'], targetWpm: 22, minAccuracy: 92,
    hint: 'Reach up with your left ring finger for W and right ring finger for O.',
    passages: [
      'sws lol sws lol wo ow sw lo low two',
      'work word flow slow grow follow window',
      'two slow owls looked out toward the quiet woods;'
    ]
  },
  {
    id: 'L11', number: 11, unit: 'top', unitTitle: 'Top Row', title: 'Q & P Keys',
    keys: ['q', 'p'], targetWpm: 22, minAccuracy: 92,
    hint: 'Reach up with your left pinky for Q and right pinky for P without lifting your wrists.',
    passages: [
      'aqa ;p; aqa ;p; qp pq qa p; quipquip',
      'quiet equip paper keep plan step people',
      'quiet people keep a sharp plan; prepare a quick reply;'
    ]
  },
  {
    id: 'L12', number: 12, unit: 'top', unitTitle: 'Top Row', title: 'Top & Home Row Review',
    keys: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], targetWpm: 24, minAccuracy: 94,
    hint: 'Combine all top-row and home-row keys smoothly at a steady rhythm.',
    passages: [
      'qwerty uiop asdfgh jkl; write your daily notes',
      'steady effort helps you build quiet focus every day',
      'people who prepare early rarely feel rushed at test time;'
    ]
  },
  {
    id: 'L13', number: 13, unit: 'bottom', unitTitle: 'Bottom Row', title: 'C & , Keys',
    keys: ['c', ','], targetWpm: 20, minAccuracy: 92,
    hint: 'Curl your left middle finger down to C and right middle finger down to comma (,).',
    passages: [
      'dcd k,k dcd k,k c, ,c cd ,k care, call,',
      'clear, calm, focus, check, practice, score,',
      'collect clear facts, check each detail, stay calm,'
    ]
  },
  {
    id: 'L14', number: 14, unit: 'bottom', unitTitle: 'Bottom Row', title: 'V & M Keys',
    keys: ['v', 'm'], targetWpm: 22, minAccuracy: 92,
    hint: 'Curl your left index finger down to V and right index finger down to M.',
    passages: [
      'fvf jmj fvf jmj vm mv fv jm move, view,',
      'time, make, move, value, improve, commit, frame,',
      'small moves make time feel calmer, more vivid, more real,'
    ]
  },
  {
    id: 'L15', number: 15, unit: 'bottom', unitTitle: 'Bottom Row', title: 'B & N Keys',
    keys: ['b', 'n'], targetWpm: 23, minAccuracy: 92,
    hint: 'Reach down-right with your left index for B and down-left with your right index for N.',
    passages: [
      'fbf jnj fbf jnj bn nb fb jn been, noon,',
      'learn, begin, balance, number, note, build, brain,',
      'begin a balanced habit now, then build on each new note,'
    ]
  },
  {
    id: 'L16', number: 16, unit: 'bottom', unitTitle: 'Bottom Row', title: 'X & . Keys',
    keys: ['x', '.'], targetWpm: 23, minAccuracy: 92,
    hint: 'Curl your left ring finger down to X and right ring finger down to period (.).',
    passages: [
      'sxs l.l sxs l.l x. .x sx l. next. text.',
      'fix. mix. exact. extra. explain. context. example.',
      'explain the next example. check the exact text.'
    ]
  },
  {
    id: 'L17', number: 17, unit: 'bottom', unitTitle: 'Bottom Row', title: 'Z & / Keys',
    keys: ['z', '/'], targetWpm: 23, minAccuracy: 92,
    hint: 'Curl your left pinky down to Z and right pinky down to slash (/).',
    passages: [
      'aza ;/; aza ;/; z/ /z az ;/ zero/ zone/',
      'zero, size, maze, puzzle, quiz, a/b, read/write.',
      'solve each puzzle at zero rush. check read/write size.'
    ]
  },
  {
    id: 'L18', number: 18, unit: 'bottom', unitTitle: 'Bottom Row', title: 'All Letters Review',
    keys: ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'], targetWpm: 26, minAccuracy: 94,
    hint: 'All 26 letters are now unlocked. Focus on even spacing and zero looking down.',
    passages: [
      'the quick brown fox jumps over the lazy dog.',
      'pack my box with five dozen liquor jugs, then rest.',
      'vivid focus, calm breathing, and exact rhythm build real speed.'
    ]
  },
  {
    id: 'L19', number: 19, unit: 'shift', unitTitle: 'Shift & Punctuation', title: 'Left & Right Shift',
    keys: ['Shift'], targetWpm: 25, minAccuracy: 93,
    hint: 'Use the opposite hand’s Shift key: Right Shift for left-hand capitals, Left Shift for right-hand capitals.',
    passages: [
      'Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm',
      'Nn Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz',
      'Monday in Berlin, Tuesday in Munich, Friday in Zurich.'
    ]
  },
  {
    id: 'L20', number: 20, unit: 'shift', unitTitle: 'Shift & Punctuation', title: 'Punctuation & Marks',
    keys: ["'", '"', '?', '!', '-', ':'], targetWpm: 25, minAccuracy: 93,
    hint: 'Keep your wrists steady when reaching for apostrophes, quotes, hyphens, and question marks.',
    passages: [
      "It's clear: don't rush! Can't you slow down? Yes, I can.",
      'Note: "Accuracy first," she said, "and speed will follow."',
      'Well-structured habits—small, daily, consistent—compound over time!'
    ]
  },
  {
    id: 'L21', number: 21, unit: 'numbers', unitTitle: 'Numbers & Symbols', title: 'Number Row (1–0)',
    keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'], targetWpm: 24, minAccuracy: 93,
    hint: 'Reach smoothly from the home row up to the number row and return immediately.',
    passages: [
      '4567 3829 1054 6789 2026 1947 0830 1745',
      'Room 402 at 09:30 on 15/08/2026; check 12, 34, 56, 78, 90.',
      'Study 45 minutes, rest 10 minutes, repeat 3 times before 21:00.'
    ]
  },
  {
    id: 'L22', number: 22, unit: 'numbers', unitTitle: 'Numbers & Symbols', title: 'Common Symbols',
    keys: ['@', '#', '$', '%', '&', '*', '(', ')', '_', '+', '='], targetWpm: 22, minAccuracy: 92,
    hint: 'Pair Shift with the number row cleanly for symbols used in code, email, and math.',
    passages: [
      'a@b #1 $50 100% x&y (a+b) = c_1 * 2',
      'user@steady.app #focus (95% + 5%) = 100%; total_score = 42',
      'if (rate >= 95% && wpm > 30) { status = "ready_#1"; }'
    ]
  },
  {
    id: 'L23', number: 23, unit: 'fluency', unitTitle: 'Speed & Fluency', title: 'High-Frequency Words',
    keys: ['Space'], targetWpm: 30, minAccuracy: 95,
    hint: 'Read one word ahead while your fingers finish the current word.',
    passages: [
      'the and for that with have this will your from they know want been',
      'each small step taken with care makes the next challenge much easier',
      'learn focus clear steady practise reflect improve evidence compare model'
    ]
  },
  {
    id: 'L24', number: 24, unit: 'fluency', unitTitle: 'Speed & Fluency', title: 'Fluency & Real Prose',
    keys: ['All'], targetWpm: 35, minAccuracy: 95,
    hint: 'Maintain relaxed shoulders, steady breathing, and 95%+ accuracy across full sentences.',
    passages: [
      'A small commitment completed today builds quiet confidence for tomorrow.',
      'The graph shows a gradual increase from 2015 to 2020, followed by a brief decline.',
      'A useful model must be evaluated on examples it has not seen during training.'
    ]
  }
];

export const keyboardRows = [
  [
    { code: '`', label: '`', shift: '~', finger: 'Left Pinky' },
    { code: '1', label: '1', shift: '!', finger: 'Left Pinky' },
    { code: '2', label: '2', shift: '@', finger: 'Left Ring' },
    { code: '3', label: '3', shift: '#', finger: 'Left Middle' },
    { code: '4', label: '4', shift: '$', finger: 'Left Index' },
    { code: '5', label: '5', shift: '%', finger: 'Left Index' },
    { code: '6', label: '6', shift: '^', finger: 'Right Index' },
    { code: '7', label: '7', shift: '&', finger: 'Right Index' },
    { code: '8', label: '8', shift: '*', finger: 'Right Middle' },
    { code: '9', label: '9', shift: '(', finger: 'Right Ring' },
    { code: '0', label: '0', shift: ')', finger: 'Right Pinky' },
    { code: '-', label: '-', shift: '_', finger: 'Right Pinky' },
    { code: '=', label: '=', shift: '+', finger: 'Right Pinky' },
    { code: 'Backspace', label: '⌫', wide: 'w-2', finger: 'Right Pinky' }
  ],
  [
    { code: 'Tab', label: 'Tab', wide: 'w-15', finger: 'Left Pinky' },
    { code: 'q', label: 'Q', finger: 'Left Pinky' },
    { code: 'w', label: 'W', finger: 'Left Ring' },
    { code: 'e', label: 'E', finger: 'Left Middle' },
    { code: 'r', label: 'R', finger: 'Left Index' },
    { code: 't', label: 'T', finger: 'Left Index' },
    { code: 'y', label: 'Y', finger: 'Right Index' },
    { code: 'u', label: 'U', finger: 'Right Index' },
    { code: 'i', label: 'I', finger: 'Right Middle' },
    { code: 'o', label: 'O', finger: 'Right Ring' },
    { code: 'p', label: 'P', finger: 'Right Pinky' },
    { code: '[', label: '[', shift: '{', finger: 'Right Pinky' },
    { code: ']', label: ']', shift: '}', finger: 'Right Pinky' },
    { code: '\\', label: '\\', shift: '|', wide: 'w-15', finger: 'Right Pinky' }
  ],
  [
    { code: 'Caps', label: 'Caps', wide: 'w-17', finger: 'Left Pinky' },
    { code: 'a', label: 'A', finger: 'Left Pinky' },
    { code: 's', label: 'S', finger: 'Left Ring' },
    { code: 'd', label: 'D', finger: 'Left Middle' },
    { code: 'f', label: 'F', bump: true, finger: 'Left Index' },
    { code: 'g', label: 'G', finger: 'Left Index' },
    { code: 'h', label: 'H', finger: 'Right Index' },
    { code: 'j', label: 'J', bump: true, finger: 'Right Index' },
    { code: 'k', label: 'K', finger: 'Right Middle' },
    { code: 'l', label: 'L', finger: 'Right Ring' },
    { code: ';', label: ';', shift: ':', finger: 'Right Pinky' },
    { code: "'", label: "'", shift: '"', finger: 'Right Pinky' },
    { code: 'Enter', label: 'Enter', wide: 'w-22', finger: 'Right Pinky' }
  ],
  [
    { code: 'ShiftL', label: 'Shift', wide: 'w-24', finger: 'Left Pinky' },
    { code: 'z', label: 'Z', finger: 'Left Pinky' },
    { code: 'x', label: 'X', finger: 'Left Ring' },
    { code: 'c', label: 'C', finger: 'Left Middle' },
    { code: 'v', label: 'V', finger: 'Left Index' },
    { code: 'b', label: 'B', finger: 'Left Index' },
    { code: 'n', label: 'N', finger: 'Right Index' },
    { code: 'm', label: 'M', finger: 'Right Index' },
    { code: ',', label: ',', shift: '<', finger: 'Right Middle' },
    { code: '.', label: '.', shift: '>', finger: 'Right Ring' },
    { code: '/', label: '/', shift: '?', finger: 'Right Pinky' },
    { code: 'ShiftR', label: 'Shift', wide: 'w-24', finger: 'Right Pinky' }
  ],
  [
    { code: ' ', label: 'Space', wide: 'w-space', finger: 'Thumb' }
  ]
];

export function describeTargetKey(ch) {
  if (!ch) return null;
  if (ch === ' ') return { code: ' ', shiftCode: null, finger: 'Thumb · Spacebar' };
  if (ch === '\n') return { code: 'Enter', shiftCode: null, finger: 'Right Pinky · Enter' };
  const lower = ch.toLowerCase();
  for (const row of keyboardRows) {
    for (const k of row) {
      if (k.code === lower) {
        const needsShift = ch !== lower && /[A-Z]/.test(ch);
        const shiftCode = needsShift ? (k.finger.startsWith('Left') ? 'ShiftR' : 'ShiftL') : null;
        return {
          code: k.code,
          shiftCode,
          finger: `${shiftCode ? (shiftCode === 'ShiftR' ? 'Right Shift + ' : 'Left Shift + ') : ''}${k.finger} · ${ch}`
        };
      }
      if (k.shift === ch) {
        const shiftCode = k.finger.startsWith('Left') ? 'ShiftR' : 'ShiftL';
        return {
          code: k.code,
          shiftCode,
          finger: `${shiftCode === 'ShiftR' ? 'Right Shift + ' : 'Left Shift + '}${k.finger} · ${ch}`
        };
      }
    }
  }
  return { code: lower, shiftCode: null, finger: `Type ${ch}` };
}

export function typingLevelLabel(level) {
  return `Level ${level.number}: ${level.title}`;
}

export function typingLevelStats(entries, level) {
  const label = typingLevelLabel(level);
  const matched = (entries || []).filter(e => e.levelId === level.id || e.level === label);
  if (!matched.length) return { attempts: 0, bestWpm: 0, bestAccuracy: 0, stars: 0, completed: false };
  const bestWpm = Math.max(...matched.map(e => e.wpm || 0));
  const bestAccuracy = Math.max(...matched.map(e => e.accuracy || 0));
  const passed = matched.some(e => (e.accuracy || 0) >= level.minAccuracy);
  let stars = 0;
  if (passed) {
    stars = 1;
    if (bestWpm >= level.targetWpm && bestAccuracy >= level.minAccuracy) stars = 2;
    if (bestWpm >= level.targetWpm + 5 && bestAccuracy >= Math.min(98, level.minAccuracy + 3)) stars = 3;
  }
  return { attempts: matched.length, bestWpm, bestAccuracy, stars, completed: passed };
}

export function nextRecommendedLevel(entries) {
  return typingLevels.find(l => !typingLevelStats(entries, l).completed) || typingLevels[typingLevels.length - 1];
}
