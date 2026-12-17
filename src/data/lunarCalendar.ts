export const TODAY_YEAR = 2026;
export const TODAY_MONTH = 12;
export const TODAY_DAY = 17;

export const WEEKDAY_NAMES = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const LUNAR_DAYS_CN = [
  '',
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

export interface SpecialDateInfo {
  label: string;
  tag: string;
  holiday?: boolean;
  solarTerm?: boolean;
}

export const SPECIAL_DATES: Record<string, SpecialDateInfo> = {
  '1-1': { label: '元旦·休', tag: '元旦', holiday: true },
  '1-2': { label: '廿五·休', tag: '元旦假期', holiday: true },
  '1-3': { label: '廿六·休', tag: '元旦假期', holiday: true },
  '2-14': { label: '情人节', tag: '情人节', holiday: false },
  '4-5': { label: '清明·休', tag: '清明节', holiday: true },
  '5-1': { label: '劳动·休', tag: '劳动节', holiday: true },
  '6-1': { label: '儿童节', tag: '儿童节', holiday: false },
  '10-1': { label: '国庆·休', tag: '国庆节', holiday: true },
  '10-2': { label: '廿二·休', tag: '国庆假期', holiday: true },
  '10-3': { label: '廿三·休', tag: '国庆假期', holiday: true },
  '12-7': { label: '大雪', tag: '大雪', solarTerm: true },
  '12-22': { label: '冬至', tag: '冬至', solarTerm: true },
  '12-24': { label: '平安夜', tag: '平安夜', holiday: false },
  '12-25': { label: '圣诞节', tag: '圣诞节', holiday: false },
  '12-31': { label: '冬二九', tag: '冬二九', holiday: false },
};

export interface LunarInfo {
  full: string;
  short: string;
}

export function getLunarInfo(dateObj: Date): LunarInfo {
  try {
    const fmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      month: 'long',
      day: 'numeric',
    });
    const parts = fmt.formatToParts(dateObj);
    const monthPart = parts.find((p) => p.type === 'month')?.value || '';
    const dayNum = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
    const dayCn = LUNAR_DAYS_CN[dayNum] || `初${dayNum}`;
    const shortMonth = monthPart
      .replace('十二月', '腊月')
      .replace(/^一月$/, '正月')
      .replace(/^闰一月$/, '闰正月');
    return {
      full: shortMonth + dayCn,
      short: dayNum === 1 ? shortMonth : dayCn,
    };
  } catch {
    return { full: '农历', short: '初一' };
  }
}

const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZODIAC_ANIMALS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

const YI_PRESETS = [
  '嫁娶 纳采 祭祀 祈福',
  '出行 移徙 入宅 交易',
  '开市 立券 纳财 栽种',
  '祭祀 祈福 求嗣 沐浴',
  '修造 动土 竖柱 上梁',
  '会友 裁衣 纳畜 扫舍',
];

const JI_PRESETS = [
  '斋醮 伐木 作梁 安葬',
  '开仓 造桥 词讼 远行',
  '动土 破土 安床 针灸',
  '嫁娶 移徙 出火 置产',
  '开市 纳采 祈福 赴任',
  '安葬 启攒 行丧 伐木',
];

const JISHEN_PRESETS = [
  '天德合 母仓 阳德',
  '月德 三合 临日 天喜',
  '天恩 四相 时德 民日',
  '王日 驿马 天后 圣心',
  '福生 阴德 普护 鸣吠',
  '益后 续世 青龙 敬安',
];

const CHONGSHA_PRESETS = [
  '冲鼠 煞北',
  '冲牛 煞西',
  '冲虎 煞南',
  '冲兔 煞东',
  '冲龙 煞北',
  '冲蛇 煞西',
  '冲马 煞南',
  '冲羊 煞东',
  '冲猴 煞北',
  '冲鸡 煞西',
  '冲狗 煞南',
  '冲猪 煞东',
];

export interface AlmanacInfo {
  ganZhiYear: string;
  ganZhiMonthDay: string;
  yi: string;
  ji: string;
  jishen: string;
  chongsha: string;
}

export function getAlmanacInfo(dateObj: Date): AlmanacInfo {
  const y = dateObj.getFullYear();
  const m = dateObj.getMonth() + 1;
  const d = dateObj.getDate();

  // Reference: 2026-12-17 is 丙午 [马] 年 庚子月 乙丑日
  const refUtc = Date.UTC(2026, 11, 17);
  const curUtc = Date.UTC(y, m - 1, d);
  const diffDays = Math.round((curUtc - refUtc) / 86400000);

  // 2026 => 丙午 (index 42 -> stem 2, branch 6)
  const yearOffset = y - 2026;
  const yStem = ((2 + yearOffset) % 10 + 10) % 10;
  const yBranch = ((6 + yearOffset) % 12 + 12) % 12;

  // Month pillar: 2026-12 => 庚子 (stem 6, branch 0)
  const monthOffset = (y - 2026) * 12 + (m - 12);
  const mStem = ((6 + monthOffset) % 10 + 10) % 10;
  const mBranch = ((0 + monthOffset) % 12 + 12) % 12;

  // Day pillar: 2026-12-17 => 乙丑 (stem 1, branch 1)
  const dStem = ((1 + diffDays) % 10 + 10) % 10;
  const dBranch = ((1 + diffDays) % 12 + 12) % 12;

  const presetIdx = ((diffDays % YI_PRESETS.length) + YI_PRESETS.length) % YI_PRESETS.length;
  const chongIdx = ((dBranch + 6) % 12 + 12) % 12;

  return {
    ganZhiYear: `${HEAVENLY_STEMS[yStem]}${EARTHLY_BRANCHES[yBranch]} [${ZODIAC_ANIMALS[yBranch]}] 年`,
    ganZhiMonthDay: `${HEAVENLY_STEMS[mStem]}${EARTHLY_BRANCHES[mBranch]}月 ${HEAVENLY_STEMS[dStem]}${EARTHLY_BRANCHES[dBranch]}日`,
    yi: YI_PRESETS[presetIdx],
    ji: JI_PRESETS[presetIdx],
    jishen: JISHEN_PRESETS[presetIdx],
    chongsha: CHONGSHA_PRESETS[chongIdx],
  };
}
