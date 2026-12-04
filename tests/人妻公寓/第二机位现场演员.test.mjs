import assert from 'node:assert/strict';
import test from 'node:test';
import { host } from './helpers/离婚主入口环境.mjs';

function 准备现场(阶段, 丈夫应在家) {
  const e = host();
  const game = name => e.load('src/人妻公寓/脚本/游戏逻辑/' + name);
  const { Schema, 创建户节点 } = e.load('src/人妻公寓/schema.ts');
  const data = Schema.parse({ 户: { 102: 创建户节点(0) } });
  data.户['102'].妻.当前阶段 = 5;
  data.户['102'].妻.阶段性癖 = '视奸欲';
  data.系统._摄像头布设['102'] = true;
  data.系统._第二机位.阶段 = 阶段;
  data.系统._第二机位.最早继续日 = 0;
  const clock = game('楼层时钟');
  const t = Array.from({ length: 84 }, (_, n) => n).find(n =>
    clock.妻位置推算('102', n, data.户['102']) === '102' &&
    clock.丈夫在楼(data.户['102'], '102', n) === (丈夫应在家 ? '在家' : '外出'),
  );
  assert.notEqual(t, undefined);
  data.系统._绝对时段 = t;
  e.vars = { _场景: { 房间id: '102' } };
  return { e, data, route: game('第二机位系统') };
}

test('门缝第三拍丈夫临时回家，第四拍不再沿用他的现场写权', async () => {
  const { e, data, route } = 准备现场('待门缝', false);
  let event = route.执行第二机位地点动作(data, '门缝那一眼', '102').事件;
  for (let beat = 1; beat <= 4; beat++) {
    const floor = 32 + beat;
    const view = await e.main.组快照注入([], data, floor, floor - 1, event);
    assert.deepEqual([...view.妻在场], ['102']);
    assert.deepEqual([...view.夫在场], beat === 3 ? ['102'] : [], '门缝第' + beat + '拍丈夫在场');
    assert.deepEqual([...view.变量范围.夫], [...view.夫在场]);
    if (beat < 4) {
      const commit = route.提交第二机位剧情事件(data, event, '102', floor);
      assert.ok(commit.成功, commit.提示);
      event = commit.后续剧情.事件;
    }
  }
});

test('酒局三拍只给顾国栋现场写权，沈静仪在家也不会带进她的角色和微信资料', async () => {
  const { e, data, route } = 准备现场('待对饮', true);
  const snapshot = e.load('src/人妻公寓/脚本/游戏逻辑/snapshotSystem');
  const first = route.准备第二机位对饮(data);
  assert.ok(first.成功, first.提示);
  let event = first.事件;
  for (let beat = 1; beat <= 3; beat++) {
    const floor = 40 + beat;
    const view = await e.main.组快照注入([], data, floor, floor - 1, event);
    assert.deepEqual([...view.夫在场], ['102']);
    assert.deepEqual([...view.变量范围.夫], ['102']);
    assert.deepEqual([...view.妻在场], [], '酒局第' + beat + '拍妻在场');
    assert.deepEqual([...view.变量范围.妻], []);
    assert.deepEqual([...snapshot.检测焦点([], data, floor, event).私聊可召回妻], []);
    assert.doesNotMatch(view.快照, /沈静仪\(102室\)\|本人在场/u);
    if (beat < 3) {
      const commit = route.提交第二机位剧情事件(data, event, '102', floor);
      assert.ok(commit.成功, commit.提示);
      event = commit.后续剧情.事件;
    }
  }
});
