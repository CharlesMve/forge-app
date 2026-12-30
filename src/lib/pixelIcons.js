// ============================================================================
// PIXEL ICONS: every little picture in the app, drawn in the Club's pixels.
// Days, plans, reactions and lines of trash talk still say an emoji (it's what
// goes in a Lock Screen notification, where only an emoji will do); this is how
// the app itself shows it. 16 x 16, a letter to a pixel, rows split by /.
// A small letter is a material: it gets its own light from the top left and
// shade at the bottom right. k is the outline, in a dark of whatever it goes round.
// ============================================================================
//        light      itself     shade      outline
const INK = {
  s: ['#FFD9A8', '#F0B06C', '#CB8147', '#4F2A14'], d: ['#D48E52', '#C97F45', '#A9632F', '#4F2A14'],
  y: ['#FFF0A3', '#FFCB3D', '#E3951C', '#5A3008'], o: ['#FFB765', '#F2862E', '#C2571A', '#4F1D08'],
  r: ['#FF8A75', '#E6473B', '#AC2B2F', '#470F12'], m: ['#8F2229', '#7A1A22', '#5E1219', '#3A0A0F'],
  p: ['#FFCADF', '#F28BB4', '#C75C88', '#521A35'], q: ['#C9A2FF', '#9166DE', '#613DAC', '#25124C'],
  b: ['#A6DDFF', '#4FA0EC', '#2C69BC', '#0F2850'], n: ['#3F7DCB', '#2C69BC', '#1F4E92', '#0F2850'],
  c: ['#E2FBFF', '#86DEF3', '#48A9D3', '#123C57'], v: ['#58B5DA', '#48A0CC', '#2F7FAE', '#123C57'],
  g: ['#A4E58F', '#54B762', '#2F814D', '#0E3420'], t: ['#CF9661', '#A0683D', '#704528', '#2D170B'], u: ['#7E4F2F', '#6B4127', '#4D2C19', '#2D170B'],
  w: ['#FFFFFF', '#F6F2E8', '#CDC5B4', '#3B352D'], l: ['#FFFFFF', '#D0D6E0', '#939CAC', '#272C37'], e: ['#C6CCD8', '#9098A8', '#626A7A', '#1D212A'], a: ['#7E8595', '#525867', '#383D4A', '#14161C'],
  z: ['#FFC795', '#D98A4C', '#A45B2A', '#43200D'],
};
const FLAT = { x: '#1A171D', B: '#D8F1FF', R: '#FFC2B5', P: '#C75C88', V: '#5A3008' };
const ART = {
  '✏️': '...........kk/..........krrk/.........klrrrk/........kelrrrk/.......kyyelrk/......kyyyyek/.....kyyyoyk/....kyyyoyk/...kyyyoyk/..kyyyoyk/..kyyoyk/.kzkoyk/.kzzkk/kxzzk/kxxk/.kk',
  '❤️': '/...kkkk..kkkk/..krrrrkkrrrrk/.krrrrrrrrrrrrk/krrRrrrrrrrrrrrk/krRrrrwrrrrrrrrk/krrrrrwrrrrrrrrk/krrrrwrwrrrrrrrk/kwwwwwrwrrwwwwwk/krrrrrrrwrwrrrrk/.krrrrrrwwwrrrk/..krrrrrrwrrrk/...krrrrrrrrk/....krrrrrrk/.....kkrrkk/.......kk',
  '⚖️': '/..kkkkkkkkkkkk/.kwwwwwwwwwwwwk/kwwkkkkkkkkkkwwk/kwkxBxBxBxBxBkwk/kwkBBBBBrBBBBkwk/kwkBBBBrBBBBBkwk/kwwkkkkkkkkkkwwk/kwwwwwwwwwwwwwwk/kweeeewwwwweeewk/kweeeewwwwweeewk/kweeeewwwwweeewk/kweeeewwwwweeewk/kwwwwwwwwwwwwwwk/.klllllllllllkk/..kkkkkkkkkkkk',
  '🍗': '......kkkkk/....kkoooookk/...kooooooooook/..kooooooooooook/..koozoooooooook/..koooooooooozok/..koooozoooooook/..kooooooooooook/...koooooooooook/....kooozooook/...kwkkoooook/..kwwk.kkkkk/kkwwk/kwwwk/kwwwwk/.kkkk',
  '🤸': '.kk..........kk/kelkkkkkkkkkklek/kelllssllllssllk/kelkkssk.kksskek/kelk.kssk.kssk.k/kelk.ksskkkssk/kek..kssttttsk/kek...kstssssk/kek...ksssssk/kek...krrrrrk/kek...krrrrrk/kek...kaaaaak/kek...kaakaak/kek...kssksskk/kek...ksskkssk/kkk...kwwkkwwk',
  '🦘': '.k..kkkk..k/ksk.ktttk.ksk/.kskktsskksk/..ksksssksk/...kkrrrrk/....krrrrk..k/....kaaaakk/....kaakaak..k/...ksskksskk/...kwwk.kwwk/....kk...kk/.kkkkkkkkkkkkkk/.kttttttttttttk/.ktuuttttttuutk/.kttttttttttttk/.kkkkkkkkkkkkkk',
  '🧘': '......kkkk/.....kttttk/.....ktsssk/.....ksssk/......ksk/....kkgggkk/...ksgggggsk/...ksgggggsk/..kskkgggkksk/..ksk.ggg.ksk/.kksskgggksskk/kaaasskkkssaaak/kaaaaaaaaaaaaak/.kssaaaakaaassk/..kkkkkk.kkkkk/',
  '🧍': '......kkkk/.....kttttk..k/.....ktsssk.kyk/.....ksssk.kyyyk/......ksk..kkykk/....kkbbbkk.kyk/...ksbbbbbsk.y/...ksbbbbbsk.y/...kskbbbksk.y/...kskbbbksk.y/...kskaaaksk.y/....kkaaakk.kyk/.....kakakkkkykk/.....kakak.kyyyk/.....kskskk.kyk/....kwwkwwk..k',
  '🍎': '........kk/.......ktk.kkk/.......ktkkggk/...kkkkktkggk/..krrrrrtrkkrkk/.krrrrrrrrrrrrk/krRRrrrrrrrrrrrk/krRrrrrrrrrrrrrk/krRrrrrrrrrrrrrk/krrrrrrrrrrrrrrk/krrrrrrrrrrrrrrk/.krrrrrrrrrrrrk/.krrrrrrrrrrrrk/..krrrrrrrrrrk/...krrrkkrrrk/....kkk..kkk',
  '📥': '......kkkk/......kggk/......kggk/...kkkkggkkkk/...kgggggggggk/....kgggggggk/.....kgggggk/kkkk..kgggk..kkk/kttk...kgk...ktk/kttk....k....ktk/kttkkkk...kkkktk/ktttttkkkkkttttk/kttttttttttttttk/kttttttttttttttk/kttttttttttttttk/.kkkkkkkkkkkkkk',
  '🙂': '.....kkkkkk/...kkyyyyyykk/..kyyyyyyyyyyk/.kyyyyyyyyyyyyk/.kyyyyyyyyyyyyk/kyyywxyyyywxyyyk/kyyyxxyyyyxxyyyk/kyyyxxyyyyxxyyyk/kyyyyyyyyyyyyyyk/kyyyyyyyyyyyyyyk/kyyxyyyyyyyyxyyk/.kyyxxyyyyxxyyk/.kyyyyxxxxyyyyk/..kyyyyyyyyyyk/...kkyyyyyykk/.....kkkkkk',
  '😂': '.....kkkkkk/...kkyyyyyykk/..kyyyyyyyyyyk/.kyyyyyyyyyyyyk/.kyyyyyyyyyyyyk/kyyyyyyyyyyyyyyk/kyyyxxyyyyxxyyyk/kyyxyyxyyxyyxyyk/kbbkyyyyyyyykbbk/kbbkxxxxxxxxkbbk/kBbkxwwwwwwxkBbk/.kkyyxrrrrxyykk/.kyyyyxxxxyyyyk/..kyyyyyyyyyyk/...kkyyyyyykk/.....kkkkkk',
  '😭': '.....kkkkkk/...kkyyyyyykk/..kyyyyyyyyyyk/.kyyyyyyyyyyyyk/.kyyyyyyyyyyyyk/kyyxxxxyyxxxxyyk/kyyxbbbyybbbxyyk/kyyybbbyybbbyyyk/kyyyBbbyyBbbyyyk/kyyybBbxxbBbyyyk/kyyybbbrrbbbyyyk/.kyybbBrrbbByyk/.kyybbbxxbbbyyk/..kyBbbyyBbbyk/...kkyyyyyykk/.....kkkkkk',
  '🥹': '.....kkkkkk/...kkyyyyyykk/..kyyyyyyyyyyk/.kyxxyyyyyyxxyk/.kxyyyyyyyyyyxk/kyyxxxxyyxxxxyyk/kyyxwwxyyxwwxyyk/kyyxwxxyyxwxxyyk/kyyxxBxyyxxBxyyk/kyBbxxyyyyxxbByk/kyyyyyyyyyyyyyyk/.kyyyyyyyyyyyyk/.kyyyyxyyxyyyyk/..kyyyyxxyyyyk/...kkyyyyyykk/.....kkkkkk',
  '😮‍💨': '.....kkkkkk/...kkyyyyyykk/..kyyyyyyyyyyk/.kyyyyyyyyyyyyk/.kyyyyyyyyyyyyk/kyyyyyyyyyyyyyyk/kyyxyyxyyxyyxyyk/kyyyxxyyyyxxyyyk/kyyyyyyyyyyyyyyk/kyyyyyyyyyyyyyyk/kyyyyyxxkkkyyyyk/.kyyyxrrkwwkyyk/.kyyyyxxkwwwwkk/..kyyyykwwwwwwk/...kkyyykwwwwwk/.....kkkkkkkkk',
  '🥵': '.....kkkkkk/...kkrrrrrrkk/..krrrrrrrrrrk/.krrrrrrrrrrrkk/.krrrrrrrrrrkbbk/krrrrrrrrrrrkBbk/krrrxxrrrrxxrkkk/krrxrrxrrxrrxrrk/kkkrrrrrrrrrrrrk/kbbkrxxxxxxrrrrk/kBbkrxmmmmxrrrrk/.kkrrrpppprrrrk/.krrrrpPpprrrrk/..krrrpppprrrk/...kkrrpprrkk/.....kkkkkk',
  '😈': 'kk...kkkkkk...kk/kqkkkqqqqqqkkkqk/kqqkqqqqqqqqkqqk/kqqqqqqqqqqqqqqk/.kqqqqqqqqqqqqk/kqqxxqqqqqqxxqqk/kqqqxxxqqxxxqqqk/kqqqwxxqqxxwqqqk/kqqqwxwqqwxwqqqk/kqqqqqqqqqqqqqqk/kqqxqqqqqqqqxqqk/.kqqxxxxxxxxqqk/.kqqqxwxwxxqqqk/..kqqqxxxxqqqk/...kkqqqqqqkk/.....kkkkkk',
  '🤡': '.....kkbbkk/...kkwbbbbwkk/..kwwwwwwwwwwk/kkkwwwwwwwwwwkkk/kookwxwwwwxwkook/koookxxwwxxkoook/kookwxxwwxxwkook/koookwwrrwwkoook/kookwwrRrrwwkook/kwwwwwrrrrwwwwwk/kwwrwwwrrwwwrwwk/.kwrrrwwwwrrrwk/.kwwrrwwwwrrwwk/..kwwrrrrrrwwk/...kkwwwwwwkk/.....kkkkkk',
  '💀': '....kkkkkkkk/..kkwwwwwwwwkk/.kwwwwwwwwwwwwk/.kwwwwwwwwwwwwk/kwwwwwwwwwwwwwwk/kwwwwwwwwwwwwwwk/kwwxxxwwwwxxxwwk/kwwxxxxwwxxxxwwk/kwwxxxxwwxxxxwwk/kwwwxxwwwwxxwwwk/.kwwwwwxxwwwwwk/..kwwwwxxwwwwk/...kwwwwwwwwk/...kwkwkwkwwk/...kwkwkwkwwk/....kkkkkkkk',
  '💪': '...kkkkk/..kssssskk/.kssdsssssk/.kssdssdssk/.kssssssdk/..kssssddk/..kssssk.kkkk/..kssssskssssk/..ksssssdsssssk/..ksssssdssssssk/..kssssssdsssssk/..kssssssssssssk/..kdsssssssssddk/...kddsssssdddk/....kkkdddkkkk/.......kkk',
  '👉': '//....kkkkk/...ksssskkk/..ksssssssskkkkk/.kkssssssssssssk/kaakssssskkkkkk/kbakssssksssk/kbakssssssdk/kbaksssskssk/kbakssssssdk/kaakssssksk/.kkkdsssddk/...kkkkkkk//',
  '👌': '/......kk.kk/.....kssksskkk/.....ksskssksk/.....ksskssksk/.kkk.ksskssksk/kssskkssssssk/kskkskssssssk/ksk.kssssssk/kskkskssssdk/.kssssssssdk/..kkssssssdk/....ksssddk/....kaaaak/....kaabbk/.....kkkk',
  '👏': '...k...k...k/....k..k..k//.......kk.kk/...kkkkssksskk/..kssksskssksk/..kssskskssskssk/.kkssssksksssssk/kssksssssksssssk/ksssssssssksssk/.ksssssssssssdk/..kssssssssssdk/...kssssssssdk/...ksssssssddk/....kbbkbbkk/.....kkkkk',
  '👋': '..k.........k/.k..kk.kk..k/k..ksskssk/...kssksskkk/.kkksskssksk/kssksssssssk/kssksssssssk/.ksssssssssk/.ksssssssssskk/..ksssssssssssk/..kssssssssskk/...ksssssssdk..k/...kdssssddk..k/....kkddkk...k/.....kaak/......kk',
  '🙏': '.......kk/......kssk/......kssk/.....ksksk/.....ksksk/.....kskskk/....ksskssk/....ksskssk/...kssskssdk/...kssskssdk/...kssskssdk/...kdsskssdk/..kbbkskskbbk/.kbbbbkkkbbbbk/.kbbbkk.kkbbbk/..kkk.....kkk',
  '🤝': '///kkk..........kkk/kbbkk.kkkk.kkrrk/kbbbskksssksrrrk/kbbbssssssssrrrk/kbbbsssdsssdrrrk/kbbbssdsssssrrrk/kbbbssssssssrrrk/kbbkssdsdsskkrrk/kkk.kksdssdk.kkk/.....kkdddk/.......kkk//',
  '🦵': '....kkkkkkk/....kbbbbbk/....kbbbbbk/....kbbbbbbk/....kbbbbbbk/.....kssssssk/.....kssssssk/.....ksssssk/....kssssdk/....ksssdk/....ksssdk/.....kssk/.....kwwk/.....kwwwkkk/.....krrrrrrk/.....kwwwwwwk',
  '🏃': '.........kkk/........kttsk/........ktssk/.....kkkkssk/....krrrrkk/...ksrrrrssk/..kskrrrrkssk/..kkkrrrk.kk/....kaaak/...kaaaaak/..kaakkaask/kksskk.kssk/krrsk...kssk/.kkk.....krrk/.........kkkk/',
  '🏋️': '//..kkk......kkk/.kaak......kaak/.kaakk....kkaak/kkaaek....keaakk/kkaaekkkkkkeaakk/klaaellllllleaak/keaaeeeeeeeeeaak/kkaaekkkkkkeaakk/kkaaek....keaakk/.kaakk....kkaak/.kaak......kaak/..kkk......kkk//',
  '🏆': '..kkkkkkkkkkkk/.kkyyyyyyyyyykk/kyyyyyyyyyyyyyyk/kykyyyyyyyyyykyk/kykyyyyyyyyyykyk/kykyyyyyyyyyykyk/.kykyyyyyyyykyk/..kkyyyyyyyykk/....kyyyyyyk/.....kyyyyk/......kyyk/......kyyk/.....kyyyyk/....kttttttk/....kttttttk/....kkkkkkkk',
  '🥇': '...kkkkkkkkkk/...krrwwwwbbk/...krrwwwwbbk/....krrwwbbk/.....krrbbk/....kkkkkkkk/..kkyyyyyyyykk/.kyyyyyyyyyyyyk/.kyyyyyVVyyyyyk/.kyyyyVVVyyyyyk/.kyyyyyVVyyyyyk/.kyyyyyVVyyyyyk/.kyyyyVVVVyyyyk/.kyyyyyyyyyyyyk/..kkyyyyyyyykk/....kkkkkkkk',
  '🥈': '...kkkkkkkkkk/...krrwwwwbbk/...krrwwwwbbk/....krrwwbbk/.....krrbbk/....kkkkkkkk/..kkllllllllkk/.kllllllllllllk/.kllllVVVlllllk/.klllllllVllllk/.klllllVVlllllk/.kllllVlllllllk/.kllllVVVVllllk/.kllllllllllllk/..kkllllllllkk/....kkkkkkkk',
  '🥉': '...kkkkkkkkkk/...krrwwwwbbk/...krrwwwwbbk/....krrwwbbk/.....krrbbk/....kkkkkkkk/..kkzzzzzzzzkk/.kzzzzzzzzzzzzk/.kzzzzVVVzzzzzk/.kzzzzzzzVzzzzk/.kzzzzzVVzzzzzk/.kzzzzzzzVzzzzk/.kzzzzVVVzzzzzk/.kzzzzzzzzzzzzk/..kkzzzzzzzzkk/....kkkkkkkk',
  '💠': '.......kk/......kcck/.....kccvvk/....kccccvvk/...kccwwccvvk/..kccwwccccvvk/.kccwwccccccvvk/kccwccccccccccvk/kcccccccccccvvvk/.kcccccccccvvvk/..kccccccvvvvk/...kccccvvvvk/....kccvvvvk/.....kcvvvk/......kvvk/.......kk',
  '💎': '//...kkkkkkkkkk/..kcwwccwwccvk/.kcwwccccwwcvvk/kcwwccccccwwcvvk/kkkkkkkkkkkkkkkk/kbwwcccccccvvvbk/.kbwwcccccvvvbk/..kbwcccccvvbk/...kbwcccvvbk/....kbwccvbk/.....kbcvbk/......kbbk/.......kk/',
  '🎯': '.....kkkkkk.kk/...kkrrrrrrkyyk/..krrrrrrrkyyyyk/.krrrwwwwrkykyyk/.krrwwwwwkkkkkk/krrwwwrrkkrwrrk/krrwwrrkkrrwwrrk/krrwwrkkrrrwwrrk/krrwwrrrrrrwwrrk/krrwwrrrrrrwwrrk/krrwwwrrrrwwwrrk/.krrwwwwwwwwrrk/.krrrwwwwwwrrrk/..krrrrrrrrrrk/...kkrrrrrrkk/.....kkkkkk',
  '🏁': '.kk/kttk.kkk/ktkkxxwwkkkk/ktkxxwwxxwwkkkkk/ktkwwxxwwxxwwxxk/ktkwwxxwwxxwwxxk/ktkxxwwxxwwxxwwk/ktkxxwwxxwwxxwwk/ktkwwxxwwxxwwxxk/ktkkkxxwwxxwwxxk/ktk..kkkkkwwkkkk/ktk......kkk/ktk/ktk/ktk/.k',
  '⏱️': '.....kkkkkk/.....keeeek/......kaak..kk/....kkkkkkkkeek/...keeeeeeeekk/..keewwwwwweek/.keewwwwwwrweek/.kewwwwwwrwwwek/.kewwwwwrwwwwek/.kewwwwxxwwwwek/.kewwwwxxwwwwek/.keewwwwwwwweek/..keewwwwwweek/...keeeeeeeek/....kkeeeekk/......kkkk',
  '⏰': '/.kkkk......kkkk/krrrrk.kk.krrrrk/krrrkkrrrrkkrrrk/krrkrrrrrrrrkrrk/.kkrrwwwwwwrrkk/..krwwwxwwwwrk/.krrwwwxwwwwrrk/.krwwwwxwwwwwrk/.krwwwwxxxwwwrk/.krrwwwwwwwwrrk/..krwwwwwwwwrk/..krrwwwwwwrrk/..kkrrrrrrrrkk/.krrkkkkkkkkrrk/.kkk........kkk',
  '⏳': '..kkkkkkkkkkkk/..kttttttttttk/..kkkkkkkkkkkk/...kwwwwwwwwk/...kwyyyyyywk/...kwyyyyyywk/....kwyyyywk/.....kwyywk/.....kwwywk/....kwwywwwk/...kwwwywwwwk/...kwwyyyywwk/...kwyyyyyywk/..kkkkkkkkkkkk/..kttttttttttk/..kkkkkkkkkkkk',
  '🗓️': '...kk......kk/..keek....keek/.kkeekkkkkkeekk/krreerrrrrreerrk/krrkkrrrrrrkkrrk/krrrrrrrrrrrrrrk/kkkkkkkkkkkkkkkk/kwwwwwwwwwwwwwwk/kwaawaawaawaawwk/kwaawaawaawaawwk/kwwwwwwwwwwwwwwk/kwaawbbwaawaawwk/kwaawbbwaawaawwk/kwwwwwwwwwwwwwwk/kwwwwwwwwwwwwwwk/.kkkkkkkkkkkkkk',
  '📅': '...kk......kk/..keek....keek/.kkeekkkkkkeekk/krreerrrrrreerrk/krrkkrrrrrrkkrrk/krrrrrrrrrrrrrrk/kkkkkkkkkkkkkkkk/kwwwwwwwwwwwwwwk/kwwwwwwwwwwggwwk/kwwwwwwwwwgggwwk/kwwggwwwwgggwwwk/kwwgggwwgggwwwwk/kwwwggggggwwwwwk/kwwwwggggwwwwwwk/kwwwwwwwwwwwwwwk/.kkkkkkkkkkkkkk',
  '🎞️': '/kkkkkkkkkkkkkkkk/kakwkakwkakwkakk/kaaaaaaaaaaaaaak/kakkkkkkkkkkkkak/kakcccccccccckak/kakcccyycccccckk/kakcccyycccgckak/kakccccccgggckak/kakcgcccgggggkak/kakgggggggggggkk/kakkkkkkkkkkkkak/kaaaaaaaaaaaaaak/kakwkakwkakwkakk/kkkkkkkkkkkkkkkk/',
  '📊': '/............kkkk/............kggk/............kggk/.......kkkk.kggk/.......kyyk.kggk/.......kyyk.kggk/.......kyyk.kggk/..kkkk.kyyk.kggk/..krrk.kyyk.kggk/..krrk.kyyk.kggk/..krrk.kyyk.kggk/..krrk.kyyk.kggk/kkkkkkkkkkkkkkkk/keeeeeeeeeeeeeek/kkkkkkkkkkkkkkkk',
  '🪦': '/....kkkkkkkk/...keeeeeeeek/..keeeeeeeeeek/..keeeeeeeeeek/..kexxxexexxek/..kexxeexexxek/..kexexexexeek/..keeeeeeeeeek/..keeeeeeeeeek/..kexxxxxxxeek/..keeeeeeeeeek/.kkexxxxxeeekkk/kggkeeeeeeekgggk/kggggkkggggggggk/.kkkkkkkkkkkkkk',
  '⚔️': 'kkk..........kkk/kllk........kllk/klllk......klllk/.klllk....klllk/..klllk..klllk/...klllkklllk/....klllllek/.....kllllk/....klllelek/kk.klllkklllk.kk/kykklek..kelkkyk/kyykek....kekyyk/.kyyk......kyyk/kttkyk....kykttk/kttkkk....kkkttk/kkk..........kkk',
  '🛡️': '/..kkkkkkkkkkkk/.klllllllllllek/.klbbbbbbnnnnek/.klbbbbwwnnnnek/.klbbbbwwnnnnek/.klbbbbwwnnnnek/.klbwwwwwwwwnek/.klbwwwwwwwwnek/.klbbbbwwnnnnek/..klbbbwwnnnek/..klbbbwwnnnek/...klbbbnnnek/....klbbnnek/.....kkleek/.......kk',
  '🔔': '.......kk/......kyyk/.....kkyykk/....kyyyyyyk/...kyyyyyyyyk/...kyyyyyyyyk/...kyyyyyyyyk/...kyyyyyyyyk/..kyyyyyyyyyyk/..kyyyyyyyyyyk/.kyyyyyyyyyyyyk/kooooooooooooook/kkkkkkkkkkkkkkkk/.....kooook/......kook/.......kk',
  '🪶': '...........kkkk/.........kkcccck/.......kkcccwcck/......kcccccwcck/.....kccccccwcbk/....kccccccwcbbk/....kcccccwcbbk/...kccccccwbbbk/...kccccwcbbkk/...kcccwcbbbk/...kccwcbbkk/...kcwcbbk/...kwkkkk/..kwk/.kwk/.kk',
  '❄️': '.......kk/.....kkcckk/..kk.kcccck.kk/.kcckkkcckkkcck/.kccckkcckkccck/..kkccckkccckk/.kk.kcccccck.kk/kcckkccwwcckkcck/kccccccwwcccccck/.kk.kcccccck.kk/..kkccckkccckk/.kccckkcckkccck/.kcckkkcckkkcck/..kk.kcccck.kk/.....kkcckk/.......kk',
  '🏠': '.......kk/......krrk.kkk/.....krrrrkktk/....krrrrrrktk/...krrrrrrrrkk/..krrrrrrrrrrk/.krrrrrrrrrrrrk/krrrrrrrrrrrrrrk/kkkwwwwwwwwwwkkk/..kwbbwwwwttwk/..kwbbwwwwttwk/..kwwwwwwwttwk/..kwwwwwwwtywk/..kwwwwwwwttwk/..kwwwwwwwttwk/..kkkkkkkkkkkk',
  '🏡': '......kk/.....krrk/....krrrrk/...krrrrrrk.kk/..krrrrrrrrkggk/.krrrrrrrrrrgggk/krrrrrrrrrrrrggk/kkkwwwwwwwwkkggk/..kwbbwwttwkgggk/..kwbbwwttwkkkk/..kwwwwwttwk.tk/..kwwwwwtywk.tk/.kkwwwwwttwkktkk/kggggggggggggggk/kggggggggggggggk/.kkkkkkkkkkkkkk',
  '🚪': '..kkkkkkkkkkkk/..kuuuuuuuuuuk/..kuttttttttuk/..kutuuttuutuk/..kututtttutuk/..kututtttutuk/..kututtttutuk/..kutuuttuutuk/..kuttttttttuk/..kutttttttyuk/..kutuuttuutuk/..kututtttutuk/..kututtttutuk/..kutuuttuutuk/..kuttttttttuk/..kkkkkkkkkkkk',
  '🎉': '..k.....kk..k/.krk...kyyk.kbk/..k.....kyyk.k/....kk...kyk..kk/...kggk..kyk.kpk/....kk.k..k..kpk/....kkkbk...kpk/...kyykk.k.kppk/..kyyyyk.kk.kk/..kyypyyk..kk/.kyypyyyyk.kgk/.kyyyyypyyk.k/kyypyyypykk..k/kyyyyykkk...krk/kyykkk.......k/.kk',
  '☁️': '//......kkkk/....kkwwwwkk/...kwwwwwwwwk/...kwwwwwwwwkk/.kkkwwwwwwwwwwk/kwwwwwwwwwwwwwwk/kwwwwwwwwwwwwwwk/kwwwwwwwwwwwwwwk/kvwwwwwwwwwwwwvk/.kvvwwwwwwwwvvk/..kkkkkkkkkkkk///',
  '🎛️': '.kkkkkkkkkkkkkk/keeeeeeeeeeeeeek/keexxeeexxeexxek/keexxeeexxeexxek/keexxeeyyyyexxek/keexxeeyyyyexxek/krrrreeexxeexxek/krrrreeexxeexxek/keexxeeexxebbbbk/keexxeeexxebbbbk/keexxeeexxeexxek/keexxeeexxeexxek/keexxeeexxeexxek/keeeeeeeeeeeeeek/.kkkkkkkkkkkkkk/',
  '📍': '.....kkkkkk/....krrrrrrk/...krrrrrrrrk/...krrrwwrrrk/...krrwwwwrrk/...krrwwwwrrk/...krrrwwrrrk/...krrrrrrrrk/....krrrrrrk/....krrrrrrk/.....krrrrk/.....krrrrk/......krrk/..kkk.krrk.kkk/.k.....kk.....k/..kkkkkkkkkkkk',
  '🟢': '.....kkkkkk/...kkggggggkk/..kggggggggggk/.kggggggggggggk/.kggggggggggggk/kggggggggggggggk/kggggggggggggggk/kggggggggggggggk/kggggggggggggggk/kggggggggggggggk/kggggggggggggggk/.kggggggggggggk/.kggggggggggggk/..kggggggggggk/...kkggggggkk/.....kkkkkk',
  '✅': '.kkkkkkkkkkkkkk/kggggggggggggggk/kggggggggggggggk/kgggggggggggwwgk/kggggggggggwwwgk/kgggggggggwwwggk/kggggggggwwwgggk/kgwwggggwwwggggk/kgwwwggwwwgggggk/kggwwwwwwggggggk/kgggwwwwgggggggk/kggggwwggggggggk/kggggggggggggggk/kggggggggggggggk/.kkkkkkkkkkkkkk/',
  '🛌': '//kk/ktk/ktkkkkk/ktkwwssk/ktkwwssskkkkkkk/ktkwwssbbbbbbbbk/ktkkkkbbbbbbbbbk/ktbbbbbbbbbbbbbk/ktbbbbbbbbbbbbbk/kttttttttttttttk/kttttttttttttttk/ktkkkkkkkkkkkktk/kkk..........kkk/',
  '🍩': '.....kkkkkk/...kkppppppkk/..kppbppppyppk/.kpppppwppppppk/.kpyppppppgpppk/kppppppkkppppwpk/kpwppkk..kkppppk/kpppgk....kpyppk/kpppppk..kpppppk/ktppyppkkpppgptk/kttppppppppppttk/.kttpwppypppttk/.ktttpppppttttk/..kttttttttttk/...kkttttttkk/.....kkkkkk',
  '♥': '/..kkkk....kkkk/.krrrrk..krrrrk/krrrrrrkkrrrrrrk/krrrrrrrrrrrrrrk/krrrrrrrrrrrrrrk/krrrrrrrrrrrrrrk/krrrrrrrrrrrrrrk/.krrrrrrrrrrrrk/..krrrrrrrrrrk/...krrrrrrrrk/....krrrrrrk/.....krrrrk/......krrk/.......kk/',
  '👀': '//...kkk....kkk/..kwwwk..kwwwk/.kwwwwwkkwwwwwk/.kwwwwwkkwwwwwk/kwwwwwwkkwwwwwwk/kwxxxwwkkwxxxwwk/kxwxxxwkkxwxxxwk/kxxxxxwkkxxxxxwk/kxxxxxwkkxxxxxwk/.kxxxwkkkkxxxwk/.kwwwwk..kwwwwk/..kkkk....kkkk//',
  '💥': '.......k/..kk..kyk...kk/.kyyk.kyk..kyyk/..kyyykyyk.kyk/...kyoyyoykyyk/...kyoooooooyk/.kkkyoowwoooykk/kyyyoowwwwooyyyk/.kkyoowwwwwoykk/...kyoowwwooyk/..kyooowwooyyk/.kyyyoooooooyyk/.kykkyyoyyoykyyk/..k..kykyykyk.kk/......k.kyk.k/.........k',
  '🧲': '/.kkkkkk..kkkkkk/.kllllk..kllllk/.kllllk..kllllk/.kkkkkk..kkkkkk/.krrrrk..krrrrk/.krrrrk..krrrrk/.krrrrk..krrrrk/.krrrrk..krrrrk/.krrrrrkkrrrrrk/.krrrrrrrrrrrrk/..krrrrrrrrrrk/..krrrrrrrrrrk/...kkrrrrrrkk/.....kkkkkk/',
  '⚡': '.........kkkkk/........kyyyyk/.......kyyyyk/......kyyyyk/.....kyyyyk/....kyyyyk/...kyyyyykkkkk/..kyyyyyyyyyyk/..kkkkkyyyyyk/......kyyyyk/.....kyyyyk/.....kyyyk/....kyyyk/....kyyk/...kyyk/...kkk',
  '🔥': '.......kk/.......krk/......krrk/.....krrrrk/....krrrrrk.kk/.kkkrrrrrrkkrk/.krkrrroorrrrrk/krrrrroooorrrrk/krrrrooooorrrrrk/krrrooyyooorrrrk/krrooyyyyyoorrrk/krrooyyyyyyoorrk/.krroyywwyyoork/.krrooywwwyoork/..kkrooyyyookk/....kkkkkkkk',
  '🚀': '...........kkkkk/.........kkrrrrk/.......kkwwrrrrk/......kwwwwwrrrk/.....kwwwwwwwrk/..kkkwwkkkwwwrk/.krrkwkbbbkwwk/krrkwwkbbbkwwk/krkkwwkbbbkwk/kk.kwwwkkkwwk/..kykwwwwwwkk/.kyokkwwwwkrrk/kyyook.kkkrrrk/kyyok...krrkk/.kkk....kkk/',
  '🦍': '....kkkkkkkk/..kkaaaaaaaakk/.kaaaaaaaaaaaak/.kaaaaaaaaaaaak/kkaakkkkkkkkaakk/kekaeeeeeeeeakek/kekeewxeewxeekek/.kkeexxeexxeekk/..keeeeeeeeeek/.kaeeekeekeeeak/.kaeeeeeeeeeeak/.kaeexxxxxxeeak/..kaeewwwweeak/...kaeeeeeeak/....kkaaaakk/......kkkk',
  '🗿': '....kkkkkkkk/...keeeeeeeek/...keeeeeeeek/...keeeeeeeek/...kaaaaaaaaek/..keaxxaeaxxek/..keaxxaeaxxek/..keeeeeeeeeek/..keeeeleeeeek/..keeeelleeeek/..keeeaeeaeeek/...keeaaaaeek/...kexxxxxxek/...keeeeeeeek/...keeeeeeeek/....kkkkkkkk',
  '🐉': '.......kk..kk/......kykkkyk/....kkkggggggkk/...kgggggggggggk/..kggggwxggggggk/.kgggggxxggggxgk/.kggkkgggggggggk/kggk.kggggggggk/kggk..kgwkwkwk/kgggk.kggrrrk/kgggk..kgggggk/.kgggkkkggggk/.kyggggggkkk/..kyygggggk/...kkyyygggk/.....kkkkkk',
  '🌋': '...k...kk...k/..krk.krrk.kok/...k..kork..k/.k...krook.k.k/krk..krrok..krk/.k..kkoorkk..k/....korrook/...kuorrorouk/...kuuorrouuk/..kuttorrottuk/..kutttorottuk/.kutttttorttttk/.kttttttortttttk/kutttttttttttttk/kttttttttttttttk/kkkkkkkkkkkkkkkk',
  '🧠': '/....kkkkkkk/..kkpppkpppkk/.kpppppkpppppk/.kpkkpppkpkkppk/kpppppkppppppppk/kppkppppkkppkkpk/kpppkkpppppkpppk/kpkpppppkpppkppk/kppppkkpppkppppk/.kkkpppkkpppkkk/...kppppppkkpk/....kkkkppppk/.......kppkk/.......kppk/........kk',
  '🥷': '....kkkkkkkk/..kkaaaaaaaakk/.kaaaaaaaaaaaak/.kaaaaaaaaaaaakk/krrrrrrrrrrrrrrk/krrrrrreerrrrrrk/.kaaaaaaaaaaaakk/.kssssssssssssk/.kswxxsssswxxsk/.kssxxssssxxssk/.kaaaaaaaaaaaak/.kaaaaaaaaaaaak/.kaaaaaaaaaaaak/..kaaaaaaaaaak/...kkaaaaaakk/.....kkkkkk',
  '👑': '/.......kk/......krrk/kkk...krrk...kkk/kbk..kyyyyk..kbk/kyyk.kyyyyk.kyyk/kyyykyyyyyykyyyk/kyyyyyyyyyyyyyyk/kyyyyyyyyyyyyyyk/kyyyyyyyyyyyyyyk/kyyrryyggyybbyyk/kyyrryyggyybbyyk/kyyyyyyyyyyyyyyk/kooooooooooooook/kkkkkkkkkkkkkkkk/',
  '✨': '......k/.....kyk/.....kyk....k/....kyyyk..kyk/....kywyk.kywyk/.kkkywwwykkkyk/kyyywwwwwyyykk/.kkkywwwykkk/....kywyk/....kyyyk..k/.....kyk..kyk/.....kyk..kyk/......k.kkywykk/.......kyywwwyyk/........kkywykk/..........kyk',
  '🧭': '.....kkkkkk/...kkyyyyyykk/..kyyywwwwyyyk/.kyywwwxxwwwyyk/.kywwwwwwwwrwyk/kyywwwwwwrrwwyyk/kywwwwwrrrrwwwyk/kywxwwrrrrwwxwyk/kywxwwwbbbbwxwyk/kywwwwbbbbwwwwyk/kyywwbbbwwwwwyyk/.kywbbwwwwwwwyk/.kyywwwxxwwwyyk/..kyyywwwwyyyk/...kkyyyyyykk/.....kkkkkk',
  '🦾': '...kkkkk/..klllllkk/.kllelllllk/.kllellellk/.kllllllek/..klllleek/..kllllk.kkkk/..klllllkllllk/..klllllelllllk/..klllllellllllk/..kllllllelllllk/..kllllllllllllk/..kellllllllleek/...keellllleeek/....kkkeeekkkk/.......kkk',
};

const rowsOf = (art) => {
  const rows = art.split('/').map((r) => r.padEnd(16, '.'));
  while (rows.length < 16) rows.push('.'.repeat(16));
  return rows;
};
// what color every pixel comes out
const shine = (rows) => {
  const at = (x, y) => rows[y]?.[x] || '.';
  const edge = (c) => c === 'k' || c === '.';
  return rows.map((row, y) =>
    [...row].map((c, x) => {
      if (c === '.') return null;
      if (FLAT[c]) return FLAT[c];
      if (c === 'k') {
        const near = {};
        for (const [dx, dy, n] of [[0, 1, 3], [1, 0, 3], [-1, 0, 3], [0, -1, 3], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) {
          const m = at(x + dx, y + dy);
          if (INK[m]) near[m] = (near[m] || 0) + n;
        }
        const top = Object.entries(near).sort((a, b) => b[1] - a[1])[0];
        return top ? INK[top[0]][3] : '#1A171D';
      }
      const lit = edge(at(x, y - 1)) || (edge(at(x - 1, y)) && !edge(at(x, y + 1)));
      const dim = edge(at(x, y + 1)) || (edge(at(x + 1, y)) && !edge(at(x, y - 1)));
      return INK[c][lit && !dim ? 0 : dim && !lit ? 2 : 1];
    })
  );
};

// One path per color, worked out once
const cache = {};
export const pixelIcon = (emoji) => {
  if (cache[emoji] !== undefined) return cache[emoji];
  const key = String(emoji || '');
  const art = ART[key] || ART[key.replace('\uFE0F', '')] || ART[`${key}\uFE0F`];
  if (!art) return (cache[emoji] = null);
  const by = {};
  shine(rowsOf(art)).forEach((row, y) => {
    for (let x = 0; x < 16; ) {
      const c = row[x];
      let e = x + 1;
      while (e < 16 && row[e] === c) e++;
      if (c) by[c] = `${by[c] || ''}M${x} ${y}h${e - x}v1H${x}z`;
      x = e;
    }
  });
  return (cache[emoji] = Object.entries(by).map(([fill, d]) => ({ fill, d })));
};
// ---------- pictures inside a line of text ----------
// 'Backed up 🛡️ Save it' -> ['Backed up ', { e: '🛡️' }, ' Save it']; an emoji nobody has drawn stays text
const PICS = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*/gu;
export const picsIn = (text) => {
  const t = String(text ?? '');
  const out = [];
  let from = 0;
  for (const m of t.matchAll(PICS)) {
    if (!pixelIcon(m[0])) continue;
    if (m.index > from) out.push(t.slice(from, m.index));
    out.push({ e: m[0] });
    from = m.index + m[0].length;
  }
  if (from < t.length) out.push(t.slice(from));
  return out;
};
// the same as a piece of HTML, for the Club (it isn't made with React)
const safe = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const picHtml = (e) => `<svg class="px-pic" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${pixelIcon(e).map((p) => `<path fill="${p.fill}" d="${p.d}"/>`).join('')}</svg>`;
export const textHtml = (text) => picsIn(text).map((p) => (p.e ? picHtml(p.e) : safe(p))).join('');
