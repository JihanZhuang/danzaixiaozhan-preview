import { roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const PARTNERS = [
  // ===================== 9 Female Humans (f1..f9) =====================
  {
    id: 'f1', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f1.jpg',
    name: '林初夏', archetype: '清纯校花白月光', rarity: 'SSR', match: '98.6%',
    verdict: '校园初恋 · 双向奔赴', stamp: '初恋封神',
    quote: '“图书馆递来一张纸条：同学，能加个微信吗？”',
    tags: ['#白月光', '#温柔治愈', '#初恋感拉满'],
    accent: '#EC4899', bg1: '#FFF1F2', bg2: '#FCE7F3',
  },
  {
    id: 'f2', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f2.jpg',
    name: '沈清墨', archetype: '高冷霸气女总裁', rarity: 'UR', match: '99.4%',
    verdict: '顶配良缘 · 宠夫天花板', stamp: '黑卡随便刷',
    quote: '“别加班了，黑卡放桌上，今晚我亲自下厨。”',
    tags: ['#御姐总裁', '#外冷内热', '#事业顶配'],
    accent: '#D97706', bg1: '#FFFBEB', bg2: '#FEF3C7',
  },
  {
    id: 'f3', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f3.jpg',
    name: '糖糖', archetype: '元气软萌甜妹', rarity: 'SR', match: '96.2%',
    verdict: '甜度超标 · 开心果CP', stamp: '全糖去冰',
    quote: '“每天第一口奶茶归你，所有坏情绪统统退散！”',
    tags: ['#元气少女', '#甜度爆表', '#粘人小猫'],
    accent: '#F43F5E', bg1: '#FFF1F2', bg2: '#FFE4E6',
  },
  {
    id: 'f4', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f4.jpg',
    name: '柳如烟', archetype: '仙气古风汉服美人', rarity: 'UR', match: '99.1%',
    verdict: '三生情缘 · 画中仙侣', stamp: '一眼万年',
    quote: '“执扇回眸一笑，愿与君共赏人间万千风月。”',
    tags: ['#古风仙女', '#气质绝尘', '#绝世红颜'],
    accent: '#0D9488', bg1: '#F0FDFA', bg2: '#CCFBF1',
  },
  {
    id: 'f5', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f5.jpg',
    name: '陆飒', archetype: '飒爽机车酷御姐', rarity: 'SSR', match: '97.8%',
    verdict: '高燃契合 · 奔赴山海', stamp: '带你兜风',
    quote: '“头盔给你戴好，抱紧我，带你去海边看日出！”',
    tags: ['#机车酷姐', '#直球偏爱', '#拉风CP'],
    accent: '#9333EA', bg1: '#FAF5FF', bg2: '#F3E8FF',
  },
  {
    id: 'f6', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f6.jpg',
    name: '苏晚', archetype: '优雅小提琴女神', rarity: 'SSR', match: '98.2%',
    verdict: '灵魂共振 · 浪漫至死', stamp: '浪漫满屋',
    quote: '“独奏会第一排永远空着，那是只留给你的位子。”',
    tags: ['#艺术女神', '#温柔知性', '#氛围感'],
    accent: '#B45309', bg1: '#FFFBEB', bg2: '#FEF3C7',
  },
  {
    id: 'f7', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f7.jpg',
    name: '程小夏', archetype: '阳光活力网球少女', rarity: 'SR', match: '95.9%',
    verdict: '青春满格 · 元气拍档', stamp: '青春满分',
    quote: '“赢了这局请我吃冰激凌，输了你也得请！”',
    tags: ['#元气运动', '#爱笑女生', '#活力满满'],
    accent: '#0284C7', bg1: '#F0F9FF', bg2: '#E0F2FE',
  },
  {
    id: 'f8', cat: 'female', catTag: '♀ 女神', catBg: 'rgba(236, 72, 153, 0.90)', src: './assets/f8.jpg',
    name: '顾玫瑰', archetype: '红裙豪门千金', rarity: 'UR', match: '99.7%',
    verdict: '天作之合 · 顶配良缘', stamp: '玫瑰定情',
    quote: '“满城玫瑰我都不看，偏偏只对你一人心动。”',
    tags: ['#明艳千金', '#天生一对', '#欧气爆棚'],
    accent: '#BE123C', bg1: '#FFF1F2', bg2: '#FFE4E6',
  },
  {
    id: 'f9', cat: 'egg', catTag: '👑 彩蛋', catBg: 'rgba(234, 88, 12, 0.92)', src: './assets/f9.jpg',
    name: '翠花姐', archetype: '手握十栋楼包租婆', rarity: 'EGG', match: '100%',
    verdict: '隐藏彩蛋 · 少奋斗三十年!', stamp: '直接躺平',
    quote: '“房租全免！明天去领证，那三栋楼直接写你名！”',
    tags: ['#隐藏彩蛋', '#收租自由', '#全网羡慕'],
    accent: '#EA580C', bg1: '#FFF7ED', bg2: '#FFEDD5',
  },

  // ===================== 9 Male Humans (m1..m9) =====================
  {
    id: 'm1', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m1.jpg',
    name: '陆沉', archetype: '高冷西装霸道总裁', rarity: 'UR', match: '99.6%',
    verdict: '宿命偏爱 · 顶级宠溺', stamp: '民政局已约',
    quote: '“天凉了，购物车我清空了，顺便把民政局约了。”',
    tags: ['#霸总天花板', '#唯独宠你', '#高冷深情'],
    accent: '#1D4ED8', bg1: '#EFF6FF', bg2: '#DBEAFE',
  },
  {
    id: 'm2', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m2.jpg',
    name: '周屿', archetype: '阳光校园校草学长', rarity: 'SSR', match: '98.4%',
    verdict: '青春悸动 · 满眼是你', stamp: '暗恋成真',
    quote: '“刚打完球路过你班门口，其实我是专门来看你的。”',
    tags: ['#阳光校草', '#少年感', '#青春甜剧'],
    accent: '#0284C7', bg1: '#F0F9FF', bg2: '#E0F2FE',
  },
  {
    id: 'm3', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m3.jpg',
    name: '谢清风', archetype: '白衣古风清冷剑客', rarity: 'UR', match: '99.2%',
    verdict: '红尘相守 · 护你周全', stamp: '绝世深情',
    quote: '“一剑霜寒十四州，唯独舍不得让你受半点委屈。”',
    tags: ['#古风美男', '#剑骨柔情', '#护妻狂魔'],
    accent: '#0F766E', bg1: '#F0FDFA', bg2: '#CCFBF1',
  },
  {
    id: 'm4', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m4.jpg',
    name: '萧野', archetype: '皮衣机车痞帅酷哥', rarity: 'SSR', match: '97.5%',
    verdict: '野性专一 · 双向沦陷', stamp: '反差宠妻',
    quote: '“别人都说我桀骜难驯，可你一皱眉我就认输。”',
    tags: ['#痞帅酷哥', '#反差萌', '#专属偏爱'],
    accent: '#7C3AED', bg1: '#F5F3FF', bg2: '#EDE9FE',
  },
  {
    id: 'm5', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m5.jpg',
    name: '顾言', archetype: '温柔金丝眼镜医生', rarity: 'SSR', match: '98.8%',
    verdict: '心跳同频 · 细水长流', stamp: '心跳超速',
    quote: '“听诊器放这儿——心跳这么快，是不是喜欢我？”',
    tags: ['#斯文帅哥', '#温柔细心', '#安全感MAX'],
    accent: '#0369A1', bg1: '#F0F9FF', bg2: '#E0F2FE',
  },
  {
    id: 'm6', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m6.jpg',
    name: '温小年', archetype: '暖心咖啡奶狗少年', rarity: 'SR', match: '96.8%',
    verdict: '治愈系CP · 满糖日常', stamp: '甜品自由',
    quote: '“拉花练了八十遍，今天终于画出你的笑脸啦！”',
    tags: ['#暖心奶狗', '#会做甜品', '#情绪价值'],
    accent: '#B45309', bg1: '#FFFBEB', bg2: '#FEF3C7',
  },
  {
    id: 'm7', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m7.jpg',
    name: '秦烈', archetype: '阳光健硕健身男神', rarity: 'SR', match: '95.6%',
    verdict: '荷尔蒙爆棚 · 绝对守护', stamp: '单手扛回家',
    quote: '“安全感拉满，逛街走累了我单手就能扛你回家！”',
    tags: ['#自律男神', '#男友力MAX', '#阳光硬朗'],
    accent: '#DC2626', bg1: '#FEF2F2', bg2: '#FEE2E2',
  },
  {
    id: 'm8', cat: 'male', catTag: '♂ 男神', catBg: 'rgba(37, 99, 235, 0.90)', src: './assets/m8.jpg',
    name: '凌霄', archetype: '舞台摇滚吉他男神', rarity: 'UR', match: '99.3%',
    verdict: '万众瞩目 · 偏爱唯一', stamp: '情歌专场',
    quote: '“聚光灯下万人尖叫，我的情歌永远只唱给你听。”',
    tags: ['#舞台王者', '#神颜主唱', '#浪漫封神'],
    accent: '#9333EA', bg1: '#FAF5FF', bg2: '#F3E8FF',
  },
  {
    id: 'm9', cat: 'egg', catTag: '👑 彩蛋', catBg: 'rgba(234, 88, 12, 0.92)', src: './assets/m9.jpg',
    name: '码神阿杰', archetype: '手搓金币暴富极客', rarity: 'EGG', match: '100%',
    verdict: '隐藏彩蛋 · 财富自由起飞!', stamp: '副卡管够',
    quote: '“代码刚写完公司上市了，副卡密码是你生日随便刷！”',
    tags: ['#隐藏彩蛋', '#暴富极客', '#全网锦鲤'],
    accent: '#D97706', bg1: '#FFFBEB', bg2: '#FEF3C7',
  },

  // ===================== 9 Anime & Classic Monster Icons (a1..a9) =====================
  {
    id: 'a1', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(234, 179, 8, 0.94)', src: './assets/a1.jpg',
    name: '电鼠皮卡', archetype: '十万伏特黄皮萌鼠', rarity: 'ACG', match: '100%',
    verdict: '童年顶流 · 终身免电费!', stamp: '十万伏特',
    quote: '“皮卡皮卡！手机没电贴贴一下，爱意十万伏特！”',
    tags: ['#口袋经典', '#行走的充电宝', '#萌翻全网'],
    accent: '#CA8A04', bg1: '#FEFCE8', bg2: '#FEF08A',
  },
  {
    id: 'a2', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(234, 179, 8, 0.94)', src: './assets/a2.jpg',
    name: '抱头呆鸭', archetype: '呆萌念力黄鸭鸭', rarity: 'ACG', match: '99.9%',
    verdict: '灵魂伴侣 · 一起发呆傻乐!', stamp: '脑袋空空',
    quote: '“嘎？？别问我在想啥，反正满脑子都是你（和头痛）！”',
    tags: ['#精神状态完美', '#呆萌爆表', '#念力护妻'],
    accent: '#0284C7', bg1: '#F0F9FF', bg2: '#BAE6FD',
  },
  {
    id: 'a3', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(234, 179, 8, 0.94)', src: './assets/a3.jpg',
    name: '圆肚大卡', archetype: '饭团嗜睡大肚萌兽', rarity: 'ACG', match: '98.8%',
    verdict: '顶级抱枕 · 躺平干饭王!', stamp: '软萌巨肚',
    quote: '“冬天暖床夏天当沙发，唯一要求：饭团管饱！”',
    tags: ['#超级大抱枕', '#干饭搭子', '#情绪稳定'],
    accent: '#0F766E', bg1: '#F0FDFA', bg2: '#CCFBF1',
  },
  {
    id: 'a4', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(234, 179, 8, 0.94)', src: './assets/a4.jpg',
    name: '火焰小龙', archetype: '炙热尾焰小喷火龙', rarity: 'ACG', match: '99.1%',
    verdict: '热血贴心 · 自带烧烤神器!', stamp: '火力全开',
    quote: '“手冷我给你烤火，饿了我现场喷火烤串！”',
    tags: ['#童年神兽', '#暖男天花板', '#未来可期'],
    accent: '#EA580C', bg1: '#FFF7ED', bg2: '#FED7AA',
  },
  {
    id: 'a5', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(139, 92, 246, 0.92)', src: './assets/a5.jpg',
    name: '零号机姬', archetype: '异世界白毛机甲战姬', rarity: 'UR', match: '99.8%',
    verdict: '次元破壁 · 战力宇宙第一!', stamp: '次元破壁',
    quote: '“战术扫描完毕：你的心动频率已超标，立刻绑定！”',
    tags: ['#白毛战姬', '#二次元老婆', '#战力天花板'],
    accent: '#0284C7', bg1: '#ECFEFF', bg2: '#CFFAFE',
  },
  {
    id: 'a6', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(139, 92, 246, 0.92)', src: './assets/a6.jpg',
    name: '夜咲喵', archetype: '哥特猫耳魔法小魔女', rarity: 'SSR', match: '98.5%',
    verdict: '魔法契约 · 专治不开心!', stamp: '魔法绑定',
    quote: '“喵呜~ 对你施展永恒幸运咒，以后只能看我一个哦！”',
    tags: ['#猫耳魔女', '#中二甜妹', '#二次元心动'],
    accent: '#7C3AED', bg1: '#FAF5FF', bg2: '#E9D5FF',
  },
  {
    id: 'a7', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(234, 179, 8, 0.94)', src: './assets/a7.jpg',
    name: '金发战神', archetype: '暴走金发赛亚战神', rarity: 'ACG', match: '999%!',
    verdict: '宇宙级安全感 · 谁敢欺负你?!', stamp: '战力破亿',
    quote: '“谁惹你不高兴？我直接爆气变身带他飞出银河系！”',
    tags: ['#热血童年', '#安全感溢出', '#全宇宙最强'],
    accent: '#D97706', bg1: '#FEFCE8', bg2: '#FDE047',
  },
  {
    id: 'a8', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(2, 132, 199, 0.92)', src: './assets/a8.jpg',
    name: '蓝胖时光猫', archetype: '四次元百宝袋蓝胖子', rarity: 'ACG', match: '1000%!',
    verdict: '人生外挂 · 任意门环游世界!', stamp: '百宝袋全归你',
    quote: '“想去哪直接开任意门！铜锣烧分你一半，烦恼全变没！”',
    tags: ['#全网最想要', '#任意门自由', '#童年白月光'],
    accent: '#0284C7', bg1: '#EFF6FF', bg2: '#BAE6FD',
  },
  {
    id: 'a9', cat: 'acg', catTag: '⚡ 次元', catBg: 'rgba(234, 179, 8, 0.94)', src: './assets/a9.jpg',
    name: '派大搭子', archetype: '海底翻汉堡方海绵', rarity: 'ACG', match: '99.5%',
    verdict: '顶级情绪价值 · 永不内耗!', stamp: '准备好了吗',
    quote: '“我准备好啦！每天给你做秘制蟹黄堡+吹一万个泡泡！”',
    tags: ['#快乐源泉', '#绝佳情绪价值', '#天天开心'],
    accent: '#CA8A04', bg1: '#ECFEFF', bg2: '#FEF08A',
  },

  // ===================== 9 Absurd Viral Meme Companions (c1..c9) =====================
  {
    id: 'c1', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(147, 51, 234, 0.94)', src: './assets/c1.jpg',
    name: '猩总·金刚', archetype: '西装玫瑰绅士大猩猩', rarity: 'ABS', match: '99.9%',
    verdict: '抽象霸总 · 这眼神谁顶得住?!', stamp: '抽象封神',
    quote: '“女人，这朵玫瑰送你。走，带你去帝国大厦顶楼看星星。”',
    tags: ['#西装暴徒', '#反差绅士', '#笑到打鸣'],
    accent: '#9333EA', bg1: '#FAF5FF', bg2: '#E9D5FF',
  },
  {
    id: 'c2', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(147, 51, 234, 0.94)', src: './assets/c2.jpg',
    name: '巴拉禅师', archetype: '泡温泉顶橘子卡皮巴拉', rarity: 'ABS', match: '100%',
    verdict: '佛系顶配 · 天塌下来也不急!', stamp: '情绪稳定王',
    quote: '“吵架？不存在的。来，头顶放个橘子一起泡汤吧。”',
    tags: ['#卡皮巴拉', '#绝世情绪稳定', '#佛系真爱'],
    accent: '#D97706', bg1: '#FFFBEB', bg2: '#FDE68A',
  },
  {
    id: 'c3', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(236, 72, 153, 0.92)', src: './assets/c3.jpg',
    name: '萨摩王子', archetype: '爱心墨镜叼玫瑰萨摩耶', rarity: 'ABS', match: '99.4%',
    verdict: '毛绒暴击 · 微笑天使求贴贴!', stamp: '帅狗求爱',
    quote: '“汪！墨镜戴好玫瑰叼牢，今晚能不能睡床中间？”',
    tags: ['#微笑天使', '#狗中潘安', '#毛绒治愈'],
    accent: '#EC4899', bg1: '#FFF1F2', bg2: '#FBCFE8',
  },
  {
    id: 'c4', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(16, 185, 129, 0.94)', src: './assets/c4.jpg',
    name: '外星小绿王', archetype: '开飞碟戴皇冠外星绿仔', rarity: 'ABS', match: '∞ 跨星系',
    verdict: '跨物种跨星系 · 彩礼送一颗星球!', stamp: '星际奇缘',
    quote: '“地球人你好！坐我的粉红飞碟兜风吗？不堵车！”',
    tags: ['#跨星系恋爱', '#飞碟接送', '#宇宙级抽象'],
    accent: '#059669', bg1: '#ECFDF5', bg2: '#A7F3D0',
  },
  {
    id: 'c5', cat: 'egg', catTag: '👑 暴富', catBg: 'rgba(234, 88, 12, 0.94)', src: './assets/c5.jpg',
    name: '招财金喵', archetype: '大金链墨镜暴富财神猫', rarity: 'EGG', match: '10000%!',
    verdict: '泼天富贵 · 谈什么恋爱直接发财!', stamp: '暴富真爱',
    quote: '“喵~ 别上班了！跟我在一起，金元宝每天往你兜里掉！”',
    tags: ['#暴富锦鲤', '#泼天富贵', '#全网接好运'],
    accent: '#DC2626', bg1: '#FEF2F2', bg2: '#FDE68A',
  },
  {
    id: 'c6', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(147, 51, 234, 0.94)', src: './assets/c6.jpg',
    name: '芭蕾猛豚', archetype: '穿纱裙八块腹肌粉猛猪', rarity: 'ABS', match: '101%!',
    verdict: '又萌又猛 · 谁见了都得愣三秒!', stamp: '离谱但上头',
    quote: '“别看我穿粉红芭蕾裙，一拳能把你的前任打上月球！”',
    tags: ['#肌肉甜心', '#抽象天花板', '#笑死在评论区'],
    accent: '#DB2777', bg1: '#FDF2F8', bg2: '#FBCFE8',
  },
  {
    id: 'c7', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(16, 185, 129, 0.94)', src: './assets/c7.jpg',
    name: '孤寡吉他蛙', archetype: '月下弹吉他忧郁大青蛙', rarity: 'ABS', match: '99.0%',
    verdict: '文艺深情 · 终于告别孤寡啦!', stamp: '不再孤寡',
    quote: '“呱~ 弹了三年孤寡情歌，终于等到你点下这一下！”',
    tags: ['#文艺青蛙', '#告别孤寡', '#月下浪漫'],
    accent: '#0F766E', bg1: '#ECFDF5', bg2: '#A7F3D0',
  },
  {
    id: 'c8', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(147, 51, 234, 0.94)', src: './assets/c8.jpg',
    name: '婚纱大白菜', archetype: '戴钻冕穿蕾丝婚纱大白菜', rarity: 'ABS', match: '100%',
    verdict: '绝世好白菜 · 终于被你拱到了!', stamp: '绝世好白菜',
    quote: '“全菜市场最水灵的钻冕白菜！含泪官宣：我愿意！”',
    tags: ['#好白菜归你了', '#全网爆笑', '#纯天然无公害'],
    accent: '#16A34A', bg1: '#F0FDF4', bg2: '#DCFCE7',
  },
  {
    id: 'c9', cat: 'abs', catTag: '🤡 抽象', catBg: 'rgba(234, 88, 12, 0.94)', src: './assets/c9.jpg',
    name: '圣光大鸡腿', archetype: '长翅膀自带圣光脆皮鸡腿', rarity: 'ABS', match: '9999%!',
    verdict: '终极真爱 · 爱情会走鸡腿永存!', stamp: '真香警告',
    quote: '“人可能会让你伤心，但外酥里嫩的圣光大鸡腿绝不会！”',
    tags: ['#吃货真爱', '#自带圣光', '#绝对不背叛'],
    accent: '#D97706', bg1: '#FFFBEB', bg2: '#FDE68A',
  },
];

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
    'base:click', 'base:win', 'base:coin', 'base:giggle', 'base:boing', 'base:pop',
  ]);

  // Preload all 36 portraits seamlessly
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

  // Juice & FX
  let flashAlpha = 0;
  let cardPop = 0;
  let stampScale = 0;
  let shockwaveR = 0;
  let shockwaveAlpha = 0;
  let shockwave2R = 0;
  let shockwave2Alpha = 0;
  let revealEase = 0;
  let shakeAmp = 0;
  const unlockedSet = new Set();
  const particles = [];
  const bgBokeh = [];

  for (let i = 0; i < 20; i++) {
    bgBokeh.push({
      x: Math.random(),
      y: Math.random(),
      s: 9 + Math.random() * 16,
      vy: 0.016 + Math.random() * 0.026,
      sway: Math.random() * Math.PI * 2,
      alpha: 0.08 + Math.random() * 0.14,
      kind: i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'star' : 'orb',
      color: i % 4 === 0 ? '#F43F5E' : i % 4 === 1 ? '#A855F7' : i % 4 === 2 ? '#F59E0B' : '#38BDF8',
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

  // Always pure chaotic mixed-all pool: interleaves Female -> ACG -> Male -> Absurd Meme!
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
    // Generous fun balance so players regularly hit hilarious Absurd Memes, ACG Classics & Gorgeous Humans!
    const weights = list.map((p) => {
      if (p.rarity === 'ABS') return 1.45;
      if (p.rarity === 'ACG') return 1.35;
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

  function startFlashing() {
    rebuildPool();
    phase = 'flash';
    phaseT = 0;
    flipTimer = 0;
    flipCount = 0;
    targetPartner = null;
    revealEase = 0;
    cardPop = 0;
    stampScale = 0;
    flashAlpha = 0;
    shockwaveAlpha = 0;
    shockwave2Alpha = 0;
    shakeAmp = 0;
    particles.length = 0;
  }

  function spawnConfetti(cx, cy, rarity) {
    const palette = rarity === 'ABS'
      ? ['#A855F7', '#EC4899', '#FACC15', '#22D3EE', '#4ADE80', '#FFFFFF']
      : rarity === 'ACG'
        ? ['#38BDF8', '#FACC15', '#FB923C', '#818CF8', '#FFFFFF']
        : rarity === 'EGG'
          ? ['#FACC15', '#F97316', '#EF4444', '#FEF08A', '#FFFFFF']
          : ['#F43F5E', '#EC4899', '#FBBF24', '#FB7185', '#C084FC', '#FFFFFF'];

    for (let i = 0; i < 54; i++) {
      const ang = (Math.PI * 2 * i) / 54 + (Math.random() - 0.5) * 0.25;
      const spd = 120 + Math.random() * 290;
      particles.push({
        x: cx + (Math.random() - 0.5) * 34,
        y: cy + (Math.random() - 0.5) * 34,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 110,
        size: 5 + Math.random() * 7.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        life: 0.95 + Math.random() * 0.75,
        maxLife: 1.65,
        color: palette[i % palette.length],
        kind: i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'star' : 'confetti',
      });
    }
  }

  function triggerTap() {
    if (phase === 'flash') {
      phase = 'lock';
      phaseT = 0;
      targetPartner = pickFinalPartner();
      lastPickedId = targetPartner.id;

      // 5 rhythmic decelerating slot ticks landing cleanly on targetPartner
      const targetIdx = Math.max(0, pool.findIndex((p) => p.id === targetPartner.id));
      lockSteps = [0.044, 0.064, 0.090, 0.125, 0.165];
      lockStepIdx = 0;
      lockStepTimer = 0;
      cursor = (targetIdx - lockSteps.length + pool.length * 10) % pool.length;

      flashAlpha = 0.42;
      audio.play('slowmo_whoosh', 0.74, 1.18);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.34) {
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
      if (b.y < -0.08) {
        b.y = 1.08;
        b.x = Math.random();
      }
    }

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 2.5);
    if (cardPop > 0) cardPop = Math.max(0, cardPop - step * 3.6);
    if (beatPulse > 0) beatPulse = Math.max(0, beatPulse - step * 6.5);
    if (shakeAmp > 0) shakeAmp = Math.max(0, shakeAmp - step * 26);
    if (shockwaveAlpha > 0) {
      shockwaveR += step * 520;
      shockwaveAlpha = Math.max(0, shockwaveAlpha - step * 1.85);
    }
    if (shockwave2Alpha > 0) {
      shockwave2R += step * 360;
      shockwave2Alpha = Math.max(0, shockwave2Alpha - step * 1.45);
    }

    if (phase === 'flash') {
      flipTimer += step;
      const interval = isFeed ? 0.068 : 0.058; // ~17.2 portraits/sec crisp chaotic rhythm!
      if (flipTimer >= interval) {
        flipTimer -= interval;
        cursor = (cursor + 1) % pool.length;
        flipCount++;
        beatPulse = 1.0;
        if (!isFeed && flipCount % 3 === 0) {
          audio.play('clock_tick', 0.26, 1.08 + (flipCount % 4) * 0.08);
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
          // BOOM — LOCKED IN!
          phase = 'result';
          phaseT = 0;
          unlockedSet.add(targetPartner.id);
          flashAlpha = 0.88;
          cardPop = 1.0;
          stampScale = 1.0;
          shakeAmp = targetPartner.rarity === 'ABS' || targetPartner.rarity === 'EGG' ? 9 : 6;
          shockwaveR = 36;
          shockwaveAlpha = 0.95;
          shockwave2R = 16;
          shockwave2Alpha = 0.72;
          const cx = lastLayout ? lastLayout.cardCx : 195;
          const cy = lastLayout ? lastLayout.cardCy : 275;
          spawnConfetti(cx, cy, targetPartner.rarity);

          if (targetPartner.rarity === 'ABS') {
            audio.play('base:boing', 0.85, 1.06);
            setTimeout(() => audio.play('base:giggle', 0.72, 1.04), 120);
          } else if (targetPartner.rarity === 'EGG') {
            audio.play('base:coin', 0.88, 1.0);
            setTimeout(() => audio.play('jade_jackpot', 0.78, 1.08), 110);
          } else if (targetPartner.rarity === 'ACG' || targetPartner.rarity === 'UR') {
            audio.play('jade_jackpot', 0.88, 1.04);
          } else {
            audio.play('base:win', 0.78, 1.06);
          }
        } else {
          audio.play('clock_tick', 0.56, 1.0 + lockStepIdx * 0.11);
        }
      }
    } else if (phase === 'result') {
      revealEase = clamp(phaseT / 0.28, 0, 1);
      if (stampScale > 0) stampScale = Math.max(0, stampScale - step * 4.5);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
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

  function drawStarPath(ctx, x, y, r) {
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * 4 * Math.PI) / 5 - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawPortraitCard(ctx, partner, cx, cy, photoS, opts = {}) {
    const {
      scale = 1,
      rot = 0,
      alpha = 1,
      caption = '',
      borderColor = '#FFFFFF',
      glowColor = 'rgba(244, 63, 94, 0.26)',
      showShutterMarks = false,
      badge = null,
      showStamp = false,
    } = opts;

    const pad = Math.round(photoS * 0.044);
    const captionH = Math.round(photoS * 0.185);
    const cardW = photoS + pad * 2;
    const cardH = photoS + pad + captionH;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Rich layered studio shadow
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Subtle ivory-paper bevel + outer colored border
    roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 22);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    // Inner clipped square portrait
    const px = -photoS * 0.5;
    const py = -cardH * 0.5 + pad;
    ctx.save();
    roundRectPath(ctx, px, py, photoS, photoS, 15);
    ctx.clip();

    const img = images.get(partner.id);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, px, py, photoS, photoS);
    } else {
      const g = ctx.createLinearGradient(px, py, px + photoS, py + photoS);
      g.addColorStop(0, partner.bg1 || '#FCE7F3');
      g.addColorStop(1, partner.bg2 || '#FFFFFF');
      ctx.fillStyle = g;
      ctx.fillRect(px, py, photoS, photoS);
    }

    // Editorial diagonal light sheen
    const sheen = ctx.createLinearGradient(px, py, px + photoS * 0.65, py + photoS * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(px, py, photoS, photoS);

    // Subtle lower edge vignette for crisp depth
    const vig = ctx.createLinearGradient(0, py + photoS * 0.72, 0, py + photoS);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(15,23,42,0.16)');
    ctx.fillStyle = vig;
    ctx.fillRect(px, py + photoS * 0.72, photoS, photoS * 0.28);

    // Camera viewfinder brackets + live category flash chip while spinning!
    if (showShutterMarks) {
      const m = 11;
      const len = 18;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + m, py + m + len); ctx.lineTo(px + m, py + m); ctx.lineTo(px + m + len, py + m);
      ctx.moveTo(px + photoS - m - len, py + m); ctx.lineTo(px + photoS - m, py + m); ctx.lineTo(px + photoS - m, py + m + len);
      ctx.moveTo(px + m, py + photoS - m - len); ctx.lineTo(px + m, py + photoS - m); ctx.lineTo(px + m + len, py + photoS - m);
      ctx.moveTo(px + photoS - m - len, py + photoS - m); ctx.lineTo(px + photoS - m, py + photoS - m); ctx.lineTo(px + photoS - m, py + photoS - m - len);
      ctx.stroke();

      // Category chip top-right (`♀ 女神` / `♂ 男神` / `⚡ 次元` / `🤡 抽象` / `👑 彩蛋`)
      roundRectPath(ctx, px + photoS - 72, py + 10, 62, 23, 11.5);
      ctx.fillStyle = partner.catBg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      fillFittedText(ctx, partner.catTag, px + photoS - 41, py + 21.5, 56, 11.2, {
        weight: 900,
        color: '#FFFFFF',
      });
    }

    // Rarity foil pill top-left on locked result (never touches face!)
    if (badge) {
      const bw = 72;
      const bh = 25;
      roundRectPath(ctx, px + 8, py + 8, bw, bh, 12.5);
      const bg = ctx.createLinearGradient(px + 8, py + 8, px + 8 + bw, py + 8 + bh);
      bg.addColorStop(0, badge.bg1);
      bg.addColorStop(1, badge.bg2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      fillFittedText(ctx, badge.label, px + 8 + bw * 0.5, py + 20.5, bw - 8, 12, {
        weight: 900,
        color: '#FFFFFF',
      });
    }

    ctx.restore(); // end clip

    // Polaroid caption strip
    const capY = py + photoS + captionH * 0.5;
    fillFittedText(ctx, caption, 0, capY, cardW - 18, 15.2, {
      weight: 900,
      color: '#111827',
    });

    // Dynamic angled foil stamp slamming onto bottom-right corner on lock-in!
    if (showStamp && partner.stamp) {
      ctx.save();
      const s = 1 + stampScale * 0.75;
      ctx.translate(cardW * 0.34, py + photoS - 18);
      ctx.rotate(-0.18);
      ctx.scale(s, s);
      const sw = 82;
      const sh = 26;
      roundRectPath(ctx, -sw * 0.5, -sh * 0.5, sw, sh, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = partner.accent;
      ctx.stroke();
      fillFittedText(ctx, partner.stamp, 0, 0.5, sw - 10, 12.2, {
        weight: 900,
        color: partner.accent,
      });
      ctx.restore();
    }

    ctx.restore();
    return { cardW, cardH };
  }

  function wrapLines(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return [text];
    const chars = Array.from(text);
    const lines = [];
    let cur = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    // Avoid orphan 1-3 char / punctuation tail on line 2 by pulling 2 chars cleanly down
    if (lines.length === 2 && Array.from(lines[1]).length <= 3) {
      const a = Array.from(lines[0]);
      if (a.length > 6) {
        const moved = a.splice(a.length - 3, 3).join('');
        lines[0] = a.join('');
        lines[1] = moved + lines[1];
      }
    }
    return lines;
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const availH = safe.bottom - safe.top;
    const curPartner = pool[cursor] || PARTNERS[0];
    const prevPartner = pool[(cursor - 1 + pool.length) % pool.length] || PARTNERS[1];
    const nextPartner = pool[(cursor + 1) % pool.length] || PARTNERS[2];

    // 1. Dynamic Studio Gradient Backdrop (reacts to locked companion mood!)
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (phase === 'result' && targetPartner) {
      bg.addColorStop(0, targetPartner.bg1 || '#FFF5F7');
      bg.addColorStop(0.55, targetPartner.bg2 || '#FCE7F3');
      bg.addColorStop(1, '#FFFFFF');
    } else {
      bg.addColorStop(0, '#FFF5F7');
      bg.addColorStop(0.45, '#FCE7F3');
      bg.addColorStop(1, '#EFF6FF');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm radial studio spotlight
    const rad = ctx.createRadialGradient(cx, safe.top + availH * 0.42, 16, cx, safe.top + availH * 0.42, w * 0.78);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Floating soft bokeh hearts & stars
    for (const b of bgBokeh) {
      const bx = b.x * w + Math.sin(elapsed * 1.4 + b.sway) * 14;
      const by = b.y * h;
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = b.color;
      if (b.kind === 'heart') {
        drawHeartPath(ctx, bx, by, b.s);
        ctx.fill();
      } else if (b.kind === 'star') {
        drawStarPath(ctx, bx, by, b.s * 0.65);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, b.s * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Screen shake transform on lock-in impact
    ctx.save();
    if (shakeAmp > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp);
    }

    // 2. Generous Editorial Layout (even bigger portrait now that gender pills are removed!)
    const topContentY = opts.topContentY != null ? opts.topContentY : safe.top + 58;
    const bottomLimitY = opts.bottomLimitY != null ? opts.bottomLimitY : safe.bottom - 66;
    const usableH = Math.max(250, bottomLimitY - topContentY);

    const photoS = Math.round(clamp(
      Math.min(w * (isFeed ? 0.57 : 0.65), usableH * (phase === 'result' ? 0.52 : 0.57)),
      160,
      258,
    ));
    const pad = Math.round(photoS * 0.044);
    const captionH = Math.round(photoS * 0.185);
    const cardH = photoS + pad + captionH;

    const restCy = topContentY + usableH * 0.47;
    const resultCy = topContentY + 30 + cardH * 0.5;
    const easeOut = 1 - Math.pow(1 - revealEase, 3);
    const cardCy = restCy + (resultCy - restCy) * easeOut;

    // 3. Rotating Energy Sunburst + Rhythmic Pulse Ring + Peeking Side Deck!
    if (phase === 'flash' || phase === 'lock') {
      ctx.save();
      ctx.translate(cx, cardCy);
      ctx.rotate(elapsed * (phase === 'flash' ? 1.15 : 0.38));
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-16, -photoS * 1.05);
        ctx.lineTo(16, -photoS * 1.05);
        ctx.closePath();
        ctx.fillStyle = i % 3 === 0
          ? 'rgba(236, 72, 153, 0.09)'
          : i % 3 === 1
            ? 'rgba(168, 85, 247, 0.08)'
            : 'rgba(250, 204, 21, 0.09)';
        ctx.fill();
      }
      ctx.restore();

      // Beat-synced luminous ring behind card
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cardCy, photoS * 0.62 + beatPulse * 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(236, 72, 153, ${(0.14 + beatPulse * 0.22).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();

      // Peeking left & right neighbor cards whipping by!
      const sideOffset = photoS * 0.56;
      drawPortraitCard(ctx, prevPartner, cx - sideOffset, cardCy + 12, photoS, {
        scale: 0.72,
        rot: -0.14,
        alpha: 0.56,
        caption: prevPartner.archetype,
        borderColor: 'rgba(255,255,255,0.88)',
        glowColor: 'rgba(236,72,153,0.12)',
      });
      drawPortraitCard(ctx, nextPartner, cx + sideOffset, cardCy + 12, photoS, {
        scale: 0.72,
        rot: 0.14,
        alpha: 0.56,
        caption: nextPartner.archetype,
        borderColor: 'rgba(255,255,255,0.88)',
        glowColor: 'rgba(139,92,246,0.12)',
      });
    } else if (phase === 'result' && targetPartner) {
      // Majestic rotating halo behind locked soulmate!
      ctx.save();
      ctx.translate(cx, cardCy);
      ctx.rotate(elapsed * 0.35);
      for (let i = 0; i < 16; i++) {
        ctx.rotate((Math.PI * 2) / 16);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -photoS * 0.92);
        ctx.lineTo(14, -photoS * 0.92);
        ctx.closePath();
        ctx.fillStyle = targetPartner.rarity === 'ABS'
          ? (i % 2 === 0 ? 'rgba(168, 85, 247, 0.12)' : 'rgba(236, 72, 153, 0.10)')
          : 'rgba(250, 204, 21, 0.13)';
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Dual Concentric Shockwaves on Lock-In
    if (shockwaveAlpha > 0) {
      const rStyle = targetPartner ? RARITY_STYLE[targetPartner.rarity] : RARITY_STYLE.SSR;
      ctx.save();
      ctx.globalAlpha = shockwaveAlpha;
      ctx.beginPath();
      ctx.arc(cx, cardCy, shockwaveR, 0, Math.PI * 2);
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = rStyle.ring;
      ctx.stroke();
      ctx.restore();
    }
    if (shockwave2Alpha > 0) {
      ctx.save();
      ctx.globalAlpha = shockwave2Alpha;
      ctx.beginPath();
      ctx.arc(cx, cardCy, shockwave2R, 0, Math.PI * 2);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();
    }

    // 5. Crisp Headline cleanly above Polaroid
    const headY = topContentY + 8;
    if (phase === 'flash') {
      fillFittedText(ctx, '⚡ 男女神 × 二次元 × 抽象万物 狂闪中！', cx, headY, w - 24, isFeed ? 14 : 15.2, {
        weight: 900,
        color: '#BE185D',
      });
    } else if (phase === 'lock') {
      fillFittedText(ctx, '📸 咔嚓定格！TA 究竟是神仙还是抽象?!', cx, headY, w - 24, 15, {
        weight: 900,
        color: '#EA580C',
      });
    } else if (targetPartner) {
      const titleLine = targetPartner.rarity === 'ABS'
        ? '🤣 恭喜官宣！抽中全网爆笑抽象伴侣！'
        : targetPartner.rarity === 'ACG'
          ? '⚡ 次元壁碎了！童年经典奔你而来！'
          : targetPartner.rarity === 'EGG'
            ? '👑 欧皇附体！触发隐藏财富自由彩蛋！'
            : '💘 官宣成功！这就是你的命中伴侣！';
      fillFittedText(ctx, titleLine, cx, headY, w - 24, isFeed ? 14.2 : 15.5, {
        weight: 900,
        color: targetPartner.accent,
      });
    }

    // 6. Central Hero Polaroid Card
    const pulseScale = phase === 'flash'
      ? 1 + beatPulse * 0.024
      : phase === 'result'
        ? 1 + cardPop * 0.14
        : 1.035;
    const cardRot = phase === 'flash' ? Math.sin(elapsed * 22) * 0.02 : 0;
    const rStyle = phase === 'result' && targetPartner ? RARITY_STYLE[targetPartner.rarity] : null;
    const displayPartner = phase === 'result' && targetPartner ? targetPartner : curPartner;
    const captionText = phase === 'result' && targetPartner
      ? `${targetPartner.archetype} · ${targetPartner.name}`
      : `⚡ 匹配中… ${curPartner.catTag} ${curPartner.archetype}`;

    drawPortraitCard(ctx, displayPartner, cx, cardCy, photoS, {
      scale: pulseScale,
      rot: cardRot,
      alpha: 1,
      caption: captionText,
      borderColor: rStyle ? rStyle.ring : '#FFFFFF',
      glowColor: rStyle ? 'rgba(236, 72, 153, 0.34)' : 'rgba(244, 63, 94, 0.25)',
      showShutterMarks: phase !== 'result',
      badge: rStyle,
      showStamp: phase === 'result' && revealEase > 0.35,
    });

    // 7. Destiny Official Announcement Card strictly BELOW Polaroid
    const cardBottomY = cardCy + cardH * 0.5;
    if (phase === 'result' && targetPartner && revealEase > 0.05) {
      const infoTop = cardBottomY + 12;
      const infoH = Math.min(isFeed ? 104 : 132, Math.max(92, bottomLimitY - infoTop - 8));
      const infoW = Math.min(w - 28, 348);
      const infoX = (w - infoW) * 0.5;

      ctx.save();
      ctx.globalAlpha = easeOut;
      ctx.translate(0, (1 - easeOut) * 20);

      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      roundRectPath(ctx, infoX, infoTop, infoW, infoH, 18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.restore();

      roundRectPath(ctx, infoX, infoTop, infoW, infoH, 18);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = targetPartner.accent;
      ctx.stroke();

      // Row 1: Match % + Verdict
      fillFittedText(
        ctx,
        `💘 契合度 ${targetPartner.match}  ·  ${targetPartner.verdict}`,
        cx,
        infoTop + 23,
        infoW - 22,
        isFeed ? 13.5 : 14.8,
        { weight: 900, color: targetPartner.accent },
      );

      // Subtle divider
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(infoX + 18, infoTop + 40);
      ctx.lineTo(infoX + infoW - 18, infoTop + 40);
      ctx.stroke();

      // Row 2: Punchy 1-2 line quote
      ctx.font = `700 ${isFeed ? 12.5 : 13.8}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const lines = wrapLines(ctx, targetPartner.quote, infoW - 28);
      const quoteStartY = infoTop + (lines.length > 1 ? 58 : 66);
      ctx.fillStyle = '#1F2937';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < Math.min(2, lines.length); i++) {
        ctx.fillText(lines[i], cx, quoteStartY + i * 20);
      }

      // Row 3: Viral hashtags
      if (infoH >= 110) {
        fillFittedText(ctx, targetPartner.tags.join('   '), cx, infoTop + infoH - 18, infoW - 24, 11.8, {
          weight: 800,
          color: '#9D174D',
        });
      }

      ctx.restore();
    } else if (phase === 'flash' && !isFeed) {
      // Rhythmic live equalizer + blind-box teaser below card
      const tipY = Math.min(bottomLimitY - 12, cardBottomY + 42);
      const eqW = 8;
      for (let b = -4; b <= 4; b++) {
        const bh = 6 + Math.abs(Math.sin(elapsed * 14 + b * 0.85)) * 11;
        ctx.fillStyle = b % 2 === 0 ? '#EC4899' : '#A855F7';
        roundRectPath(ctx, cx + b * 12 - eqW * 0.5, tipY - 22 - bh * 0.5, 5, bh, 2.5);
        ctx.fill();
      }
      fillFittedText(
        ctx,
        '36 位男女神 / 二次元 / 神奇萌宠 / 抽象万物 盲盒混闪！',
        cx,
        tipY + 4,
        w - 28,
        12.5,
        { weight: 900, color: '#9D174D' },
      );
    }

    // 8. Celebration Particles
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'heart') {
        drawHeartPath(ctx, 0, 0, p.size * 1.45);
        ctx.fill();
      } else if (p.kind === 'star') {
        drawStarPath(ctx, 0, 0, p.size * 0.92);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.65, -p.size * 0.35, p.size * 1.3, p.size * 0.7);
      }
      ctx.restore();
    }

    ctx.restore(); // end shake

    // 9. Crisp Camera Shutter Flash
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    return { cardCx: cx, cardCy, cardBottomY, photoS };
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
