// The keyboards of the kiosk: those of the languages most internet users write.

export interface KeyboardLayout {
  /** The language's code. */
  id: string;
  /** In its own language. */
  label: string;
  rows: readonly (readonly string[])[];
}

const QWERTY = ['q w e r t y u i o p', 'a s d f g h j k l', 'z x c v b n m'];
const QWERTZ = ['q w e r t z u i o p', 'a s d f g h j k l', 'y x c v b n m'];

/** Letters in capitals, except the few that would become two. */
function layout(id: string, label: string, ...rows: string[]): KeyboardLayout {
  const key = (letter: string) => {
    const capital = letter.toLocaleUpperCase(id);
    return capital.length === letter.length ? capital : letter;
  };
  return { id, label, rows: rows.map((row) => row.split(' ').map(key)) };
}

/** The first one is there until the player chooses another. */
export const LAYOUTS: readonly KeyboardLayout[] = [
  layout('fr', 'Français (AZERTY)', 'a z e r t y u i o p', 'q s d f g h j k l m', 'w x c v b n é è ç à'),
  layout('en', 'English (QWERTY)', ...QWERTY),
  layout('zh', '中文 (拼音)', ...QWERTY),
  layout('es', 'Español', QWERTY[0], `${QWERTY[1]} ñ`, QWERTY[2], 'á é í ó ú ü'),
  layout('pt', 'Português', QWERTY[0], `${QWERTY[1]} ç`, QWERTY[2], 'á â ã à é ê í ó ô õ ú'),
  layout('id', 'Indonesia / Melayu', ...QWERTY),
  layout('de', 'Deutsch (QWERTZ)', `${QWERTZ[0]} ü`, `${QWERTZ[1]} ö ä`, `${QWERTZ[2]} ß`),
  layout('it', 'Italiano', ...QWERTY, 'à è é ì ò ù'),
  layout('tr', 'Türkçe', 'q w e r t y u ı o p ğ ü', 'a s d f g h j k l ş i', 'z x c v b n m ö ç'),
  layout('vi', 'Tiếng Việt', 'ă â đ ê ô ơ ư', ...QWERTY),
  layout('pl', 'Polski', ...QWERTY, 'ą ć ę ł ń ó ś ź ż'),
  layout('nl', 'Nederlands', ...QWERTY),
  layout('fil', 'Filipino', ...QWERTY),
  layout('sw', 'Kiswahili', ...QWERTY),
  layout('ro', 'Română', ...QWERTY, 'ă â î ș ț'),
  layout('cs', 'Čeština', ...QWERTZ, 'ě š č ř ž ý á í é ů'),
  layout('sv', 'Svenska', `${QWERTY[0]} å`, `${QWERTY[1]} ö ä`, QWERTY[2]),
  layout('ru', 'Русский', 'й ц у к е н г ш щ з х ъ', 'ф ы в а п р о л д ж э', 'я ч с м и т ь б ю ё'),
  layout('uk', 'Українська', 'й ц у к е н г ш щ з х ї', 'ф і в а п р о л д ж є', 'я ч с м и т ь б ю ґ'),
  layout('el', 'Ελληνικά', 'ε ρ τ υ θ ι ο π', 'α σ δ φ γ η ξ κ λ', 'ζ χ ψ ω β ν μ'),
  layout('ar', 'العربية', 'ض ص ث ق ف غ ع ه خ ح ج د', 'ش س ي ب ل ا ت ن م ك ط', 'ذ ئ ء ؤ ر ى ة و ز ظ', 'أ إ آ'),
  layout('fa', 'فارسی', 'ض ص ث ق ف غ ع ه خ ح ج چ', 'ش س ی ب ل ا ت ن م ک گ', 'ظ ط ز ژ ر ذ د پ و ئ آ'),
  layout('ur', 'اردو', 'ق و ع ر ت ے ء ی ہ پ', 'ا س د ف گ ح ج ک ل', 'ز ش چ ط ب ن م', 'ٹ ڑ ڈ ں ص ض ث خ غ ذ ژ ظ ھ آ'),
  layout('he', 'עברית', 'ק ר א ט ו ן ם פ', 'ש ד ג כ ע י ח ל ך ף', 'ז ס ב ה נ מ צ ת ץ'),
  layout(
    'hi',
    'हिन्दी / मराठी',
    'अ आ इ ई उ ऊ ए ऐ ओ औ ऑ ऋ',
    'ा ि ी ु ू े ै ो ौ ॉ ं ्',
    'क ख ग घ ङ च छ ज झ ञ',
    'ट ठ ड ढ ण त थ द ध न',
    'प फ ब भ म य र ल व श ष स ह ळ'
  ),
  layout(
    'bn',
    'বাংলা',
    'অ আ ই ঈ উ ঊ এ ঐ ও ঔ',
    'া ি ী ু ূ ে ৈ ো ৌ ং ্',
    'ক খ গ ঘ ঙ চ ছ জ ঝ ঞ',
    'ট ঠ ড ঢ ণ ত থ দ ধ ন',
    'প ফ ব ভ ম য য় র ল শ ষ স হ'
  ),
  layout(
    'ta',
    'தமிழ்',
    'அ ஆ இ ஈ உ ஊ எ ஏ ஐ ஒ ஓ',
    'ா ி ீ ு ூ ெ ே ை ொ ோ ௌ ்',
    'க ங ச ஜ ஞ ட ண த ந',
    'ன ப ம ய ர ற ல ள ழ வ',
    'ஷ ஸ ஹ'
  ),
  layout(
    'te',
    'తెలుగు',
    'అ ఆ ఇ ఈ ఉ ఊ ఎ ఏ ఐ ఒ ఓ',
    'ా ి ీ ు ూ ె ే ై ొ ో ౌ ం ్',
    'క ఖ గ ఘ చ ఛ జ ఝ',
    'ట ఠ డ ఢ ణ త థ ద ధ న',
    'ప ఫ బ భ మ య ర ల వ శ ష స హ ళ'
  ),
  layout(
    'th',
    'ไทย',
    'ภ ถ ุ ึ ค ต จ ข ช ๅ',
    'ๆ ไ ำ พ ะ ั ี ร น ย บ ล',
    'ฟ ห ก ด เ ้ ่ า ส ว ง',
    'ผ ป แ อ ิ ื ท ม ใ ฝ',
    'ฎ ฏ โ ซ ฮ ณ ธ ญ ฐ ศ ษ ฉ ็ ์'
  ),
  layout(
    'ja',
    '日本語',
    'ア カ サ タ ナ ハ マ ヤ ラ ワ ァ ャ',
    'イ キ シ チ ニ ヒ ミ ゛ リ ヲ ィ ュ',
    'ウ ク ス ツ ヌ フ ム ユ ル ン ゥ ョ',
    'エ ケ セ テ ネ ヘ メ ゜ レ ー ェ ッ',
    'オ コ ソ ト ノ ホ モ ヨ ロ ォ'
  ),
  layout(
    'ko',
    '한국어',
    'ㅂ ㅈ ㄷ ㄱ ㅅ ㅛ ㅕ ㅑ ㅐ ㅔ',
    'ㅁ ㄴ ㅇ ㄹ ㅎ ㅗ ㅓ ㅏ ㅣ',
    'ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ',
    'ㅃ ㅉ ㄸ ㄲ ㅆ ㅒ ㅖ'
  ),
];

/** On all the keyboards, above their letters. */
export const DIGITS: readonly string[] = [...'1234567890'];

export function layoutById(id: string): KeyboardLayout {
  return LAYOUTS.find((layout) => layout.id === id) ?? LAYOUTS[0];
}
