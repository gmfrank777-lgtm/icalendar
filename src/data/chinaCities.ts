export type WeatherIconKind = 'sun-cloud' | 'rain' | 'partly-sunny' | 'sunny' | 'overcast';

export interface CityRegionItem {
  label: string;
  py: string;
}

export interface ProvinceRegion {
  prov: string;
  baseHigh: number;
  baseLow: number;
  cond: string;
  items: CityRegionItem[];
}

export interface ChinaCity {
  label: string;
  prov: string;
  py: string;
  baseHigh: number;
  baseLow: number;
  cond: string;
}

export interface DayForecast {
  dayLabel: string;
  cond: string;
  high: number;
  low: number;
  icon: WeatherIconKind;
}

export interface HourlyPoint {
  time: string;
  temp: number;
  precip: number;
}

export const CHINA_REGIONS: ProvinceRegion[] = [
  {
    prov: '四川省',
    baseHigh: 8,
    baseLow: 4,
    cond: '多云',
    items: [
      { label: '成都市 · 武侯区', py: 'chengdu wuhou cd wh' },
      { label: '成都市 · 锦江区', py: 'chengdu jinjiang cd jj' },
      { label: '成都市 · 高新区', py: 'chengdu gaoxin cd gx' },
      { label: '绵阳市 · 涪城区', py: 'mianyang fucheng my fc' },
      { label: '乐山市 · 市中区', py: 'leshan shizhong ls' },
      { label: '宜宾市 · 翠屏区', py: 'yibin cuiping yb' },
    ],
  },
  {
    prov: '北京市',
    baseHigh: 4,
    baseLow: -4,
    cond: '晴',
    items: [
      { label: '北京市 · 朝阳区', py: 'beijing chaoyang bj cy' },
      { label: '北京市 · 海淀区', py: 'beijing haidian bj hd' },
      { label: '北京市 · 东城区', py: 'beijing dongcheng bj dc' },
      { label: '北京市 · 西城区', py: 'beijing xicheng bj xc' },
    ],
  },
  {
    prov: '上海市',
    baseHigh: 12,
    baseLow: 7,
    cond: '阴转小雨',
    items: [
      { label: '上海市 · 浦东新区', py: 'shanghai pudong sh pd' },
      { label: '上海市 · 静安区', py: 'shanghai jingan sh ja' },
      { label: '上海市 · 徐汇区', py: 'shanghai xuhui sh xh' },
      { label: '上海市 · 黄浦区', py: 'shanghai huangpu sh hp' },
    ],
  },
  {
    prov: '广东省',
    baseHigh: 22,
    baseLow: 15,
    cond: '晴间多云',
    items: [
      { label: '深圳市 · 南山区', py: 'shenzhen nanshan sz ns' },
      { label: '深圳市 · 福田区', py: 'shenzhen futian sz ft' },
      { label: '广州市 · 天河区', py: 'guangzhou tianhe gz th' },
      { label: '广州市 · 越秀区', py: 'guangzhou yuexiu gz yx' },
      { label: '珠海市 · 香洲区', py: 'zhuhai xiangzhou zh' },
      { label: '东莞市 · 南城街道', py: 'dongguan nancheng dg' },
    ],
  },
  {
    prov: '浙江省',
    baseHigh: 11,
    baseLow: 4,
    cond: '多云',
    items: [
      { label: '杭州市 · 西湖区', py: 'hangzhou xihu hz xh' },
      { label: '杭州市 · 滨江区', py: 'hangzhou binjiang hz bj' },
      { label: '宁波市 · 鄞州区', py: 'ningbo yinzhou nb' },
      { label: '温州市 · 鹿城区', py: 'wenzhou lucheng wz' },
    ],
  },
  {
    prov: '江苏省',
    baseHigh: 10,
    baseLow: 3,
    cond: '晴转多云',
    items: [
      { label: '南京市 · 鼓楼区', py: 'nanjing gulou nj gl' },
      { label: '苏州市 · 姑苏区', py: 'suzhou gusu sz gs' },
      { label: '苏州市 · 工业园区', py: 'suzhou yuanqu sz' },
      { label: '无锡市 · 滨湖区', py: 'wuxi binhu wx' },
    ],
  },
  {
    prov: '重庆市',
    baseHigh: 11,
    baseLow: 7,
    cond: '阴',
    items: [
      { label: '重庆市 · 渝中区', py: 'chongqing yuzhong cq yz' },
      { label: '重庆市 · 江北区', py: 'chongqing jiangbei cq jb' },
      { label: '重庆市 · 南岸区', py: 'chongqing nanan cq na' },
    ],
  },
  {
    prov: '湖北省',
    baseHigh: 10,
    baseLow: 3,
    cond: '多云',
    items: [
      { label: '武汉市 · 武昌区', py: 'wuhan wuchang wh wc' },
      { label: '武汉市 · 江汉区', py: 'wuhan jianghan wh jh' },
      { label: '宜昌市 · 西陵区', py: 'yichang xiling yc' },
    ],
  },
  {
    prov: '陕西省',
    baseHigh: 6,
    baseLow: -1,
    cond: '晴间多云',
    items: [
      { label: '西安市 · 雁塔区', py: 'xian yanta xa yt' },
      { label: '西安市 · 碑林区', py: 'xian beilin xa bl' },
      { label: '咸阳市 · 秦都区', py: 'xianyang qindu xy' },
    ],
  },
  {
    prov: '湖南省',
    baseHigh: 12,
    baseLow: 5,
    cond: '小雨',
    items: [
      { label: '长沙市 · 岳麓区', py: 'changsha yuelu cs yl' },
      { label: '长沙市 · 芙蓉区', py: 'changsha furong cs fr' },
    ],
  },
  {
    prov: '福建省',
    baseHigh: 18,
    baseLow: 11,
    cond: '晴转多云',
    items: [
      { label: '厦门市 · 思明区', py: 'xiamen siming xm sm' },
      { label: '福州市 · 鼓楼区', py: 'fuzhou gulou fz gl' },
    ],
  },
  {
    prov: '山东省',
    baseHigh: 6,
    baseLow: 0,
    cond: '晴',
    items: [
      { label: '青岛市 · 市南区', py: 'qingdao shinan qd sn' },
      { label: '济南市 · 历下区', py: 'jinan lixia jn lx' },
    ],
  },
  {
    prov: '天津市',
    baseHigh: 4,
    baseLow: -3,
    cond: '晴',
    items: [
      { label: '天津市 · 和平区', py: 'tianjin heping tj hp' },
      { label: '天津市 · 南开区', py: 'tianjin nankai tj nk' },
    ],
  },
  {
    prov: '河南省',
    baseHigh: 7,
    baseLow: -1,
    cond: '多云',
    items: [
      { label: '郑州市 · 金水区', py: 'zhengzhou jinshui zz js' },
      { label: '洛阳市 · 西工区', py: 'luoyang xigong ly' },
    ],
  },
  {
    prov: '安徽省',
    baseHigh: 9,
    baseLow: 2,
    cond: '多云',
    items: [{ label: '合肥市 · 蜀山区', py: 'hefei shushan hf ss' }],
  },
  {
    prov: '云南省',
    baseHigh: 16,
    baseLow: 6,
    cond: '晴朗',
    items: [
      { label: '昆明市 · 五华区', py: 'kunming wuhua km wh' },
      { label: '大理市 · 下关镇', py: 'dali xiaguan dl' },
    ],
  },
  {
    prov: '贵州省',
    baseHigh: 9,
    baseLow: 4,
    cond: '阴转小雨',
    items: [{ label: '贵阳市 · 南明区', py: 'guiyang nanming gy nm' }],
  },
  {
    prov: '辽宁省',
    baseHigh: -2,
    baseLow: -9,
    cond: '晴',
    items: [
      { label: '沈阳市 · 和平区', py: 'shenyang heping sy hp' },
      { label: '大连市 · 中山区', py: 'dalian zhongshan dl zs' },
    ],
  },
  {
    prov: '黑龙江省',
    baseHigh: -11,
    baseLow: -20,
    cond: '晴',
    items: [{ label: '哈尔滨市 · 道里区', py: 'haerbin daoli hrb dl' }],
  },
  {
    prov: '吉林省',
    baseHigh: -7,
    baseLow: -16,
    cond: '晴',
    items: [{ label: '长春市 · 朝阳区', py: 'changchun chaoyang cc cy' }],
  },
  {
    prov: '河北省',
    baseHigh: 5,
    baseLow: -3,
    cond: '晴',
    items: [{ label: '石家庄市 · 长安区', py: 'shijiazhuang changan sjz' }],
  },
  {
    prov: '山西省',
    baseHigh: 3,
    baseLow: -6,
    cond: '晴',
    items: [{ label: '太原市 · 小店区', py: 'taiyuan xiaodian ty' }],
  },
  {
    prov: '江西省',
    baseHigh: 12,
    baseLow: 5,
    cond: '多云',
    items: [{ label: '南昌市 · 东湖区', py: 'nanchang donghu nc' }],
  },
  {
    prov: '广西壮族自治区',
    baseHigh: 19,
    baseLow: 12,
    cond: '多云',
    items: [
      { label: '南宁市 · 青秀区', py: 'nanning qingxiu nn' },
      { label: '桂林市 · 秀峰区', py: 'guilin xiufeng gl' },
    ],
  },
  {
    prov: '海南省',
    baseHigh: 25,
    baseLow: 19,
    cond: '晴间多云',
    items: [
      { label: '海口市 · 龙华区', py: 'haikou longhua hk' },
      { label: '三亚市 · 吉阳区', py: 'sanya jiyang sy' },
    ],
  },
  {
    prov: '甘肃省',
    baseHigh: 2,
    baseLow: -7,
    cond: '晴',
    items: [{ label: '兰州市 · 城关区', py: 'lanzhou chengguan lz' }],
  },
  {
    prov: '内蒙古自治区',
    baseHigh: -5,
    baseLow: -15,
    cond: '晴',
    items: [{ label: '呼和浩特市 · 新城区', py: 'huhehaote xincheng hhht' }],
  },
  {
    prov: '新疆维吾尔自治区',
    baseHigh: -4,
    baseLow: -12,
    cond: '多云',
    items: [{ label: '乌鲁木齐市 · 天山区', py: 'wulumuqi tianshan wlmq' }],
  },
  {
    prov: '西藏自治区',
    baseHigh: 9,
    baseLow: -5,
    cond: '晴朗',
    items: [{ label: '拉萨市 · 城关区', py: 'lasa chengguan ls' }],
  },
  {
    prov: '宁夏回族自治区',
    baseHigh: 2,
    baseLow: -8,
    cond: '晴',
    items: [{ label: '银川市 · 金凤区', py: 'yinchuan jinfeng yc' }],
  },
  {
    prov: '青海省',
    baseHigh: 1,
    baseLow: -10,
    cond: '晴',
    items: [{ label: '西宁市 · 城中区', py: 'xining chengzhong xn' }],
  },
  {
    prov: '香港特别行政区',
    baseHigh: 22,
    baseLow: 17,
    cond: '晴间多云',
    items: [{ label: '香港 · 中西区', py: 'xianggang hongkong xg hk' }],
  },
  {
    prov: '澳门特别行政区',
    baseHigh: 22,
    baseLow: 17,
    cond: '晴间多云',
    items: [{ label: '澳门 · 花地玛堂区', py: 'aomen macau am' }],
  },
  {
    prov: '台湾省',
    baseHigh: 21,
    baseLow: 16,
    cond: '多云',
    items: [{ label: '台北市 · 信义区', py: 'taibei taipei tb' }],
  },
];

export const ALL_CITIES: ChinaCity[] = CHINA_REGIONS.flatMap((r) =>
  r.items.map((it) => ({
    label: it.label,
    prov: r.prov,
    py: it.py,
    baseHigh: r.baseHigh,
    baseLow: r.baseLow,
    cond: r.cond,
  }))
);

export const HOT_CITY_LABELS = [
  '成都市 · 武侯区',
  '北京市 · 朝阳区',
  '上海市 · 浦东新区',
  '深圳市 · 南山区',
  '杭州市 · 西湖区',
  '重庆市 · 渝中区',
  '苏州市 · 姑苏区',
  '西安市 · 雁塔区',
];

export function conditionToIcon(cond: string): WeatherIconKind {
  if (cond.includes('雨')) return 'rain';
  if (cond === '晴' || cond === '晴朗') return 'sunny';
  if (cond.includes('晴')) return 'partly-sunny';
  if (cond === '阴' || cond === '阴天') return 'overcast';
  return 'sun-cloud';
}

const DAY_LABELS = ['今天', '周五18', '周六19', '周日20', '周一21', '周二22', '周三23'];

export function buildSevenDays(city: ChinaCity): DayForecast[] {
  const offsets: Array<{ dh: number; dl: number; c: string; icon: WeatherIconKind }> = [
    { dh: 0, dl: 1, c: city.cond, icon: conditionToIcon(city.cond) },
    { dh: -1, dl: -2, c: '小雨', icon: 'rain' },
    { dh: 1, dl: -3, c: '晴转多云', icon: 'partly-sunny' },
    { dh: 0, dl: -2, c: '晴间多云', icon: 'partly-sunny' },
    { dh: -1, dl: -1, c: '多云转晴', icon: 'partly-sunny' },
    { dh: -1, dl: 0, c: '阴天', icon: 'sun-cloud' },
    { dh: 3, dl: 2, c: '晴朗', icon: 'partly-sunny' },
  ];

  return offsets.map((o, idx) => ({
    dayLabel: DAY_LABELS[idx],
    cond: o.c,
    high: city.baseHigh + o.dh,
    low: city.baseLow + o.dl,
    icon: o.icon,
  }));
}

export function buildHourlyForecast(day: DayForecast, dayIdx: number): HourlyPoint[] {
  const times = ['16:00', '19:00', '22:00', '01:00', '04:00', '07:00', '10:00', '13:00'];
  // Exact curve matching reference screenshot when Chengdu today (8° / 5°) is shown
  if (dayIdx === 0 && day.high === 8 && day.low === 5) {
    return [
      { time: '16:00', temp: 8, precip: 4 },
      { time: '19:00', temp: 7, precip: 15 },
      { time: '22:00', temp: 6, precip: 18 },
      { time: '01:00', temp: 6, precip: 33 },
      { time: '04:00', temp: 6, precip: 21 },
      { time: '07:00', temp: 6, precip: 16 },
      { time: '10:00', temp: 4, precip: 36 },
      { time: '13:00', temp: 5, precip: 16 },
    ];
  }

  const span = Math.max(1, day.high - day.low);
  const tempFactors = [1.0, 0.72, 0.42, 0.25, 0.15, 0.05, 0.35, 0.78];
  const basePrecip = day.icon === 'rain' ? 42 : day.icon === 'overcast' ? 24 : day.icon === 'sunny' ? 5 : 14;
  const precipOffsets = [-8, 2, 6, 16, 8, 2, 12, 0];

  return times.map((time, i) => ({
    time,
    temp: Math.round(day.low + span * tempFactors[i]),
    precip: Math.max(2, Math.min(92, basePrecip + precipOffsets[i] + ((dayIdx * 3 + i) % 5))),
  }));
}
