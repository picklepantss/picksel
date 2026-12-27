'use strict';
/* Picksel — Our street: a small game about friends, a shop and a ball on a roof, and a ride through the night.
   It is written down as two lists (js/plan.js). Every line is a thing from the shelf that a thumb could have put there, and every rule one can make by touch. */

const hoodGame = () => inProject('هنا الحي غير', 'side', p => {
  const FOOT = 300, FLOOR = 336, at = (piece, x, more) => ({ piece, x, ...more }), row = (list, fn) => list.flatMap(fn); // houses stand at 300, people walk at 336

  /* ---------- who lives here ---------- */
  const LOOKS = {
    khaled: { number: 10 }, sami: { topColor: 'eebd2e', trim: '2a2630', number: 9, stripes: 'vertical', legs: 'pants', legColor: '3a3b4d', shoeColor: '2a2630', skin: People.SKINS[3] },
    fahd: { topColor: 'f1ece6', trim: 'b8393a', number: 7, hair: 'short', legColor: '2a2630', shoeColor: 'b8393a', skin: People.SKINS[1] }, abdullah: { top: 'thobe', topColor: 'f3eee8', shoes: 'sandals', shoeColor: '7a4a30', hair: 'short', socks: 0 },
    turki: { topColor: '3f8a52', trim: '2c6b3e', hair: 'short', legColor: '6b6f7d', shoeColor: 'e8e2da', skin: People.SKINS[3] }, saeed: { top: 'thobe', topColor: 'cdb79a', shoes: 'sandals', shoeColor: '5b3a28', hair: 'ghutra', extra: 'beard', hairColor: '9b9aa4', tall: 1.26, socks: 0, skin: People.SKINS[1] },
    majed: { topColor: 'b8393a', trim: '', hair: 'short', legs: 'pants', legColor: '4a5a78', shoeColor: '2a2630', tall: 1.22, extra: 'stache' },
  };
  p.game.vars.push({ id: 'ready', name: 'الشباب الجاهزين', start: 0, show: 0 }); const person = (name, look, moves, role, more) => ({ piece: 'person', name, look, moves, role, ...more });
  const bag = [['ريال', 'riyal'], ['شيبس', 'chips'], ['عصير', 'can'], ['خبز', 'bread'], ['كورة', 'ball'], ['آيسكريم', 'icecream']].map(([name, piece], i) => ({ piece, name, ...(i ? { role: { k: 'pickup', shine: 'self', show: 'some' } } : {}) }));
  // A friend waits, says what is missing, and is another picture once it is there.
  const friend = (name, says, look, waits, enjoys, wants, thing, thanks, glad, where, also = []) => [person(name + ', happy', look, [enjoys], { k: 'talk', name: says, text: glad }), person(name, look, [waits], { k: 'talk', name: says, text: wants }, { ...where, rules: [{ on: { e: 'use' }, if: [{ c: 'var', v: '#@' + thing, n: 1 }], do: [{ a: 'say', t: thanks }, { a: 'add', v: '#@' + thing, n: -1 }, { a: 'snd', i: '!Power' }, ...also, { a: 'look', who: 'me', s: `@${name}, happy` }, { a: 'add', v: 'ready', n: 1 }] }] })];
  const buy = (t, thing) => ({ t, v: '#@ريال', n: 1, do: [{ a: 'add', v: '#@' + thing, n: 1 }, { a: 'snd', i: '!Coin' }] });

  /* ---------- what stands in both rooms ---------- */
  const flat = { w: 262, h: 172, look: { seed: 21, color: 'cream', windows: 3, floors: 2, grille: 'dark', roof: 'tank' } }, wall = x => at('wall', x), gate = (x, color = 'green', no = '23') => at('gate', x, { name: color === 'green' ? 'Green gate' : 'Brown gate', look: { color, no } }), garage = x => at('garage', x, { look: { text: 'الأخضر' } });
  const written = x => [at('wall', x, { w: 256, h: 78, name: 'Low wall', look: { seed: 12, color: 'cream' } }), at('words', x + 22, { y: FOOT - 14, w: 212, h: 50, look: { smile: 1 } })];
  const signs = (x, more) => [at('wall', x, { w: 176, name: 'Pink wall', look: { seed: 31, color: 'pink' }, ...more }), at('sign', x + 14, { y: FOOT - 39 }), at('meter', x + 72, { y: FOOT - 6 }), at('meter', x + 94, { y: FOOT - 6, look: { seed: 3 } }), at('poster', x + 126, { y: FOOT - 37 }), at('poster', x + 151, { y: FOOT - 36, look: { color: 'white', seed: 3 } })];

  /* ---------- the ride through the night ---------- */
  const N = 4096, ROAD = FLOOR + 16, crew = [LOOKS.sami, LOOKS.fahd, LOOKS.turki, LOOKS.abdullah, LOOKS.khaled];
  const night = Plan.street({ name: 'الليل', long: N, time: 'night', floor: ROAD, curb: 'dark' }, [
    ...bag, at('moon', 212, { y: 74 }), ...row([30, 1480, 2840], x => at('house', x, { name: 'House with lights', look: { floors: 2, windows: 2, lit: .8 } })), ...row([760, 2140], x => at('house', x, { ...flat, name: 'Flat roof with lights', look: { ...flat.look, lit: .8 } })), ...row([...Array(17).keys()], i => wall(i * 200 - 40)),
    gate(300), ...written(440), ...signs(700), gate(1050, 'brown', '25'), garage(1210), ...signs(1760), gate(1990), ...written(2120), at('shop', 2470), garage(2700), gate(3100, 'brown', '25'),
    ...row([905, 1610, 2900, 3240], x => at('tree', x, { y: FOOT + 6 })), ...row([1145, 2395], x => at('palm', x)), ...row([420, 860, 1300, 1740, 2200, 2660, 3080, 3440], x => at('lamp', x, { y: FOOT + 8 })),
    at('pitch', N - 660, { h: 300, look: { ground: 84 } }), at('floodlight', N - 583), at('floodlight', N - 83), at('goal', N - 190), at('cat', 1540, { y: FOOT + 8, name: 'Cat' }), at('pigeon', 2530, { y: FOOT + 6 }),
    at('pickup', 60, { y: ROAD, name: 'Pickup with everybody', front: 1, look: { cab: 1, lights: 1, drive: 1, boys: crew } }), // it drives by itself, and a small jump takes everybody over a cone
    ...row([640, 1420, 2060, 2940], x => [at('bump', x - 27, { y: ROAD + 1 }), ...[0, 14, 14, 0].map((up, i) => at('icecream', x + 60 + i * 34, { y: ROAD - 78 - up, name: 'آيسكريم' }))]), ...row([1060, 1780, 2360, 2620, 3240], x => [at('cone', x - 9, { y: ROAD + 1 }), at('icecream', x + 6, { y: ROAD - 60, name: 'آيسكريم' })]),
  ]);
  night.game.rules = [{ on: { e: 'start' }, once: 1, do: [{ a: 'say', t: 'الليل في شارع 18.\nالمطبات تطيّركم، والأقماع لا تلمسها!' }] }];

  /* ---------- the afternoon ---------- */
  const day = Plan.street({ name: 'العصر', long: 1792 }, [
    at('house', 22), at('house', 742, { ...flat, name: 'House with a flat roof', stand: 1 }), wall(0), wall(136), { ...wall(872), stand: 1 }, ...[1080, 1210, 1500, 1690].map(wall), ...written(440), ...signs(696, { stand: 1 }), gate(336), gate(1008, 'brown', '25'), at('shop', 1130), garage(1310), at('crate', 1286, { y: FOOT + 1 }),
    at('palm', 615), at('palm', 1655, { flip: 1 }), at('tree', 160, { y: FOOT + 6 }), at('tree', 1510, { y: FOOT + 6, flip: 1 }), at('shade', 150, { y: 316 }), at('shade', 1510, { y: 320 }), at('bush', 17, { y: FOOT + 4 }), at('bush', 890, { y: FOOT + 3 }), ...row([118, 648, 1196, 1626], x => at('weeds', x)), ...row([170, 1500], x => at('litter', x, { y: 362, w: 220, h: 60, flip: x > 999 })), ...row([215, 1560], x => at('falling', x, { y: 320 })),
    ...row([44, 504, 964], x => at('pole', x)), ...row([72, 532], x => at('wires', x, { y: 90, h: 26 })), at('lamp', 1289, { y: FOOT + 8 }), at('bin', 822, { y: FOOT + 24, stand: 1 }), at('pickup', 1360, { y: FLOOR - 4 }), // from the bin onto the wall, from the wall onto the roof
    ...row([446, 1240, 1262], x => at('pigeon', x, { y: FOOT + 6, flip: x === 1262 })), at('pigeon', 940, { y: 128 }), at('cat', 1050, { y: FOOT + 26, name: 'Cat' }),
    ...friend('Sami', 'سامي', LOOKS.sami, 'Sit', ['Eat', { hold: 'chips' }], 'خالد! أنا جوعان…\nلو عندي كيس شيبس ألعب للفجر.', 'شيبس', 'شيبس! يا سلام عليك.', 'الحين أنا جاهز للملعب!', { x: 480, y: FOOT + 21, id: 'sami' }),
    ...friend('Abdullah', 'عبدالله', LOOKS.abdullah, 'Sit', ['Eat', { hold: 'can' }], 'الجو حر اليوم.\nأبي عصير بارد من البقالة.', 'عصير', 'الله! بارد زي الثلج.', 'خلصت العصير. متى نروح؟', { x: 560, y: FOOT + 21 }),
    ...friend('Fahd', 'فهد', LOOKS.fahd, 'Idle', 'Laugh', 'شت الكورة بقوة وطاحت فوق سطح الجيران.\n\nاطلع من الحاوية للجدار، ومن الجدار للسطح.', 'كورة', 'رجعت الكورة! أنت بطل.', 'الليلة أسجل ثلاثة أهداف!', { x: 660, y: FOOT + 24 }),
    ...friend('Turki', 'تركي', LOOKS.turki, 'Reach', 'Laugh', 'البسة جوعانة وما أقدر أتركها.\nعندك خبز؟', 'خبز', 'شكراً! شوف كيف تاكل.', 'شبعت ونامت الشمس. يلا!', { x: 1090, y: FOOT + 24, flip: 1 }, [{ a: 'anim', who: '@Cat', t: 'Eat', loop: 1 }]),
    person('Saeed', LOOKS.saeed, ['Idle', 'Talk'], { k: 'talk', name: 'العم سعيد' }, { x: 1196, y: FOOT + 8, rules: [{ on: { e: 'use' }, do: [{ a: 'ask', t: 'أهلاً يا خالد! وش تبي اليوم؟', o: [buy('شيبس', 'شيبس'), buy('عصير بارد', 'عصير'), buy('خبز', 'خبز'), { t: 'ولا شيء، شكراً', do: [] }] }] }] }),
    person('Majed', LOOKS.majed, ['Idle', 'Talk'], { k: 'talk', name: 'ماجد' }, { x: 1590, y: FLOOR - 2, flip: 1, rules: [{ on: { e: 'use' }, if: [{ c: 'var', v: 'ready', n: 4 }], do: [{ a: 'say', t: 'الكل موجود؟ اركبوا!\nالملعب ينتظرنا.' }, { a: 'go', r: '@الليل' }], el: [{ a: 'say', t: 'إذا تجهّز الشباب كلهم، أوديكم الملعب بالوانيت.' }] }] }),
    person('Khaled', LOOKS.khaled, ['Idle', 'Walk', 'Run', 'Jump', 'Fall', 'Hurt', 'Wave'], { k: 'player', speed: 3.3, jump: 2 }, { x: 392 }), ...[[250, 332], [700, 332], [930, 200], [760, 120], [1500, 332]].map(([x, y]) => at('riyal', x, { y, name: 'ريال' })), at('ball', 860, { y: 128, name: 'كورة', role: bag[4].role }),
  ]);
  day.game.rules = [{ on: { e: 'start' }, once: 1, do: [{ a: 'say', t: 'العصر في الحي.\nالكل يبي يلعب كورة، بس كل واحد ناقصه شيء.' }] }, { on: { e: 'count', v: 'ready', n: 4 }, once: 1, do: [{ a: 'wait', n: 1 }, { a: 'say', t: 'الشباب كلهم جاهزين!\nماجد ينتظركم عند الوانيت.' }] }];

  p.assets = [day, night, ...p.assets.filter(a => a !== day && a !== night)]; Object.assign(p.game, { start: day.id, sub: 'العصر مع الشباب، والليل في الوانيت', won: 'وصلنا الملعب!', song: tuneOf('العصر', 'Happy', 11) }); night.game.song = tuneOf('الليل', 'Adventure', 5);
});
