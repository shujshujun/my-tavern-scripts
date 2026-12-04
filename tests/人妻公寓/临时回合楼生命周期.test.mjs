/* eslint-disable import-x/no-nodejs-modules -- Node-only regression test */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');

const {
  临时楼标记键,
  回合令牌键,
  回合角色键,
  合法回合令牌前缀,
  定位本轮临时楼,
  临时楼降序楼层,
  扫描遗留临时楼,
  判定可自动清理的遗留临时楼,
  构造转正更新负载,
  校验转正候选,
  持久写入转正标记,
  构造临时楼继承容器,
} = require('../../src/人妻公寓/脚本/游戏逻辑/临时回合楼.ts');
const { 数据库快照未越过楼层 } = require('../../src/人妻公寓/脚本/游戏逻辑/数据库时间线栅栏.ts');

const engine = readFileSync('src/人妻公寓/脚本/游戏逻辑/回合引擎.ts', 'utf8');
const index = readFileSync('src/人妻公寓/脚本/游戏逻辑/index.ts', 'utf8');
const 数据库桥 = readFileSync('src/人妻公寓/脚本/游戏逻辑/数据库桥.ts', 'utf8');

const 主回合 = engine.slice(engine.indexOf('export async function 执行回合'), engine.indexOf('export async function 重掷回合'));
const 重掷 = engine.slice(engine.indexOf('export async function 重掷回合'), engine.indexOf('export async function 回档至'));
const 回档 = engine.slice(engine.indexOf('export async function 回档至'), engine.indexOf('export async function 开始新游戏'));

const 令牌 = `${合法回合令牌前缀}1-123-456`;
const 令牌B = `${合法回合令牌前缀}2-999-888`;
const 回合在场妻键 = '_rqgy回合在场妻';

let 楼序号 = 0;
function 建消息(extra, 正文 = '正文') {
  楼序号 += 1;
  return { extra, message: `${正文}-${楼序号}`, role: 'user' };
}
const 用户extra = (令牌值, 角色 = 'user', 临时 = true) => ({
  [回合令牌键]: 令牌值,
  [回合角色键]: 角色,
  ...(临时 !== undefined ? { [临时楼标记键]: 临时 } : {}),
});

// ── A:精确定位语义(纯函数动态测试) ──────────────────────────────

test('A0 末楼 stat 尚未继承时，临时楼容器必须保留非 stat 字段并使用已验证完整快照', () => {
  assert.equal(typeof 构造临时楼继承容器, 'function');
  const 尾楼空壳 = {
    stat_data: {},
    delta_data: { 旧差分: 1 },
    display_data: { 旧显示: '保留' },
  };
  const 完整真值 = { 现金: 777, 系统: { _数据版本: 9, _绝对时段: 29 } };
  const 继承 = 构造临时楼继承容器(尾楼空壳, 完整真值);

  assert.notStrictEqual(继承, 尾楼空壳, '不能原地污染当前尾楼容器');
  assert.deepEqual(继承.delta_data, 尾楼空壳.delta_data);
  assert.deepEqual(继承.display_data, 尾楼空壳.display_data);
  assert.deepEqual(继承.stat_data, 完整真值, '临时 user 楼必须继承回退校验后的完整 stat，而不是尾楼空壳');
  assert.notStrictEqual(继承.stat_data, 完整真值, '后续合并不得反向修改已验证读快照');
  const 继承位 = 主回合.indexOf('构造临时楼继承容器(');
  const 临时用户位 = 主回合.indexOf("role: 'user'", 继承位);
  assert.ok(继承位 >= 0 && 临时用户位 > 继承位, '执行回合必须在创建临时 user 楼前使用完整回退真值覆盖尾楼 stat');
  assert.match(
    主回合.slice(继承位, 临时用户位),
    /Mvu\.getMvuData[\s\S]*?data/,
    '只保留当前尾楼容器元数据，stat_data 必须来自已验证的 data',
  );
});

test('A1 登记楼层仍是同一对象时直接接受,不扫描不比较文本', () => {
  const 旧楼 = 建消息({});
  const user = 建消息(用户extra(令牌, 'user'));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, user, assistant];

  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [2, 1]);
});

test('A2 楼号漂移时按对象引用重定位,不误删漂移后占据原号的其他正文', () => {
  const 旧楼 = 建消息({});
  const user = 建消息(用户extra(令牌, 'user'));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 外置插楼 = 建消息({}, 'MVU外置模型插入的楼');
  // MVU 外置解析在正文已落楼、尚未转正窗口里插了一楼:assistant 从 2 漂到 3
  const 表 = [旧楼, user, 外置插楼, assistant];

  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [3, 1], '必须按引用重定位,不能删 2 楼的外置插楼');
});

test('A3 原楼号已被既有正文占用时,只删引用所在楼,绝不动原位替代消息', () => {
  const 旧楼 = 建消息({});
  const 既有正文 = 建消息({}, '之前回合已成功的正文');
  const user = 建消息(用户extra(令牌, 'user'));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  // 登记时 user 在 1 楼;现在 1 楼住着之前回合的正文,user 实际漂到 2
  const 表 = [旧楼, 既有正文, user, assistant];

  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [3, 2], '1 楼既有正文必须原样保留');
});

test('A4 宿主重建对象导致引用丢失后,才按同一精确令牌+同角色兜底', () => {
  const 旧楼 = 建消息({});
  const 重建user = 建消息(用户extra(令牌, 'user'), '行动(宿主重建副本)');
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, 重建user, assistant];

  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: { 已回收: true }, 角色: 'user' }, // 原引用对象已被宿主销毁
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [2, 1], '按精确令牌+角色兜底到重建副本');
});

test('A5 错令牌:引用失效且同角色但令牌不同,不命中', () => {
  const 旧楼 = 建消息({});
  const 他轮user = 建消息(用户extra(令牌B, 'user'));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, 他轮user, assistant];

  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: { 已回收: true }, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [2], '不能拿别的回合的 user 楼顶替');
});

test('A6 错角色:引用失效且同令牌但角色不符,不命中', () => {
  const 旧楼 = 建消息({});
  const 他角色楼 = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, 他角色楼];

  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: { 已回收: true }, 角色: 'user' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [], '同令牌但角色不同的楼不能顶替 user 楼');
});

test('A7 当前分支完全不存在:引用与令牌都定位不到时零删除', () => {
  const 表 = [建消息({}), 建消息({})];
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: { 已回收: true }, 角色: 'user' },
    { 楼层: 2, 引用: { 已回收: true }, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [], '分支已无本轮消息,不得删任何替代楼');
});

test('A8 命中去重并按楼层降序,避免删第一条后第二条移位', () => {
  const 旧楼 = 建消息({});
  const user = 建消息(用户extra(令牌, 'user'));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, user, assistant];
  // 两条登记指向同一对象(极端防御场景)必须去重
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.deepEqual(临时楼降序楼层(命中), [2]);
});

// ── B:临时→正式 转正(纯函数动态测试) ───────────────────────────

test('B1 构造转正更新负载:保留每条已有 extra,只把临时标记改为 false', () => {
  const 旧楼 = 建消息({});
  const user = 建消息(用户extra(令牌, 'user'), '行动');
  const assistant = 建消息({ ...用户extra(令牌, 'assistant'), [回合在场妻键]: ['101', '102'] });
  const 表 = [旧楼, user, assistant];
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);

  const 负载 = 构造转正更新负载(表, 命中);
  assert.deepEqual(
    负载,
    [
      { message_id: 1, message: user.message, extra: { ...user.extra, [临时楼标记键]: false } },
      { message_id: 2, message: assistant.message, extra: { ...assistant.extra, [临时楼标记键]: false } },
    ],
    '除临时标记外其余 extra 必须原样保留(令牌/角色不丢),正文逐字写回(message)',
  );
  assert.equal(负载[0].extra[回合令牌键], 令牌);
  assert.equal(负载[0].extra[回合角色键], 'user');
  assert.equal(负载[0].extra[临时楼标记键], false);
  assert.deepEqual(负载[1].extra[回合在场妻键], ['101', '102'], '转正必须保留角色级近期正文凭据');
});

test('B2 转正校验:user/assistant 两条必须齐,少任一条即拒绝', () => {
  const 旧楼 = 建消息({});
  const user = 建消息(用户extra(令牌, 'user'));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, user, assistant];
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.doesNotThrow(() => 校验转正候选(表, 令牌, 命中));

  assert.throws(() => 校验转正候选(表, 令牌, [命中[0]]), /转正失败/, '缺 assistant 必须拒绝转正');
});

test('B3 转正校验:标记非严格 true / 令牌不一致 一律拒绝,防误改非本轮消息', () => {
  const 旧楼 = 建消息({});
  // user 楼已被标为正式(旧版成功回合只有令牌没有新标记,同样视同正式)
  const 正式user = 建消息(用户extra(令牌, 'user', false));
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, 正式user, assistant];
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: 正式user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.throws(() => 校验转正候选(表, 令牌, 命中), /转正失败/, '临时标记非严格 true 的消息不得被标正式');

  const 异令牌assistant = 建消息(用户extra(令牌B, 'assistant'));
  const 表2 = [旧楼, 建消息(用户extra(令牌, 'user')), 异令牌assistant];
  const 命中2 = 定位本轮临时楼(表2, 令牌, [
    { 楼层: 1, 引用: 表2[1], 角色: 'user' },
    { 楼层: 2, 引用: 异令牌assistant, 角色: 'assistant' },
  ]);
  assert.throws(() => 校验转正候选(表2, 令牌, 命中2), /转正失败/, '令牌不一致必须拒绝转正');
});

test('B4 转正校验:extra 角色与命中角色必须一致,宿主替换对象后角色错位楼拒绝转正', () => {
  const 旧楼 = 建消息({});
  // 宿主异常把 user 楼的 extra 角色改写成 assistant(令牌与临时标记未动,对象引用未变)
  const 错位user = 建消息(用户extra(令牌, 'assistant'), '行动');
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  const 表 = [旧楼, 错位user, assistant];
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: 错位user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  assert.throws(() => 校验转正候选(表, 令牌, 命中), /转正失败/, 'extra 角色与登记角色不符必须拒绝转正');
});

test('B4b 转正负载必须携带原正文：酒馆助手会忽略纯 message_id+extra 更新', () => {
  const user = { mes: '本轮行动', extra: 用户extra(令牌, 'user') };
  const assistant = { mes: '本轮正文', extra: 用户extra(令牌, 'assistant') };
  const 表 = [建消息({}), user, assistant];
  const 命中 = 定位本轮临时楼(表, 令牌, [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ]);
  const 负载 = 构造转正更新负载(表, 命中);

  assert.deepEqual(
    负载.map(项 => 项.message),
    ['本轮行动', '本轮正文'],
    '必须用无损原正文让酒馆助手进入 ChatMessage 分支，才能真正写 extra',
  );

  // 对齐酒馆助手真实 setChatMessages 分派：只有含 message 或 data 才处理 extra；
  // 0.77 的纯 {message_id, extra} 载荷会整项被忽略，随后 refresh:all 复核必失败。
  for (const 更新 of 负载) {
    if (!Object.hasOwn(更新, 'message') && !Object.hasOwn(更新, 'data')) continue;
    表[更新.message_id] = { ...表[更新.message_id], mes: 更新.message, extra: { ...更新.extra } };
  }
  assert.equal(表[1].extra[临时楼标记键], false);
  assert.equal(表[2].extra[临时楼标记键], false);
});

test('B4c 缺字符串正文字段(mes/message)时构造负载失败关闭,绝不发送可能改坏正文的负载', () => {
  const 表 = [
    建消息({}),
    { extra: 用户extra(令牌, 'user') },
    { extra: 用户extra(令牌, 'assistant'), mes: 42 },
  ];
  const 命中 = [
    { 楼层: 1, 角色: 'user' },
    { 楼层: 2, 角色: 'assistant' },
  ];
  assert.throws(() => 构造转正更新负载(表, 命中), /转正失败/, '缺字符串正文必须失败关闭,不写坏正文');

  const 空串表 = [建消息({}), { extra: 用户extra(令牌, 'user'), mes: '' }];
  const 负载 = 构造转正更新负载(空串表, [{ 楼层: 1, 角色: 'user' }]);
  assert.equal(负载[0].message, '', '空字符串是合法正文,必须逐字保留');
});

test('B5 宿主暴露同步保存时:先 none 写双楼 false,再等待 saveChat 完成', async () => {
  const 负载 = [{ message_id: 1, message: '正文', extra: 用户extra(令牌, 'user', false) }];
  const 步骤 = [];

  const 路线 = await 持久写入转正标记(
    负载,
    async (收到负载, 选项) => {
      assert.deepEqual(收到负载, 负载);
      步骤.push(`写入:${选项.refresh}`);
    },
    async () => {
      步骤.push('硬保存');
    },
  );

  assert.equal(路线, 'saveChat');
  assert.deepEqual(步骤, ['写入:none', '硬保存'], '必须先改标记再等待宿主硬保存');
});

test('B6 旧宿主没有 saveChat 时:同批更新走 refresh all 同步保存,重建对象后仍按令牌角色复核', async () => {
  const 旧楼 = 建消息({});
  const user = 建消息(用户extra(令牌, 'user'), '行动');
  const assistant = 建消息(用户extra(令牌, 'assistant'));
  let 表 = [旧楼, user, assistant];
  const 登记 = [
    { 楼层: 1, 引用: user, 角色: 'user' },
    { 楼层: 2, 引用: assistant, 角色: 'assistant' },
  ];
  const 命中 = 定位本轮临时楼(表, 令牌, 登记);
  const 负载 = 构造转正更新负载(表, 命中);
  const 原正文 = { user: user.message, assistant: assistant.message };
  const 步骤 = [];

  // 对齐酒馆助手真实 setChatMessages 分派：只有含 message 或 data 的项才处理 extra；
  // 纯 {message_id, extra} 会被整项忽略，refresh:'all' 复核必失败(见 B4b)。
  const 路线 = await 持久写入转正标记(负载, async (收到负载, 选项) => {
    步骤.push(`写入:${选项.refresh}`);
    for (const 更新 of 收到负载) {
      if (!Object.hasOwn(更新, 'message') && !Object.hasOwn(更新, 'data')) continue;
      表[更新.message_id] = { ...表[更新.message_id], mes: 更新.message, extra: { ...更新.extra } };
    }
    // refresh:'all' 会重载聊天；模拟宿主把整张消息表重建成新对象。
    表 = 表.map(消息 => ({ ...消息, extra: { ...消息.extra } }));
  });

  assert.equal(路线, 'refresh-all');
  assert.deepEqual(步骤, ['写入:all'], '缺 saveChat 时必须由酒馆助手 all 路线同步保存，不能抛错或等防抖');
  const 复核命中 = 定位本轮临时楼(表, 令牌, 登记);
  assert.equal(复核命中.length, 2, '宿主重建对象后必须按精确令牌+角色重新定位双楼');
  assert.ok(复核命中.every(项 => 表[项.楼层].extra[临时楼标记键] === false));
  const 用户楼 = 复核命中.find(项 => 项.角色 === 'user').楼层;
  const 助手楼 = 复核命中.find(项 => 项.角色 === 'assistant').楼层;
  assert.equal(表[用户楼].mes, 原正文.user, '转正后 user 楼正文必须逐字未变');
  assert.equal(表[助手楼].mes, 原正文.assistant, '转正后 assistant 楼正文必须逐字未变');
});

test('B7 两条持久化路线失败都向上抛,未保存不得伪装转正成功', async () => {
  const 负载 = [{ message_id: 1, message: '正文', extra: 用户extra(令牌, 'user', false) }];

  await assert.rejects(
    持久写入转正标记(负载, async () => {}, async () => {
      throw new Error('saveChat 失败');
    }),
    /saveChat 失败/,
  );
  await assert.rejects(
    持久写入转正标记(负载, async (_收到负载, 选项) => {
      assert.equal(选项.refresh, 'all');
      throw new Error('refresh all 保存失败');
    }),
    /refresh all 保存失败/,
  );
});

// ── C:中断恢复扫描(纯函数动态测试) ─────────────────────────────

test('C1 遗留扫描只认严格 true 标记:false/缺字段/旧版只有令牌/错令牌格式/错角色全部保留', () => {
  const 表 = [
    建消息({}, '正式旧楼'), // 无 extra
    建消息({ [回合令牌键]: 令牌, [回合角色键]: 'user' }, '旧版成功回合:只有令牌,无新临时标记=正式历史'),
    建消息(用户extra(令牌, 'user', false), '已转正的正式回合'),
    建消息(用户extra(令牌, 'user', 'yes'), '标记是字符串而非严格 true'),
    建消息(用户extra('别的令牌格式', 'user'), '令牌格式错误'),
    建消息(用户extra(令牌, 'system'), '角色格式错误'),
    建消息(用户extra(令牌, 'user'), '真正的遗留临时 user 楼'),
    建消息(用户extra(令牌, 'assistant'), '真正的遗留临时 assistant 楼'),
  ];

  assert.deepEqual(扫描遗留临时楼(表), [7, 6], '只删严格 true 且令牌/角色格式有效的两条,且降序');
});

test('C2 扫描后再次执行零命中:物理楼删掉后恢复入口幂等', () => {
  const 表 = [建消息({}), 建消息(用户extra(令牌, 'user'))];
  assert.deepEqual(扫描遗留临时楼(表), [1]);
  const 清理后 = 表.filter(楼 => 楼 !== 表[1]);
  assert.deepEqual(扫描遗留临时楼(清理后), [], '再次扫描必须零命中,不能按旧楼号再删别的消息');
});

test('C2b 自动恢复只允许聊天尾部同令牌的一条 user 或连续 user+assistant', () => {
  assert.deepEqual(
    判定可自动清理的遗留临时楼([建消息({}), 建消息(用户extra(令牌, 'user'))]),
    { 待删: [1], 拒绝原因: '' },
  );
  assert.deepEqual(
    判定可自动清理的遗留临时楼([
      建消息({}),
      建消息(用户extra(令牌, 'user')),
      建消息(用户extra(令牌, 'assistant')),
    ]),
    { 待删: [2, 1], 拒绝原因: '' },
  );
});

test('C2c 多回合、非尾部、角色倒置一律失败关闭，不把旧历史批量删除', () => {
  const 多回合 = 判定可自动清理的遗留临时楼([
    建消息({}),
    建消息(用户extra(令牌, 'user')),
    建消息(用户extra(令牌, 'assistant')),
    建消息(用户extra(令牌B, 'user')),
    建消息(用户extra(令牌B, 'assistant')),
  ]);
  assert.deepEqual(多回合.待删, []);
  assert.match(多回合.拒绝原因, /超过单回合上限|多个临时回合令牌/);

  const 非尾部 = 判定可自动清理的遗留临时楼([
    建消息({}),
    建消息(用户extra(令牌, 'user')),
    建消息(用户extra(令牌, 'assistant')),
    建消息({}, '后来已完成的正式历史'),
  ]);
  assert.deepEqual(非尾部.待删, []);
  assert.match(非尾部.拒绝原因, /不在聊天尾部/);

  const 倒置 = 判定可自动清理的遗留临时楼([建消息({}), 建消息(用户extra(令牌, 'assistant'))]);
  assert.deepEqual(倒置.待删, []);
  assert.match(倒置.拒绝原因, /角色顺序/);
});

test('C3 恢复入口组合:异常历史失败关闭；安全命中才冻结→删楼→等待数据库时间线', () => {
  const 恢复函数 = engine.slice(
    engine.indexOf('export async function 恢复遗留临时回合楼'),
    engine.indexOf('function 读取立即持久保存宿主聊天'),
  );
  assert.match(恢复函数, /判定可自动清理的遗留临时楼/);
  assert.match(恢复函数, /if \(判定\.拒绝原因\)/, '异常标记必须先失败关闭，不能继续删楼');
  assert.match(
    恢复函数,
    /if \(判定\.拒绝原因\)[\s\S]{0,260}throw new Error\(提示\)/,
    '异常历史必须向启动／执行回合上抛，不能提示后 return 0 继续建新楼',
  );
  assert.match(恢复函数, /if \(!待删\.length\) return 0/, '真正没有命中才允许零写入继续');
  assert.match(恢复函数, /标记数据库时间线将变更/);
  assert.match(恢复函数, /内部删除聊天消息/);
  assert.match(恢复函数, /等待数据库时间线就绪/);
  assert.doesNotMatch(恢复函数, /catch/, '删除失败必须向上抛错,不得吞掉');
});

test('C4 执行回合互斥期内与启动流程都调用恢复入口', () => {
  assert.match(主回合, /await 恢复遗留临时回合楼\(\)/, '执行回合 已取得互斥后必须先恢复遗留楼');
  const 执行回合恢复位置 = 主回合.indexOf('await 恢复遗留临时回合楼()');
  const 生成开始位置 = 主回合.indexOf("eventEmit('人妻公寓:生成开始')");
  assert.ok(执行回合恢复位置 >= 0 && 执行回合恢复位置 < 生成开始位置, '恢复必须早于本轮快照/建楼');

  // 启动区窄切片原本就切到 挂载监听() 之前,切片内再查 挂载监听 必为 -1;
  // 改用 index 全文绝对位置比较恢复调用与实际挂载监听,并保留窄切片存在性断言。
  const 恢复事务区位置 = index.indexOf('await 恢复中断隔离提交');
  const 启动恢复位置 = index.indexOf('await 恢复遗留临时回合楼();');
  const 挂载监听位置 = index.indexOf('挂载监听()');
  assert.ok(启动恢复位置 >= 0, '启动流程必须调用恢复入口');
  assert.ok(启动恢复位置 > 恢复事务区位置, '恢复必须位于中断恢复事务区之后');
  assert.ok(启动恢复位置 < 挂载监听位置, '恢复必须先于挂玩法监听/接受 UI 操作');
  const 启动区 = index.slice(恢复事务区位置, 挂载监听位置);
  assert.match(启动区, /await 恢复遗留临时回合楼\(\)/, '启动恢复调用落在恢复事务区与挂载监听之间');
});

// ── D:六类生命周期(源码契约) ────────────────────────────────────

test('D1 成功:最终整表写入后先持久转正,之后才置内存转正标志', () => {
  assert.match(主回合, /await 持久转正本轮临时楼\(\)/);
  const 最终整表位置 = 主回合.indexOf('Mvu.replaceMvuData');
  const 转正调用位置 = 主回合.indexOf('await 持久转正本轮临时楼()');
  const 转正标志位置 = 主回合.indexOf('临时用户已转正 = true');
  assert.ok(
    最终整表位置 >= 0 && 最终整表位置 < 转正调用位置 && 转正调用位置 < 转正标志位置,
    '顺序必须为:replaceMvuData → 持久转正 → 内存标志置真',
  );
  assert.match(主回合, /await 校验转正候选\(|校验转正候选\(/, '转正前必须按精确令牌/角色校验两条齐全');
  assert.match(主回合, /持久写入转正标记\([\s\S]*?构造转正更新负载/, '转正必须调用纯函数构造负载(保留每条已有 extra 只改标记,标记置 false 由 B1 动态验证)');
  const 持久写入位置 = 主回合.indexOf('await 持久写入转正标记(');
  const 复核位置 = 主回合.indexOf('const 复核表 = SillyTavern.chat');
  assert.ok(持久写入位置 >= 0 && 持久写入位置 < 复核位置 && 复核位置 < 转正标志位置, '临时标记 false 必须先经 saveChat 或 refresh all 硬落盘并复核，之后才可置内存转正');
  assert.match(主回合, /复核命中\.some[\s\S]*?临时楼标记键[\s\S]*?!== false/, '硬保存后必须复核两楼标记都为 false');
});

test('D2 普通失败/取消:未转正分支按精确令牌/引用清理,既有正文不动', () => {
  assert.match(主回合, /if \(!临时用户已转正\)/);
  assert.match(主回合, /定位本轮临时楼\(SillyTavern\.chat/);
  assert.match(主回合, /临时楼降序楼层\(/);
  assert.match(主回合, /__RQGY_CANCELLED__/, '取消仍抛同一哨兵');
  assert.match(主回合, /确认回合未取消\(\)/, '取消经确认入口抛出,统一进入 finally 清理');
});

test('D3 变量解析超时:按设计保留正文继续提交,绝不走临时楼全删', () => {
  const 解析块 = engine.slice(engine.indexOf('async function 内置外置变量解析'), engine.indexOf('async function 结算连续反感'));
  assert.match(解析块, /__RQGY_MVUVARS_TIMEOUT__/, '超时哨兵存在');
  assert.match(解析块, /reject\(new Error\('__RQGY_MVUVARS_TIMEOUT__'\)\)/);
  assert.match(解析块, /return \{ 结果: '失败' \}/, '超时被捕获并返回失败,不向回合抛错');
  const 失败处理 = 主回合.slice(主回合.indexOf('if (内置变量块)'), 主回合.indexOf('const 父亲电话正文基准'));
  assert.doesNotMatch(失败处理, /内置解析待补/, '失败不再挂跨轮待补标记,不留跨轮内存状态');
  assert.match(失败处理, /本轮变量解析失败，数值未更新；可重试本回合/, '两次失败只提示一次本轮结果,不再承诺下一轮自动补');
  assert.match(失败处理, /保留正文与旧变量/, '未配置与失败路径都保留正文,不作废回合');
  assert.match(失败处理, /绝不改用正文模型[\s\S]{0,120}不 throw/, '失败链承诺不回落正文且不 throw 作废回合');
});

test('D4 回档/原生删楼/分支切换:定位不到即零删除,不得删当前位置替代消息', () => {
  // 纯函数已覆盖定位不到零删除(A7);这里锁定回档与原生协调不按旧楼号盲删的契约
  assert.match(回档, /标记数据库时间线将变更\(楼层, `回档至\$\{楼层\}楼`, \{ 恢复点: 数据库恢复锚 \}\)/);
  assert.match(回档, /内部删除聊天消息\(_\.range\(楼层 \+ 1, 末楼 \+ 1\)\)/);
  assert.match(重掷, /标记数据库时间线将变更\(记录\.回合前末楼, '重掷回合', \{ 恢复点: 记录\.chat快照\?\._rqgy数据库恢复锚 \}\)/);
  const 协调块 = engine.slice(engine.indexOf('async function 协调已删时间线'), engine.indexOf('export async function 协调原生时间线切换'));
  assert.match(协调块, /等待数据库时间线就绪\(\)/, '删楼后必须等待数据库时间线就绪');
});

// ── E:自定义输入框是否仍受数据库随楼撤回保护(源契约) ─────────────

test('E1 自定义输入框全链:组件 submit → App 发送/发出 → 玩家行动事件 → 执行回合 创建真实双楼', () => {
  const 回合输入 = readFileSync('src/人妻公寓/界面/客户端/components/回合输入.vue', 'utf8');
  const app = readFileSync('src/人妻公寓/界面/客户端/App.vue', 'utf8');

  // 组件层:纯展示+纯 emit；普通 Enter 经输入法安全门提交，发送按钮仍直接 submit。
  assert.match(回合输入, /defineEmits<[\s\S]*submit/, '组件必须声明 submit 事件');
  assert.match(回合输入, /@compositionstart="组合输入中 = true"/);
  assert.match(回合输入, /@compositionend="组合输入中 = false"/);
  assert.match(回合输入, /@keydown="尝试提交"/, 'Enter 必须先经过输入法组合态门');
  assert.match(回合输入, /event\.preventDefault\(\);\s*emit\('submit'\);/, '合法 Enter 仍走 emit(submit)');
  assert.match(回合输入, /@click="emit\('submit'\)"/, '发送按钮走 emit(submit)');
  assert.doesNotMatch(回合输入, /\beventEmit\s*\(/, '组件不得直接调用发游戏事件(注释里提及 eventEmit 不算)');

  // App 层:模板把 submit 绑到 发送,发送 经 发出 发 人妻公寓:玩家行动
  assert.match(app, /@submit="发送"/);
  const 发出函数 = app.slice(app.indexOf('function 发出'), app.indexOf('async function 发送'));
  assert.match(发出函数, /eventEmit\('人妻公寓:玩家行动', 文本, 瓷砖\)/, '发出 必须发 人妻公寓:玩家行动 事件');

  // 脚本层:index 监听直达 执行回合,且 执行回合 创建真实消息而非只画游戏卷轴
  const 行动监听 = index.slice(index.indexOf("eventOn('人妻公寓:玩家行动'"), index.indexOf("eventOn('人妻公寓:重掷'"));
  assert.match(行动监听, /void 执行回合\(行动\.trim\(\), \{ 安抚门牌 \}\)/, '客户端 人妻公寓:玩家行动 事件必须直达 执行回合');
  assert.match(主回合, /createChatMessages\(/, '主回合必须创建真实消息而非只画游戏卷轴');
  assert.match(主回合, /role: 'user'/);
  assert.match(主回合, /role: 'assistant'/);
});

test('E2 成功路径先释放事务与前台租约、登记异步数据库任务，最后广播完成；V2 优先且不发 MESSAGE_SENT', () => {
  const 广播函数 = engine.slice(engine.indexOf('async function 广播生成完成事件'), engine.indexOf('let 数据库记录失败提示签名'));
  assert.match(广播函数, /触发数据库增量更新\(\)/, '优先使用数据库公开的 V2 增量更新入口');
  assert.match(广播函数, /GENERATION_ENDED/, '旧版仍须补发正常生成完成事件唤醒数据库插件扫楼');
  assert.match(广播函数, /GENERATION_STARTED/, '旧版先发 STARTED 覆盖可能残留的 quiet 生成记录');
  assert.match(
    广播函数,
    /GENERATION_ENDED, \(SillyTavern\.chat \?\? \[\]\)\.length/,
    'SillyTavern 的 GENERATION_ENDED 参数必须是 chat.length，不得再误传末楼 ID',
  );
  assert.doesNotMatch(广播函数, /\.emit\([^)]*MESSAGE_SENT/, '刻意不发 MESSAGE_SENT,避免惊醒 MVU 对玩家楼无条件跑一轮=双重记账');

  const 转正标志位置 = 主回合.indexOf('临时用户已转正 = true');
  const 待广播位置 = 主回合.indexOf('待广播回合完成 = true', 转正标志位置);
  const finally位置 = 主回合.indexOf('} finally {', 待广播位置);
  const 事务结束位置 = 主回合.indexOf('标记回合事务结束();', finally位置);
  const 前台释放位置 = 主回合.indexOf('前台租约.释放();', 事务结束位置);
  const 后台登记位置 = 主回合.indexOf('安排数据库回合后处理({ ...待安排数据库回合后处理 });', 前台释放位置);
  const 完成位置 = 主回合.indexOf("eventEmit('人妻公寓:回合完成')", 后台登记位置);
  assert.ok(待广播位置 > 转正标志位置, '双楼转正与最终 stat 提交后只能记录成功，不能在事务内解锁前台');
  assert.ok(finally位置 > 待广播位置, '真正收尾必须统一进入 finally');
  assert.ok(事务结束位置 > finally位置 && 前台释放位置 > 事务结束位置, '先结束回合事务，再释放共享前台租约');
  assert.ok(后台登记位置 > 前台释放位置, '数据库后处理只能在前台租约释放后登记');
  assert.ok(完成位置 > 后台登记位置, '回合完成必须是全部运行期门释放且异步任务已可靠登记后的最后开放信号');
  assert.match(
    engine.slice(engine.indexOf('function 安排数据库回合后处理'), engine.indexOf('function 安排数据库回合后处理') + 900),
    /setTimeout\(\(\) =>/,
    '数据库 SQL 与填表本体仍必须在下一任务拍异步执行',
  );
  assert.doesNotMatch(主回合, /await 广播生成完成事件\(/, '数据库插件等待不得继续占住前台回合锁');
});

test('E3 同步数据库回合禁止普通 insertRow 兜底,只走 SQLite mutation', () => {
  const 同步函数 = 数据库桥.slice(数据库桥.indexOf('export async function 同步数据库回合'), 数据库桥.indexOf('export interface 社交轨迹条目'));
  assert.match(同步函数, /执行SQLite写入\(/, '回合事件只走 SQLite mutation 路径');
  assert.doesNotMatch(同步函数, /insertRow/, '普通行 API 兜底被禁止(回档后旧消息存活会把记录挂错楼)');
  assert.match(同步函数, /return '失败'/, '非 SQLite 模式以显式失败态闭合');
});

test('E4 临时失败清理/重掷/回档都是 先标记冻结目标→物理删楼→等待数据库时间线', () => {
  // 主回合 finally 清理窄切片:未转正分支到快照恢复之间,必须 标记→删楼→等待 完整顺序
  const 未转正位置 = 主回合.indexOf('if (!临时用户已转正)');
  const finally清理 = 主回合.slice(未转正位置, 主回合.indexOf('恢复回合变量快照(chat快照, 本轮时间线仍有效)', 未转正位置));
  const 标记1 = finally清理.indexOf('标记数据库时间线将变更');
  const 删楼1 = finally清理.indexOf('内部删除聊天消息');
  const 等待1 = finally清理.indexOf('等待数据库时间线就绪');
  assert.ok(标记1 >= 0 && 标记1 < 删楼1 && 删楼1 < 等待1, '主回合 finally 必须 标记→删楼→等待数据库时间线');

  // 重掷窄切片:从冻结标记到 协调已删时间线 调用之间,必须 标记→删楼,随后经协调等待
  const 重掷起点 = 重掷.indexOf("标记数据库时间线将变更(记录.回合前末楼, '重掷回合',");
  const 重掷切片 = 重掷.slice(重掷起点, 重掷.indexOf('await 协调已删时间线(记录.回合前末楼', 重掷起点));
  const 标记2 = 重掷切片.indexOf('标记数据库时间线将变更');
  const 删楼2 = 重掷切片.indexOf('内部删除聊天消息');
  assert.ok(标记2 >= 0 && 标记2 < 删楼2, '重掷必须 标记→删楼,随后经 协调已删时间线 等待数据库时间线');

  // 回档窄切片:从冻结标记到 协调已删时间线 调用之间,必须 标记→删楼,随后经协调等待
  const 回档起点 = 回档.indexOf('标记数据库时间线将变更(楼层, ');
  const 回档切片 = 回档.slice(回档起点, 回档.indexOf('await 协调已删时间线(', 回档起点));
  const 标记3 = 回档切片.indexOf('标记数据库时间线将变更');
  const 删楼3 = 回档切片.indexOf('内部删除聊天消息');
  assert.ok(标记3 >= 0 && 标记3 < 删楼3, '回档必须 标记→删楼,随后经 协调已删时间线 等待数据库时间线');

  // 等待数据库时间线就绪 在 协调已删时间线 定义内(三条路径共用该收口)
  const 协调块 = engine.slice(engine.indexOf('async function 协调已删时间线'), engine.indexOf('export async function 协调原生时间线切换'));
  assert.match(协调块, /等待数据库时间线就绪\(\)/, '删楼后必须经协调函数等待数据库时间线就绪');
});

test('E5 数据库桥对宿主 MESSAGE_DELETED/MESSAGE_SWIPED 的独立监听仍存在', () => {
  assert.match(数据库桥, /eventOn\(tavern_events\.MESSAGE_DELETED/, '删除消息的独立监听必须在');
  assert.match(数据库桥, /eventOn\(tavern_events\.MESSAGE_SWIPED/, '滑动消息的独立监听必须在');
  assert.match(数据库桥, /eventOn\(tavern_events\.CHAT_CHANGED/);
  assert.match(数据库桥, /接入宿主时间线事件\(\)/, '模块顶层必须接线,不能被游戏逻辑的内部删楼租约监听消费掉');
});

test('E6 栅栏拒绝任何四表中楼层超过冻结目标的旧快照', () => {
  const 四表快照 = 楼层数 => ({
    sheet_events: { name: 'RQ_剧情事件', content: [['row_id', '楼层', '内容'], [1, 楼层数, 'A']] },
    sheet_memory: { name: 'RQ_人物长期记忆', content: [['row_id', '最后楼层', '内容'], [1, 楼层数, 'A']] },
    sheet_promises: { name: 'RQ_承诺与伏笔', content: [['row_id', '最后楼层', '内容'], [1, 楼层数, 'A']] },
    sheet_social: { name: 'RQ_社交轨迹', content: [['row_id', '最后楼层', '内容'], [1, 楼层数, 'A']] },
  });
  assert.equal(数据库快照未越过楼层(四表快照(10), 10), true);
  assert.equal(数据库快照未越过楼层(四表快照(11), 10), false, '事件表越界必须拒绝');
  assert.equal(数据库快照未越过楼层(四表快照(10), null), true);
});
