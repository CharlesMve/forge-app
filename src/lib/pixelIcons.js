// ============================================================================
// PIXEL ICONS: the day emojis, redrawn in the Club's pixels. A day still stores
// its emoji; this is only how it's shown.
// ============================================================================
const INK = {
  k: '#17161A', w: '#F4EFE4', s: '#F1BF5B', d: '#C98C36', r: '#D8503F', m: '#9C3327', y: '#F2BE42', o: '#E08330', g: '#63AB6C', h: '#3D754A',
  b: '#5F9FD4', n: '#345F8C', p: '#E893AC', q: '#8D6CBA', l: '#CDD0D5', e: '#8E939C', a: '#555A63', t: '#8A5B3B', u: '#5F3D27',
};
const ART = {
  '💪': ['................', '..kkkkk.........', '.kssssdk........', '.kssssdk........', '.kksssdk........', '..ksssk..kkkk...', '..kssdk.kssssk..', '..kssdkkssssssk.', '..kssdkssssssssk', '..ksssssssssssdk', '..ksssssssssssdk', '..kdssssssssssdk', '...kddssssssdddk', '....kkddddddkkk.', '......kkkkkk....', '................'],
  '💥': ['.......k........', '..k...kyk...k...', '.kyk..kyk..kyk..', '..kyykyoykyyk...', '...kyoyooyoyk...', '....kyowwoyk.kk.', '.kkkyowwwwoykyyk', 'kyyyoowwwwwooyk.', '.kkyoowwwwwwoyk.', '...kyowwwwoykkk.', '..kyyoowwooyyk..', '.kyokyooyoykyyk.', '.kyk.kykyyk.kkk.', '..k..kyk.kk.....', '......k.........', '................'],
  '🧲': ['................', '..kkkkk..kkkkk..', '..kwllk..kwllk..', '..kwllk..kwllk..', '..kwllk..kwllk..', '..krrmk..krrmk..', '..krrmk..krrmk..', '..krrmk..krrmk..', '..krrmk..krrmk..', '..krrrkkkkrrmk..', '..krrrrrrrrrmk..', '...krrrrrrrmk...', '....kmrrrrmk....', '.....kkmmkk.....', '.......kk.......', '................'],
  '🦵': ['................', '....kkkkkkk.....', '....ksssssdk....', '....ksssssdk....', '....kssssssdk...', '.....kssssssk...', '.....kssssssdk..', '......ksssssdk..', '.....ksssssdk...', '.....kssssdk....', '.....kssssdk....', '.....ksssdk.....', '.....ksssdk.....', '..kkkkssssk.....', '.kssssssddk.....', '.kkkkkkkkkk.....'],
  '⚡': ['................', '........kkkkk...', '.......kyyyk....', '......kyyyk.....', '.....kyyyk......', '....kyyyk.......', '...kyyyykkkk....', '..kyyyyyyyyk....', '..kkkkyyyyk.....', '.....kyyyk......', '....kyyok.......', '....kyok........', '...kyok.........', '...kok..........', '...kk...........', '................'],
  '🔥': ['.......k........', '......krk.......', '......krrk......', '.....krrrk......', '....krrrrrk.k...', '...krrrorrkkrk..', '..krrrooorrrrk..', '..krrooooorrrrk.', '.krrrooyooorrrk.', '.krrooyyyooorrk.', '.krrooyyyyoorrk.', '.krroyywwyyorrk.', '..krooywwyoork..', '...kkooyyookk...', '.....kkkkkk.....', '................'],
  '🏋️': ['................', '................', '..kkk......kkk..', '..kek......kek..', '.kkekk....kkekk.', '.kelek....kelek.', 'kkelekkkkkkelekk', 'kakelellllllelkak'.slice(0, 16), 'kakeleeeeeeeelak'.slice(0, 16), 'kkelekkkkkkelekk', '.kelek....kelek.', '.kkekk....kkekk.', '..kek......kek..', '..kkk......kkk..', '................', '................'],
  '🦍': ['................', '....kkkkkkkk....', '...kaaaaaaaak...', '..kaaaaaaaaaak..', '..kaakkkkkkaak..', '.kakeeeeeeeekak.', '.kaeewkeewkeeak.', '.kaeekkeekkeeak.', '..kaeeeeeeeeak..', '..kaeeekkeeeak..', '..kaeeeeeeeeak..', '...keekkkkeek...', '...kaeeeeeeak...', '....kkkkkkkk....', '................', '................'],
  '🚀': ['............kkk.', '..........kkwwk.', '.........kwwwrk.', '........kwwwwk..', '.......kwwbbwk..', '......kwwbbbwk..', '...kkkwwwbbwk...', '..krrkwwwwwk....', '.krrkwwwwwk.....', '.krkwwwwwk......', '.kkkkwwwkk......', '...kykkkrrk.....', '..kyyk.krrk.....', '.kyok...kk......', '.kok............', '..k.............'],
  '🎯': ['.....kkkkkk.....', '...kkrrrrrrkk...', '..krrrrrrrrrrk..', '.krrrwwwwwwrrrk.', '.krrwwwwwwwwrrk.', 'krrwwwrrrrwwwrrk', 'krrwwrrrrrrwwrrk', 'krrwwrrwwrrwwrrk', 'krrwwrrwwrrwwrrk', 'krrwwrrrrrrwwrrk', 'krrwwwrrrrwwwrrk', '.krrwwwwwwwwrrk.', '.krrrwwwwwwrrrk.', '..krrrrrrrrrrk..', '...kkrrrrrrkk...', '.....kkkkkk.....'],
  '🗿': ['................', '....kkkkkkkk....', '...kelllllllk...', '...kellllllek...', '...kaaaaaaaek...', '..kekkaeekkaek..', '..kekkaeekkaek..', '..keeeaeeeeeek..', '..keeleeeeeeek..', '..kelleeeeeeek..', '..keaaeeeeeeek..', '...keeeeeeeek...', '...kakkkkkeek...', '...keeeeeeeek...', '....kaaaaaak....', '....kkkkkkkk....'],
  '🐉': ['................', '..kk....kk......', '..kgk..kgk......', '...kgkkggkk.....', '..kggggggggk....', '.kgwkggwkgggk...', '.kgkkggkkggggk..', 'kggggggggggygk..', 'kgkgggkggggyggk.', 'kggggggggkkygggk', '.krrwrwrk.kyyggk', '..kkkkkk..kyyggk', '....kk...kkyyggk', '...kggkkkgyyyggk', '..kggggggggggk..', '...kkkkkkkkkk...'],
  '🌋': ['.....k..k.......', '....krk.ok..k...', '..k..krkrk.krk..', '.krk.krrrkk.k...', '..k..kroork.....', '....krooork.....', '....kkrorrkk....', '...kuurorruuk...', '...kuturrutuk...', '..kuttuurttuuk..', '..kutttuuttttuk.', '.kutttttttttuuk.', '.kuttttttttttuuk', 'kuttttttttttttuk', 'kkkkkkkkkkkkkkkk', '................'],
  '🧠': ['................', '....kkkkkkk.....', '..kkppppkppkk...', '.kpppkpppkpppk..', '.kpkpppkpppkppk.', 'kppppkpppkppppk.', 'kpkppppkppppkppk', 'kppkkpppkkpppppk', 'kpppppkppppkkppk', '.kpkkppppkppppk.', '.kppppkkpppkppk.', '..kkppppkppppk..', '....kkkkppkkk...', '.......kppk.....', '.......kppk.....', '........kk......'],
  '🥷': ['................', '....kkkkkkkk....', '...kaaaaaaaakkk.', '..kaaaaaaaaaakrk', '..krrrrrrrrrrkrk', '..krrrrrrrrrrrkk', '..kaaaaaaaaaakrk', '..kssssssssssk.k', '..kswkssswksk...', '..kskkssskksk...', '..kaaaaaaaaaak..', '..kaaaaaaaaaak..', '...kaaaaaaaak...', '....kkkkkkkk....', '................', '................'],
  '👑': ['................', '................', '.kk....kk....kk.', 'kyyk..kyyk..kyyk', 'kyyk..kyyk..kyyk', '.kyk.kyyyyk.kyk.', '.kyykkyyyykkyyk.', '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.', '.kyyyryybyyryyk.', '.kyyyyyyyyyyyyk.', '.kooooooooooook.', '.kkkkkkkkkkkkkk.', '................', '................', '................'],
  '✨': ['................', '.....k..........', '....kyk.........', '....kyk.....k...', '...kywyk...kyk..', '.kkywwwykkkywyk.', 'kyywwwwwyykkyk..', '.kkywwwykk..k...', '...kywyk........', '....kyk...k.....', '....kyk..kyk....', '.....k..kywyk...', '.........kyk....', '..........k.....', '................', '................'],
  '🧭': ['................', '.....kkkkkk.....', '...kkllllllkk...', '..kllwwwwwwllk..', '..klwwwwwwrwlk..', '.klwwwwwwrrwwlk.', '.klwwwwwrrrwwlk.', '.klwwwwrrkwwwlk.', '.klwwwkkbbwwwlk.', '.klwwwbbbwwwwlk.', '.klwwbbbwwwwwlk.', '..klwbbwwwwwlk..', '..kllwwwwwwllk..', '...kkllllllkk...', '.....kkkkkk.....', '................'],
};

ART['🦾'] = ART['💪'].map((row) => row.replaceAll('s', 'l').replaceAll('d', 'e'));

// One path per colour, worked out once
const cache = {};
export const pixelIcon = (emoji) => {
  if (cache[emoji] !== undefined) return cache[emoji];
  const rows = ART[emoji] || ART[String(emoji || '').replace('\uFE0F', '')];
  if (!rows) return (cache[emoji] = null);
  const by = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const c = row[x];
      let e = x + 1;
      while (e < row.length && row[e] === c) e++;
      if (INK[c]) by[c] = `${by[c] || ''}M${x} ${y}h${e - x}v1H${x}z`;
      x = e;
    }
  });
  return (cache[emoji] = Object.entries(by).map(([c, d]) => ({ fill: INK[c], d })));
};
