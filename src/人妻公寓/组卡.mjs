/**
 * 人妻公寓 组卡脚本(修道院组卡范式直迁)
 * 用法: node src/人妻公寓/组卡.mjs
 * 产出: dist/人妻公寓/人妻公寓.json + 人妻公寓.png (chara_card_v3,均可直接导入酒馆)
 *
 * 组装内容:
 *  - 世界书: src/人妻公寓/世界书/index.yaml 及其引用文件([开场白]→alternate_greetings)
 *  - 界面: first_mes=<StatusPlaceHolderImpl/> 标记 → 正则换 dist 客户端(0楼=游戏画面,
 *    难度三档卡内建在客户端里,无独立主页)
 *  - 脚本: MVU 加载器(内嵌) + dist/人妻公寓/脚本/游戏逻辑/index.js(jsdelivr 引用)
 *
 * ⚠ 资源走 jsdelivr:测试前须把 dist 推到仓库并打 TAG(推 tag 要用户拍板);改代码后 bump TAG 重组卡
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml } from 'yaml';

import { 校验发布版本一致, 校验客户端构建版本 } from './发布版本门禁.mjs';

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const 项目 = path.join(根, 'src/人妻公寓');
const 产物 = path.join(根, 'dist/人妻公寓');
const 头像源 = path.join(项目, '素材/游戏头像.png');
const 版本 = '0.92.7';
const TAG = 'rq0.92.7';
const 客户端构建路径 = path.join(产物, '界面/客户端/index.html');

校验发布版本一致({ 版本, 标签: TAG });
if (!existsSync(客户端构建路径)) throw new Error(`缺少客户端构建产物：${客户端构建路径}`);
校验客户端构建版本(readFileSync(客户端构建路径, 'utf8'), 版本);

const CRC32表 = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i += 1) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC32表[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function png块(type, data) {
  const 类型 = Buffer.from(type, 'ascii');
  const 长度 = Buffer.alloc(4);
  长度.writeUInt32BE(data.length);
  const 校验 = Buffer.alloc(4);
  校验.writeUInt32BE(crc32(Buffer.concat([类型, data])));
  return Buffer.concat([长度, 类型, data, 校验]);
}

/** 把 chara_card_v3 JSON 写入头像 PNG 的 chara tEXt 块，导入后图片本身就是游戏头像。 */
function 写PNG角色卡(头像, json, 输出) {
  const png = readFileSync(头像);
  const 签名 = Buffer.from('89504e470d0a1a0a', 'hex');
  if (!png.subarray(0, 8).equals(签名)) throw new Error(`头像不是有效 PNG:${头像}`);

  const 块们 = [签名];
  let offset = 8;
  let 已写入 = false;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > png.length) throw new Error(`头像 PNG 块损坏:${type}`);
    const 原块 = png.subarray(offset, end);
    const data = png.subarray(offset + 8, offset + 8 + length);
    const 是旧卡数据 = type === 'tEXt' && data.subarray(0, 6).toString('latin1') === 'chara\0';
    if (type === 'IEND' && !已写入) {
      const 编码 = Buffer.from(Buffer.from(json, 'utf8').toString('base64'), 'latin1');
      块们.push(png块('tEXt', Buffer.concat([Buffer.from('chara\0', 'latin1'), 编码])));
      已写入 = true;
    }
    if (!是旧卡数据) 块们.push(原块);
    offset = end;
  }
  if (!已写入) throw new Error('头像 PNG 缺少 IEND 块');
  writeFileSync(输出, Buffer.concat(块们));
}

// ── 读取世界书 index ──
const index = parseYaml(readFileSync(path.join(项目, '世界书/index.yaml'), 'utf8'));

function 读内容文件(相对路径) {
  for (const ext of ['.yaml', '.md', '.txt', '']) {
    const p = path.join(项目, '世界书', 相对路径 + ext);
    if (existsSync(p)) return readFileSync(p, 'utf8').replaceAll('\r\n', '\n').trim();
  }
  throw new Error(`世界书内容文件不存在: ${相对路径}`);
}

const 位置映射 = {
  角色定义之前: { position: 'before_char', extpos: 0 },
  角色定义之后: { position: 'after_char', extpos: 1 },
  指定深度: { position: 'after_char', extpos: 4 },
};

let 序号 = 0;
let 开场白 = ''; // → alternate_greetings[0](0楼swipe1,逃生舱叙事开场)
const entries = [];

for (const 组 of index.条目) {
  const 列表 = 组.条目 ?? [组];
  for (const 条 of 列表) {
    const 内容 = 条.内容 !== undefined ? String(条.内容).trim() : 读内容文件(条.文件);
    if (条.名称.startsWith('[开场白]')) {
      // 开场白文件是 raw 读取(不过 YAML 解析),文档分隔符与开发者注释会原样进
      // alternate_greetings 泄给玩家(审计 低危1)——剥掉开头的 `---` 与整行 `#` 注释
      开场白 = 内容
        .split('\n')
        .filter((行, i, 全) => {
          const 前面全是元行 = 全.slice(0, i).every(x => /^\s*(?:---\s*)?$/.test(x) || /^\s*#/.test(x));
          return !(前面全是元行 && (/^\s*---\s*$/.test(行) || /^\s*#/.test(行)));
        })
        .join('\n')
        .trim();
      continue;
    }
    const 插 = 位置映射[条.插入位置.类型];
    if (!插) throw new Error(`未知插入位置: ${条.插入位置.类型}(${条.名称})`);
    const 绿灯 = 条.激活策略.类型 === '绿灯';
    entries.push({
      id: 序号,
      keys: 绿灯 ? (条.激活策略.关键字 ?? []).map(String) : [],
      secondary_keys: [],
      comment: 条.名称,
      content: 内容,
      constant: !绿灯,
      selective: true,
      insertion_order: 条.插入位置.顺序 ?? 100,
      enabled: 条.启用 !== false,
      position: 插.position,
      use_regex: true,
      extensions: {
        position: 插.extpos,
        exclude_recursion: false,
        display_index: 序号,
        probability: 100,
        useProbability: true,
        depth: 条.插入位置.深度 ?? 4,
        selectiveLogic: 0,
        group: '',
        group_override: false,
        group_weight: 100,
        prevent_recursion: false,
        delay_until_recursion: false,
        scan_depth: null,
        match_whole_words: null,
        use_group_scoring: false,
        case_sensitive: null,
        automation_id: '',
        role: 0,
        vectorized: false,
        sticky: 0,
        cooldown: 0,
        delay: 0,
        match_persona_description: false,
        match_character_description: false,
        match_character_personality: false,
        match_character_depth_prompt: false,
        match_scenario: false,
        match_creator_notes: false,
        triggers: [],
        outlet_name: '',
        ignore_budget: false,
      },
    });
    序号 += 1;
  }
}

if (!开场白) throw new Error('未找到 [开场白] 条目');

// ── 资源走 jsdelivr(手机友好；角色卡版本与正式发布 tag 同步) ──
const BASE = `https://testingcf.jsdelivr.net/gh/shujshujun/my-tavern-scripts@${TAG}`;

const 加载块 = url => "```\n<body>\n<script>\n$('body').load('" + url + "')\n</script>\n</body>\n```";

const 正则骨架 = {
  trimStrings: [],
  disabled: false,
  runOnEdit: true,
  substituteRegex: 0,
  minDepth: null,
  maxDepth: null,
};

const regex_scripts = [
  {
    id: randomUUID(),
    scriptName: '客户端界面(吞正文)',
    findRegex: String.raw`/^[\s\S]*<StatusPlaceHolderImpl\/>[\s\S]*$/`,
    replaceString: 加载块(`${BASE}/dist/人妻公寓/界面/客户端/index.html`),
    placement: [2],
    markdownOnly: true,
    promptOnly: false,
    ...正则骨架,
  },
  {
    id: randomUUID(),
    scriptName: '[不显示]玩家楼层(输入走游戏内)',
    findRegex: String.raw`/^[\s\S]*$/`,
    replaceString: '',
    placement: [1],
    markdownOnly: true,
    promptOnly: false,
    ...正则骨架,
  },
  {
    id: randomUUID(),
    scriptName: '[不发送]去除变量更新与占位符',
    findRegex: String.raw`/<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable\s*>|<json_?patch\b[^>]*>[\s\S]*?<\/json_?patch\s*>|<\/?(?:UpdateVariable|json_?patch)\b[^>]*>|(?:^|\n)\s*\[\s*(?:\]|\{(?=[^{}]*"op"\s*:)(?=[^{}]*"path"\s*:)[\s\S]*\}\s*\])\s*$|<StatusPlaceHolderImpl\/>|<尺度判定(?:\s[^>]*)?>[\s\S]*?(?:<\/尺度判定\s*>|$)/gi`,
    replaceString: '',
    placement: [2],
    markdownOnly: false,
    promptOnly: true,
    ...正则骨架,
  },
  {
    id: randomUUID(),
    scriptName: '[不显示]隐藏变量更新与协议标签',
    findRegex: String.raw`/<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable\s*>|<json_?patch\b[^>]*>[\s\S]*?<\/json_?patch\s*>|<\/?(?:UpdateVariable|json_?patch)\b[^>]*>|(?:^|\n)\s*\[\s*(?:\]|\{(?=[^{}]*"op"\s*:)(?=[^{}]*"path"\s*:)[\s\S]*\}\s*\])\s*$|<options>[\s\S]*?<\/options>|<行为等级>[\s\S]*?<\/行为等级>/gi`,
    replaceString: '',
    placement: [2],
    markdownOnly: true,
    promptOnly: false,
    ...正则骨架,
  },
  {
    id: randomUUID(),
    scriptName: '[不显示]隐藏稽查尺度判定',
    findRegex: String.raw`/<尺度判定(?:\s[^>]*)?>[\s\S]*?(?:<\/尺度判定\s*>|$)/g`,
    replaceString: '',
    placement: [2],
    markdownOnly: true,
    promptOnly: false,
    ...正则骨架,
  },
];

const 脚本按钮 = (buttons = []) => ({ enabled: true, buttons });

const tavern_helper = {
  scripts: [
    {
      type: 'script',
      enabled: true,
      name: 'MVU',
      id: randomUUID(),
      info: '',
      button: 脚本按钮([
        { name: '重新处理变量', visible: false },
        { name: '重新读取初始变量', visible: false },
        { name: '快照楼层', visible: false },
        { name: '重演楼层', visible: false },
        { name: '重试额外模型解析', visible: false },
        { name: '清除旧楼层变量', visible: false },
      ]),
      content: readFileSync(path.join(产物, '脚本/MVU/index.js'), 'utf8').replace(/\/\/# sourceMappingURL=.*$/m, '').trim(),
      data: {},
    },
    {
      type: 'script',
      enabled: true,
      name: '人妻公寓游戏逻辑',
      id: randomUUID(),
      info: '构建产物,源码见仓库 src/人妻公寓/脚本/游戏逻辑',
      button: 脚本按钮(),
      content: "import '" + BASE + "/dist/人妻公寓/脚本/游戏逻辑/index.js';",
      data: {},
    },
  ],
  variables: {},
};

// ── 卡体 ──
const 卡名 = '人妻公寓';
const data = {
  name: 卡名,
  description: '',
  personality: '',
  scenario: '',
  first_mes: '<StatusPlaceHolderImpl/>',
  mes_example: '',
  creator_notes: `人妻公寓 v${版本}。v0.92.7 将需要手动演绎的关键行动改为可点击的剧情瓷砖。房间与微信按当前进度显示选项，修复部分剧情无法续演、人物退场后仍出现在上下文及任务完成提示过早的问题。v0.92.6 接入九类自然对话进度与聊天节奏提示。回复保留，进度依据原文事实和玩家选择另行识别；技术失败支持重新识别已保存对话。茶话会补全进度恢复与知情范围待确认提示。继承提示词查看、预设及防截断兼容修复。v0.92.5 修复回国茶话会聊天显示与进度混用造成的无回复，聊天先正常显示，再按本轮结构化记录更新进度，兼容刷新恢复。修复提示词查看与保存，支持TauriTavern实际请求中的预设、注入和防截断工具。道具可提前购买，特殊线路依次开启；旧档无需重开，数据库继续按官方渠道更新。v0.92.4 修复回国姐妹群回复未显示、母亲身份与称呼错误；母亲只按剧情加入姐妹群，不进入楼务群。修复新版双承接完成的旧档录像带分流，背包已有道具无需重买。修复单图私聊反复发送及多图换轮连续重复。支持继承旧档，无需重开；数据库继续按官方渠道更新。v0.92.3 修复官方数据库回档恢复与仅0楼重开清场，恢复失败后可继续重试；已打开裂缝在撤回、回档和正文重掷后保留，重开一局才清空，未完成线索仍按原规则撤回。《不再留门》暂缓与撤回许可可正常落地，修复中断后遗留业务票；正常正文谈及AI不再误判为提供方拒答。支持继承v0.80～v0.92.2存档，无需重开。v0.92.2 修复回档空撤回记录误判、送礼入口与持久锚点取值不一致，以及许曼君《分居》两处重答按钮循环；旧失败票可以补答并保留完整撤回能力。数据库继续按官方渠道更新。游戏脚本按聊天、楼层和分支保存恢复点，通过官方接口恢复；玩家修改脚本与正则的版本号即可更新游戏。已丢失且无备份的数据不能保证恢复。v0.92.1 致命回归热修：v0.92 把即时业务捕获阶段尚未登记场景事务的准备票误当成完整撤回记录，导致翻垃圾、打听、对饮、读信及大量复用即时开演的入口在结算前固定失败；本版恢复准备票的业务前指纹核对，完整撤回记录的聊天、锚楼、稳定令牌、分支、场景事务、业务后指纹与完整性签名仍严格校验。支持继承 v0.80～v0.92 存档，无需重开；需安装最新版酒馆助手、MVU 与数据库插件，并把数据库模式设为 SQLite；首次进入按引导安装／更新五张游戏记忆表。v0.92 修复《第二机位》D4 合法屋内余波被误判为尺度超限，并把尚未发生的摄像设备、录制、母带与共享事实继续挡在后续节点；提供方拒答会在主回合和全部旁路的硬状态提交前终止，拒答不扣体力、不增加有效楼、满意度、偏好或路线进度。微信普通私聊不再固定四大段／多气泡模板，默认压到一至两条并按近期回复去重；无标记或失配引用在普通私聊会降级保留正文、移除伪引用且不复述玩家原话，群聊与302共居高风险私聊仍保持严格验收。数据库恢复超时警告按聊天、恢复令牌和原因去重，真实回档等待与写入安全栅栏没有放宽。《不再留门》A5／A7／A9的“明确回应她的决定”完整接入场景事务。翻垃圾、打听、对饮、读信及同类即时业务支持真正的完整撤回：普通重掷保留已经结算的业务，撤回整个回合才恢复业务前MVU和聊天状态。v0.91.6 修复周小满《不再留门》A5／A7／A9 当前确认、暂缓与合法撤回被自身剧情锁反向拦截的问题；只允许匹配当前实例、修订、拍次、时段和目标地点的本线前台票精确穿锁，其他生成、移动、事务、旧票与队尾票仍失败关闭。房内操作抽屉的动作数组、计数与可见性改用同一过滤结果，《双重继承》最终归位总钥匙既有例外保留；许曼君《离婚》已有自有活动票或等待票时不再重复出现起场按钮。睡眠、监控、荣耀洞、母亲视频与录像带等脚本隔离生成会在数据库监听前声明辅助身份，不再被误认成普通玩家正文而触发召回／填表；这不是给睡眠增加数据库记录，真实回档数据库安全栅栏仍严格保留。v0.91.5 恢复 RQ_剧情事件与 RQ_社交轨迹的数据库时间线写入，重开会清空上一局五张记忆表，删楼与切换分支会按精确楼层裁剪脚本剧情／社交流水；群级摘要和各接收者个人见闻仍保持知情隔离。主回合、变量结算与时间动作会先释放事务和共享前台租约，再发完成信号，数据库骨架与可选填表改在下一任务拍执行，避免正常收尾被误报成“内容正在生成”或长期卡在“时间操作尚未完成恢复”。本版同时彻底删除“省流模式”和“减少动效”及其运行分支，启动时从父页面与 iframe 的共享存储、根元素 class 中清理旧偏好，但保留同一对象里的变量解析配置；客户端改用原生文档就绪与有界依赖等待，修复旧偏好导致长期停在“游戏界面加载中”。v0.91.4 修复游戏重开后自定义变量 API 显示保留却不自动启动的问题；变量设置保存会等待宿主 Promise，失败时完整回滚，并继续保证游戏内置解析与 MVU 官方路径单路线互斥。RQ 剧情事件硬骨架撞数据库填表锁时会精确回读、排队待补并幂等补写；数据库 Plot 增加采用链诊断和显式用户消息锚。变量重生成会先清事务与前台租约再解锁；回合后的手机节拍等待正文、变量、MVU 与时间事务真正空闲，时间动作也会避让仍在运行的手机后台，避免把正常收尾误报成“内容正在生成”或“时间操作尚未完成恢复”。v0.91.3 修复推进时段、晨跑、健身及时间撤销完成后，手机节拍在时间写入租约释放前同步启动而误报“时间操作尚未完成恢复”的竞态；普通回合仍在同一轮微任务补跑节拍，真正残留的恢复记录继续严格阻止写入。v0.91.2 修复卡内重掷、回档与失败清理触发内部删楼时，数据库跨界面的通用删除事件覆盖精确时间线原因、造成长期记忆恢复等待异常的问题；真实玩家删楼仍保留原有安全栅栏。v0.91 完成电脑与手机辅助面板统一收起，横屏矮窗口采用正文与操作分栏；加入全员结局后的通关纪念、首次成绩和探索评级，整合角色阶段、数据库恢复、快照与微信上下文修复。v0.90.4 修复启动整表写回尚未排空时第一次操作被误判失败、原生正文在 prompt 阶段失败后前台生成槽不释放的问题；扩大微信近期原文与结构化进展容量，保留中文全角标点并继续在折叠副本上拦截伪装指令；RQ 剧情摘要放宽为 1～3 句、最多 120 字，写长时按完整句末收口，同楼真摘要可覆盖保守兜底；侦探渠道显示统一改称朋友圈，同时保留旧档死路计数键。v0.90.3 为微信恢复镜像增加 localStorage 跨关闭页面与酒馆重启兜底，同时保留 sessionStorage 刷新恢复；三路镜像按聊天身份、时间线、分支指纹和单调修订合并，存储通道失败时互相降级。回档、删楼、swipe、切聊天和重开墓碑仍按时间线隔离，正式 chat 变量仍是权威真值。v0.90.2 为微信写入增加同聊天单调修订与刷新恢复镜像，修复客户端或网页刷新后上下文回退、角色重发初始私聊；RQ 剧情摘要改由本楼正文同轮产出并以 floor_no + event_code 双键精确写入；剧情事件与社交轨迹从数据库自动／手动通用填表中排除，重要朋友圈改由稳定 RQP 事件键脚本写入。v0.90.1 修复强制剧情首次生成、亲密底栏遮挡、监控／荣耀洞数据库空响应及生成等待；v0.90 收口多预设输出、移动端前台决策与完整提示词查看。游戏只采用酒馆显示正则后的纯文字，不复制预设 HTML、CSS、动画或折叠面板；真正未完成的输出显示为未结算残稿，不推进强制剧情、任务、资源、变量或数据库回合。变量解析已自动配置（默认走数据库代发），无需手动调整 MVU 面板；如需切换解析通道，进入游戏【设置 → 变量解析】调整即可。本作不再兼容智脑。开局：0楼进入游戏界面，选难度→接父亲电话进入到任首日；输入使用游戏内输入框。`,
  system_prompt: '',
  post_history_instructions: '',
  tags: ['人妻公寓'],
  creator: '',
  character_version: 版本,
  alternate_greetings: [开场白],
  group_only_greetings: [],
  extensions: {
    talkativeness: '0.5',
    fav: false,
    world: 卡名,
    depth_prompt: { prompt: '', depth: 4, role: 'system' },
    regex_scripts,
    tavern_helper,
  },
  character_book: { name: 卡名, entries },
};

const 卡 = {
  name: 卡名,
  description: '',
  personality: '',
  scenario: '',
  first_mes: data.first_mes,
  mes_example: '',
  creatorcomment: data.creator_notes,
  avatar: 'none',
  talkativeness: '0.5',
  fav: false,
  tags: data.tags,
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data,
  create_date: new Date().toISOString().slice(0, 10),
};

const 输出路径 = path.join(产物, `${卡名}.json`);
const 卡JSON = JSON.stringify(卡, null, 2);
writeFileSync(输出路径, 卡JSON, 'utf8');
const PNG输出路径 = path.join(产物, `${卡名}.png`);
写PNG角色卡(头像源, 卡JSON, PNG输出路径);

// 自检
const 回读 = JSON.parse(readFileSync(输出路径, 'utf8'));
console.log(`✓ ${输出路径}`);
console.log(`✓ ${PNG输出路径}(内嵌卡数据 + 游戏头像)`);
console.log(
  `  世界书条目: ${回读.data.character_book.entries.length}(启用 ${回读.data.character_book.entries.filter(e => e.enabled).length})`,
);
console.log(
  `  正则: ${回读.data.extensions.regex_scripts.length} | 脚本: ${回读.data.extensions.tavern_helper.scripts.length}`,
);
console.log(`  first_mes: ${回读.data.first_mes} | alternate_greetings: ${回读.data.alternate_greetings.length}`);
console.log(`  总大小: ${(readFileSync(输出路径).length / 1024).toFixed(1)} KB | 资源TAG: ${TAG}(须推送后生效)`);
