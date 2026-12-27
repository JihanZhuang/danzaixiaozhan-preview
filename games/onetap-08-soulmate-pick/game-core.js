/**
 * 《宇宙民政局：一键领证抽象伴侣》
 * 36 mixed portraits (humans + anime/pocket-monster classics + absurd viral memes)
 * fused with Cyber-Matchmaker pulsing red fate threads, 1-tap crimson-stamped
 * 《宇宙民政局 · 结婚证》 (864 dynamic dowry + Day-1 married life comedy combos),
 * and live hilarious wedding-guest danmu comments flying across the screen!
 */
import { roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const PARTNERS = [
  // 9 Female Humans
  { id: 'f1', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f1.jpg', name: '林初夏', archetype: '清纯校花白月光', rarity: 'SSR', match: '98.6%', stamp: '初恋封神', dowry: '一抽屉手写情书 + 终身早八占座权', life: '每天骑单车去图书馆，全校男生都在背后流泪', accent: '#EC4899', bg1: '#FFF1F2', bg2: '#FCE7F3' },
  { id: 'f2', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f2.jpg', name: '沈清墨', archetype: '高冷霸气女总裁', rarity: 'UR', match: '99.4%', stamp: '黑卡随便刷', dowry: '市中心独栋大平层 + 无限额副卡', life: '开会时一脸冷酷，微信偷偷问你今晚想吃红烧肉吗', accent: '#D97706', bg1: '#FFFBEB', bg2: '#FEF3C7' },
  { id: 'f3', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f3.jpg', name: '糖糖', archetype: '元气软萌甜妹', rarity: 'SR', match: '96.2%', stamp: '全糖去冰', dowry: '全年奶茶免单卡 + 一床毛绒玩偶', life: '每天出门前都要和你比耶自拍一百张才肯走', accent: '#F43F5E', bg1: '#FFF1F2', bg2: '#FFE4E6' },
  { id: 'f4', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f4.jpg', name: '柳如烟', archetype: '仙气古风汉服美人', rarity: 'UR', match: '99.1%', stamp: '一眼万年', dowry: '江南临水小筑 + 祖传羊脂玉佩', life: '穿着汉服陪你逛夜市吃烤冷面，回头率 1000%', accent: '#0D9488', bg1: '#F0FDFA', bg2: '#CCFBF1' },
  { id: 'f5', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f5.jpg', name: '陆飒', archetype: '飒爽机车酷御姐', rarity: 'SSR', match: '97.8%', stamp: '带你兜风', dowry: '限量重机摩托 + 定制情侣头盔', life: '谁在路上加塞欺负你，她一脚油门直接帮你出气', accent: '#9333EA', bg1: '#FAF5FF', bg2: '#F3E8FF' },
  { id: 'f6', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f6.jpg', name: '苏晚', archetype: '优雅小提琴女神', rarity: 'SSR', match: '98.2%', stamp: '浪漫满屋', dowry: '金色大厅终身VIP + 私人晚安独奏', life: '在家穿睡衣用价值百万的小提琴给你拉《猪猪侠》', accent: '#B45309', bg1: '#FFFBEB', bg2: '#FEF3C7' },
  { id: 'f7', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f7.jpg', name: '程小夏', archetype: '阳光活力网球少女', rarity: 'SR', match: '95.9%', stamp: '青春满分', dowry: '双人网球卡 + 冰镇汽水一整箱', life: '周末早上六点把你拽起来晨跑，跑完奖励大火锅', accent: '#0284C7', bg1: '#F0F9FF', bg2: '#E0F2FE' },
  { id: 'f8', cat: 'female', catTag: '♀ 女神', catBg: '#EC4899', src: './assets/f8.jpg', name: '顾玫瑰', archetype: '红裙豪门千金', rarity: 'UR', match: '99.7%', stamp: '玫瑰定情', dowry: '私人玫瑰庄园 + 海岛蜜月游艇', life: '满城豪车她都不坐，偏要坐你后座兜风吃路边摊', accent: '#BE123C', bg1: '#FFF1F2', bg2: '#FFE4E6' },
  { id: 'f9', cat: 'egg', catTag: '👑 彩蛋', catBg: '#EA580C', src: './assets/f9.jpg', name: '翠花姐', archetype: '手握十栋楼包租婆', rarity: 'EGG', match: '100%', stamp: '少奋斗30年', dowry: '十栋城中村收租钥匙 + 翡翠大镯子', life: '婚后唯一家务：每月一号陪她推小推车上门收房租', accent: '#EA580C', bg1: '#FFF7ED', bg2: '#FFEDD5' },

  // 9 Male Humans
  { id: 'm1', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m1.jpg', name: '陆沉', archetype: '高冷西装霸道总裁', rarity: 'UR', match: '99.6%', stamp: '霸总宠妻', dowry: '集团 51% 干股 + 清空十年购物车', life: '刚签完十亿合同，转头在菜市场为两块钱跟老板砍价', accent: '#1D4ED8', bg1: '#EFF6FF', bg2: '#DBEAFE' },
  { id: 'm2', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m2.jpg', name: '周屿', archetype: '阳光校园校草学长', rarity: 'SSR', match: '98.4%', stamp: '暗恋成真', dowry: '限量球鞋一墙 + 十年满分早餐', life: '每次打完球浑身是汗还要抢着帮你拎所有购物袋', accent: '#0284C7', bg1: '#F0F9FF', bg2: '#E0F2FE' },
  { id: 'm3', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m3.jpg', name: '谢清风', archetype: '白衣古风清冷剑客', rarity: 'UR', match: '99.2%', stamp: '绝世深情', dowry: '绝世名剑一柄 + 仙山洞府房产证', life: '御剑飞去给你买十公里外刚出炉的糖炒栗子', accent: '#0F766E', bg1: '#F0FDFA', bg2: '#CCFBF1' },
  { id: 'm4', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m4.jpg', name: '萧野', archetype: '皮衣机车痞帅酷哥', rarity: 'SSR', match: '97.5%', stamp: '反差忠犬', dowry: '复古机车一台 + 粉色小熊围裙', life: '外面人见人怕的酷哥，回家乖乖蹲在地上帮你涂脚指甲', accent: '#7C3AED', bg1: '#F5F3FF', bg2: '#EDE9FE' },
  { id: 'm5', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m5.jpg', name: '顾言', archetype: '温柔金丝眼镜医生', rarity: 'SSR', match: '98.8%', stamp: '心跳超速', dowry: '终身健康守护 + 熬夜没收手机权', life: '每次你偷吃冰激凌，他推推眼镜微笑着把碗端走', accent: '#0369A1', bg1: '#F0F9FF', bg2: '#E0F2FE' },
  { id: 'm6', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m6.jpg', name: '温小年', archetype: '暖心咖啡奶狗少年', rarity: 'SR', match: '96.8%', stamp: '甜品自由', dowry: '私人网红咖啡馆 + 每日专属拉花', life: '你稍微皱一下眉头，他十分钟内端出三款新品蛋糕', accent: '#B45309', bg1: '#FFFBEB', bg2: '#FEF3C7' },
  { id: 'm7', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m7.jpg', name: '秦烈', archetype: '阳光健硕健身男神', rarity: 'SR', match: '95.6%', stamp: '单手扛回家', dowry: '一吨蛋白粉 + 终身免费私人教练', life: '逛街腿酸不用找椅子，他单手把你扛肩上当观光座', accent: '#DC2626', bg1: '#FEF2F2', bg2: '#FEE2E2' },
  { id: 'm8', cat: 'male', catTag: '♂ 男神', catBg: '#2563EB', src: './assets/m8.jpg', name: '凌霄', archetype: '舞台摇滚吉他男神', rarity: 'UR', match: '99.3%', stamp: '情歌专场', dowry: '万人演唱会C位 + 专属定情专辑', life: '在万人体育场当众宣布：下一首情歌写给我家大宝贝', accent: '#9333EA', bg1: '#FAF5FF', bg2: '#F3E8FF' },
  { id: 'm9', cat: 'egg', catTag: '👑 彩蛋', catBg: '#EA580C', src: './assets/m9.jpg', name: '码神阿杰', archetype: '手搓金币暴富极客', rarity: 'EGG', match: '100%', stamp: '财富自由', dowry: '纳斯达克期权 + 99枚闪耀比特币', life: '写了段脚本帮你自动抢全网限量盲盒和演唱会门票', accent: '#D97706', bg1: '#FFFBEB', bg2: '#FEF3C7' },

  // 9 Anime & Pocket-Monster Classics
  { id: 'a1', cat: 'acg', catTag: '⚡ 次元', catBg: '#CA8A04', src: './assets/a1.jpg', name: '电鼠皮卡', archetype: '十万伏特黄皮萌鼠', rarity: 'ACG', match: '100%', stamp: '终身免电费', dowry: '无限量移动快充 + 十万伏特防盗系统', life: '家里空调24小时免费开，就是生气时别摸它脸颊', accent: '#CA8A04', bg1: '#FEFCE8', bg2: '#FEF08A' },
  { id: 'a2', cat: 'acg', catTag: '⚡ 次元', catBg: '#0284C7', src: './assets/a2.jpg', name: '抱头呆鸭', archetype: '呆萌念力黄鸭鸭', rarity: 'ACG', match: '99.9%', stamp: '脑袋空空', dowry: '两张头疼止痛贴 + 无限放空陪伴', life: '领证第一天你俩并排在沙发上抱头呆坐了整整六小时', accent: '#0284C7', bg1: '#F0F9FF', bg2: '#BAE6FD' },
  { id: 'a3', cat: 'acg', catTag: '⚡ 次元', catBg: '#0F766E', src: './assets/a3.jpg', name: '圆肚大卡', archetype: '饭团嗜睡大肚萌兽', rarity: 'ACG', match: '98.8%', stamp: '顶级大床垫', dowry: '特大号海苔饭团 + 冬天恒温软肚皮', life: '省了买席梦思的钱，唯一缺点是家里冰箱一天空三次', accent: '#0F766E', bg1: '#F0FDFA', bg2: '#CCFBF1' },
  { id: 'a4', cat: 'acg', catTag: '⚡ 次元', catBg: '#EA580C', src: './assets/a4.jpg', name: '火焰小龙', archetype: '炙热尾焰小喷火龙', rarity: 'ACG', match: '99.1%', stamp: '自带烧烤炉', dowry: '永不熄灭暖手宝 + 顶级炭火烤串手艺', life: '半夜想吃烧烤不用点外卖，它尾巴一甩现烤羊肉串', accent: '#EA580C', bg1: '#FFF7ED', bg2: '#FED7AA' },
  { id: 'a5', cat: 'acg', catTag: '⚡ 次元', catBg: '#0284C7', src: './assets/a5.jpg', name: '零号机姬', archetype: '异世界白毛机甲战姬', rarity: 'UR', match: '99.8%', stamp: '次元破壁', dowry: '星际机甲一架 + 全自动家务核心', life: '上班迟到直接开启推进器30秒把你精准空投到工位', accent: '#0284C7', bg1: '#ECFEFF', bg2: '#CFFAFE' },
  { id: 'a6', cat: 'acg', catTag: '⚡ 次元', catBg: '#7C3AED', src: './assets/a6.jpg', name: '夜咲喵', archetype: '哥特猫耳魔法小魔女', rarity: 'SSR', match: '98.5%', stamp: '魔法绑定', dowry: '永生幸运药水 + 会飞的魔法扫帚', life: '念了一句中二咒语把你的甲方直接变成了快乐小青蛙', accent: '#7C3AED', bg1: '#FAF5FF', bg2: '#E9D5FF' },
  { id: 'a7', cat: 'acg', catTag: '⚡ 次元', catBg: '#D97706', src: './assets/a7.jpg', name: '金发战神', archetype: '暴走金发赛亚战神', rarity: 'ACG', match: '999%!', stamp: '战力破亿', dowry: '七颗许愿龙珠 + 宇宙级安全感', life: '开瓶盖太用力不小心把整个厨房台面劈成两半', accent: '#D97706', bg1: '#FEFCE8', bg2: '#FDE047' },
  { id: 'a8', cat: 'acg', catTag: '⚡ 次元', catBg: '#0284C7', src: './assets/a8.jpg', name: '蓝胖时光猫', archetype: '四次元百宝袋蓝胖子', rarity: 'ACG', match: '1000%!', stamp: '任意门自由', dowry: '任意门 + 竹蜻蜓 + 记忆面包管饱', life: '早八睡到7:59开任意门上班，周末去巴黎喝杯奶茶再回', accent: '#0284C7', bg1: '#EFF6FF', bg2: '#BAE6FD' },
  { id: 'a9', cat: 'acg', catTag: '⚡ 次元', catBg: '#CA8A04', src: './assets/a9.jpg', name: '派大搭子', archetype: '海底翻汉堡方海绵', rarity: 'ACG', match: '99.5%', stamp: '永不内耗', dowry: '大菠萝海景房 + 秘制蟹黄堡配方', life: '每天早上元气喊“我准备好啦”，把你抑郁直接笑没了', accent: '#CA8A04', bg1: '#ECFEFF', bg2: '#FEF08A' },

  // 9 Absurd Viral Memes
  { id: 'c1', cat: 'abs', catTag: '🤡 抽象', catBg: '#9333EA', src: './assets/c1.jpg', name: '猩总·金刚', archetype: '西装玫瑰绅士大猩猩', rarity: 'ABS', match: '99.9%', stamp: '抽象霸总', dowry: '十吨精选大香蕉 + 帝国大厦顶楼观景权', life: '西装笔挺为你拉开车门，把路边碰瓷大爷直接看跪了', accent: '#9333EA', bg1: '#FAF5FF', bg2: '#E9D5FF' },
  { id: 'c2', cat: 'abs', catTag: '🤡 抽象', catBg: '#D97706', src: './assets/c2.jpg', name: '巴拉禅师', archetype: '泡温泉顶橘子卡皮巴拉', rarity: 'ABS', match: '100%', stamp: '情绪稳定王', dowry: '私人露天汤池 + 永不掉落的砂糖橘', life: '天塌下来它眼皮都不眨一下，跟你一起顶橘子泡澡', accent: '#D97706', bg1: '#FFFBEB', bg2: '#FDE68A' },
  { id: 'c3', cat: 'abs', catTag: '🤡 抽象', catBg: '#EC4899', src: './assets/c3.jpg', name: '萨摩王子', archetype: '爱心墨镜叼玫瑰萨摩耶', rarity: 'ABS', match: '99.4%', stamp: '狗中潘安', dowry: '一屋子飞盘 + 全小区最闪耀的微笑', life: '每天清晨用湿漉漉的鼻尖蹭醒你，就是换季毛能织毛衣', accent: '#EC4899', bg1: '#FFF1F2', bg2: '#FBCFE8' },
  { id: 'c4', cat: 'abs', catTag: '🤡 抽象', catBg: '#059669', src: './assets/c4.jpg', name: '外星小绿王', archetype: '开飞碟戴皇冠外星绿仔', rarity: 'ABS', match: '∞ 跨星系', stamp: '星际奇缘', dowry: '粉红涂装UFO + 银河系免税通行证', life: '过年回娘家直接把飞碟停村口麦田里，全村放鞭炮围观', accent: '#059669', bg1: '#ECFDF5', bg2: '#A7F3D0' },
  { id: 'c5', cat: 'egg', catTag: '👑 暴富', catBg: '#DC2626', src: './assets/c5.jpg', name: '招财金喵', archetype: '大金链墨镜暴富财神猫', rarity: 'EGG', match: '10000%!', stamp: '泼天富贵', dowry: '888个纯金元宝 + 财运滚滚光环', life: '它每招一次手你银行卡到账一笔，谈什么恋爱直接发财', accent: '#DC2626', bg1: '#FEF2F2', bg2: '#FDE68A' },
  { id: 'c6', cat: 'abs', catTag: '🤡 抽象', catBg: '#DB2777', src: './assets/c6.jpg', name: '芭蕾猛豚', archetype: '穿纱裙八块腹肌粉猛猪', rarity: 'ABS', match: '101%!', stamp: '离谱但上头', dowry: '限量粉红芭蕾裙 + 健身房百年黑卡', life: '穿着纱裙给你跳天鹅湖，顺手单手把你家坏冰箱举去修', accent: '#DB2777', bg1: '#FDF2F8', bg2: '#FBCFE8' },
  { id: 'c7', cat: 'abs', catTag: '🤡 抽象', catBg: '#0F766E', src: './assets/c7.jpg', name: '孤寡吉他蛙', archetype: '月下弹吉他忧郁大青蛙', rarity: 'ABS', match: '99.0%', stamp: '告别孤寡', dowry: '一池荷叶别墅 + 民谣吉他签名碟', life: '唱了三年“孤寡孤寡”，今晚终于改唱《今天你要嫁给我》', accent: '#0F766E', bg1: '#ECFDF5', bg2: '#A7F3D0' },
  { id: 'c8', cat: 'abs', catTag: '🤡 抽象', catBg: '#16A34A', src: './assets/c8.jpg', name: '婚纱大白菜', archetype: '戴钻冕穿蕾丝婚纱大白菜', rarity: 'ABS', match: '100%', stamp: '绝世好白菜', dowry: '秘制醋溜料包 + 全市场最水灵菜心', life: '全小区大妈含泪祝福：这棵绝世好白菜终于被你拱到了！', accent: '#16A34A', bg1: '#F0FDF4', bg2: '#DCFCE7' },
  { id: 'c9', cat: 'abs', catTag: '🤡 抽象', catBg: '#D97706', src: './assets/c9.jpg', name: '圣光大鸡腿', archetype: '长翅膀自带圣光脆皮鸡腿', rarity: 'ABS', match: '9999%!', stamp: '真香警告', dowry: '两包秘制孜然 + 永不凉掉的酥脆外皮', life: '半夜实在没忍住偷咬一口，神奇的是天亮它又长回来了！', accent: '#D97706', bg1: '#FFFBEB', bg2: '#FDE68A' },
];

// Hilarious live wedding-guest danmu comments tailored to companion tier!
const DANMU_POOL = {
  ABS: [
    '哈哈哈我随礼200不能再多了！',
    '月老今天是不是喝了二斤假酒😂',
    '离谱但莫名好配是怎么回事！！',
    '截屏了！快发朋友圈官宣！',
    '这门亲事我代表评论区同意了！',
    '笑死在民政局门口哈哈哈',
    '太抽象了我也想抽一个！',
  ],
  ACG: [
    '次元壁直接碎成二维码！！',
    '实名羡慕！接好运接好运！',
    '童年梦想成真了家人们！',
    '随礼500！借我摸一下行不行',
    '全网最欧皇没有之一！！',
    '这才是真正的顶级伴侣啊！',
  ],
  EGG: [
    '接泼天富贵！！沾沾欧气！',
    '少奋斗三十年，酸死我了！',
    '老板还缺拎包的伴郎伴娘吗？',
    '恭喜直接原地退休躺平！！',
    '这哪是领证，这是中了头等奖！',
  ],
  HUMAN: [
    '郎才女貌！随礼 520！',
    '这颜值也太顶了吧！！',
    '百年好合！甜到我牙疼了！',
    '民政局我自己搬来了快领证！',
    '羡慕哭了，月老给我牵根一样的！',
    '颜值天花板锁死一辈子！',
  ],
};

const RARITY_STYLE = {
  UR: { label: '✨ UR', bg1: '#F59E0B', bg2: '#EA580C', ring: '#FBBF24' },
  SSR: { label: '💖 SSR', bg1: '#EC4899', bg2: '#DB2777', ring: '#F472B6' },
  SR: { label: '🌸 SR', bg1: '#8B5CF6', bg2: '#6366F1', ring: '#A78BFA' },
  ACG: { label: '⚡ 次元', bg1: '#0EA5E9', bg2: '#2563EB', ring: '#38BDF8' },
  ABS: { label: '🤡 抽象', bg1: '#A855F7', bg2: '#EC4899', ring: '#E879F9' },
  EGG: { label: '👑 彩蛋', bg1: '#EF4444', bg2: '#F59E0B', ring: '#FDE047' },
};

export function createSoulmateCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'clock_tick', 'slowmo_whoosh', 'jade_jackpot',
    'base:click', 'base:win', 'base:coin', 'base:giggle', 'base:boing', 'base:pop', 'base:slam',
  ]);

  const images = new Map();
  if (typeof Image !== 'undefined') {
    for (const p of PARTNERS) {
      const img = new Image();
      img.decoding = 'async';
      img.src = p.src;
      images.set(p.id, img);
    }
  }

  let pool = [];
  let cursor = 0;
  let phase = 'flash'; // 'flash' | 'lock' | 'result'
  let phaseT = 0;
  let elapsed = 0;
  let flipTimer = 0;
  let flipCount = 0;
  let beatPulse = 0;

  let lockSteps = [];
  let lockStepIdx = 0;
  let lockStepTimer = 0;
  let targetPartner = null;
  let lastPickedId = null;
  let certNo = 'DY-2026-0001';

  let flashAlpha = 0;
  let cardPop = 0;
  let sealDrop = 0;
  let shockwaveR = 0;
  let shockwaveAlpha = 0;
  let revealEase = 0;
  let shakeAmp = 0;

  const unlockedSet = new Set();
  const particles = [];
  const danmuList = [];
  const bgBokeh = [];

  for (let i = 0; i < 18; i++) {
    bgBokeh.push({
      x: Math.random(),
      y: Math.random(),
      s: 9 + Math.random() * 14,
      vy: 0.016 + Math.random() * 0.025,
      sway: Math.random() * Math.PI * 2,
      alpha: 0.08 + Math.random() * 0.13,
      color: i % 3 === 0 ? '#E11D48' : i % 3 === 1 ? '#F59E0B' : '#A855F7',
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function rebuildPool() {
    const females = shuffle(PARTNERS.filter((p) => p.cat === 'female'));
    const males = shuffle(PARTNERS.filter((p) => p.cat === 'male'));
    const acgs = shuffle(PARTNERS.filter((p) => p.cat === 'acg'));
    const abss = shuffle(PARTNERS.filter((p) => p.cat === 'abs' || p.cat === 'egg'));
    pool = [];
    const maxLen = Math.max(females.length, males.length, acgs.length, abss.length);
    for (let i = 0; i < maxLen; i++) {
      if (females[i]) pool.push(females[i]);
      if (abss[i]) pool.push(abss[i]);
      if (males[i]) pool.push(males[i]);
      if (acgs[i]) pool.push(acgs[i]);
    }
    cursor = Math.floor(Math.random() * pool.length);
  }

  function pickFinalPartner() {
    const candidates = pool.filter((p) => p.id !== lastPickedId);
    const list = candidates.length ? candidates : pool;
    const weights = list.map((p) => {
      if (p.rarity === 'ABS') return 1.5;
      if (p.rarity === 'ACG') return 1.4;
      if (p.rarity === 'EGG') return 1.25;
      if (p.rarity === 'UR') return 1.15;
      return 1.0;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function spawnDanmu(partner, w, safeTop) {
    danmuList.length = 0;
    const key = partner.rarity === 'ABS' ? 'ABS'
      : partner.rarity === 'ACG' ? 'ACG'
      : partner.rarity === 'EGG' ? 'EGG' : 'HUMAN';
    const lines = shuffle(DANMU_POOL[key]).slice(0, 4);
    for (let i = 0; i < lines.length; i++) {
      danmuList.push({
        text: lines[i],
        x: w + 24 + i * 115,
        y: safeTop + 56 + (i % 2) * 26,
        vx: 95 + Math.random() * 35,
        col: i % 2 === 0 ? '#FFFFFF' : '#FEF08A',
      });
    }
  }

  function spawnConfetti(cx, cy, rarity) {
    const palette = rarity === 'ABS'
      ? ['#A855F7', '#EC4899', '#FACC15', '#22D3EE', '#4ADE80']
      : rarity === 'ACG'
        ? ['#38BDF8', '#FACC15', '#FB923C', '#818CF8']
        : ['#E11D48', '#F59E0B', '#F43F5E', '#FEF08A', '#FFFFFF'];
    for (let i = 0; i < 54; i++) {
      const ang = (Math.PI * 2 * i) / 54 + (Math.random() - 0.5) * 0.25;
      const spd = 120 + Math.random() * 290;
      particles.push({
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 32,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        size: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        life: 0.95 + Math.random() * 0.75,
        maxLife: 1.65,
        color: palette[i % palette.length],
        kind: i % 3 === 0 ? 'heart' : 'confetti',
      });
    }
  }

  function startFlashing() {
    rebuildPool();
    phase = 'flash';
    phaseT = 0;
    flipTimer = 0;
    flipCount = 0;
    targetPartner = null;
    revealEase = 0;
    cardPop = 0;
    sealDrop = 0;
    flashAlpha = 0;
    shockwaveAlpha = 0;
    shakeAmp = 0;
    particles.length = 0;
    danmuList.length = 0;
  }

  function triggerTap() {
    if (phase === 'flash') {
      phase = 'lock';
      phaseT = 0;
      targetPartner = pickFinalPartner();
      lastPickedId = targetPartner.id;
      certNo = `NO.${String(100000 + Math.floor(Math.random() * 899999))}`;

      const targetIdx = Math.max(0, pool.findIndex((p) => p.id === targetPartner.id));
      lockSteps = [0.042, 0.062, 0.088, 0.122, 0.160];
      lockStepIdx = 0;
      lockStepTimer = 0;
      cursor = (targetIdx - lockSteps.length + pool.length * 10) % pool.length;

      flashAlpha = 0.42;
      audio.play('slowmo_whoosh', 0.74, 1.18);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.35) {
      audio.play('base:pop', 0.65, 1.15);
      startFlashing();
      return true;
    }
    return false;
  }

  function update(dt, lastLayout) {
    const step = Math.min(dt, 0.05);
    elapsed += step;
    phaseT += step;

    for (const b of bgBokeh) {
      b.y -= b.vy * step;
      if (b.y < -0.08) { b.y = 1.08; b.x = Math.random(); }
    }

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 2.5);
    if (cardPop > 0) cardPop = Math.max(0, cardPop - step * 3.8);
    if (beatPulse > 0) beatPulse = Math.max(0, beatPulse - step * 6.5);
    if (shakeAmp > 0) shakeAmp = Math.max(0, shakeAmp - step * 28);
    if (shockwaveAlpha > 0) {
      shockwaveR += step * 520;
      shockwaveAlpha = Math.max(0, shockwaveAlpha - step * 1.8);
    }

    // Live wedding-guest danmu scroll
    for (let i = 0; i < danmuList.length; i++) {
      const dm = danmuList[i];
      dm.x -= dm.vx * step;
      if (dm.x < -280) dm.x = (lastLayout ? lastLayout.w : 390) + 60;
    }

    if (phase === 'flash') {
      flipTimer += step;
      const interval = isFeed ? 0.068 : 0.056;
      if (flipTimer >= interval) {
        flipTimer -= interval;
        cursor = (cursor + 1) % pool.length;
        flipCount++;
        beatPulse = 1.0;
        if (!isFeed && flipCount % 3 === 0) {
          audio.play('clock_tick', 0.25, 1.08 + (flipCount % 4) * 0.08);
        }
      }
    } else if (phase === 'lock') {
      lockStepTimer += step;
      const dur = lockSteps[lockStepIdx] || 0.14;
      if (lockStepTimer >= dur) {
        lockStepTimer = 0;
        cursor = (cursor + 1) % pool.length;
        lockStepIdx++;
        beatPulse = 1.0;
        if (lockStepIdx >= lockSteps.length) {
          // SLAM OFFICIAL MARRIAGE CERTIFICATE!
          phase = 'result';
          phaseT = 0;
          unlockedSet.add(targetPartner.id);
          flashAlpha = 0.85;
          cardPop = 1.0;
          sealDrop = 1.0;
          shakeAmp = 10;
          shockwaveR = 36;
          shockwaveAlpha = 0.95;
          const cx = lastLayout ? lastLayout.cardCx : 195;
          const cy = lastLayout ? lastLayout.cardCy : 275;
          spawnConfetti(cx, cy, targetPartner.rarity);
          spawnDanmu(targetPartner, lastLayout ? lastLayout.w : 390, lastLayout ? lastLayout.safeTop : 44);

          audio.play('base:slam', 0.85, 1.05);
          if (targetPartner.rarity === 'ABS') {
            setTimeout(() => audio.play('base:boing', 0.82, 1.08), 110);
            setTimeout(() => audio.play('base:giggle', 0.72, 1.04), 240);
          } else if (targetPartner.rarity === 'EGG') {
            setTimeout(() => audio.play('base:coin', 0.88, 1.0), 110);
            setTimeout(() => audio.play('jade_jackpot', 0.82, 1.06), 220);
          } else if (targetPartner.rarity === 'ACG' || targetPartner.rarity === 'UR') {
            setTimeout(() => audio.play('jade_jackpot', 0.88, 1.04), 100);
          } else {
            setTimeout(() => audio.play('base:win', 0.80, 1.06), 100);
          }
        } else {
          audio.play('clock_tick', 0.56, 1.0 + lockStepIdx * 0.12);
        }
      }
    } else if (phase === 'result') {
      revealEase = clamp(phaseT / 0.26, 0, 1);
      if (sealDrop > 0) sealDrop = Math.max(0, sealDrop - step * 5.0);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += 340 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.vrot * step;
    }
  }

  function drawHeartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 0.55, y - s * 0.1, x - s * 0.55, y - s * 0.65, x, y - s * 0.25);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 0.65, x + s * 0.55, y - s * 0.1, x, y + s * 0.35);
    ctx.closePath();
  }

  function drawOfficialSeal(ctx, x, y, text, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.24);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.88;
    // Double crimson circular marriage registry seal!
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.stroke();
    // Five-point star center
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * 4 * Math.PI) / 5 - Math.PI / 2;
      if (k === 0) ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8 - 8);
      else ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8 - 8);
    }
    ctx.closePath();
    ctx.fill();
    fillFittedText(ctx, '宇宙民政局', 0, 6, 54, 9.5, { weight: 900, color: '#DC2626' });
    fillFittedText(ctx, text || '特批领证', 0, 18, 50, 8.8, { weight: 900, color: '#DC2626' });
    ctx.restore();
  }

  function drawPortraitCard(ctx, partner, cx, cy, photoS, opts = {}) {
    const { scale = 1, rot = 0, alpha = 1, caption = '', borderColor = '#FFFFFF', showShutter = false } = opts;
    const pad = Math.round(photoS * 0.044);
    const captionH = Math.round(photoS * 0.185);
    const cardW = photoS + pad * 2;
    const cardH = photoS + pad + captionH;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    ctx.save();
    ctx.shadowColor = 'rgba(190, 24, 93, 0.24)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 20);
    ctx.lineWidth = 3;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    const px = -photoS * 0.5;
    const py = -cardH * 0.5 + pad;
    ctx.save();
    roundRectPath(ctx, px, py, photoS, photoS, 14);
    ctx.clip();

    const img = images.get(partner.id);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, px, py, photoS, photoS);
    } else {
      ctx.fillStyle = partner.bg1 || '#FCE7F3';
      ctx.fillRect(px, py, photoS, photoS);
    }

    if (showShutter) {
      // Camera focus brackets + category tag
      const m = 11, len = 17;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px + m, py + m + len); ctx.lineTo(px + m, py + m); ctx.lineTo(px + m + len, py + m);
      ctx.moveTo(px + photoS - m - len, py + m); ctx.lineTo(px + photoS - m, py + m); ctx.lineTo(px + photoS - m, py + m + len);
      ctx.moveTo(px + m, py + photoS - m - len); ctx.lineTo(px + m, py + photoS - m); ctx.lineTo(px + m + len, py + photoS - m);
      ctx.moveTo(px + photoS - m - len, py + photoS - m); ctx.lineTo(px + photoS - m, py + photoS - m); ctx.lineTo(px + photoS - m, py + photoS - m - len);
      ctx.stroke();

      roundRectPath(ctx, px + photoS - 72, py + 10, 62, 23, 11.5);
      ctx.fillStyle = partner.catBg;
      ctx.fill();
      fillFittedText(ctx, partner.catTag, px + photoS - 41, py + 21.5, 56, 11.2, { weight: 900, color: '#FFFFFF' });
    }
    ctx.restore();

    fillFittedText(ctx, caption, 0, py + photoS + captionH * 0.5, cardW - 18, 15, { weight: 900, color: '#111827' });
    ctx.restore();
    return { cardW, cardH };
  }

  function wrapLines(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return [text];
    const chars = Array.from(text);
    const lines = [];
    let cur = '';
    for (const ch of chars) {
      const test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    if (lines.length === 2 && Array.from(lines[1]).length <= 3) {
      const a = Array.from(lines[0]);
      if (a.length > 6) {
        lines[1] = a.splice(a.length - 3, 3).join('') + lines[1];
        lines[0] = a.join('');
      }
    }
    return lines;
  }

  function drawMarriageCertificate(ctx, partner, w, topY, bottomLimitY) {
    const cx = w * 0.5;
    const certW = Math.min(w - 22, 356);
    const certH = Math.min(isFeed ? 368 : 444, Math.max(320, bottomLimitY - topY - 6));
    const certX = cx - certW * 0.5;
    const certY = topY;
    const easeOut = 1 - Math.pow(1 - revealEase, 3);
    const popScale = 1 + cardPop * 0.08;

    ctx.save();
    ctx.globalAlpha = easeOut;
    ctx.translate(cx, certY + certH * 0.5);
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -(certY + certH * 0.5));

    // Crimson-gold velvet Marriage Registry Certificate folder!
    ctx.save();
    ctx.shadowColor = 'rgba(153, 27, 27, 0.34)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 12;
    roundRectPath(ctx, certX, certY, certW, certH, 20);
    const redG = ctx.createLinearGradient(certX, certY, certX, certY + certH);
    redG.addColorStop(0, '#B91C1C');
    redG.addColorStop(0.20, '#991B1B');
    redG.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = redG;
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, certX, certY, certW, certH, 20);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    // Header gold foil banner (`🧧 宇宙民政局 · 结婚证`)
    fillFittedText(ctx, '囍  宇宙民政局 · 良缘结婚证  囍', cx, certY + 23, certW - 24, 15.5, {
      weight: 900,
      color: '#FEF08A',
    });
    fillFittedText(ctx, `字号：${certNo}   ·   缘分契合度 ${partner.match}`, cx, certY + 41, certW - 24, 10.8, {
      weight: 800,
      color: '#FECACA',
    });

    // Inner ivory-cream official paper certificate sheet
    const pX = certX + 10;
    const pY = certY + 52;
    const pW = certW - 20;
    const pH = certH - 62;
    roundRectPath(ctx, pX, pY, pW, pH, 14);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Large crisp Square Partner Photo with Red Marriage-Photo Backdrop Glow!
    const photoS = Math.round(clamp(Math.min(pW * 0.62, pH * (isFeed ? 0.54 : 0.56)), 128, 198));
    const phX = cx - photoS * 0.5;
    const phY = pY + 12;

    ctx.save();
    roundRectPath(ctx, phX - 4, phY - 4, photoS + 8, photoS + 8, 14);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    roundRectPath(ctx, phX, phY, photoS, photoS, 11);
    ctx.clip();
    const img = images.get(partner.id);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, phX, phY, photoS, photoS);
    }
    // Rarity chip top-left inside photo
    const rStyle = RARITY_STYLE[partner.rarity] || RARITY_STYLE.SSR;
    roundRectPath(ctx, phX + 6, phY + 6, 62, 22, 11);
    const rg = ctx.createLinearGradient(phX + 6, phY + 6, phX + 68, phY + 28);
    rg.addColorStop(0, rStyle.bg1);
    rg.addColorStop(1, rStyle.bg2);
    ctx.fillStyle = rg;
    ctx.fill();
    fillFittedText(ctx, rStyle.label, phX + 37, phY + 17, 56, 11, { weight: 900, color: '#FFFFFF' });
    ctx.restore();

    // Partner Title + Name directly below photo
    const nameY = phY + photoS + 20;
    fillFittedText(ctx, `${partner.archetype} · ${partner.name}`, cx, nameY, pW - 22, 16.5, {
      weight: 900,
      color: '#111827',
    });

    // Subtle divider
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pX + 16, nameY + 14);
    ctx.lineTo(pX + pW - 16, nameY + 14);
    ctx.stroke();

    // Official Registry Fields: 🎁 彩礼/嫁妆 + 🏠 婚后第一天名场面
    const dowryY = nameY + 31;
    fillFittedText(ctx, `🎁 随身彩礼：${partner.dowry}`, cx, dowryY, pW - 22, 12.2, {
      weight: 900,
      color: '#B91C1C',
    });

    // Day-1 Married Life Comedy Line (wrapped cleanly in 1-2 lines)
    const lifeTop = dowryY + 22;
    ctx.font = `700 ${isFeed ? 11.8 : 12.6}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const lines = wrapLines(ctx, `🏠 婚后日常：${partner.life}`, pW - 26);
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < Math.min(2, lines.length); i++) {
      ctx.fillText(lines[i], cx, lifeTop + i * 18);
    }

    // Slammed Official Crimson Marriage Registry Seal on Bottom-Right Corner of Photo!
    const sealScale = 1 + sealDrop * 1.15;
    drawOfficialSeal(ctx, phX + photoS - 6, phY + photoS - 24, partner.stamp, sealScale);

    ctx.restore();
    return { cardCx: cx, cardCy: phY + photoS * 0.5, cardBottomY: certY + certH };
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const availH = safe.bottom - safe.top;
    const curPartner = pool[cursor] || PARTNERS[0];
    const prevPartner = pool[(cursor - 1 + pool.length) % pool.length] || PARTNERS[1];
    const nextPartner = pool[(cursor + 1) % pool.length] || PARTNERS[2];

    // 1. Cyber-Matchmaker Neo-Chinese Rose-Gold Backdrop
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (phase === 'result' && targetPartner) {
      bg.addColorStop(0, targetPartner.bg1 || '#FFF1F2');
      bg.addColorStop(0.55, targetPartner.bg2 || '#FFE4E6');
      bg.addColorStop(1, '#FFFBEB');
    } else {
      bg.addColorStop(0, '#FFF1F2');
      bg.addColorStop(0.45, '#FCE7F3');
      bg.addColorStop(1, '#FEF3C7');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Floating Red Fate Threads (月老红线) weaving gently across background!
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.14)';
    ctx.lineWidth = 2.2;
    for (let r = 0; r < 3; r++) {
      const yBase = safe.top + availH * (0.24 + r * 0.25);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = yBase + Math.sin(x * 0.015 + elapsed * (2.2 + r * 0.4) + r) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    for (const b of bgBokeh) {
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = b.color;
      drawHeartPath(ctx, b.x * w + Math.sin(elapsed * 1.4 + b.sway) * 12, b.y * h, b.s);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    if (shakeAmp > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp);
    }

    const topContentY = opts.topContentY != null ? opts.topContentY : safe.top + 56;
    const bottomLimitY = opts.bottomLimitY != null ? opts.bottomLimitY : safe.bottom - 66;
    const usableH = Math.max(250, bottomLimitY - topContentY);

    let cardInfo = { cardCx: cx, cardCy: topContentY + usableH * 0.45, cardBottomY: bottomLimitY - 40 };

    if (phase === 'result' && targetPartner) {
      // OFFICIAL COSMIC MARRIAGE CERTIFICATE REVEAL!
      const certTop = topContentY + (isFeed ? 20 : 38);
      cardInfo = drawMarriageCertificate(ctx, targetPartner, w, certTop, bottomLimitY);

      // Live Douyin-style Wedding Guest Danmu flying across top!
      if (!isFeed) {
        ctx.save();
        for (const dm of danmuList) {
          ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          const tw = ctx.measureText(dm.text).width + 20;
          roundRectPath(ctx, dm.x, dm.y - 11, tw, 22, 11);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.fill();
          ctx.fillStyle = dm.col;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(dm.text, dm.x + 10, dm.y);
        }
        ctx.restore();
      }
    } else {
      // HIGH-SPEED 36-COMPANION BLIND-BOX ROULETTE!
      const photoS = Math.round(clamp(Math.min(w * (isFeed ? 0.56 : 0.65), usableH * 0.56), 156, 254));
      const pad = Math.round(photoS * 0.044);
      const captionH = Math.round(photoS * 0.185);
      const cardH = photoS + pad + captionH;
      const cardCy = topContentY + usableH * 0.47;

      // Rotating Matchmaker Halo + Rhythmic Beat Ring
      ctx.save();
      ctx.translate(cx, cardCy);
      ctx.rotate(elapsed * (phase === 'flash' ? 1.25 : 0.4));
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-16, -photoS * 1.04); ctx.lineTo(16, -photoS * 1.04);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? 'rgba(225, 29, 72, 0.08)' : 'rgba(245, 158, 11, 0.09)';
        ctx.fill();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cardCy, photoS * 0.62 + beatPulse * 11, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(225, 29, 72, ${(0.16 + beatPulse * 0.24).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Peeking left & right neighbor cards
      const sideOff = photoS * 0.56;
      drawPortraitCard(ctx, prevPartner, cx - sideOff, cardCy + 12, photoS, { scale: 0.72, rot: -0.14, alpha: 0.56, caption: prevPartner.archetype });
      drawPortraitCard(ctx, nextPartner, cx + sideOff, cardCy + 12, photoS, { scale: 0.72, rot: 0.14, alpha: 0.56, caption: nextPartner.archetype });

      // Headline
      fillFittedText(
        ctx,
        phase === 'lock' ? '📸 咔嚓！宇宙民政局正在打印红本结婚证……' : '🧧 月老红线狂闪 · 点一下当场领结婚证！',
        cx,
        topContentY + 8,
        w - 24,
        isFeed ? 13.8 : 15,
        { weight: 900, color: '#B91C1C' },
      );

      // Center flashing Polaroid
      drawPortraitCard(ctx, curPartner, cx, cardCy, photoS, {
        scale: phase === 'flash' ? (1 + beatPulse * 0.026) : 1.04,
        rot: phase === 'flash' ? Math.sin(elapsed * 22) * 0.02 : 0,
        caption: `⚡ 红线牵引… ${curPartner.catTag} ${curPartner.archetype}`,
        borderColor: '#FACC15',
        showShutter: true,
      });

      const cardBottomY = cardCy + cardH * 0.5;
      if (!isFeed && phase === 'flash') {
        const tipY = Math.min(bottomLimitY - 12, cardBottomY + 42);
        for (let b = -4; b <= 4; b++) {
          const bh = 6 + Math.abs(Math.sin(elapsed * 15 + b * 0.85)) * 11;
          ctx.fillStyle = b % 2 === 0 ? '#E11D48' : '#F59E0B';
          roundRectPath(ctx, cx + b * 12 - 2.5, tipY - 22 - bh * 0.5, 5, bh, 2.5);
          ctx.fill();
        }
        fillFittedText(ctx, '36 位男女神 × 神奇萌宠 × 抽象万物 · 864 种爆笑婚后彩蛋!', cx, tipY + 4, w - 24, 12.2, {
          weight: 900,
          color: '#9F1239',
        });
      }
      cardInfo = { cardCx: cx, cardCy, cardBottomY, photoS };
    }

    // Shockwave ring on stamp impact
    if (shockwaveAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = shockwaveAlpha;
      ctx.beginPath();
      ctx.arc(cardInfo.cardCx, cardInfo.cardCy, shockwaveR, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#FACC15';
      ctx.stroke();
      ctx.restore();
    }

    // Confetti particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'heart') { drawHeartPath(ctx, 0, 0, p.size * 1.45); ctx.fill(); }
      else ctx.fillRect(-p.size * 0.65, -p.size * 0.35, p.size * 1.3, p.size * 0.7);
      ctx.restore();
    }

    ctx.restore();

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    return { ...cardInfo, w, safeTop: safe.top };
  }

  rebuildPool();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset: startFlashing,
    getState() {
      return {
        phase,
        phaseT,
        targetPartner,
        unlockedCount: unlockedSet.size,
        totalCount: PARTNERS.length,
      };
    },
  };
}
