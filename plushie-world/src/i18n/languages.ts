import type { Messages } from './Messages.ts';
import am from './messages/am.ts';
import ar from './messages/ar.ts';
import az from './messages/az.ts';
import bn from './messages/bn.ts';
import de from './messages/de.ts';
import en from './messages/en.ts';
import es from './messages/es.ts';
import fa from './messages/fa.ts';
import fil from './messages/fil.ts';
import fr from './messages/fr.ts';
import gu from './messages/gu.ts';
import ha from './messages/ha.ts';
import hi from './messages/hi.ts';
import id from './messages/id.ts';
import ig from './messages/ig.ts';
import it from './messages/it.ts';
import ja from './messages/ja.ts';
import jv from './messages/jv.ts';
import km from './messages/km.ts';
import kn from './messages/kn.ts';
import ko from './messages/ko.ts';
import ml from './messages/ml.ts';
import mr from './messages/mr.ts';
import my from './messages/my.ts';
import ne from './messages/ne.ts';
import om from './messages/om.ts';
import odia from './messages/or.ts';
import pa from './messages/pa.ts';
import pl from './messages/pl.ts';
import ps from './messages/ps.ts';
import pt from './messages/pt.ts';
import ro from './messages/ro.ts';
import ru from './messages/ru.ts';
import si from './messages/si.ts';
import sw from './messages/sw.ts';
import ta from './messages/ta.ts';
import te from './messages/te.ts';
import th from './messages/th.ts';
import tr from './messages/tr.ts';
import uk from './messages/uk.ts';
import ur from './messages/ur.ts';
import uz from './messages/uz.ts';
import vi from './messages/vi.ts';
import yo from './messages/yo.ts';
import zhHans from './messages/zh-Hans.ts';
import zhHant from './messages/zh-Hant.ts';

export interface Language {
  /** BCP 47. */
  code: string;
  /** In the language itself: whoever reads it finds it. */
  name: string;
  messages: Messages;
  rightToLeft?: boolean;
  /** Where Chinese and Japanese share characters, each one's own fonts draw them its way. */
  fonts?: string;
}

/** Those of most people on Earth (the README says how many). The first one is for whoever reads none of them. */
export const LANGUAGES: readonly Language[] = [
  { code: 'en', name: 'English', messages: en },
  { code: 'zh-Hans', name: '简体中文', messages: zhHans, fonts: '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC"' },
  { code: 'zh-Hant', name: '繁體中文', messages: zhHant, fonts: '"PingFang TC", "Microsoft JhengHei", "Noto Sans TC", "Noto Sans CJK TC"' },
  { code: 'hi', name: 'हिन्दी', messages: hi },
  { code: 'es', name: 'Español', messages: es },
  { code: 'ar', name: 'العربية', messages: ar, rightToLeft: true },
  { code: 'fr', name: 'Français', messages: fr },
  { code: 'bn', name: 'বাংলা', messages: bn },
  { code: 'pt', name: 'Português', messages: pt },
  { code: 'ru', name: 'Русский', messages: ru },
  { code: 'id', name: 'Indonesia / Melayu', messages: id },
  { code: 'ur', name: 'اردو', messages: ur, rightToLeft: true },
  { code: 'de', name: 'Deutsch', messages: de },
  { code: 'ja', name: '日本語', messages: ja, fonts: '"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP"' },
  { code: 'sw', name: 'Kiswahili', messages: sw },
  { code: 'vi', name: 'Tiếng Việt', messages: vi },
  { code: 'te', name: 'తెలుగు', messages: te },
  { code: 'mr', name: 'मराठी', messages: mr },
  { code: 'tr', name: 'Türkçe', messages: tr },
  { code: 'ta', name: 'தமிழ்', messages: ta },
  { code: 'fa', name: 'فارسی', messages: fa, rightToLeft: true },
  { code: 'ko', name: '한국어', messages: ko },
  { code: 'th', name: 'ไทย', messages: th },
  { code: 'gu', name: 'ગુજરાતી', messages: gu },
  { code: 'it', name: 'Italiano', messages: it },
  { code: 'jv', name: 'Basa Jawa', messages: jv },
  { code: 'ha', name: 'Hausa', messages: ha },
  { code: 'am', name: 'አማርኛ', messages: am },
  { code: 'kn', name: 'ಕನ್ನಡ', messages: kn },
  { code: 'my', name: 'မြန်မာ', messages: my },
  { code: 'pl', name: 'Polski', messages: pl },
  { code: 'uk', name: 'Українська', messages: uk },
  { code: 'uz', name: 'O‘zbekcha', messages: uz },
  { code: 'az', name: 'Azərbaycanca', messages: az },
  { code: 'ml', name: 'മലയാളം', messages: ml },
  { code: 'or', name: 'ଓଡ଼ିଆ', messages: odia },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', messages: pa },
  { code: 'ne', name: 'नेपाली', messages: ne },
  { code: 'km', name: 'ខ្មែរ', messages: km },
  { code: 'ro', name: 'Română', messages: ro },
  { code: 'si', name: 'සිංහල', messages: si },
  { code: 'fil', name: 'Filipino', messages: fil },
  { code: 'yo', name: 'Yorùbá', messages: yo },
  { code: 'ig', name: 'Igbo', messages: ig },
  { code: 'om', name: 'Afaan Oromoo', messages: om },
  { code: 'ps', name: 'پښتو', messages: ps, rightToLeft: true },
];
