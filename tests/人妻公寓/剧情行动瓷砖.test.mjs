/* eslint-disable import-x/no-nodejs-modules -- Isolated host with production story, phone and save modules. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { host, assertReleased } from './helpers/离婚主入口环境.mjs';
import { createPhone, deferred } from './helpers/手机发送草稿环境.mjs';
import { fixture as tea } from './helpers/微信茶话会环境.mjs';

const game = 'src/人妻公寓/脚本/游戏逻辑/';

test('016、046：旧场人物不会进入当前专属现场，正式演员校验通过', () => {
  const e = host();
  const { Schema, 创建户节点 } = e.load('src/人妻公寓/schema.ts');
  const focus = e.load(game + 'snapshotSystem.ts').检测焦点;
  const cases = [
    ['301', ['301'], ['301'], '【事件在场妻:301】【事件关联夫:301】【安若妍不必停提交:H13余韵:1】', '安若妍不必停系统.ts', '安若妍不必停剧情演员错误', '301'],
    ['大堂', ['201', '302'], [], '【事件在场妻:201】【事件关联夫:201】【许曼君离婚提交:L1:待办理:39:1:-】', '许曼君离婚系统.ts', '许曼君离婚剧情演员错误', '201'],
  ];
  for (const [room, doors, men, event, module, check, expected] of cases) {
    const data = Schema.parse({ 户: Object.fromEntries(doors.map(m => [m, 创建户节点(4)])) });
    data.系统._母亲入列 = doors.includes('302');
    e.vars = { _场景: { 房间id: room, 进房末楼: 8 }, _粘滞: { 位置: room, 楼: 8, 们: doors, 夫们: men } };
    const cast = focus([{ role: 'user', content: '继续办理当前事件' }], data, 10, event);
    assert.deepEqual([...cast.妻在场], [expected]);
    assert.deepEqual([...cast.夫在场], []);
    assert.equal(e.load(game + module)[check](event, cast.妻在场, cast.夫在场), '');
  }
});

test('134：导出重载、删去中间楼、另存分支都能逐字读取。旧快照仍可读，损坏记录不会冒充原文', () => {
  const e = host();
  const api = e.load('src/人妻公寓/生成提示词记录.ts');
  const header = {}, rows = [], records = [];
  for (let i = 0; i < 25; i++) {
    const record = { 版本: 1, 生成id: 'r'+i, 文本: '【完整提示词快照】\n'+Array.from({length:i+1}, (_,j)=>'记录'+j+'记'.repeat(512)+'\r\n').join('')+'末行' };
    records.push(record);
    rows.push({ [api.生成提示词记录键]: api.归档生成提示词(record, header) });
  }
  const exported = JSON.parse(JSON.stringify({ header, rows: [rows[0], rows.at(-1)] }));
  for (const [i, n] of [[0,0],[1,24]]) assert.equal(api.读取消息提示词记录(exported.rows[i], exported.header), records[n].文本);
  assert.ok(Buffer.byteLength(JSON.stringify({ header, rows })) < Buffer.byteLength(JSON.stringify(records)) / 4);
  assert.equal(api.读取消息提示词记录({[api.生成提示词记录键]:records[7]}), records[7].文本);
  assert.equal(api.读取消息提示词记录(rows[0], {}), undefined);
  exported.header._rqgy_prompt_blocks[0] = '坏';
  assert.equal(api.读取消息提示词记录(exported.rows[1], exported.header), undefined);
  assert.equal(api.读取消息提示词记录(rows.at(-1), header), records[24].文本);
});

test('点选真实拍摄时段与六种分居决定；拒绝错场、错代和缺失照片', () => {
  const e = host(), data = e.read(), tiles = e.load(game + '剧情行动瓷砖.ts');
  const event = '【不再留门提交:nmd:4:A4:2:92】【场景剧情需回应】';
  const clock = e.load(game + '楼层时钟.ts').读取世界时间;
  data.系统._不再留门.照片.拍摄时段 = 17;
  const time = clock(17);
  assert.equal(tiles.列出剧情行动瓷砖(data,event)[0].行动, '照片是第'+time.天数+'天'+time.时段+'拍的。');
  const first = '【许曼君分居提交:第一幕初谈:3】', last = '【许曼君分居提交:第四幕私下决定:2】';
  const ids = text => [...tiles.列出剧情行动瓷砖(data,text)].map(x=>x.id);
  assert.deepEqual(ids(first), ['当面在场','先夫妻谈','暂缓']);
  assert.deepEqual(ids(last), ['继续关系','退出关系','暂不承诺']);
  const view = { id:'u', 内容:first, 标题:'初谈', 请求世代:4 };
  assert.equal(tiles.核对剧情瓷砖(data,view,{...view,选择:'暂缓'}).id,'暂缓');
  for (const override of [{ id:'other' },{ 内容:last },{ 请求世代:2 },{ 选择:'退出关系' }])
    assert.equal(tiles.核对剧情瓷砖(data,view,{...view,选择:'暂缓',...override}),undefined);
  data.系统._不再留门.照片.拍摄时段 = -1;
  assert.equal(tiles.列出剧情行动瓷砖(data,event).length,0);
});

test('新剧情点击后只请求一次正文，法律状态随正文成功持久保存', async () => {
  const e = host(), saved = e.st.chat.at(-1).variables[0].stat_data;
  saved.系统._场景剧情事务.瓷砖选择 = '承接';
  let observations = 0;
  e.ctx.generateRaw = () => { observations++; throw Error('新剧情不应再询问玩家说得是否够具体'); };
  assert.equal(await e.run(),true,e.warnings.join('\n'));
  assertReleased(e);
  assert.equal(observations,0);
  assert.equal(e.requests.length,1);
  assert.equal(e.read().系统._许曼君离婚.法律离婚已成立,true);
  assert.equal(e.read().系统._场景剧情事务.id,'');
});

test('回国茶话会：选择当前成员后实际发言入库才结算，缺席的目标成员不能被代答', async () => {
  for (const present of [true,false]) {
    const messages = ['母亲:那就听听大家怎么安排。','夏乔:我知道了。', ...(present ? ['沈静仪:我会到。'] : [])];
    const e = tea(messages);
    const tile = e.load('手机/手机剧情瓷砖.ts').当前手机剧情瓷砖(e.data, '姐妹群', []);
    assert.equal(tile.id, '回应回国:101,102');
    e.omitProgress = true;
    await e.send(tile.id);
    if (present) {
      assert.equal(e.events.length,1,e.warnings.join('\n'));
      assert.equal(e.commit().result.成功,true);
      assert.deepEqual([...e.data.系统._回国.已回应回国成员], ['101','102']);
    } else {
      assert.equal(e.events.length,0);
      assert.deepEqual([...e.data.系统._回国.已回应回国成员],[]);
    }
  }
});

test('手机剧情只收当前行动，点一次就原地请求回复，入库中重绘也不能重发', async () => {
  const e = createPhone(), data = e.st.chat.at(-1).stat_data;
  const 回复请求 = [];
  e.transient.注册手机聊天批次执行器(请求 => 回复请求.push(请求));
  data.户['302'] = structuredClone(data.户['101']);
  Object.assign(data.系统._回国, { 阶段: '姐妹茶话会进行中', 茶话会状态: '交代正事',
    茶话会成员快照: ['101', '102'], 群名反应已完成: true, 母亲已坦白: true, 正事已说明: true });
  e.page.会话 = '姐妹群';
  e.render();
  assert.equal(e.textarea(), null);
  const tile = e.screen.querySelector('.rqp-story-tile');
  assert.equal(tile.textContent, '听听大家的安排');
  const current = e.load('手机/手机剧情瓷砖.ts').当前手机剧情瓷砖(data, '姐妹群', []);
  for (const id of [undefined, '点评:101']) {
    assert.equal((await e.port.发消息('姐妹群', current.行动, undefined, id)).已接受, false);
    assert.equal(e.playerMessages().length, 0);
  }
  const 入库 = deferred();
  e.beforeUpdate = () => 入库.promise;
  tile.click();
  e.render();
  const 入库期间被禁用 = e.screen.querySelector('.rqp-story-tile').disabled;
  入库.resolve();
  assert.equal((await e.sends.at(-1).promise).已接受, true);
  await e.settle();
  assert.equal(e.playerMessages().length, 1);
  assert.equal(e.playerMessages()[0].文, current.行动);
  assert.equal(e.sends.at(-1).args[3], current.id);
  assert.deepEqual(回复请求.map(请求 => Array.from(请求.消息标识)), [[e.playerMessages()[0].标识]],
    '留在当前会话时，同一条已入库的行动应该只请求一次回复');
  assert.equal(入库期间被禁用, true);
  assert.equal(e.page.名, 'chat');
  assert.equal(e.page.会话, '姐妹群');
  e.screen.querySelector('.rqp-story-tile').click();
  assert.equal(e.playerMessages().length, 1);
  assert.equal(回复请求.length, 1);
});

test('回国收尾询问由玩家在父亲会话回复父亲，母亲随后以自己的身份发言', async () => {
  const e = createPhone();
  const data = e.st.chat.at(-1).stat_data;
  const 路线 = e.load('回国系统.ts');
  const 通知 = e.load('手机/通知桥.ts');
  data.户['302'] = structuredClone(data.户['101']);
  Object.assign(data.系统._回国, { 阶段: '待父亲询问', 父亲最早回信时段: e.clock() });
  assert.equal(await 通知.同步回国父亲微信(data), true);
  const 询问 = e.api.读库().消息.find(m => m.键 === 路线.回国父亲询问消息键);
  assert.equal(询问.会话, '父亲');
  assert.equal(e.quotes.微信消息发送者(询问, e.st.name1, '父亲'), '父亲');
  assert.equal(路线.提交回国父亲询问已送达(data).成功, true);

  e.page.会话 = '302';
  e.render();
  assert.equal(e.screen.querySelector('.rqp-story-tile'), null);
  e.page.会话 = '父亲';
  e.render();
  const 按钮 = e.screen.querySelector('.rqp-story-tile');
  assert.equal(按钮.textContent, '回复父亲：不用回来收尾');
  e.transient.注册手机聊天批次执行器(() => {});
  按钮.click();
  assert.equal((await e.sends.at(-1).promise).已接受, true);
  const [玩家回复] = e.playerMessages();
  assert.equal(玩家回复.会话, '父亲');
  assert.match(玩家回复.文, /^爸，/u);

  assert.equal(await 通知.写回国母亲固定气泡('无需收尾'), true);
  const 母亲回复 = e.api.读库().消息.find(m => m.键 === 路线.回国母亲无需收尾消息键);
  assert.equal(母亲回复.会话, '父亲');
  assert.equal(e.quotes.微信消息发送者(母亲回复, e.st.name1, '父亲'), '母亲');
});

test('母亲视频的通话、告别和最终交接各有独立按钮，现场等待期间不能点', () => {
  const e = host(), data = e.read();
  const video = e.load(game + '母亲视频通话系统.ts');
  const select = e.load(game + '手机/手机剧情瓷砖.ts').当前视频通话瓷砖;
  Object.assign(data.系统._父亲通话, { 标识: 'call', 期: 1, 模式: video.母亲视频通话模式, 状态: '通话中',
    待回复: { 序号: 0, 玩家说: '' }, 记录: [] });
  const v = data.系统._母亲视频通话终幕;
  Object.assign(v, { 标识:'call', 状态:'通话中' });
  const first = select(data);
  assert.equal(first.文案,'回应父亲的近况');
  v.状态 = '等待现场正文';
  assert.equal(select(data), null);
  v.状态 = '结束衔接';
  assert.equal(select(data).文案, '和父亲道别');
  v.状态 = '等待最终回答';
  v.最终交接已出现 = true;
  assert.equal(select(data).文案, '确认接下公寓');
  assert.notEqual(select(data).id, first.id);
  data.系统._父亲通话.待回复.序号 = 3;
  assert.equal(select(data), null);
});

test('同一现场的失败重试保留原瓷砖，重开聊天或换楼不能重放', () => {
  const e = host(), cache = e.load('src/人妻公寓/界面/客户端/回合恢复缓存.ts');
  const store = new Map(), storage = { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k) };
  const context = { 聊天ID: 'chat', 锚楼: 6, 锚签名: 'text', 时间线世代: 3 };
  const tile = { id:'安抚:101:待诉苦:0', 地点:'101', 楼:6, 时段:14 };
  cache.保存回合恢复记录(storage, { ...context, 行动:'听她说', 瓷砖: tile, 记录时间: 100 });
  assert.deepEqual(JSON.parse(JSON.stringify(cache.读取回合恢复记录(storage,context,110).瓷砖)),tile);
  assert.equal(cache.读取回合恢复记录(storage,{...context,锚楼:7},110),null);
  assert.equal(cache.读取回合恢复记录(storage,{...context,时间线世代:5},110),null);
});
