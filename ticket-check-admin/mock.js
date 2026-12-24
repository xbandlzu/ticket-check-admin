/* 检票中台 · Mock 数据（无后端，全部本地内存） */
window.MOCK = {

  theaters: ['北京保利票务发展有限公司-剧院', '深圳文体中心-剧院'],
  venues: ['大剧场', '歌剧厅', '音乐厅'],
  halls: ['大剧场-主厅', '大剧场-小剧场', '歌剧厅-池座'],
  certTypeList: ['身份证', '军官证', '士兵证', '护照', '教育id', '台胞证', '社保卡', '其他'],

  /* 证件级别由演职公司管理，只保留级别名称；有效期属于人员档案，通道规则在入口、设备在入口 */
  /* 证件级别只定义级别名称：有效期在人员档案上，级别不重复记 */
  certLevels: [
    { code:'LV-01', company:'星海舞美有限公司', name:'一级证件', op:'Allochen', opTime:'2026-03-10 15:40' },
    { code:'LV-02', company:'星海舞美有限公司', name:'二级证件', op:'Allochen', opTime:'2026-03-10 15:42' },
    { code:'LV-03', company:'城市芭蕾舞团', name:'一级证件', op:'王敏', opTime:'2026-03-11 09:20' },
    { code:'LV-04', company:'城市芭蕾舞团', name:'临时证件', op:'王敏', opTime:'2026-06-01 10:05' },
    { code:'LV-05', company:'临时装卸队', name:'临时证件', op:'赵强', opTime:'2026-06-02 08:30' }
  ],

  /* link 表示这台设备能验什么，单选三值，互斥 */
  devices: [
    { code:'GT-A01', mac:'8C:16:45:2A:11:01', name:'一层东侧闸机 1', type:'三方闸机', vendor:'凯斯',
      theater:'北京保利票务发展有限公司-剧院', link:'验票+演职人员', mode:'双向', axle:'自动 / 人工',
      firmware:'2.3.1', autoUpgrade:true, partner:'深圳文体', baidu:'',
      online:'在线', status:'开通', op:'Allochen | 陈岩', opTime:'2026-10-27 15:31' },
    { code:'GT-A02', mac:'8C:16:45:2A:11:02', name:'一层东侧闸机 2', type:'三方闸机', vendor:'凯斯',
      theater:'北京保利票务发展有限公司-剧院', link:'仅验票', mode:'仅供入场', axle:'自动 / 人工',
      firmware:'2.3.1', autoUpgrade:true, partner:'深圳文体', baidu:'',
      online:'在线', status:'开通', op:'pwwell | 王文龙', opTime:'2026-08-05 15:12' },
    { code:'PDA-011', mac:'A4:11:9F:03:55:11', name:'40凯斯内置检票闸机', type:'闸机', vendor:'凯斯',
      theater:'北京保利票务发展有限公司-剧院', link:'验票+演职人员', mode:'双向', axle:'常开',
      firmware:'2.3.1', autoUpgrade:false, partner:'—', baidu:'',
      online:'断网', status:'开通', op:'pwwell | 王文龙', opTime:'2026-07-24 09:05' },
    { code:'PDA-012', mac:'A4:11:9F:03:55:12', name:'14-0D-9C-71-08-D9', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅演职人员', mode:'双向', axle:'常开',
      firmware:'1.0.0', autoUpgrade:false, partner:'—', baidu:'',
      online:'断网', status:'开通', op:'Allochen | 陈岩', opTime:'2026-06-16 15:31' },
    { code:'GT-B01', mac:'8C:16:45:2B:22:01', name:'未配置 14-0D-9C-0B-8-7F', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅验票', mode:'仅供入场', axle:'自动 / 人工',
      firmware:'1.0.0', autoUpgrade:false, partner:'—', baidu:'',
      online:'断网', status:'开通', op:'pwwell | 王文龙', opTime:'2026-08-05 15:14' },
    { code:'GT-B02', mac:'8C:16:45:2B:22:02', name:'已配置 14-0D-9C-0D-A-6A', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅验票', mode:'仅供入场', axle:'自动 / 人工',
      firmware:'1.0.0', autoUpgrade:true, partner:'—', baidu:'',
      online:'断网', status:'开通', op:'Allochen | 陈岩', opTime:'2026-06-17 09:31' },
    { code:'PDA-021', mac:'A4:11:9F:03:66:21', name:'新设备pda', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅验票', mode:'双向', axle:'常开',
      firmware:'1.0.0', autoUpgrade:true, partner:'—', baidu:'',
      online:'断网', status:'开通', op:'Allochen | 陈岩', opTime:'2026-06-09 15:10' },
    { code:'PDA-022', mac:'A4:11:9F:03:66:22', name:'ASDASSSS', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅过机', mode:'双向', axle:'常开',
      firmware:'1.0.0', autoUpgrade:true, partner:'—', baidu:'',
      online:'断网', status:'开通', op:'pwwell | 王文龙', opTime:'2026-04-04 16:12' },
    { code:'PDA-023', mac:'A4:11:9F:03:66:23', name:'pda新新', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅演职人员', mode:'双向', axle:'常开',
      firmware:'—', autoUpgrade:false, partner:'—', baidu:'',
      online:'在线', status:'未开通', op:'ly3 | 刘洋', opTime:'2025-11-25 18:13' },
    { code:'PDA-024', mac:'A4:11:9F:03:66:24', name:'后台过机 PDA 2', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅过机', mode:'双向', axle:'常开',
      firmware:'1.0.0', autoUpgrade:false, partner:'—', baidu:'',
      online:'在线', status:'开通', op:'pwwell | 王文龙', opTime:'2026-12-21 10:20' },
    { code:'PDA-025', mac:'A4:11:9F:03:66:25', name:'新到货 PDA（未绑定规则）', type:'PDA', vendor:'自有',
      theater:'北京保利票务发展有限公司-剧院', link:'仅验票', mode:'双向', axle:'常开',
      firmware:'1.0.0', autoUpgrade:true, partner:'—', baidu:'',
      online:'断网', status:'未开通', op:'Allochen | 陈岩', opTime:'2026-12-22 09:10' }
  ],

  firmware: [
    { ver:'1.10', type:'手机', link:'https://testcdn.poly.cn/apk/516821042b/24a8d9a2b3c', note:'判',
      op:'Allochen | 陈岩', opTime:'2023-08-17 17:02:32' },
    { ver:'5.5', type:'手机', link:'https://testcdn.poly.cn/apk/app-product-release(5).apk', note:'城',
      op:'zhangwb | zhangwb', opTime:'2023-02-06 10:53:30' },
    { ver:'1.11121', type:'PDA', link:'https://testcdn.poly.cn/apk/6be19a4b/248caf5c807083', note:'二位',
      op:'Allochen | 陈岩', opTime:'2023-01-06 17:58:48' },
    { ver:'1.6', type:'手机', link:'https://testcdn.poly.cn/apk/e1e7a2cf83', note:'6',
      op:'zx | 周旭', opTime:'2023-01-06 10:36:03' },
    { ver:'5.5', type:'PDA', link:'https://testcdn.poly.cn/apk/3065aa887b/e43a799b82d03', note:'',
      op:'pwb|m | 鲍丽好', opTime:'2023-01-06 10:34:28' },
    { ver:'2.3.1', type:'闸机', link:'https://testcdn.poly.cn/apk/k3-2.3.1.apk', note:'修复离线补传丢包',
      op:'zx | 周旭', opTime:'2026-11-28 14:20:11' },
    { ver:'1.8.4', type:'PDA', link:'https://testcdn.poly.cn/apk/pda-1.8.4.apk', note:'优化弱网扫码速度',
      op:'Allochen | 陈岩', opTime:'2026-11-02 09:41:50' }
  ],

  /* 检票账号 = 手机端登录账号，也是通过记录里的操作人。账号本身不带任何场次权限，
     只在检票规则的「可检账号」里被引用；机构里新增账号不会自动获得权限。 */
  checkAccounts: [
    { account:'zhangqiang', name:'张强', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'limin', name:'李敏', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'wangzhi', name:'王志', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'liumin', name:'刘敏', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'zhaoqiang', name:'赵强', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'chenyan', name:'陈岩', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'wangwenlong', name:'王文龙', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'启用' },
    { account:'zhoumin', name:'周敏', theater:'北京保利票务发展有限公司-剧院', client:'手机端', status:'停用' }
  ],

  /* 规则是唯一配置单元，按设备能验什么分三类：
     检票规则 = 入口（名称 / 通道类型 / 空间规则）+ 策略（时间窗 / 校验强度 / 账号范围）+ 项目或场次 + 票种与次数；
     演职规则 = 公司（可多选）；过机规则 = 过机模式。
     入口与策略直接内联在规则里，不再有独立的入口列表与策略列表。
     规则侧关联设备（可多台），设备侧不存规则编号：一台设备只能被一条规则选中，
     归属只由 rule.devices 一处表达，设备页的「所属规则」由它反查。 */
  rules: [
    { code:'RC-001', kind:'检票', name:'东入口 · 新年音乐会 12-20', status:'启用', updated:'2026-12-10 14:22',
      project:'新年音乐会', session:'SE-012', round:'首次入场',
      entrance:{ name:'东入口', channelType:'观众通道', venue:'大剧场', hall:'大剧场-主厅', zone:'A 区', floor:'1F',
        rowPrefixMode:'不限', rowPrefixValue:'', rowSuffixMode:'不包括', rowSuffixValue:'9', parity:'仅单号' },
      strategy:{ timeMode:'跟随演出', before:60, after:15, level:'票 + 身份证 + 人脸', unbound:'拒绝入场', hitPriority:'按场次编号顺序',
        accMode:'限定账号', accounts:['zhangqiang', 'limin', 'wangzhi'] },
      ticketMode:'限定',
      tickets:[{ tt:'TT-01', times:2 }, { tt:'TT-02', times:1 }, { tt:'TT-03', times:1 }, { tt:'TT-04', times:1 }, { tt:'TT-10', times:1 }],
      limit:1, countMode:'自有设备计入，三方闸机不计入', settle:true, devices:['GT-A02', 'PDA-021'] },
    { code:'RC-002', kind:'检票', name:'贵宾入口 · 内场复检', status:'启用', updated:'2026-12-10 14:24',
      project:'新年音乐会', session:'SE-012', round:'内场复检',
      entrance:{ name:'贵宾入口', channelType:'混合通道', identityPriority:'按照提示进行选择', venue:'大剧场', hall:'大剧场-小剧场', zone:'VIP 区', floor:'1F',        rowPrefixMode:'不限', rowPrefixValue:'', rowSuffixMode:'不限', rowSuffixValue:'', parity:'不限' },
      strategy:{ timeMode:'跟随演出', before:45, after:10, level:'票 + 身份证', unbound:'拒绝入场', hitPriority:'最近开场优先',
        accMode:'限定账号', accounts:['zhangqiang', 'limin', 'wangzhi'] },
      ticketMode:'限定', tickets:[{ tt:'TT-01', times:1 }, { tt:'TT-10', times:1 }],
      limit:2, countMode:'自有设备计入，三方闸机不计入', settle:false, devices:['PDA-011'],
      staffGroups:['城市芭蕾舞团', '星海舞美有限公司'] },
    { code:'RC-003', kind:'检票', name:'贵宾入口 · 新年音乐会（项目级）', status:'启用', updated:'2026-12-08 09:31',
      project:'新年音乐会', session:'', round:'全场通用',
      entrance:{ name:'贵宾入口', channelType:'混合通道', venue:'大剧场', hall:'大剧场-小剧场', zone:'VIP 区', floor:'1F',
        rowPrefixMode:'不限', rowPrefixValue:'', rowSuffixMode:'不限', rowSuffixValue:'', parity:'不限' },
      strategy:{ timeMode:'跟随演出', before:90, after:20, level:'票 + 身份证', unbound:'允许现场绑定', hitPriority:'按照提示进行选择',
        accMode:'限定账号', accounts:['chenyan', 'wangwenlong'] },
      ticketMode:'不限', tickets:[], limit:1, countMode:'自有设备与三方闸机都计入', settle:true, devices:['GT-A01'],
      staffGroups:['星海舞美有限公司'] },
    { code:'RC-004', kind:'检票', name:'西入口 · 天鹅湖', status:'停用', updated:'2026-12-05 16:07',
      project:'天鹅湖', session:'SE-020', round:'首次入场',
      entrance:{ name:'西入口', channelType:'观众通道', venue:'大剧场', hall:'大剧场-主厅', zone:'B 区', floor:'2F',
        rowPrefixMode:'不包括', rowPrefixValue:'9', rowSuffixMode:'不限', rowSuffixValue:'', parity:'仅双号' },
      strategy:{ timeMode:'跟随演出', before:100, after:25, level:'仅验票码', unbound:'允许现场绑定', hitPriority:'最近开场优先',
        accMode:'不限账号', accounts:[] },
      ticketMode:'不限', tickets:[], limit:1, countMode:'自有设备与三方闸机都计入', settle:true, devices:['GT-B01'] },
    { code:'RC-005', kind:'检票', name:'东入口 · 新年音乐会 12-21', status:'启用', updated:'2026-12-01 09:40',
      project:'新年音乐会', session:'SE-013', round:'首次入场',
      entrance:{ name:'东入口', channelType:'观众通道', venue:'大剧场', hall:'大剧场-主厅', zone:'A 区', floor:'1F',
        rowPrefixMode:'不限', rowPrefixValue:'', rowSuffixMode:'不包括', rowSuffixValue:'9', parity:'仅单号' },
      strategy:{ timeMode:'自定义', timeFrom:'2026-12-21 10:00', timeTo:'2026-12-21 23:00', before:120, after:30, level:'仅验票码', unbound:'允许现场绑定', hitPriority:'最近开场优先',
        accMode:'不限账号', accounts:[] },
      ticketMode:'不限', tickets:[], limit:1, countMode:'自有设备和三方闸机都不计入', settle:true, devices:['GT-B02'] },
    { code:'RS-001', kind:'演职', name:'后台演职 · 芭蕾舞团', status:'启用', updated:'2026-11-28 10:15',
      companies:['城市芭蕾舞团'], devices:['PDA-012'] },
    { code:'RS-002', kind:'演职', name:'舞美与装卸 · 后台', status:'启用', updated:'2026-11-28 10:18',
      companies:['星海舞美有限公司', '临时装卸队'], devices:['PDA-023'] },
    { code:'RP-001', kind:'过机', name:'后台通行 · 舞美组', status:'启用', updated:'2026-11-20 11:42',
      passThrough:'PT-02', devices:['PDA-022'] },
    { code:'RP-002', kind:'过机', name:'后台过机点 2 · 媒体', status:'启用', updated:'2026-11-20 11:45',
      passThrough:'PT-03', devices:['PDA-024'] }
  ],

  sources: [
    { code:'SRC-01', name:'保利票务系统', type:'自有子系统', mode:'主动推送', freq:'实时',
      objects:'3 个项目 · 15 场次', lastSync:'2026-12-10 14:20', status:'启用' },
    { code:'SRC-02', name:'活动系统', type:'自有子系统', mode:'主动推送', freq:'实时',
      objects:'2 个项目 · 4 场次', lastSync:'2026-12-09 09:12', status:'启用' },
    { code:'SRC-03', name:'猫眼票务', type:'三方接入', mode:'定时拉取', freq:'5 分钟',
      objects:'1 个项目 · 6 场次', lastSync:'2026-12-10 14:15', status:'启用' },
    { code:'SRC-04', name:'大麦网', type:'三方接入', mode:'定时拉取', freq:'10 分钟',
      objects:'0 个项目 · 0 场次', lastSync:'2026-12-01 08:00', status:'停用' }
  ],

  /* 项目只存接入侧事实：编号 / 名称 / 演出起止时间 / 接入机构 / 接入时间。
     场次数、售票数、处理状态由场次聚合，状态由演出起止时间与今天比较算出来，一律不落库。
     项目由接入机构自动进来，没有人工操作，因此不存操作人 / 操作时间 */
  projects: [
    { code:'P-001', name:'新年音乐会', from:'2026-12-16', to:'2026-12-22', org:'保利票务系统', syncTime:'2026-12-01 09:40' },
    { code:'P-002', name:'天鹅湖', from:'2027-01-05', to:'2027-01-06', org:'保利票务系统', syncTime:'2026-11-28 16:12' },
    { code:'P-003', name:'儿童剧 · 小王子', from:'2027-02-01', to:'2027-02-01', org:'活动系统', syncTime:'2026-12-09 09:12' }
  ],

  sessions: [
    { code:'SE-011', project:'新年音乐会', name:'12-17 19:30', tag:'首场', dur:150, hall:'大剧场-主厅', tickets:1200,
      org:'保利票务系统', syncTime:'2026-12-01 10:20', syncStatus:'已处理' },
    { code:'SE-012', project:'新年音乐会', name:'12-20 19:30', tag:'常规场', dur:150, hall:'大剧场-主厅', tickets:1200,
      org:'保利票务系统', syncTime:'2026-12-01 10:20', syncStatus:'已处理' },
    { code:'SE-013', project:'新年音乐会', name:'12-21 19:30', tag:'常规场', dur:150, hall:'大剧场-主厅', tickets:1200,
      org:'保利票务系统', syncTime:'2026-12-01 10:20', syncStatus:'已处理' },
    { code:'SE-014', project:'新年音乐会', name:'12-22 14:30', tag:'下午场', dur:150, hall:'大剧场-主厅', tickets:1200,
      org:'保利票务系统', syncTime:'2026-12-01 10:20', syncStatus:'已处理' },
    { code:'SE-015', project:'新年音乐会', name:'12-22 19:30', tag:'加场', dur:150, hall:'大剧场-主厅', tickets:1200,
      org:'保利票务系统', syncTime:'—', syncStatus:'待处理' },
    { code:'SE-020', project:'天鹅湖', name:'01-05 19:30', tag:'首场', dur:135, hall:'歌剧厅-池座', tickets:800,
      org:'猫眼票务', syncTime:'2026-12-10 14:15', syncStatus:'已处理' },
    { code:'SE-021', project:'天鹅湖', name:'01-06 19:30', tag:'常规场', dur:135, hall:'歌剧厅-池座', tickets:800,
      org:'猫眼票务', syncTime:'2026-12-10 14:15', syncStatus:'已处理' },
    { code:'SE-030', project:'儿童剧 · 小王子', name:'02-01 10:30', tag:'儿童场', dur:90, hall:'大剧场-小剧场', tickets:800,
      org:'活动系统', syncTime:'2026-12-09 09:12', syncStatus:'待处理' }
  ],

  /* 检票明细：票级视图，一行 = 一张票 × 一个场次（套票拆多行，各场独立核销）。
     入口 / 设备 / 时间 / 次数 / 状态全部由通过记录聚合；票种 tt 决定本场限验几次。 */
  checkDetails: [
    { order:'26112011013', phone:'13777650542', project:'新年音乐会', session:'SE-012', tt:'TT-01', zone:'A 区', floor:'1F', row:'1 排', seat:'1 座', tn:'T-88012', price:'¥880', realname:'实名', name:'张伟', cert:'4401**********1234' },
    { order:'26082110130', phone:'13501006197', project:'新年音乐会', session:'SE-012', tt:'TT-04', zone:'A 区', floor:'1F', row:'2 排', seat:'5 座', tn:'T-88015', price:'¥280', realname:'实名', name:'李娜', cert:'3101**********8821' },
    { order:'26072110135', phone:'13798318796', project:'新年音乐会', session:'SE-012', tt:'TT-04', zone:'B 区', floor:'1F', row:'3 排', seat:'7 座', tn:'T-88020', price:'¥280', realname:'非实名', name:'—', cert:'—' },
    { order:'26072110523', phone:'13787759999', project:'新年音乐会', session:'SE-012', tt:'TT-02', zone:'A 区', floor:'1F', row:'1 排', seat:'2 座', tn:'T-88021', price:'¥380', realname:'实名', name:'王强', cert:'4401**********5512' },
    { order:'26126140358', phone:'—', project:'新年音乐会', session:'SE-012', tt:'TT-03', zone:'C 区', floor:'2F', row:'5 排', seat:'9 座', tn:'T-88030', price:'¥180', realname:'非实名', name:'—', cert:'—' },
    { order:'26126141212', phone:'13600001111', project:'新年音乐会', session:'SE-013', tt:'TT-12', zone:'A 区', floor:'1F', row:'2 排', seat:'8 座', tn:'T-88101', price:'¥380', realname:'实名', name:'赵敏', cert:'1101**********2233' },
    { order:'26126108882', phone:'13600002222', project:'新年音乐会', session:'SE-013', tt:'TT-12', zone:'B 区', floor:'1F', row:'4 排', seat:'3 座', tn:'T-88102', price:'¥280', realname:'非实名', name:'—', cert:'—' },
    { order:'26126209991', phone:'13600003333', project:'新年音乐会', session:'SE-014', tt:'TT-13', zone:'A 区', floor:'1F', row:'3 排', seat:'4 座', tn:'T-88201', price:'¥380', realname:'实名', name:'陈静', cert:'3201**********4455' },
    { order:'26126209001', phone:'13600004444', project:'天鹅湖', session:'SE-020', tt:'TT-15', zone:'C 区', floor:'2F', row:'6 排', seat:'2 座', tn:'T-88301', price:'¥280', realname:'非实名', name:'—', cert:'—' },
    { order:'26126209002', phone:'13600005555', project:'天鹅湖', session:'SE-020', tt:'TT-15', zone:'C 区', floor:'2F', row:'6 排', seat:'3 座', tn:'T-88302', price:'¥280', realname:'实名', name:'刘洋', cert:'4401**********6677' },
    { order:'26126209003', phone:'13600006666', project:'天鹅湖', session:'SE-020', tt:'TT-14', zone:'A 区', floor:'1F', row:'1 排', seat:'6 座', tn:'T-88303', price:'¥880', realname:'实名', name:'孙丽', cert:'4401**********8899' },
    { order:'26126209004', phone:'—', project:'天鹅湖', session:'SE-020', tt:'TT-16', zone:'C 区', floor:'2F', row:'7 排', seat:'1 座', tn:'T-88304', price:'¥180', realname:'非实名', name:'—', cert:'—' },
    { order:'26116209871', phone:'13600007777', project:'新年音乐会', session:'SE-011', tt:'TT-09', zone:'B 区', floor:'1F', row:'8 排', seat:'2 座', tn:'T-87901', price:'¥280', realname:'实名', name:'周涛', cert:'4401**********1122' },
    { order:'26126150001', phone:'13600009999', project:'新年音乐会', session:'SE-012', tt:'TT-10', zone:'A 区', floor:'1F', row:'1 排', seat:'1 座', tn:'T-88401', price:'¥560', realname:'实名', name:'吴敏', cert:'4401**********3344' },
    { order:'26126150001', phone:'13600009999', project:'新年音乐会', session:'SE-013', tt:'TT-10', zone:'A 区', floor:'1F', row:'1 排', seat:'1 座', tn:'T-88402', price:'¥560', realname:'实名', name:'吴敏', cert:'4401**********3344' },
    { order:'26126150001', phone:'13600009999', project:'新年音乐会', session:'SE-014', tt:'TT-10', zone:'A 区', floor:'1F', row:'1 排', seat:'1 座', tn:'T-88403', price:'¥560', realname:'实名', name:'吴敏', cert:'4401**********3344' }
  ],

  /* 票种：由票务系统随场次一起推送，本地只读。每票可验场次数量 = 这张票能核销几个场次（套票 = 场次数）。
     类型字段是推送方自由文本，无法枚举，不落到本地字段。 */
  ticketTypes: [
    { code:'TT-01', name:'VIP 票', session:'SE-012', price:'¥880', quota:1 },
    { code:'TT-02', name:'普通票', session:'SE-012', price:'¥380', quota:1 },
    { code:'TT-03', name:'学生票', session:'SE-012', price:'¥180', quota:1 },
    { code:'TT-04', name:'标准票', session:'SE-012', price:'¥280', quota:1 },
    { code:'TT-10', name:'新年套票（3 场）', session:'SE-012 / 013 / 014', price:'¥1,680', quota:3 },
    { code:'TT-09', name:'学生票', session:'SE-011', price:'¥280', quota:1 },
    { code:'TT-11', name:'VIP 票', session:'SE-013', price:'¥880', quota:1 },
    { code:'TT-12', name:'普通票', session:'SE-013', price:'¥380', quota:1 },
    { code:'TT-13', name:'普通票', session:'SE-014', price:'¥380', quota:1 },
    { code:'TT-14', name:'VIP 票', session:'SE-020', price:'¥880', quota:1 },
    { code:'TT-15', name:'普通票', session:'SE-020', price:'¥280', quota:1 },
    { code:'TT-16', name:'学生票', session:'SE-020', price:'¥180', quota:1 }
  ],

  staffCompanies: [
    { code:'C-01', name:'星海舞美有限公司', people:24, contact:'李建', phone:'13800138001', status:'启用' },
    { code:'C-02', name:'城市芭蕾舞团', people:38, contact:'王敏', phone:'13900139002', status:'启用' },
    { code:'C-03', name:'临时装卸队', people:11, contact:'赵强', phone:'13700137003', status:'停用' }
  ],

  /* staffVerify 是每人自己的核验强度：凭证由身份识别决定；过机明细的「规则」由它生成 */
  staff: [
    { code:'ST-001', identityType:'身份证', rfid:'—', name:'张明', certType:'身份证', certNo:'4401**********1234',
      company:'星海舞美有限公司', certLevel:'一级证件', validFrom:'2026-01-01 00:00', validTo:'2027-06-30 23:59', status:'开通', opTime:'2026-12-01 10:22',
      staffVerify:{ strength:'人证一致' } },
    { code:'ST-002', identityType:'RFID', rfid:'E004F6A0B', name:'李伟', certType:'工作证', certNo:'WH-2026-0117',
      company:'星海舞美有限公司', certLevel:'二级证件', validFrom:'2026-01-01 00:00', validTo:'2027-06-30 23:59', status:'开通', opTime:'2026-11-28 16:05',
      staffVerify:{ strength:'仅验证' } },
    { code:'ST-003', identityType:'身份证', rfid:'—', name:'王芳', certType:'身份证', certNo:'3101**********8821',
      company:'城市芭蕾舞团', certLevel:'一级证件', validFrom:'2026-03-01 00:00', validTo:'2027-03-31 23:59', status:'开通', opTime:'2026-11-20 09:31',
      staffVerify:{ strength:'人证一致' } },
    { code:'ST-004', identityType:'RFID', rfid:'E004F6A0C', name:'陈晨', certType:'演员证', certNo:'AC-2025-0032',
      company:'城市芭蕾舞团', certLevel:'临时证件', validFrom:'2026-01-01 00:00', validTo:'2026-12-20 18:00', status:'关闭', opTime:'2026-11-18 14:47',
      staffVerify:{ strength:'人证一致' } },
    { code:'ST-005', identityType:'身份证', rfid:'—', name:'赵强', certType:'身份证', certNo:'4401**********5512',
      company:'临时装卸队', certLevel:'临时证件', validFrom:'2026-06-01 00:00', validTo:'2026-12-20 23:00', status:'关闭', opTime:'2026-11-10 11:12',
      staffVerify:{ strength:'仅验证' } },
    { code:'ST-006', identityType:'身份证', rfid:'—', name:'刘航', certType:'身份证', certNo:'4401**********9911',
      company:'城市芭蕾舞团', certLevel:'二级证件', validFrom:'2026-01-01 00:00', validTo:'2027-06-30 23:59', status:'开通', opTime:'2026-12-05 09:18',
      staffVerify:{ strength:'人证一致' } },
    { code:'ST-007', identityType:'临时二维码', rfid:'—', name:'周洋', certType:'身份证', certNo:'—',
      company:'临时装卸队', certLevel:'临时证件', validFrom:'2026-12-18 00:00', validTo:'2026-12-31 23:59', status:'开通', opTime:'2026-12-18 09:40',
      staffVerify:{ strength:'仅验证' } },
    { code:'ST-008', identityType:'临时二维码', rfid:'—', name:'孙倩', certType:'身份证', certNo:'—',
      company:'星海舞美有限公司', certLevel:'临时证件', validFrom:'2026-12-18 00:00', validTo:'2026-12-31 23:59', status:'关闭', opTime:'2026-12-18 09:42',
      staffVerify:{ strength:'人证一致' } }
  ],

  /* 过机模式：先区分有凭证 / 无凭证；有凭证才受理多个凭证，每个凭证各自定校验强度。
     其他证件只有「仅验证」；临时二维码两种都可用 */
  passThrough: [
    { code:'PT-01', name:'演职人员通道', target:'演职人员', hasCred:true,
      credChecks:[{ cred:'身份证', check:'人证一致' }, { cred:'临时二维码', check:'仅验证' }],
      validFrom:'2026-12-20 15:00', validTo:'2026-12-20 22:00', status:'启用',
      op:'Allochen | 陈岩', opTime:'2026-12-18 10:20' },
    { code:'PT-02', name:'舞美进场', target:'舞美组', hasCred:true,
      credChecks:[{ cred:'身份证', check:'仅验证' }, { cred:'其他证件', check:'仅验证' }],
      validFrom:'2026-12-20 08:00', validTo:'2026-12-20 23:59', status:'启用',
      op:'pwwell | 王文龙', opTime:'2026-12-18 11:05' },
    { code:'PT-03', name:'媒体通道', target:'媒体证件', hasCred:true,
      credChecks:[{ cred:'其他证件', check:'仅验证' }, { cred:'票码', check:'人证一致' }],
      validFrom:'2026-12-20 17:00', validTo:'2026-12-20 19:30', status:'停用',
      op:'Allochen | 陈岩', opTime:'2026-12-17 16:40' },
    { code:'PT-04', name:'后台卸货口', target:'装卸队', hasCred:false, credChecks:[],
      validFrom:'2026-12-20 06:00', validTo:'2026-12-20 23:59', status:'启用',
      op:'ly3 | 刘洋', opTime:'2026-12-16 09:12' }
  ],

  /* 三方闸机（凯斯）：检票包 = 项目 + 场次 + 票张数据一次性推给厂商；票级推送与回传状态在此记录 */
  kasePackages: [
    { code:'KP-001', project:'新年音乐会', session:'SE-012', name:'12-20 19:30', showTime:'2026-12-20 19:30',
      hall:'大剧场-主厅', tickets:1200, pushed:1200, api:'https://kase.poly.cn/api/ticket',
      op:'Allochen | 陈岩', opTime:'2026-12-10 14:22', status:'已推送' },
    { code:'KP-002', project:'新年音乐会', session:'SE-013', name:'12-21 19:30', showTime:'2026-12-21 19:30',
      hall:'大剧场-主厅', tickets:1200, pushed:1180, api:'https://kase.poly.cn/api/ticket',
      op:'pwwell | 王文龙', opTime:'2026-12-10 15:05', status:'部分失败' },
    { code:'KP-003', project:'天鹅湖', session:'SE-020', name:'01-05 19:30', showTime:'2027-01-05 19:30',
      hall:'歌剧厅-池座', tickets:860, pushed:0, api:'https://kase.poly.cn/api/ticket',
      op:'Allochen | 陈岩', opTime:'2026-12-11 09:40', status:'待推送' }
  ],
  /* 票级同步数据：完全照三方接口的票面字段与同步状态，一张票一条 */
  kaseTickets: [
    { code:'KT-001', order:'2610231430052115652011', phone:'18501306993', zone:'ASDAFSDFASDFASSDFZXC', floor:'1楼专属包厢等等楼',
      row:'排的前级前级前级6排', seat:'座位前级前级前级9座', price:'100', tn:'14347626361121', name:'', certType:'', certNo:'',
      issueTime:'2026-10-23 14:30:11', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步失败',
      error:'同步失败 · [同步订单流程门1/4] 超时', checkTime:'', device:'', gate:'' },
    { code:'KT-002', order:'2610231430052115652012', phone:'18501306993', zone:'ASDAFSDFASDFASSDFZXC', floor:'1楼专属包厢等等楼',
      row:'排的前级前级前级6排', seat:'座位前级前级前级9座', price:'100', tn:'14736574670353', name:'', certType:'', certNo:'',
      issueTime:'2026-10-23 14:51:32', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步失败',
      error:'同步失败 · [同步订单流程门1/4] 超时', checkTime:'', device:'', gate:'' },
    { code:'KT-003', order:'2610301733052115652013', phone:'18501306993', zone:'ASDAFSDFASDFASSDFZXC', floor:'1楼专属包厢等等楼',
      row:'排的前级前级前级6排', seat:'座位前级前级前级14座', price:'100', tn:'17247412000302', name:'', certType:'', certNo:'',
      issueTime:'2026-10-30 17:33:14', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步失败',
      error:'同步失败 · [同步订单流程门1/4] 票务接口返回 500', checkTime:'', device:'', gate:'' },
    { code:'KT-004', order:'2610301733052115652014', phone:'18501306993', zone:'ASDAFSDFASDFASSDFZXC', floor:'1楼专属包厢等等楼',
      row:'排的前级前级前级6排', seat:'座位前级前级前级18座', price:'100', tn:'21141641201107', name:'', certType:'', certNo:'',
      issueTime:'2026-10-30 17:33:15', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步中',
      error:'', checkTime:'', device:'', gate:'' },
    { code:'KT-005', order:'2610301733052115652015', phone:'18501306993', zone:'ASDAFSDFASDFASSDFZXC', floor:'1楼专属包厢等等楼',
      row:'排的前级前级前级6排', seat:'座位前级前级前级16座', price:'100', tn:'21412000400642', name:'', certType:'', certNo:'',
      issueTime:'2026-10-30 17:33:15', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步中',
      error:'', checkTime:'', device:'', gate:'' },
    { code:'KT-006', order:'2610301733052115652016', phone:'18501306993', zone:'ASDAFSDFASDFASSDFZXC', floor:'1楼专属包厢等等楼',
      row:'排的前级前级前级6排', seat:'座位前级前级前级19座', price:'100', tn:'21412000400699', name:'', certType:'', certNo:'',
      issueTime:'2026-10-30 17:33:15', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'已同步',
      error:'', checkTime:'', device:'', gate:'' },
    { code:'KT-007', order:'26126209991', phone:'13600003333', zone:'A 区', floor:'1F',
      row:'3 排', seat:'4 座', price:'380', tn:'T-88201', name:'陈静', certType:'身份证', certNo:'3201**********4455',
      issueTime:'2026-12-01 09:40:11', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步中',
      error:'', checkTime:'', device:'', gate:'' },
    { code:'KT-008', order:'26126209004', phone:'—', zone:'C 区', floor:'2F',
      row:'7 排', seat:'1 座', price:'180', tn:'T-88304', name:'', certType:'', certNo:'',
      issueTime:'2026-11-28 16:20:00', ticketStatus:'可使用', transmitStatus:'售票', syncStatus:'同步中',
      error:'', checkTime:'', device:'', gate:'' }
  ],

  records: [
    { id:'R-1001', time:'2026-12-20 19:12:03', device:'GT-A01', entrance:'东入口', credType:'票码',
      cred:'T-88012', identity:'票', object:'RC-001', round:'首次入场', result:'通过', settle:'ST-1220-0001', operator:'张强' },
    { id:'R-1002', time:'2026-12-20 19:12:41', device:'PDA-012', entrance:'演职人员通道', credType:'身份证',
      cred:'4401**********1234', identity:'演职人员', object:'RS-001', round:'—', result:'通过', settle:'—', operator:'李敏',
      name:'张明', company:'星海舞美有限公司', certLevel:'一级证件',
      verifyNo:'ST-001', verifyName:'张明 · 演职人员' },
    { id:'R-1003', time:'2026-12-20 19:13:02', device:'PDA-011', entrance:'贵宾入口', credType:'身份证',
      cred:'3101**********8821', identity:'双重身份', object:'RC-001 / RS-001', round:'—', result:'待选择', settle:'—', operator:'李敏' },
    { id:'R-1004', time:'2026-12-20 19:13:30', device:'GT-A02', entrance:'东入口', credType:'票码',
      cred:'T-88015', identity:'票', object:'RC-001', round:'首次入场', result:'拒绝', settle:'—', operator:'张强' },
    { id:'R-1005', time:'2026-12-20 19:14:10', device:'GT-A01', entrance:'东入口', credType:'票码',
      cred:'T-88020', identity:'票', object:'RC-001', round:'首次入场', result:'通过', settle:'ST-1220-0002', operator:'张强' },
    { id:'R-1006', time:'2026-12-20 19:15:22', device:'PDA-012', entrance:'演职人员通道', credType:'RFID',
      cred:'E004F6A0B', identity:'演职人员', object:'RS-001', round:'—', result:'通过', settle:'—', operator:'李敏',
      name:'李伟', company:'星海舞美有限公司', certLevel:'二级证件',
      verifyNo:'ST-002', verifyName:'李伟 · 演职人员' },
    { id:'R-1007', time:'2026-12-20 19:16:05', device:'GT-A02', entrance:'东入口', credType:'票码',
      cred:'T-88021', identity:'票', object:'RC-001', round:'首次入场', result:'通过', settle:'ST-1220-0003', operator:'张强' },
    { id:'R-1008', time:'2026-12-20 19:18:20', device:'PDA-011', entrance:'贵宾入口', credType:'票码',
      cred:'T-88012', identity:'票', object:'RC-001', round:'内场复检', result:'通过', settle:'—', operator:'李敏' },
    { id:'R-1009', time:'2026-12-21 19:05:10', device:'GT-A01', entrance:'东入口', credType:'票码',
      cred:'T-88101', identity:'票', object:'RC-005', round:'首次入场', result:'通过', settle:'ST-1221-0001', operator:'王志' },
    { id:'R-1010', time:'2027-01-05 19:20:33', device:'GT-B02', entrance:'西入口', credType:'票码',
      cred:'T-88302', identity:'票', object:'RC-004', round:'首次入场', result:'通过', settle:'ST-0105-0001', operator:'刘敏' },
    { id:'R-1011', time:'2027-01-05 19:05:47', device:'GT-B01', entrance:'西入口', credType:'票码',
      cred:'T-88303', identity:'票', object:'RC-004', round:'首次入场', result:'通过', settle:'ST-0105-0002', operator:'刘敏' },
    { id:'R-1012', time:'2026-12-20 18:48:12', device:'PDA-012', entrance:'演职人员通道', credType:'身份证',
      cred:'4401**********9911', identity:'演职人员', object:'RS-001', round:'—', result:'通过', settle:'—', operator:'李敏',
      name:'刘航', company:'城市芭蕾舞团', certLevel:'二级证件',
      verifyNo:'ST-006', verifyName:'刘航 · 演职人员' },
    { id:'R-1013', time:'2026-12-20 18:52:40', device:'PDA-012', entrance:'演职人员通道', credType:'RFID',
      cred:'E004F6B1C', identity:'演职人员', object:'RS-001', round:'—', result:'拒绝', settle:'—', operator:'李敏',
      name:'刘航', company:'城市芭蕾舞团', certLevel:'二级证件',
      verifyNo:'ST-006', verifyName:'刘航 · 演职人员' },
    { id:'R-1014', time:'2026-12-20 15:20:08', device:'PDA-022', entrance:'后台过机点', credType:'身份证',
      cred:'4401**********3322', identity:'普通过机', object:'RP-001', round:'—', result:'通过', settle:'—', operator:'赵强',
      name:'周敏' },
    { id:'R-1015', time:'2026-12-20 15:41:55', device:'PDA-022', entrance:'后台过机点', credType:'RFID',
      cred:'E004F6A0B', identity:'普通过机', object:'RP-001', round:'—', result:'通过', settle:'—', operator:'赵强',
      name:'李伟' },
    { id:'R-1016', time:'2026-12-20 16:02:31', device:'PDA-022', entrance:'后台过机点', credType:'票码',
      cred:'T-00000', identity:'普通过机', object:'RP-001', round:'—', result:'拒绝', settle:'—', operator:'赵强',
      name:'—' },
    { id:'R-1017', time:'2026-12-20 19:22:18', device:'GT-A01', entrance:'东入口', credType:'票码',
      cred:'T-88401', identity:'票', object:'RC-001', round:'首次入场', result:'通过', settle:'ST-1220-0004', operator:'张强' },
    { id:'R-1018', time:'2026-12-21 19:09:44', device:'GT-A01', entrance:'东入口', credType:'票码',
      cred:'T-88402', identity:'票', object:'RC-005', round:'首次入场', result:'通过', settle:'ST-1221-0002', operator:'王志' }
  ]
};

/* 列表页统一补齐「操作人 / 操作时间」，设备、软件版本、证件级别三页已在数据里自带 */
(function () {
  var ops = [
    ['Allochen | 陈岩', '2026-12-10 14:22'],
    ['pwwell | 王文龙', '2026-12-08 09:31'],
    ['zx | 周旭', '2026-12-05 16:07'],
    ['王敏', '2026-11-28 10:15'],
    ['ly3 | 刘洋', '2026-11-20 11:42']
  ];
  ['rules', 'sources', 'projects', 'sessions',
   'ticketTypes', 'staffCompanies', 'staff', 'certs', 'passThrough', 'records'].forEach(function (k) {
    (window.MOCK[k] || []).forEach(function (r, i) {
      var pair = ops[i % ops.length];
      if (!r.op) r.op = pair[0];
      if (!r.opTime) r.opTime = r.time || pair[1];
    });
  });
})();
