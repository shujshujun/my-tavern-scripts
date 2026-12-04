import type { SchemaType } from '../../../schema';
import { 户静态表, 门牌列表, type 门牌 } from '../../../stageConfig';
import { 录像带V4已经使用, 录像带V4微信消息键 } from '../录像带V4状态';
import { 是母亲视频父亲通话, 母亲视频通话可以发送, 母亲视频通话可以发送结束告别, 母亲视频通话可以提交最终回答 } from '../母亲视频通话系统';
import type { 微信消息记录 } from '../微信消息撤回';
import { 回国父亲会话回复类型, 读取回国姐妹群昵称, type 回国茶话会批次提交 } from '../回国系统';

/** 显示、点击复核和生成必须对准相同的群成员和环节。 */
export function 当前茶话会步骤(data: SchemaType) {
  const 路线 = data.系统._回国;
  if (路线.阶段 !== '姐妹茶话会进行中') return null;
  const 其他成员 = 路线.茶话会成员快照.filter(
    (m): m is 门牌 => m !== '302' && 门牌列表.includes(m as 门牌) && Boolean(data.户[m]),
  );
  if (!data.户['302'] || !其他成员.length) return null;
  const 步 = (任务: 回国茶话会批次提交['任务'], 回应成员: 门牌[] = []) => ({
    任务, 目标: 回应成员.join(','), 回应成员, 其他成员,
  });
  if (!路线.群名反应已完成) return 步('改名反应');
  if (!路线.母亲已坦白) return 步('坦白');
  if (路线.茶话会状态 === '逐人调侃') {
    const 未点评 = 其他成员.find(m => !路线.已回应点评成员.includes(m));
    return 未点评 ? 步('点评', [未点评]) : 步('转正事');
  }
  if (路线.茶话会状态 === '交代正事') {
    const 成员 = 其他成员.filter(m => !路线.已回应回国成员.includes(m)).slice(0, 2);
    return 成员.length ? 步('回应回国', 成员) : 步('收束');
  }
  return null;
}

export function 当前视频通话瓷砖(data: SchemaType | null) {
  if (!data || !是母亲视频父亲通话(data)) return null;
  const 通话 = data.系统._父亲通话;
  if (通话.状态 !== '通话中' || 通话.待回复.序号 > 0) return null;
  const 阶段 = data.系统._母亲视频通话终幕.状态;
  const id = JSON.stringify([通话.标识, 阶段, 通话.记录.length]);
  if (阶段 === '等待最终回答' && 母亲视频通话可以提交最终回答(data))
    return { id, 文案: '确认接下公寓', 行动: '爸，我接下公寓，会照顾好这里。' };
  if (阶段 === '结束衔接' && 母亲视频通话可以发送结束告别(data))
    return { id, 文案: '和父亲道别', 行动: '一路顺风，到了给我们报个平安。' };
  if (母亲视频通话可以发送(data))
    return { id, 文案: '回应父亲的近况', 行动: '家里和公寓我都在照看，你放心。' };
  return null;
}

export function 当前手机剧情瓷砖(data: SchemaType, 会话: string, 消息: readonly 微信消息记录[]) {
  const 建立 = (id: string, 文案: string, 行动: string) => ({ id, 文案, 行动 });
  if (会话 === '父亲') {
    const 回复 = 回国父亲会话回复类型(data);
    if (回复 === '无需收尾') return 建立(回复, '回复父亲：不用回来收尾', '爸，楼里的事我都能处理，你回来看看就好。');
    if (回复 === '确认准备') return 建立(回复, '确认交接准备就绪', '我准备好了，回来后我们就按约定交接。');
  }
  if (会话 === '姐妹群') {
    const 步 = 当前茶话会步骤(data);
    if (!步) return null;
    const id = 步.任务 + ':' + 步.目标;
    switch (步.任务) {
      case '改名反应': return 读取回国姐妹群昵称(消息) ? 建立(id, '看看大家对新群名的反应', '新群名我看到了，大家觉得怎么样？') : null;
      case '坦白': return 建立(id, '请母亲说说新群名', '妈，大家都在，和大家说说你为什么起这个名字吧。');
      case '点评': {
        const 名 = 户静态表[步.回应成员[0]].妻名;
        return 建立(id, '聊聊' + 名, `妈，你和${名}聊聊吧，我也在听。`);
      }
      case '转正事': return 建立(id, '问父亲的回国安排', '爸什么时候回来？大家在楼里有什么需要提前知道的？');
      case '回应回国': return 建立(id, '听听大家的安排', '大家听完有什么想问的？我们一起说清楚。');
      case '收束': return 建立(id, '确认大家已经知道', '安排我记下了，大家照常过日子，有事再联系。');
    }
  }
  if ((会话 === '102' || 会话 === '202') && 录像带V4已经使用(data) && data.系统._录像带V4.场景.状态 === '未开始' &&
    !['未开始', '已完成'].includes(data.系统._录像带V4.阶段)) {
    const 键 = 录像带V4微信消息键[会话];
    const 有 = (目标: string) => 消息.some(项 => 项.会话 === 会话 && 项.发 === '对方' && 项.类 !== '撤回' && 项.键 === 目标);
    if (有(键.戴锁) && !有(键.同意)) return 建立('录像带:' + 会话, '询问她对观看安排的决定', '收到了。关于这次观看安排，我想听你亲口说说自己的决定。');
  }
  return null;
}
