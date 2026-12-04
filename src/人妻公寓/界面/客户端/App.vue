<template>
  <div class="apt" :class="{ 'keyboard-open': 键盘打开 }">
    <div class="page" :class="{ 'foreground-decision': 前台硬决策中 }" :inert="通关纪念开 || undefined">
      <!-- 错误护栏:任何运行时异常显示在此,不再整屏空白(点击即散,不常驻) -->
      <AuxPanel v-if="错误信息" label="界面异常" direction="down" :default-open="true" :reset-key="错误信息">
        <div class="err" role="alert">{{ 错误信息 }}</div>
        <button class="btn" type="button" @click="错误信息 = ''">关闭此提示</button>
      </AuxPanel>

      <!-- 酒馆外层的数据库公告在移动端真全屏不可见；在游戏层镜像真实运行阶段。 -->
      <transition name="loc-flash">
        <div v-if="移动端 && 数据库运行文案" class="db-running-banner" role="status" aria-live="polite">
          <span class="db-running-pulse" />
          <span
            ><b>{{ 数据库运行文案 }}</b
            ><small>长期记忆正在计算，请稍候，不要重复点击</small></span
          >
        </div>
      </transition>

      <!-- 首次移动端建议：明确允许窗口模式；任一选择都会记住，不在退出全屏后反复遮挡。 -->
      <div
        v-if="显示移动端全屏引导"
        class="mobile-fullscreen-cta"
        role="dialog"
        aria-labelledby="mobile-fullscreen-title"
      >
        <Ic n="expand" />
        <span class="mobile-fullscreen-copy"
          ><b id="mobile-fullscreen-title">建议全屏打开游戏</b><small>全屏并非强制，也可以继续使用窗口模式</small></span
        >
        <div class="mobile-fullscreen-actions">
          <button type="button" class="mobile-fullscreen-primary" @click="打开移动端全屏">进入全屏</button>
          <button type="button" class="mobile-fullscreen-window" @click="继续窗口模式">继续窗口模式</button>
        </div>
      </div>

      <!-- 转场横幅(gal 式地点闪卡:走动的即时反馈) -->
      <transition name="loc-flash">
        <div v-if="转场" :key="转场" class="loc-banner">
          <div class="ui-kicker">MOVE</div>
          <b>{{ 转场 }}</b>
        </div>
      </transition>

      <!-- 右上角:手机只留全屏+设置；桌面仍保留主题快捷钮 -->
      <span class="corner-btns" :class="{ 'above-setup': 首次说明开 }">
        <button v-if="就绪 && data.系统._序章完成 && !data.系统._坏结局" class="btn mini settlement-entry" type="button" title="旅程进度与通关纪念" aria-label="查看旅程进度与通关纪念" :disabled="通关展示忙碌()" @click="查看通关纪念">
          {{ 通关当前成绩?.评级 ?? 'C' }}
        </button>
        <button v-if="!移动端" class="btn mini icon" :title="暗色 ? '切回日间模式' : '切换夜间模式'" @click="切换主题">
          <Ic :n="暗色 ? 'sun' : 'moon'" />
        </button>
        <button class="btn mini icon" :title="全屏中 ? '退出全屏' : '沉浸全屏'" @click="切换全屏">
          <Ic n="expand" />
        </button>
        <button class="btn mini icon" title="设置" @click="设置开 = true">
          <Ic n="ops" />
        </button>
      </span>

      <SettingsPopup
        :ready="就绪"
        :prologue-complete="!!data?.系统?._序章完成"
        :sending="发送中"
        :restart-armed="重开确认"
        @restart="点重开"
      />

      <FirstRunSetup
        v-model:open="首次说明开"
        :auto-open="就绪 && !data.系统._序章完成"
        :script-alive="脚本存活"
        @toast="转发首次准备提示"
      />

      <!-- ═══════════ 数据未就绪 ═══════════ -->
      <template v-if="!就绪">
        <div class="hint center">……楼道的声控灯还没亮(等待存档数据)……</div>
        <p class="heartbeat" :class="{ dead: !脚本存活 }">
          {{ 脚本存活 ? '✓ 游戏逻辑脚本心跳正常' : '✗ 未检测到游戏逻辑脚本(请确认脚本已启用)' }}
        </p>
      </template>

      <!-- ═══════════ 坏结局覆盖层(单向锁;P6 按死法差分精修) ═══════════ -->
      <template v-else-if="data.系统._坏结局">
        <header class="masthead ending">考 验 失 败</header>
        <div class="ending-body">
          <p class="ending-line">{{ data.系统._坏结局 }}</p>
          <p class="hint">父亲收回了这栋楼。你可以在往事里回到从前的某一页,重新来过。</p>
          <button v-if="时间撤销可用" class="btn" :disabled="发送中" @click="发起时间撤销">撤销刚才的时间推进</button>
          <button class="btn" @click="打开史册">翻开往事</button>
        </div>
      </template>

      <!-- ═══════════ 序章标题屏(gal タイトル:全屏立面KV + 纹章logo + 竖排木牌菜单;A4 已外移 components/序章标题屏.vue) ═══════════ -->
      <template v-else-if="!data.系统._序章完成">
        <PrologueTitleScreen
          :sending="发送中"
          :script-alive="脚本存活"
          @start="开始考验"
          @open-setup="打开首次说明"
          @open-settings="设置开 = true"
        />
      </template>

      <!-- ═══════════ 日常主界面 ═══════════ -->
      <template v-else>
        <div class="ui-kicker center">WUTONGLI APARTMENT / MANAGER MODE</div>
        <header class="masthead">人 妻 公 寓</header>

        <!-- HUD:数据专属框架(时间块 + 三轴瓦片,与功能按钮分离;按钮在底部 dock) -->
        <div class="hud">
          <div class="hud-time">
            <div class="ui-kicker">第 {{ 天数 }} 天 · 第 {{ 周数 }} 周</div>
            <b><Ic n="clock" />{{ 星期 }} · {{ 时段 }}</b>
          </div>
          <div class="hud-stats">
            <div class="hstat" title="现金">
              <small>现金</small>
              <b>¥{{ data.现金 }}</b>
            </div>
            <button
              type="button"
              class="battery resource energy"
              :class="{ warn: data.玩家资源.精力.当前值 * 4 <= 精力上限, muted: 性爱进行中 }"
              title="精力：普通现场互动楼的行动权限；点击查看成长详情"
              @click="显示资源详情 = '精力'"
            >
              <small>精力 LV{{ 精力等级 }}</small>
              <span class="cells">
                <i v-for="n in 10" :key="n" :class="{ on: n <= 精力格数 }" />
              </span>
              <b>{{ data.玩家资源.精力.当前值 }}/{{ 精力上限 }}</b>
            </button>
            <button
              type="button"
              class="battery resource stamina"
              :class="{ warn: data.玩家资源.体力.当前值 * 4 <= 体力上限, active: 性爱进行中 }"
              title="体力：亲密场景续航；点击查看成长详情"
              @click="显示资源详情 = '体力'"
            >
              <small>体力 LV{{ 体力等级 }}</small>
              <span class="cells">
                <i v-for="n in 10" :key="n" :class="{ on: n <= 体力格数 }" />
              </span>
              <b>{{ data.玩家资源.体力.当前值 }}/{{ 体力上限 }}</b>
            </button>
            <!-- 胜任/风闻=电池条(格子随值增减,低胜任/高风闻亮红报警) -->
            <button
              type="button"
              class="battery competence"
              :title="`胜任度：父亲对你管楼的评价；当前红线 ${胜任红线}，状态 ${胜任状态}`"
              :aria-label="`查看胜任详情，当前 ${Math.round(data.胜任度)}，${胜任状态}`"
              :class="{ warn: 正式通牒中 || data.胜任度 - 胜任红线 <= 9 }"
              @click="显示胜任详情 = true"
            >
              <small>胜任 · {{ 胜任状态 }}</small>
              <span class="cells">
                <i v-for="n in 10" :key="n" :class="{ on: n <= Math.round(data.胜任度 / 10) }" />
              </span>
              <b>{{ Math.round(data.胜任度) }}</b>
            </button>
            <button
              type="button"
              class="battery risk rumor"
              :class="[`rumor-level-${风闻档位}`, { warn: 风闻档位 >= 3 }]"
              :title="`风闻 ${Math.round(data.风闻)}，当前档位：${风闻状态}。点击查看来源与平息提示`"
              :aria-label="`查看风闻详情，当前 ${Math.round(data.风闻)}，${风闻状态}`"
              @click="显示风闻详情 = true"
            >
              <small>风闻 · {{ 风闻状态 }}</small>
              <span class="cells rumor-cells" aria-hidden="true">
                <i v-for="n in 4" :key="n" :class="{ on: n <= 风闻档位 }" />
              </span>
              <b>{{ Math.round(data.风闻) }}</b>
            </button>
          </div>
          <div
            v-if="欠租账.length"
            class="rent-ledger"
            :title="欠租账.map(项 => `${项.门牌} ${项.妻名}:${项.笔数}笔`).join('；')"
          >
            <Ic n="book" />
            <span
              ><small>待收租</small><b>{{ 欠租账.length }}户 / {{ 欠租总笔数 }}笔</b></span
            >
            <i v-for="项 in 欠租账" :key="项.门牌" :title="`${项.门牌} ${项.妻名}`">{{ 项.门牌 }}</i>
          </div>
        </div>

        <div v-if="显示资源详情" class="mask resource-detail-mask" @click.self="显示资源详情 = null">
          <section class="resource-detail-card" :class="资源详情.种类 === '精力' ? 'energy' : 'stamina'">
            <button class="sheet-close" type="button" @click="显示资源详情 = null">✕</button>
            <div class="ui-kicker">PLAYER CONDITION / {{ 资源详情.种类 }}</div>
            <h3>{{ 资源详情.种类 }} LV{{ 资源详情.等级 }}</h3>
            <div class="resource-detail-value">
              <b>{{ 资源详情.资源.当前值 }}</b
              ><span>/ {{ 资源详情.上限 }}</span>
            </div>
            <p>
              训练经验 {{ 资源详情.当前
              }}<template v-if="资源详情.下级门槛 !== null"> / {{ 资源详情.下级门槛 }}</template
              ><template v-else> · 已达到最高等级</template>
            </p>
            <p>永久上限加成 +{{ 资源详情.资源.永久上限加成 }}</p>
            <small v-if="资源详情.种类 === '精力'">晨跑每天最多取得 1 点训练经验；普通现场互动成功后消耗 1 点。</small>
            <small v-else>健身与当天首次圆满亲密场景共享每日训练收益；亲密场景每个成功楼消耗 1 点。</small>
            <em>小憩和补给无法回满；睡到次日早晨才会完全恢复。</em>
          </section>
        </div>

        <div v-if="显示胜任详情" class="mask rumor-detail-mask" @click.self="显示胜任详情 = false">
          <section
            class="rumor-detail-card competence-detail-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="competence-title"
          >
            <button class="sheet-close" type="button" aria-label="关闭胜任详情" @click="显示胜任详情 = false">✕</button>
            <div class="ui-kicker">MANAGEMENT REVIEW / 胜任账</div>
            <header class="rumor-detail-head">
              <span>
                <small>{{ data.系统._难度 }}难度 · 红线 {{ 胜任红线 }}</small>
                <h3 id="competence-title">{{ 胜任状态 }}</h3>
              </span>
              <b>{{ Math.round(data.胜任度) }}</b>
            </header>
            <p class="rumor-summary">
              {{ 正式通牒中 ? `最后通牒仍在生效，必须在下次考核前恢复到 ${胜任红线 + 1} 以上。` : 胜任状态说明 }}
            </p>

            <div class="rumor-alerts">
              <p :class="{ hot: 正式通牒中 }">
                <b>{{ 正式通牒中 ? '最后通牒' : '考核状态' }}</b>
                <span>{{ 正式通牒中 ? `第 ${data.系统._通牒期} 期发出` : '当前没有正式通牒' }}</span>
              </p>
              <p>
                <b>下一次考核</b><span>{{ 下一次考核提示 }}</span>
              </p>
            </div>

            <section class="rumor-events competence-tasks">
              <h4>本期待处理</h4>
              <div v-if="胜任待办.length" class="rumor-event-list">
                <article v-for="任务 in 胜任待办" :key="任务.id">
                  <header>
                    <b>{{ 任务.地点 }} · {{ 任务.模板 }}</b
                    ><em>{{ 任务.级别 }}</em>
                  </header>
                  <small>{{
                    绝对时段 > 任务.截止时段
                      ? `已逾期 ${绝对时段 - 任务.截止时段} 时段，可补办`
                      : `截止时段 ${任务.截止时段}`
                  }}</small>
                </article>
              </div>
              <p v-else class="rumor-empty">本期没有待处理楼务。</p>
            </section>

            <section class="rumor-events competence-tasks">
              <h4>本期已完成</h4>
              <div v-if="胜任已完成.length" class="rumor-event-list">
                <article v-for="(事项, index) in 胜任已完成" :key="`${事项.任务}:${事项.地点}:${index}`">
                  <header>
                    <b>{{ 事项.地点 }} · {{ 事项.任务 }}</b
                    ><em>{{ 事项.按期 ? '按期' : '补办' }}</em>
                  </header>
                  <small>{{ 事项.方式 }}</small>
                </article>
              </div>
              <p v-else class="rumor-empty">本期还没有完成记录。</p>
            </section>

            <section class="rumor-events competence-tasks">
              <h4>最近记分</h4>
              <div v-if="胜任最近记分.length" class="rumor-event-list">
                <article v-for="条目 in 胜任最近记分" :key="条目.id">
                  <header>
                    <b>{{ 条目.原因 || 条目.类别 }}</b>
                    <em :class="{ down: 条目.变动 < 0 }">{{ 条目.变动 > 0 ? '+' : '' }}{{ 条目.变动 }}</em>
                  </header>
                  <small>第 {{ 条目.考核期 }} 期 · {{ 条目.类别 }}</small>
                </article>
              </div>
              <p v-else class="rumor-empty">还没有可追溯的胜任变化。</p>
            </section>

            <div class="rumor-guidance">
              <p>
                <b>本期正向</b><span>{{ data.系统._管理考核.本期正向 }} / 6</span>
              </p>
              <p :class="{ hot: 正式通牒中 }">
                <b>真实失败主因</b><span>{{ data.系统._管理考核.通牒原因 || '尚未形成' }}</span>
              </p>
            </div>
          </section>
        </div>

        <div v-if="显示风闻详情" class="mask rumor-detail-mask" @click.self="显示风闻详情 = false">
          <section
            class="rumor-detail-card"
            :class="`rumor-level-${风闻档位}`"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rumor-detail-title"
          >
            <button class="sheet-close" type="button" aria-label="关闭风闻详情" @click="显示风闻详情 = false">✕</button>
            <div class="ui-kicker">BUILDING TALK / 风闻账</div>
            <header class="rumor-detail-head">
              <span>
                <small>当前档位</small>
                <h3 id="rumor-detail-title">{{ 风闻状态 }}</h3>
              </span>
              <b>{{ Math.round(data.风闻) }}</b>
            </header>
            <p class="rumor-summary">{{ 风闻状态说明 }}</p>
            <p class="rumor-summary"><b>风闻趋势：</b>{{ 风闻趋势 }}</p>

            <div class="rumor-thresholds" aria-label="风闻档位阈值">
              <span v-for="项 in 风闻阈值" :key="项.值" :class="{ active: 风闻档位 >= 项.档 }">
                <b>{{ 项.值 }}</b
                ><small>{{ 项.名 }}</small>
              </span>
            </div>

            <div class="rumor-alerts">
              <p :class="{ hot: 风闻账.危机活跃 }">
                <b>{{ 风闻账.危机活跃 ? '危机活跃' : '当前无危机' }}</b>
                <span>{{ 风闻危机提示 }}</span>
              </p>
              <p :class="{ hot: 当前投诉存在 }">
                <b>{{ 当前投诉存在 ? '投诉处理中' : '当前无投诉' }}</b>
                <span>{{ 当前投诉提示 }}</span>
              </p>
            </div>

            <section class="rumor-events">
              <h4>最近来源</h4>
              <div v-if="风闻最近事件.length" class="rumor-event-list">
                <article v-for="事件 in 风闻最近事件" :key="事件.id">
                  <header>
                    <b>{{ 风闻事件安全摘要(事件) }}</b>
                    <em :class="{ down: 事件.增量 < 0 }">{{ 事件.增量 > 0 ? '+' : '' }}{{ 事件.增量 }}</em>
                  </header>
                  <small>{{ 风闻事件位置(事件) }}</small>
                  <p v-if="事件.迹象">{{ 事件.迹象 }}</p>
                  <footer>
                    <span>{{ 事件.状态 || '已记录' }}</span>
                    <span v-if="事件.父亲责任 && 事件.父亲责任 !== '无'">{{ 风闻父亲责任标签(事件) }}</span>
                  </footer>
                </article>
              </div>
              <p v-else class="rumor-empty">最近没有可追溯的风闻来源。</p>
            </section>

            <div class="rumor-guidance">
              <p>
                <b>自然平息</b><span>{{ 风闻自然平息提示 }}</span>
              </p>
              <p>
                <b>住户公关</b><span>{{ 风闻公关提示 }}</span>
              </p>
            </div>
          </section>
        </div>

        <!-- 头像行:已入住户(焦点亮/在场半亮/离场暗);点开档案 -->
        <div class="avatar-row">
          <div
            v-for="项 in 头像列表"
            :key="项.门牌"
            class="avatar"
            :class="[项.态, 项.冷落态, 项.怀孕态]"
            :title="`${项.妻名}(${项.门牌})${项.冷落说明 ? ` · ${项.冷落说明}` : ''}`"
            @click="!静音会议正式中 && !前台硬决策中 && (选中门牌 = 项.门牌)"
          >
            <img
              v-if="!头像失效[项.妻名]"
              class="avatar-glyph img"
              :src="头像图(项.妻名)"
              :alt="项.冷落说明 ? `${项.妻名}，${项.冷落说明}` : 项.妻名"
              @error="头像失效[项.妻名] = true"
            />
            <span
              v-else
              class="avatar-glyph"
              role="img"
              :aria-label="项.冷落说明 ? `${项.妻名}，${项.冷落说明}` : 项.妻名"
              >{{ 项.妻名[0] }}</span
            >
            <span class="avatar-name">{{ 项.妻名 }}</span>
          </div>
        </div>

        <!-- 待办软引导(职务引导,开局流程③;不硬锁,可划掉) -->
        <AuxPanel v-if="显示待办" label="开局待办" :hint="'未完成 ' + 待办列表.filter(项 => !项.完成).length + ' 项'" direction="down" :reset-key="当前聊天ID()">
        <div class="todo-bar">
          <span v-for="项 in 待办列表" :key="项.键" class="todo-item" :class="{ done: 项.完成 }">
            {{ 项.完成 ? '✓' : '·' }} {{ 项.文字 }}
          </span>
          <button class="btn mini" type="button" title="本局不再提示这些待办" @click="划掉待办">不再提示</button>
        </div>

        </AuxPanel>

        <div class="play-area">
        <!-- 正文舞台:背景四层在 wrap 上,立绘钉右下,正文滚动层浮最上(垫板压立绘,gal 层次) -->
        <div
          class="story-wrap"
          :class="[
            `portrait-count-${Math.min(立绘列表.length, 6)}`,
            {
              'portraits-many': 立绘列表.length >= 4,
              'story-glory': !!荣耀洞图,
              'story-adult-cg': 显示成人CG,
              'story-family-plan': !!当前事件CG,
              'story-family-plan-portrait': !!当前事件CG?.保留夏乔,
              'story-visual-only': 正文隐藏,
              'story-special-interaction': 录像带交互幕 || 录像带V4中 || 静音会议交互幕,
              'story-mute-meeting': 静音会议显示组合图,
              'story-intimacy-open': 性爱进行中 && 亲密抽屉展开 && !当前事件CG,
              'story-mother-video': 母亲视频终幕已接通,
              'story-divorce-flash': 离婚结果白闪,
            },
          ]"
          :style="[场景色, 场景图样式]"
        >
          <!-- 隐藏正文(2026-07-19 用户点单,gal惯例):渐隐文字层欣赏立绘;只认这颗钮,再按恢复(误触不弹回) -->
          <button
            v-if="!录像带任一中 && !静音会议交互幕"
            class="story-hide-btn"
            :title="正文隐藏 ? '显示正文' : '隐藏正文,欣赏画面'"
            @click.stop="正文隐藏 = !正文隐藏"
          >
            <Ic :n="正文隐藏 ? 'eye' : 'eyeOff'" />
          </button>
          <div v-if="第二机位REC" class="second-camera-rec" aria-label="第二机位正在录制">
            <span class="second-camera-rec__dot" />
            <b>REC</b>
            <em>CAM-2</em>
          </div>
          <div v-if="不再留门REC" class="second-camera-rec" aria-label="202本次录制进行中"><span class="second-camera-rec__dot" /><b>REC</b><em>202</em></div>
          <MuteMeetingStage
            :formal="静音会议正式中"
            :interaction-open="静音会议交互幕"
            :phase-name="静音会议阶段短名"
            :shot-label="静音会议拍数文案"
            :topic="静音会议场景.议题"
            :visual-open="静音会议显示组合图"
            :visual-state="静音会议画面状态"
            :image-url="静音会议当前图地址"
            @image-load="静音会议图加载成功"
            @image-error="静音会议图加载失败"
          />
          <VideoTapeStage
            :open="录像带交互幕"
            :stage="录像带阶段"
            :local-result="录像带本地结果"
            :tap-count="录像带连点计数"
            :tap-target="录像带连点目标"
            :sending="发送中"
          />
          <VideoTapeV4Stage
            :open="录像带V4中"
            :snapshot="录像带V4快照"
            :image-url="录像带V4图片地址"
            :sending="录像带V4操作锁"
            @image-error="录像带V4图片加载失败"
          />
          <FamilyPlanStage
            :open="!!当前事件CG"
            :image-url="当前事件CG地址"
            :title="当前事件CG?.标题 ?? ''"
            :kicker="当前事件CG眉题"
            :close-label="当前事件CG关闭文案"
            @close="关闭当前事件CG"
            @image-error="当前事件CG加载失败"
          />
          <MuteMeetingInteraction
            :id="静音会议互动id"
            :open="静音会议交互幕"
            :failure-count="静音会议互动失败次数"
            :title="静音会议互动标题"
            :copy="静音会议互动说明"
            :participants="静音会议参与妻"
            :b-target="静音会议B目标"
            :focus-wife="静音会议场景.重点妻"
            :lit-wives="静音会议连点点亮妻"
            :pending="静音会议互动待操作"
            :result="静音会议互动结果"
            :c-mode="静音会议C模式"
            :focus-wife-name="静音会议重点妻名"
            :holding="静音会议长按中"
            :tap-count="静音会议连点计数"
            :tap-target="静音会议连点目标"
            :waiting-retry="静音会议等待AI重试"
            :sending="发送中"
            :recovery-available="静音会议互动补偿可用"
            :avatar-failed="头像失效"
            :avatar-image="头像图"
            @b-target="选择静音会议B目标"
            @c-mode="选择静音会议C模式"
            @a-down="静音会议A按下"
            @a-up="静音会议A抬起"
            @b-down="静音会议B按下"
            @b-up="静音会议B抬起"
            @c-down="静音会议C按下"
            @c-up="静音会议C抬起"
            @pointer-cancel="静音会议指针取消"
            @retry="重试静音会议互动续拍"
            @recover="静音会议互动补偿通过"
            @avatar-error="头像失效[$event] = true"
          />
          <Transition name="fade">
            <div
              v-if="母亲视频终幕已接通 && 母亲视频终幕CG地址"
              class="mother-video-stage"
              :data-cg-id="母亲视频终幕CG?.id ?? ''"
            >
              <img
                :src="母亲视频终幕CG地址"
                :data-cg-id="母亲视频终幕CG?.id ?? ''"
                alt=""
                draggable="false"
                @error="母亲视频终幕CG加载失败"
              />
            </div>
          </Transition>
          <Transition name="fade">
            <div
              v-if="显示成人CG && !静音会议显示组合图 && !母亲视频终幕已接通"
              class="adult-cg-stage"
              :class="{ 'adult-cg-stage-double': 当前成人CG显示槽位.length > 1 }"
              :style="{ '--adult-cg-img': `url(${当前成人CG地址})` }"
            >
              <div class="adult-cg-grid">
                <div
                  v-for="槽 in 当前成人CG显示槽位"
                  :key="`${槽.项.id}:${槽.epoch}`"
                  class="adult-cg-frame"
                  :class="{ loading: 槽.加载中 }"
                >
                  <img
                    :src="成人CG地址(槽.项)"
                    :data-cg-id="槽.项.id"
                    :data-cg-epoch="槽.epoch"
                    alt=""
                    draggable="false"
                    @load="成人CG已加载"
                    @error="成人CG加载失败"
                  />
                </div>
              </div>
            </div>
          </Transition>
          <TransitionGroup
            v-if="
              立绘显示 &&
              !显示成人CG &&
              !静音会议显示组合图 &&
              !母亲视频终幕已接通 &&
              (!当前事件CG || 当前事件CG.保留夏乔)
            "
            name="fade"
          >
            <span
              v-for="绘 in 立绘列表"
              :key="绘.src"
              class="portrait-slot"
              :class="{ 'portrait-slot-glory': 绘.src.includes('/立绘/荣耀洞_') }"
              :style="绘.style"
            >
              <img
                class="portrait"
                :class="{ 'portrait-glory': 绘.src.includes('/立绘/荣耀洞_') }"
                :src="绘.src"
                alt=""
                draggable="false"
                @error="立绘失效[绘.src] = true"
              />
            </span>
          </TransitionGroup>
          <!-- 正文卷轴:只演当前幕,且幕跟着房间走——人走了戏就收,回来戏还在(氛围色随位置)(A8a 迁入 components/正文卷轴.vue) -->
          <StoryScroll
            ref="正文卷轴"
            :veiled="正文隐藏 || 录像带交互幕 || 录像带V4中 || 静音会议交互幕 || !!当前事件CG"
            :in-scene="母亲视频终幕已接通 || 在幕中"
            :sending="发送中"
            :current-room="当前房间"
            :room-people="当前房间 ? 房内的人(当前房间) : []"
            :arrival-title="到场标题"
            :arrival-description="到场描写"
            :arrival-hint="到场提示"
            :entries="当前幕"
            :editing-floor="编辑中楼"
            :editing-text="编辑文本"
            :editing-saving="编辑保存中"
            :stream-segments="流式段"
            :failed-draft-segments="失败残稿段"
            :runtime-stage="运行阶段"
            :wait-seconds="生成等待秒"
            :retry-action="待重试行动"
            :avatar-failed="头像失效"
            :avatar-name="头像名"
            :avatar-image="头像图"
            @update-editing-text="编辑文本 = $event"
            @cancel-edit="取消编辑"
            @save-edit="存编辑"
            @open-floor-prompt="打开楼层提示词"
            @open-event-prompt="打开事件提示词"
            @edit-entry="开编辑"
            @cancel-turn="取消回合"
            @abandon-and-retry="放弃并重试"
            @avatar-error="头像失效[$event] = true"
          />
          <div
            v-if="性爱进行中"
            v-show="!安若妍H7决策中 && !当前事件CG"
            class="intimacy-stage-dock"
            :class="{ open: 亲密抽屉展开, critical: data.玩家资源.体力.当前值 <= 1 }"
            @click.self="亲密抽屉展开 = false"
          >
            <Transition name="intimacy-sheet">
              <section v-if="亲密抽屉展开" class="intimacy-panel" role="region" aria-label="亲密场景详细操作">
                <header>
                  <span><small>PRIVATE SCENE</small><b>参与者与收尾</b></span>
                  <button
                    type="button"
                    class="intimacy-collapse"
                    aria-label="收起亲密场景详情"
                    @click="亲密抽屉展开 = false"
                  >
                    收起
                  </button>
                </header>
                <div class="intimacy-people">
                  <article
                    v-for="项 in 性爱参与者列表"
                    :key="项.门牌"
                    :class="{
                      satisfied: 项.满意度 >= 项.满意目标,
                      focused: 项.门牌 === 性爱主焦点?.门牌,
                      disabled: 发送中 || 性爱待失控收尾,
                    }"
                    :role="发送中 || 性爱待失控收尾 ? undefined : 'button'"
                    :tabindex="发送中 || 性爱待失控收尾 ? undefined : 0"
                    :aria-label="`将${项.妻名}设为主焦点`"
                    @click="切换亲密主焦点(项.门牌)"
                    @keydown.enter.prevent="切换亲密主焦点(项.门牌)"
                    @keydown.space.prevent="切换亲密主焦点(项.门牌)"
                  >
                    <span class="intimacy-avatar">
                      <img
                        v-if="!头像失效[项.妻名]"
                        :src="头像图(项.妻名)"
                        :alt="项.妻名"
                        @error="头像失效[项.妻名] = true"
                      />
                      <b v-else>{{ 项.妻名[0] }}</b>
                    </span>
                    <span class="intimacy-satisfaction">
                      <span class="intimacy-person-title">
                        <b>{{ 项.妻名 }}</b>
                        <em v-if="项.门牌 === 性爱主焦点?.门牌">主焦点</em>
                        <em v-else-if="项.满意度 >= 项.满意目标" class="complete">已完成</em>
                      </span>
                      <span class="petals" :aria-label="`满意度 ${项.满意度}/${项.满意目标}`">
                        <i v-for="n in 项.满意目标" :key="n" :class="{ on: n <= 项.满意度 }">◆</i>
                      </span>
                      <small
                        >{{ 项.满意度 }}/{{ 项.满意目标 }} ·
                        {{ 项.满意度 >= 项.满意目标 ? '已经满足' : '等待推进' }}</small
                      >
                      <small v-if="项.偏好命中.length" class="intimacy-preference hit"
                        >偏好 +{{ 项.偏好命中.length }} · {{ 项.偏好命中.join(' / ') }}</small
                      >
                      <small v-else class="intimacy-preference">偏好尚未命中</small>
                    </span>
                  </article>
                </div>
                <div class="intimacy-meta">
                  <span
                    >主焦点 <b>{{ 性爱主焦点?.妻名 || '未指定' }}</b></span
                  >
                  <span
                    >行为 <b>{{ 性爱场景.当前行为 }}</b></span
                  >
                  <span
                    >部位 <b>{{ 性爱场景.当前接触部位 }}</b></span
                  >
                  <span
                    >保护 <b>{{ 性爱场景.保护状态 }}</b></span
                  >
                </div>
                <p v-if="性爱待失控收尾" class="intimacy-warning">
                  体力已经耗尽。本次会按当前行为在“{{ 失控收尾位置(data) }}”失控收尾。
                </p>
                <p v-else-if="data.玩家资源.体力.当前值 === 1" class="intimacy-warning">
                  继续一次将耗尽体力；若不主动收尾，将按当前行为失控结束。
                </p>
                <div class="intimacy-finishes">
                  <button
                    v-if="性爱待失控收尾"
                    class="finish-tile danger"
                    type="button"
                    :disabled="发送中"
                    @click="确认失控收尾"
                  >
                    演出失控收尾
                  </button>
                  <template v-else>
                    <small class="intimacy-finish-label">射精部位</small>
                    <button
                      v-for="位置 in 收尾选项"
                      :key="位置"
                      class="finish-tile"
                      :class="{ selected: 待确认收尾位置 === 位置 }"
                      type="button"
                      :disabled="发送中"
                      @click="选择亲密收尾(位置)"
                    >
                      {{ 位置 }}
                    </button>
                    <button
                      v-if="待确认收尾位置"
                      class="finish-tile confirm"
                      type="button"
                      :disabled="发送中"
                      @click="确认亲密收尾"
                    >
                      确认 · {{ 性爱主焦点?.妻名 || '当前主焦点' }} · {{ 待确认收尾位置 }}
                    </button>
                  </template>
                </div>
              </section>
            </Transition>
            <button
              type="button"
              class="intimacy-summary"
              :aria-expanded="亲密抽屉展开"
              :disabled="发送中"
              @click="亲密抽屉展开 = !亲密抽屉展开"
            >
              <span class="intimacy-summary-copy">
                <small>亲密场景</small>
                <b>{{ 性爱主焦点?.妻名 || '选择主焦点' }}</b>
              </span>
              <span class="intimacy-summary-progress">
                <b>{{ 性爱已完成人数 }}/{{ 性爱参与者列表.length }}</b>
                <small>已完成</small>
              </span>
              <span class="intimacy-summary-stamina">体力 {{ data.玩家资源.体力.当前值 }}/{{ 体力上限 }}</span>
              <span class="intimacy-summary-action">{{ 亲密抽屉展开 ? '收起' : '管理' }}</span>
            </button>
          </div>
        </div>

        <!-- 场景条(在场者=头像徽章,一眼认人) -->
        <div class="play-sidebar">
        <div class="scene-bar">
          <span class="scene-name">{{ 当前房间名 || '楼道里' }}</span>
          <span v-if="当前房间 && 房内的人(当前房间).length" class="scene-occ">
            <span v-for="名 in 房内的人(当前房间)" :key="名" class="who-chip mini" :title="名">
              <img
                v-if="!头像失效[头像名(名)]"
                :src="头像图(头像名(名))"
                :alt="名"
                @error="头像失效[头像名(名)] = true"
              />
              <b v-else>{{ 名[0] }}</b>
            </span>
          </span>
          <span v-else class="scene-occ">{{ 当前房间 ? '此刻没有别人' : '该去敲谁的门?' }}</span>
          <button
            v-if="当前房间 && !录像带任一中"
            class="btn icon"
            :disabled="发送中 || 静音会议正式中 || 场景剧情移动锁 || 前台硬决策中"
            :title="
              前台硬决策中
                ? '请先完成当前画面的判断'
                : 静音会议正式中
                  ? '会议进行中，无法离开管理员室'
                  : 场景剧情移动锁
                    ? `「${场景剧情状态?.标题 ?? 录像带前置标题 ?? '当前剧情'}」尚未完成，当前场景已锁定`
                    : '离开当前房间'
            "
            @click="离开房间"
          >
            <Ic n="exit" />离开
          </button>
        </div>
        <div :key="当前聊天ID()" class="stage-tools">
        <AuxPanel v-if="母亲视频终幕已接通 || 双重继承最终收束锁 || 静音会议正式中" label="当前场景已锁定" hint="查看说明">
        <section v-if="母亲视频终幕已接通" class="mother-video-lock-note" role="status" aria-live="polite">
          {{ 母亲视频终幕锁提示 }}
        </section>
        <section v-else-if="双重继承最终收束锁" class="mother-video-lock-note" role="status" aria-live="polite">
          机场视频已经结束 · 只剩公寓楼总钥匙的最后现实动作
        </section>
        <MuteMeetingLockNote :open="静音会议正式中" />
        </AuxPanel>
        <section v-if="自然进度待识别" class="scene-story-lock waiting" role="status" aria-live="polite">
          <p>对话已保存，事件进度尚未确认。</p>
          <button type="button" class="scene-story-start" :disabled="发送中 || 自然识别中" @click="重新识别自然对话">
            {{ 自然识别中 ? '正在识别…' : '重新识别已保存对话' }}
          </button>
        </section>
        <AuxPanel v-if="场景剧情状态 || 录像带前置中" label="剧情待处理" :hint="场景剧情状态?.标题 ?? 录像带前置标题 ?? '当前剧情'" :default-open="true" :reset-key="场景剧情状态?.id ?? 录像带前置标题 ?? ''">
        <section
          v-if="场景剧情状态"
          class="scene-story-lock"
          :class="{ active: 场景剧情活动, waiting: !场景剧情活动 }"
          role="status"
          aria-live="polite"
        >
          <header>
            <span
              ><small>SCENE EVENT</small><b>{{ 场景剧情状态.标题 }}</b></span
            >
            <em>{{ 场景剧情活动 ? '场景已锁定' : `等待 ${场景剧情目标名}` }}</em>
          </header>
          <p>{{ 场景剧情锁定说明 }}</p>
          <div class="scene-story-lock-actions">
            <button
              v-if="场景剧情旧档入住等待"
              type="button"
              class="btn"
              :disabled="发送中 || 界面事务提交中"
              @click="检查入住登场地点"
            >
              检查登场地点
            </button>
            <div v-else-if="剧情可选瓷砖.length && (场景剧情在目标地点 || 场景剧情旧档可认领)" class="scene-choice-tiles">
              <button v-for="项 in 剧情可选瓷砖" :key="项.id" type="button" class="btn scene-choice-tile"
                :disabled="发送中 || 界面事务提交中" @click="选择剧情行动(项.id)">
                {{ 已选剧情瓷砖 ? '重试 · ' : '' }}{{ 项.文案 }}
              </button>
            </div>
            <p v-else-if="场景剧情在目标地点 && 场景剧情状态?.需要玩家回应" class="scene-hint">这一步缺少所需的剧情记录，请查看线路进展。</p>
            <button
              v-else-if="场景剧情在目标地点"
              type="button"
              class="btn primary"
              :disabled="发送中 || 界面事务提交中"
              @click="继续场景剧情"
            >
              {{ 发送中 ? '剧情生成中…' : 场景剧情活动 ? '重试本段剧情' : '开始本段剧情' }}
            </button>
            <button
              v-else-if="场景剧情旧档可认领"
              type="button"
              class="btn"
              :disabled="发送中 || 界面事务提交中"
              @click="恢复旧场景剧情"
            >
              旧档：在当前位置恢复
            </button>
            <button
              v-else-if="场景剧情活动 && 场景剧情目标 !== null"
              type="button"
              class="btn"
              :disabled="发送中"
              @click="返回场景剧情地点"
            >
              返回{{ 场景剧情目标名 }}
            </button>
          </div>
        </section>
        <section v-else-if="录像带前置中" class="scene-story-lock active" role="status" aria-live="polite">
          <header>
            <span
              ><small>SCENE EVENT</small><b>{{ 录像带前置标题 }}</b></span
            >
            <em>场景已锁定</em>
          </header>
          <p>
            这段前置必须留在{{ 录像带前置场景名 }}继续。点击现场行动继续。生成失败时可以在这里重试。
          </p>
        </section>

        </AuxPanel>

        <transition name="scene-result">
          <AuxPanel v-if="显示性爱结果卡 && !性爱进行中" label="场景结果" hint="查看记录" :default-open="true">
          <section v-if="显示性爱结果卡 && !性爱进行中" class="scene-result-card" role="status" aria-live="polite">
            <header>
              <span><small>SCENE RESULT</small><b>亲密结果</b></span>
              <em>{{ 上次性爱结果.结束方式 || '场景结束' }}</em>
            </header>
            <div class="scene-result-meta">
              <span
                >有效楼数 <b>{{ 上次性爱结果.有效楼数 }}</b></span
              >
              <span
                >收尾 <b>{{ 上次性爱结果.最终位置 || '未记录' }}</b></span
              >
              <span
                >保护 <b>{{ 上次性爱结果.保护状态 || '未记录' }}</b></span
              >
            </div>
            <div class="scene-result-people">
              <article v-for="项 in 性爱结果参与者列表" :key="项.门牌" :class="`duration-${项.时长评价}`">
                <span class="intimacy-avatar">
                  <img
                    v-if="!头像失效[项.妻名]"
                    :src="头像图(项.妻名)"
                    :alt="项.妻名"
                    @error="头像失效[项.妻名] = true"
                  />
                  <b v-else>{{ 项.妻名[0] }}</b>
                </span>
                <span class="scene-result-copy">
                  <span
                    ><b>{{ 项.妻名 }}</b
                    ><strong>{{ 项.时长评价 }}</strong></span
                  >
                  <small>满意度 {{ 项.满意度 }}/{{ 项.满意目标 }}</small>
                  <p>{{ 项.结局态度 }}</p>
                  <small class="scene-result-preference"
                    >偏好：{{ 项.偏好命中.length ? 项.偏好命中.join(' / ') : '本场未命中' }}</small
                  >
                </span>
              </article>
            </div>
          </section>
          </AuxPanel>
        </transition>

        <!-- 房内动作(输入门控收紧后的补位:站在垃圾房/空户里,翻袋撬门不用开地图)。
             电脑与手机由房内操作抽屉统一收起瓷砖，业务动作仍由原提供方执行。 -->
        <NoMoreDoorProgress v-if="!录像带任一中 && !静音会议正式中 && !安若妍H7决策中" :data="data" :room="当前房间" :sending="不再留门控制提交中" @action="请求不再留门动作" />
        <RoomActionsDrawer
        :desktop-cohabitation-fold="当前房间 === '302'"
        :mobile="移动端"
        :desktop-collapsible="桌面302共居操作折叠"
        :room-id="当前房间"
        :action-count="可见房内动作数"
        :suppressed="房内操作抑制 || 前台硬决策中"
        :forced-open="安若妍H7决策中 && !场景操作锁"
        :actions="抽屉普通房间动作"
        :garbage-visible="垃圾入口可见"
        :video-tape-active="录像带任一中"
        @open-garbage="垃圾选择开 = true"
      />
        <transition name="card-pop">
          <div v-if="垃圾选择开" class="garbage-mask" @click.self="垃圾选择开 = false">
            <section class="garbage-modal" aria-modal="true" aria-label="选择垃圾袋">
              <button class="sheet-close" @click="垃圾选择开 = false">✕</button>
              <div class="ui-kicker">TRASH ROOM / BAG INDEX</div>
              <h3>翻谁家的垃圾</h3>
              <p>认准门牌。每只袋子只通向对应住户的线索。</p>
              <div class="garbage-grid">
                <button
                  v-for="袋 in 垃圾袋列表"
                  :key="袋.门牌"
                  class="garbage-tile"
                  :disabled="场景操作锁"
                  @click="选垃圾袋(袋.门牌)"
                >
                  <img
                    v-if="!头像失效[袋.妻名]"
                    :src="头像图(袋.妻名)"
                    :alt="袋.妻名"
                    @error="头像失效[袋.妻名] = true"
                  />
                  <span v-else class="garbage-fallback">{{ 袋.妻名[0] }}</span>
                  <b>{{ 袋.门牌 }}</b>
                  <em>{{ 袋.妻名 }}家</em>
                </button>
              </div>
            </section>
          </div>
        </transition>
        <!-- 偷窥余像:"你注意到了什么?"(摄像头渠道,选对收进线索板;选项走 gal 纸条样式与行动选项同款) -->
        <section
          v-if="!静音会议正式中 && !场景剧情锁定 && 偷窥待选 && !发送中"
          class="peep-card"
          :class="{ collapsed: 偷窥决策收起 }"
          :style="{ '--opt-img': `url(${素材基址}/界面/选项条.webp)` }"
          role="region"
          aria-labelledby="peep-decision-title"
        >
          <header class="peep-head">
            <span>
              <b id="peep-decision-title">画面看完了。你注意到了什么?</b>
              <small>{{ 界面事务提交中 ? '正在确认观察结果…' : '判断完成前，普通操作暂时收起' }}</small>
            </span>
            <button
              type="button"
              class="peep-collapse"
              :aria-expanded="!偷窥决策收起"
              @click="偷窥决策收起 = !偷窥决策收起"
            >
              {{ 偷窥决策收起 ? '展开答案' : '收起答案' }}
            </button>
          </header>
          <div class="peep-options">
            <button
              v-for="(项, i) in 偷窥待选.选项"
              :key="i"
              class="option-chip gal"
              :disabled="界面事务提交中"
              @click="选细节(i)"
            >
              {{ 项 }}
            </button>
          </div>
        </section>

        <!-- 行动选项(AI 每轮给 4 条,点了直接发送;gal 式居中选择条,纸条底=AI 水彩件) -->
        <ActionOptions
          :key="行动选项世代"
          :open="
            显示选项 && !录像带任一中 && !静音会议交互幕 && !静音会议待散会选择 && !静音会议自由待选择 && !前台硬决策中
          "
          :mobile="移动端"
          :options="行动选项"
          @select="点选项"
        />

        <VideoTapeControls
          :open="录像带交互幕"
          :sending="发送中"
          :stage="录像带阶段"
          :tap-count="录像带连点计数"
          :tap-target="录像带连点目标"
          :recovery-available="录像带补偿可用"
          @open102="打开102录像"
          @tap202="连续点击202录像"
          @recover="自动重连202"
        />

        <VideoTapeV4Controls
          :open="录像带V4中"
          :snapshot="录像带V4快照"
          :sending="发送中"
          :locked="录像带V4操作锁"
          @select-room="选择录像带V4房间"
          @next="进入录像带V4下一幕"
          @finish="结束录像带V4监控"
          @cancel="取消回合"
          @abort="安全退出录像带V4"
        />

        <div v-if="现场剧情瓷砖.length" class="scene-choice-tiles" aria-label="现场剧情行动">
          <button v-for="项 in 现场剧情瓷砖" :key="项.id" class="btn scene-choice-tile" type="button"
            :disabled="发送中 || 界面事务提交中 || (静音会议待散会选择 && !静音会议会后选择合法)"
            @click="点击现场剧情(项)">{{ 项.文案 }}</button>
        </div>

        <MuteMeetingAfter
          :waiting-dismiss="静音会议待散会选择"
          :free-waiting="静音会议自由待选择"
          :finish-retry="静音会议收尾待重试"
          :sending="发送中"
          :participants="静音会议参与妻"
          :selected="静音会议会后选择"
          :selection-legal="静音会议会后选择合法"
          :selection-hint="静音会议会后选择提示"
          :avatar-failed="头像失效"
          :avatar-image="头像图"
          @toggle-wife="切换静音会议会后妻"
          @continue="继续静音会议会后活动"
          @request-end="请求结束静音会议"
          @avatar-error="头像失效[$event] = true"
        />

        </div>

        <!-- 游戏内输入(玩家不碰酒馆输入框) -->
        <template v-if="!母亲视频终幕已接通 && !录像带V4中">
          <RoundInput
            v-if="!双重继承最终收束锁"
            ref="回合输入"
            :open="可输入 && !偷窥决策中 && !现场剧情瓷砖.some(现场行动要求点选)"
            :text="输入文本"
            :sending="发送中 || Boolean(场景剧情准备锁)"
            :preface-writing="由头写入中"
            :can-submit="当前行动可提交"
            :send-label="发送按钮文案"
            :resource-allowed="当前资源门槛.可行动"
            :resource-hint="当前资源门槛.提示"
            :formal-meeting="静音会议正式中"
            :can-reroll="可重掷"
            :current-room="当前房间"
            :turn-room="回合房间"
            :failed-action="失败行动"
            :retry-action="待重试行动"
            :retrying="取消后自动重试"
            :variable-regeneration-state="变量重生成状态"
            :video-active="录像带任一中"
            :period="时段"
            :deep-night-hint="深夜睡眠提示"
            :current-period-label="当前时段显示"
            :next-period-label="下一时段显示"
            :decision-mode="前台决策输入模式"
            @update-text="输入文本 = $event"
            @submit="发送"
            @focus="输入聚焦"
            @blur="输入失焦"
            @undo="撤回"
            @reroll="重掷"
            @retry-failed="重试失败行动"
            @abandon-and-retry="放弃并重试"
            @regenerate-variables="发起变量重生成"
            @advance-time="推进固定时段"
          />
        </template>

        </div>
        </div>

        <!-- 功能区:gal 式底部 dock(大图标按钮,与数据 HUD 分离) -->
        <nav
          v-if="!录像带任一中 && !前台硬决策中 && !母亲视频终幕已接通 && !双重继承最终收束锁"
          class="dock"
          :class="{ 'mute-meeting-dock': 静音会议正式中 }"
        >
          <button
            class="dock-btn primary"
            :disabled="发送中 || 静音会议正式中 || 场景剧情移动锁 || 第二机位现场锁定"
            :title="
              静音会议正式中
                ? '会议进行中，地图已锁定'
                : 第二机位现场锁定
                  ? 第二机位现场锁提示
                  : 场景剧情移动锁
                    ? '当前强制剧情尚未完成，不能离开场景'
                    : '打开地图'
            "
            @click="显示地图 = true"
          >
            <Ic n="map" /><span>地图</span>
          </button>
          <button
            class="dock-btn"
            :disabled="发送中 || 静音会议正式中 || 场景剧情锁定"
            :title="
              发送中
                ? '当前内容正在生成，商店暂不可用'
                : 静音会议正式中
                  ? '会议期间不能打开商店'
                  : 场景剧情锁定
                    ? '当前强制剧情尚未完成，商店暂不可用'
                    : '网购商城,小时达,本时段内送到管理员室'
            "
            @click="显示商店 = true"
          >
            <Ic n="cart" /><span>商店</span>
          </button>
          <button
            class="dock-btn"
            :class="{
              ring: 手机来电,
              budge: 手机未读,
              'meeting-live': 静音会议手机已开放,
              'meeting-frozen': 静音会议正式中 && !静音会议手机可打开,
            }"
            :disabled="(静音会议正式中 && !静音会议手机可打开) || (场景剧情锁定 && !data.系统._父亲通话.标识)"
            :title="场景剧情锁定 && !data.系统._父亲通话.标识 ? '当前强制剧情尚未完成，手机暂不可用' : 静音会议手机标题"
            @click="开手机"
          >
            <Ic n="phone" /><span>手机</span>
          </button>
          <button
            class="dock-btn"
            :disabled="发送中 || 静音会议正式中 || 场景剧情锁定 || !背包列表.length"
            @click="显示背包 = true"
          >
            <Ic n="bag" /><span>背包</span>
          </button>
          <button
            v-if="监控列表.length || 借种监控待确认 || 录像带V4监控就绪"
            class="dock-btn"
            :disabled="发送中 || 静音会议正式中 || 场景剧情锁定"
            :title="
              发送中
                ? '当前内容正在生成，监控暂不可用'
                : 场景剧情锁定
                  ? '当前强制剧情尚未完成，监控暂不可用'
                  : 录像带V4监控就绪
                    ? data.系统._录像带V4.阶段 === '已安全中断'
                      ? '上次场次已安全退出；点击后系统自动切换到302并从第1幕重新开始'
                      : '两户已经准备完毕；点击后系统自动切换到302并打开录像带监控'
                    : '你装下的眼睛'
            "
            @click="打开监控入口"
          >
            <Ic n="cctv" /><span>监控</span>
          </button>
          <button class="dock-btn" :disabled="静音会议正式中" title="完整往事与回档" @click="打开史册">
            <Ic n="book" /><span>往事</span>
          </button>
        </nav>
      </template>

      <!-- ═══════════ 地图(日式gal移动画面:天空随时段变色+公寓立面插画+点房弹行动卡;A6a 迁入 components/地图.vue) ═══════════ -->
      <MapPopup
        ref="地图弹窗"
        :open="显示地图 && 就绪"
        :data="data"
        :current-room="当前房间"
        :day="天数"
        :weekday="星期"
        :period="时段"
        :sending="发送中 || 场景剧情移动锁 || 前台硬决策中"
        :hospital-visible="医院已解锁(data)"
        :avatar-failed="头像失效"
        :avatar-image="头像图"
        :avatar-name="头像名"
        :room-people="房内的人"
        :window-lit="窗灯"
        :management-badge="管理任务角标"
        :rent-owed="欠租中"
        :room-actions="房间动作"
        :double-inheritance-progress="双重继承检查进度"
        :inspection-mark="地点检查标记"
        @close="关地图"
        @outing="从地图外出"
        @avatar-error="头像失效[$event] = true"
      />

      <!-- ═══════════ 档案卡(点头像弹出;裂缝未开=蜡封) ═══════════ -->
      <DossierPopup
        :door="选中门牌"
        :data="data"
        :ready="就绪"
        :current-room="当前房间"
        :absolute-period="绝对时段"
        :unlocked-cg="已解锁CG"
        :sending="场景操作锁"
        :wife-nearby="选中门牌 ? 妻在玩家身边(选中门牌) : false"
        :evidence-slots="裂缝证物槽"
        :avatar-failed="头像失效"
        :portrait-failed="立绘失效"
        :item-failed="道具图失效"
        :avatar-image="头像图"
        :item-image="道具图"
        @close="选中门牌 = null"
        @avatar-error="头像失效[$event] = true"
        @portrait-error="立绘失效[$event] = true"
        @item-error="道具图失效[$event] = true"
        @open-cg="打开CG图库"
        @advance="晋阶"
        @ask-money="开口要钱"
        @wardrobe-action="操作衣柜"
      />

      <!-- ═══════════ 角色CG图库：已解锁显示缩略图，未解锁不泄露画面 ═══════════ -->
      <CgLibrary v-if="CG图库门牌" :key="CG图库门牌" :door="CG图库门牌" :unlocked="已解锁CG" :ending-memories="CG图库门牌 === '301' ? data.系统._安若妍换掉.CG回忆 : []" @close="关闭CG图库" />

      <!-- ═══════════ 背包(道具可用:布设/送礼/读信) ═══════════ -->
      <InventoryPopup
        :open="显示背包"
        :items="背包列表"
        :sending="场景操作锁"
        :item-failed="道具图失效"
        :item-image="道具图"
        @close="显示背包 = false"
        @image-error="道具图失效[$event] = true"
        @read="打开信"
        @deploy="布设"
        @use-resource="用资源道具"
        @use-operation="用运作"
        @play-tape="使用录像带"
        @use-no-more-door="请求不再留门动作('使用道具')"
        @prepare-meeting="打开静音会议筹备"
        @use-return-file="使用回国经营归档册"
        @use-story-ticket="使用承接剧情票"
        @use-double-inheritance="使用双重继承场景票"
        @use-xumanjun-divorce="使用许曼君离婚封存盒"
        @gift="送出"
      />

      <!-- ═══════════ 静音会议：背包票只进入筹备；确认开始前不消耗 ═══════════ -->
      <MuteMeetingPreparation
        :step="静音会议筹备步骤"
        :candidates="静音会议候选列表"
        :selected-wives="静音会议筹备妻"
        :topic="静音会议筹备议题"
        :topics="静音会议议题列表"
        :can-confirm="静音会议筹备可确认"
        :wife-names="静音会议筹备妻名"
        :husband-names="静音会议筹备夫名"
        :submitting="静音会议筹备提交中"
        :avatar-failed="头像失效"
        :avatar-image="头像图"
        @close="取消静音会议筹备"
        @toggle-wife="切换静音会议筹备妻"
        @select-topic="静音会议筹备议题 = $event"
        @confirm="查看静音会议确认"
        @back="静音会议筹备步骤 = '选择'"
        @submit="发送静音会议通知"
        @avatar-error="头像失效[$event] = true"
      />

      <!-- ═══════════ 商店(小时达网购;购买成功立即入包;礼物页签=裂缝解锁后现) ═══════════ -->
      <ShopPopup
        :open="显示商店"
        :cash="data.现金"
        :sending="场景操作锁"
        :shelves="货架"
        :item-failed="道具图失效"
        :item-image="道具图"
        :item-visual="道具视觉信息"
        :lock-reasons="商品锁定原因"
        :purchase-label="商品购买文案"
        :purchase-disabled="商品不可购买"
        :price-label="商品价格文案"
        @close="显示商店 = false"
        @image-error="道具图失效[$event] = true"
        @buy="买"
      />

      <!-- ═══════════ 监控(装了摄像头的户;她独处时的画面) ═══════════ -->
      <MonitorPopup
        v-if="显示监控"
        :rooms="监控列表"
        :sending="场景操作锁"
        :avatar-failed="头像失效"
        :background-url="背景图"
        :avatar-url="头像图"
        :borrow-seed-offline="借种监控待确认"
        @close="显示监控 = false"
        @select="看监控"
        @confirm-borrow-seed-offline="提交借种监控断线确认"
        @avatar-error="头像失效[$event] = true"
      />

      <!-- ═══════════ 读信(揭晓时刻:碎片拼合的实物) ═══════════
           三条关闭路径全走 合上信(审计 C3):组件内三条路径统一 emit close,App 绑定 @close="合上信",
           揭晓从未漏登记——信留在背包、可晋阶 恒 false、由头门照锁,玩家没有任何提示知道要重读一遍 -->
      <LetterPopup v-if="读信门牌" :door="读信门牌" :evidence-slots="裂缝证物槽" @close="合上信" />

      <!-- ═══════════ 史册(完整往事 + 回档) ═══════════ -->
      <div v-if="显示史册" class="mask" @click.self="显示史册 = false">
        <div class="sheet">
          <button class="sheet-close" @click="显示史册 = false">✕</button>
          <div class="sheet-title">往 事</div>
          <p class="hint center">每段右下角的 ↺ 可以回到那一刻——点两次,之后的一切就没有发生过。</p>
          <button class="history-latest" title="跳到最新一段" @click="史册到最新">↓ 最新</button>
          <div ref="史册容器" class="sheet-body chronicle">
            <div v-if="史册有更早" class="history-earlier-row">
              <button class="history-earlier" :disabled="史册加载中" @click="加载更早史册">
                {{ 史册加载中 ? '正在翻找…' : '翻看更早往事' }}
              </button>
            </div>
            <div
              v-for="条 in 卷轴"
              :key="卷轴条稳定键(条)"
              class="story-entry chronicle-entry"
              :class="{ player: 条.谁 === '玩家' }"
            >
              <span class="chronicle-mark"><Ic :n="条.谁 === '玩家' ? 'coin' : 'book'" /></span>
              <template v-if="条.楼 !== undefined && 条.楼 === 编辑中楼">
                <textarea v-model="编辑文本" class="edit-area" rows="8" :disabled="编辑保存中"></textarea>
                <div class="edit-acts">
                  <button class="btn" :disabled="编辑保存中 || !编辑文本.trim()" @click="存编辑">
                    {{ 编辑保存中 ? '落笔中…' : '落笔' }}
                  </button>
                  <button class="btn" :disabled="编辑保存中" @click="取消编辑">作罢</button>
                </div>
              </template>
              <template v-else>
                <button
                  v-if="条.谁 === '叙事' && 条.楼 !== undefined && 条.楼 > 0 && !发送中"
                  class="entry-prompt"
                  title="查看这一回合的提示词"
                  @click="打开楼层提示词(条.楼)"
                >
                  提示词
                </button>
                <button
                  v-if="条.谁 === '叙事' && 条.事件提示词 && !发送中"
                  class="entry-prompt"
                  title="查看这一拍独立事件的提示词"
                  @click="打开事件提示词(条.事件提示词)"
                >
                  提示词
                </button>
                <button
                  v-if="条.原文 !== undefined && !发送中"
                  class="entry-edit"
                  title="改写这一段"
                  @click="开编辑(条)"
                >
                  ✎
                </button>
                <p v-if="条.谁 === '玩家'" class="story-player">▸ {{ 条.文本[0] }}</p>
                <template v-else>
                  <p v-for="(段, j) in 条.文本" :key="j" class="narr">{{ 段 }}</p>
                  <p v-if="条.可回档 && !发送中" class="candle-row">
                    <button
                      class="candle"
                      :class="{ armed: 待回档楼 === 条.楼 }"
                      :title="待回档楼 === 条.楼 ? '再点一次确认' : '回到这一刻'"
                      @click.stop="点回档(条.楼)"
                    >
                      <template v-if="待回档楼 === 条.楼">⚠︎ 再点一次,抹掉之后的一切</template>
                      <template v-else>↺</template>
                    </button>
                  </p>
                </template>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- 独立事件不创建酒馆消息，因此用游戏自己的只读提示词查看器。 -->
      <EventPromptPopup v-if="事件提示词文本" :text="事件提示词文本" @close="事件提示词文本 = ''" />

      <!-- ═══════════ 提示 toast + 拾获卡(2026-07-17 用户反馈:翻出东西不能一闪而过) ═══════════
           带【】的重要提示(线索/收获类)升级成点击才收下的 gal 卡,普通提示仍走 toast -->
      <FeedbackOverlay :toast="提示文本" :loot="拾获卡" :sending="发送中" @dismiss-loot="收下拾获卡" />
    </div>
    <SettlementScreen v-if="通关纪念开 && 通关当前成绩" :current="通关当前成绩" :first="首次通关成绩" :celebration="通关庆祝成绩" :saving="通关保存中" :error="通关保存错误" @close="关闭通关纪念" />
  </div>
</template>

<script setup lang="ts">
import { 承接票线路, 剧情道具线路, 剧情线使用阻断 } from '../../脚本/游戏逻辑/剧情线使用门';
import { 安若妍换掉图片, 安若妍换掉背景文件, 安若妍换掉CG覆盖普通场次, 安若妍换掉CG占位图 } from '../../脚本/游戏逻辑/安若妍换掉资源';
import { 安若妍换掉等待硬操作 } from '../../脚本/游戏逻辑/安若妍换掉系统';
import { 剧情商品货架可见 } from '../../脚本/游戏逻辑/商店剧情货架';
import { 场景剧情楼道, 读取场景剧情状态, 读取队首场景剧情 } from '../../脚本/游戏逻辑/场景剧情事务';
import { 读取自然对话记录 } from '../../脚本/游戏逻辑/自然对话接入';
import { 是入住登场事件 } from '../../脚本/游戏逻辑/入住触发门';
import type { SchemaType } from '../../schema';
import {
  由头每日次数,
  由头工具表,
  户静态表,
  房间表,
  查房间,
  查性癖,
  查特殊场景,
  查角色剧情占位,
  查裂缝,
  查道具,
  是母亲破墙服饰,
  经济配置,
  荣耀洞冷却时段,
  特殊场景锁定状态,
  道具表,
  门牌列表,
  难度表,
  type 道具配置,
  type 门牌,
} from '../../stageConfig';
import { 解析绝对时段 } from '../../周作息';
import { 从酒馆原始提示词构造快照 } from '../../提示词快照';
import { 列出剧情行动瓷砖, 列出现场剧情瓷砖, 现场行动要求点选, type 现场瓷砖凭据 } from '../../脚本/游戏逻辑/剧情行动瓷砖';
import { 读取消息提示词记录, 读取提示词聊天头 } from '../../生成提示词记录';
import { 读取酒馆提示词记录 } from '../../酒馆提示词读取';
import { 丈夫在楼, 妻位置推算 } from '../../脚本/游戏逻辑/楼层时钟';
import { 余波有冻结效力 } from '../../脚本/游戏逻辑/冷落系统';
import { 怀孕已公开 } from '../../脚本/游戏逻辑/怀孕系统';
import { 借种离线监控待确认 } from '../../脚本/游戏逻辑/借种结局系统';
import { 借种101持久背景文件 } from '../../脚本/游戏逻辑/借种结局状态';
import { 录像带V4录像带可购买, 录像带V4贞操锁可购买数量, 录像带V4已经使用, 录像带V4使用阻断, 录像带沿用旧流程 } from '../../脚本/游戏逻辑/录像带V4状态';
import { 不再留门购买阻断, 不再留门套件可购买, 不再留门动作阻断, 不再留门控制动作可穿过自身剧情锁, 不再留门真实录制已绑定, 不再留门录制现场错误, 读取不再留门档案提示, type 不再留门动作ID } from '../../脚本/游戏逻辑/不再留门系统';
import { 不再留门图片, 不再留门CG标题, 不再留门CG允许, 不再留门背景文件 } from './不再留门资源';
import { 母亲视频通话已接通, 母亲视频通话当前CG, 母亲视频通话待接听 } from '../../脚本/游戏逻辑/母亲视频通话系统';
import { 处于医院硬锁, 医院已解锁, 房间生产背景键, type 生产地点动作ID } from '../../脚本/游戏逻辑/生产系统';
import { 安眠药可圆场, 丈夫登门药物窗口已开启 } from '../../脚本/游戏逻辑/丈夫登门系统';
import { 全部阶段性癖已完成, 读取阶段性癖状态, 阶段性癖门牌 } from '../../脚本/游戏逻辑/阶段性癖状态';
import { 列出地点管理任务 } from '../../脚本/游戏逻辑/管理任务系统';
import { 规范荣耀洞上次时段 } from '../../脚本/游戏逻辑/荣耀洞';
import { 列出阶段线路候选详情, 母亲药物窗口已开启, type 阶段线路候选 } from '../../脚本/游戏逻辑/阶段线路系统';
import {
  家庭计划101背景文件,
  家庭计划卡状态,
  家庭计划套件ID,
  家庭计划已上架,
  type 家庭计划地点动作ID,
} from '../../脚本/游戏逻辑/家庭计划系统';
import {
  沈静仪母带ID,
  第二机位任务ID,
  第二机位套件ID,
  第二机位任务已上架,
  第二机位套件已上架,
  第二机位REC显示,
  第二机位房间背景文件,
  第二机位离场锁提示,
} from '../../脚本/游戏逻辑/第二机位系统';
import { 读取201留宿可用状态, 许曼君分居房间背景文件 } from '../../脚本/游戏逻辑/许曼君分居系统';
import {
  许曼君离婚CG标题,
  许曼君离婚地点动作,
  许曼君离婚检查点CG,
  许曼君离婚结局背景CG,
  许曼君离婚商品ID,
  type 许曼君离婚动作ID,
} from '../../脚本/游戏逻辑/许曼君离婚系统';
import type { 许曼君离婚后日常动作ID } from '../../脚本/游戏逻辑/许曼君离婚后日常系统';
import {
  回国已上锁箱ID,
  回国经营归档册ID,
  回国私人物件箱ID,
  回国经营归档册已上架,
  回国私人物件箱已上架,
  type 回国地点动作ID,
} from '../../脚本/游戏逻辑/回国系统';
import {
  双重继承等待最终收束,
  双重继承公共检查进度,
  双重继承地图检查标记,
  双重继承父亲同行地点,
  双重继承母亲在管理员室,
  type 双重继承动作ID,
  双重继承场景票ID,
  双重继承商店已上架,
} from '../../脚本/游戏逻辑/双重继承系统';
import { 母亲共居背景状态, 母亲共居已开启, type 共居动作ID  } from '../../脚本/游戏逻辑/302共居系统';
import { 角色剧情占位价格文案, 角色剧情占位已上架, 角色剧情占位锁定原因 } from '../../脚本/游戏逻辑/角色结局占位';
// 客户端只需要无副作用的聊天身份读取；禁止经手机系统兼容门面把宿主渲染组合根打进 iframe。
import { 当前聊天ID } from '../../脚本/游戏逻辑/手机/运行时上下文';
import { MVU操作进行中 } from '../../脚本/游戏逻辑/mvuIO';
import { 当前可见立绘SKU } from '../../脚本/游戏逻辑/衣柜系统';
import { 衣柜商品修正图 } from './穿戴成品图';
import { 当前时间线切换世代 } from '../../脚本/游戏逻辑/时间线切换协调';
import { 时间事务阻止普通写入, 当前时间事务写入版本 } from '../../脚本/游戏逻辑/时间事务写入门';
// 纯函数模块：客户端直连可安全用于目标时段的地图赴约位置派生。
import { 手机邀约计划成员, 手机邀约计划状态, type 手机邀约计划 } from '../../脚本/游戏逻辑/手机/邀约计划';
import { 手机锚消息签名 } from '../../脚本/游戏逻辑/手机时间线租约';
import { 判定时间撤销点, 是时间撤销地点, 时间撤销点键 } from '../../脚本/游戏逻辑/时间撤销系统';
import { 风闻事件安全摘要 } from '../../脚本/游戏逻辑/风闻系统';
import { 检测AI输出美化正则 } from '../../脚本/游戏逻辑/预设输出兼容';
import { 当前预设流式边界 } from '../../脚本/游戏逻辑/预设桥';
import { 提取正文舞台文本, type 外部正文标签 } from '../../脚本/游戏逻辑/正文输出边界';
import { 更新有效流式正文 } from '../../脚本/游戏逻辑/正文生成完整性';
import {
  行动资源门槛,
  距离下级经验,
  玩家资源已满,
  资源上限,
  资源等级,
  失控收尾位置,
  亲密收尾选项 as 构造亲密收尾选项,
} from '../../脚本/游戏逻辑/玩家资源系统';
import {
  CG条目,
  判定CG动作,
  判定亲密场景CG阶段,
  当前CG可沿用,
  应保留成人CG,
  选择成人CG组,
  type CG回合信号,
  type 成人CG项,
} from '../../脚本/游戏逻辑/成人CG系统';
import { useDataStore } from './store';
import { 创建CG加载槽位, 完成CG槽位加载, 选择CG显示槽位, 替换失败CG槽位, type CG加载槽位 } from './cgLoadState';
import { 选择借种CG序列, type 借种CG帧 } from './借种CG序列';
import { 计算场景同步, type 场景聊天状态 } from './场景状态同步';
import {
  创建正文幕归属,
  作废正文幕归属,
  应用回合完成正文幕,
  正文幕属于当前房间,
  type 回合完成正文选项,
} from './正文幕归属';
import { 同步画幅 } from './viewport';
import { useUIPrefs } from './composables/useUIPrefs';
import { useRoomActions } from './composables/useRoomActions';
import { useVideoTape } from './composables/useVideoTape';
import { useVideoTapeV4 } from './composables/useVideoTapeV4';
import { useMuteMeeting } from './composables/useMuteMeeting';
import { useSettlement } from './composables/useSettlement';
import SettlementScreen from './components/通关结算.vue';
import AuxPanel from './components/辅助面板.vue';
import {
  创建CG信号交接,
  接收CG信号,
  取出待处理CG信号,
  清理越界CG信号,
  清空CG信号交接,
} from './composables/useAdultCGHandoff';
import {
  保存回合恢复记录,
  读取回合恢复记录,
  清除回合恢复记录,
  type 回合恢复上下文,
  type 回合恢复存储,
} from './回合恢复缓存';
import Ic from './components/Icon.vue';
import CgLibrary from './components/CG图库.vue';
import MonitorPopup from './components/监控.vue';
import LetterPopup from './components/读信.vue';
import EventPromptPopup from './components/事件提示词.vue';
import FeedbackOverlay from './components/反馈提示.vue';
import SettingsPopup from './components/设置弹窗.vue';
import FirstRunSetup from './components/首次准备.vue';
import PrologueTitleScreen from './components/序章标题屏.vue';
import InventoryPopup from './components/背包.vue';
import ShopPopup from './components/商店.vue';
import DossierPopup from './components/档案卡.vue';
import MapPopup from './components/地图.vue';
import VideoTapeStage from './components/录像带舞台.vue';
import VideoTapeControls from './components/录像带操作.vue';
import VideoTapeV4Stage from './components/录像带V4舞台.vue';
import VideoTapeV4Controls from './components/录像带V4操作.vue';
import ActionOptions from './components/行动选项.vue';
import MuteMeetingPreparation from './components/静音会议筹备.vue';
import MuteMeetingStage from './components/静音会议舞台.vue';
import MuteMeetingInteraction from './components/静音会议互动.vue';
import MuteMeetingLockNote from './components/静音会议锁定提示.vue';
import MuteMeetingAfter from './components/静音会议会后.vue';
import RoundInput from './components/回合输入.vue';
import StoryScroll from './components/正文卷轴.vue';
import RoomActionsDrawer from './components/房内操作抽屉.vue';
import NoMoreDoorProgress from './components/不再留门进展.vue';
import FamilyPlanStage from './components/家庭计划演出.vue';
import {
  公寓外部背景图,
  晨跑公园背景图,
  健身房背景图,
  共居302背景图,
  共居302亲密开场图,
  清醒咖啡道具图,
  集中胶囊道具图,
  运动饮料道具图,
  强效营养剂道具图,
  安全套道具图,
  专注训练手册道具图,
  蛋白粉道具图,
  住户答谢会道具图,
  家庭计划图片,
  第二机位图片,
  回国图片,
  双重继承图片,
  许曼君分居图片,
  安若妍不必停图片,
  许曼君离婚图片,
  生产图片,
  借种结局图片,
  母亲视频通话CG图片,
  素材基址,
  角色立绘候选,
  成人CG基址,
  CG解锁存储键,
} from './assets';
import type {
  风闻账视图,
  风闻事件视图,
  无耗时拜访记录,
  由头日记录,
  客户端时间方式,
  立绘项,
  道具视觉类型,
  卷轴条,
  全屏文档,
  酒馆原生提示词模块,
} from './types';
import { 卷轴条稳定键, 合并卷轴页, 更早楼层范围, 末页楼层范围, type 楼层范围 } from './卷轴分页';

const store = useDataStore() as ReturnType<typeof useDataStore> & { pull: () => boolean };
// defineMvuDataStore 的 Pinia 泛型在 SFC 里推断失败(已知误报,见 ShopPanel 先例),显式标回
const data = computed(() => (store as unknown as { data: SchemaType }).data);
const 胜任红线 = computed(() => 难度表[data.value.系统._难度]?.胜任度红线 ?? 难度表.标准.胜任度红线);
const 正式通牒中 = computed(() => data.value.系统._通牒期 >= 0);
const 胜任状态 = computed(() => {
  if (正式通牒中.value) return '通牒';
  const 距离 = data.value.胜任度 - 胜任红线.value;
  return 距离 <= 9 ? '危险' : 距离 <= 19 ? '不满' : 距离 <= 29 ? '平淡' : '满意';
});
const 胜任状态说明 = computed(() => {
  const 距离 = Math.round(data.value.胜任度 - 胜任红线.value);
  if (距离 <= 0) return `当前比红线低 ${Math.abs(距离)} 点；正式通牒只在考核结算后发出。`;
  if (距离 <= 9) return `距离红线只剩 ${距离} 点，优先完成楼务并接听父亲来电。`;
  return `当前高于红线 ${距离} 点；按期处理楼务可以继续稳定评价。`;
});
const 显示胜任详情 = ref(false);
const 下一次考核提示 = computed(() => {
  const 期长 = 经济配置.收租周期时段;
  const 下一期界 = (Math.floor(绝对时段.value / 期长) + 1) * 期长;
  return `时段 ${下一期界}，尚余 ${Math.max(0, 下一期界 - 绝对时段.value)} 时段`;
});
const 胜任待办 = computed(() =>
  [...data.value.系统._管理考核.活跃任务].sort(
    (a, b) => Number(a.逾期已扣) - Number(b.逾期已扣) || a.截止时段 - b.截止时段 || a.id.localeCompare(b.id),
  ),
);
const 胜任已完成 = computed(() => [...data.value.系统._管理考核.本期完成摘要].slice(-3).reverse());
const 胜任最近记分 = computed(() =>
  [...data.value.系统._管理考核.记分条目].sort((a, b) => b.时段 - a.时段 || b.考核期 - a.考核期).slice(0, 5),
);

const 风闻阈值 = [
  { 档: 1, 值: 25, 名: '留意' },
  { 档: 2, 值: 50, 名: '议论' },
  { 档: 3, 值: 75, 名: '盯防' },
  { 档: 4, 值: 100, 名: '危机' },
] as const;
const 显示风闻详情 = ref(false);
const 风闻档位 = computed(() => {
  const 值 = Math.max(0, Math.min(100, Math.round(Number(data.value.风闻) || 0)));
  return 值 >= 100 ? 4 : 值 >= 75 ? 3 : 值 >= 50 ? 2 : 值 >= 25 ? 1 : 0;
});
const 风闻状态 = computed(() => ['平静', '留意', '议论', '盯防', '危机'][风闻档位.value] ?? '平静');
const 风闻状态说明 = computed(
  () =>
    [
      '楼内没有形成可追溯的议论。',
      '有人开始留意异常，但还没有集中讨论。',
      '楼里的公开议论已经形成，新的来源会继续推高风闻。',
      '住户开始盯防异常，正式投诉可能随时出现。',
      '风闻已经形成危机，当前投诉需要优先处置。',
    ][风闻档位.value] ?? '楼内没有形成可追溯的议论。',
);
const 风闻账 = computed<风闻账视图>(() => data.value.系统._风闻账);
const 风闻趋势 = computed(() => {
  const 当前日 = Math.floor(绝对时段.value / 6);
  if (风闻账.value.最后新增日 === 当前日) return '本日出现了新的公开来源，暂不会自然平息。';
  const 下限 = 风闻账.value.危机活跃 ? 50 : 风闻账.value.当前投诉事件.trim() ? 25 : 0;
  if (data.value.风闻 <= 下限 && 下限 > 0) return `受未处理事件限制，当前维持在 ${下限} 点下限。`;
  if (data.value.风闻 <= 0) return '平稳。';
  return '下降中；完整一天没有新增来源时会继续自然平息。';
});
const 风闻最近事件 = computed(() =>
  [...风闻账.value.最近事件].sort((左, 右) => Number(右.时段) - Number(左.时段)).slice(0, 3),
);
const 当前投诉记录 = computed<风闻事件视图 | null>(() => {
  const id = 风闻账.value.当前投诉事件.trim();
  return id ? (风闻账.value.最近事件.find(事件 => 事件.id === id) ?? null) : null;
});
const 当前投诉存在 = computed(() => Boolean(风闻账.value.当前投诉事件.trim()));
const 当前投诉提示 = computed(() => {
  const 当前 = 风闻账.value.当前投诉事件.trim();
  if (!当前) return '没有住户投诉正在等待处理。';
  return 当前投诉记录.value ? 风闻事件安全摘要(当前投诉记录.value) : `事件 ${当前} 正在等待处理。`;
});
const 风闻危机提示 = computed(() =>
  风闻账.value.危机活跃 ? '先处理当前危机投诉；未处理期间风闻不得低于 50。' : '目前没有需要立即处置的风闻危机。',
);
const 风闻自然平息提示 = computed(() => {
  if (data.value.风闻 <= 0) return '当前无需平息，避免制造新的公开来源。';
  const 每日降低 = data.value.风闻 < 50 ? 4 : data.value.风闻 < 75 ? 2 : 1;
  const 下限 = 风闻账.value.危机活跃 ? 50 : 当前投诉存在.value ? 25 : 0;
  return `完整一天没有新增来源时降低 ${每日降低} 点${下限 > 0 ? `；当前事件未处理前不得低于 ${下限}` : ''}。`;
});
const 风闻公关提示 = computed(() => {
  const 冷却至 = 风闻账.value.聚餐冷却至;
  if (冷却至 < 0 || 绝对时段.value >= 冷却至) return '聚餐或答谢会已经可以安排；两者共享冷却。';
  const 信息 = 解析绝对时段(冷却至);
  return `聚餐与答谢会共享冷却，第 ${信息.天数} 天 ${信息.星期} ${信息.时段} 后可再次安排。`;
});

function 风闻事件位置(事件: 风闻事件视图): string {
  const 信息 = 解析绝对时段(Math.max(0, Number(事件.时段) || 0));
  const 位置 = [事件.门牌 ? `${事件.门牌}室` : '', 事件.地点].filter(Boolean).join(' / ');
  return `第 ${信息.天数} 天 ${信息.时段}${位置 ? ` / ${位置}` : ''}`;
}

function 风闻父亲责任标签(事件: 风闻事件视图): string {
  if (事件.父亲责任 === '母亲已圆场') return '母亲已圆场';
  if (事件.父亲责任 === '已计责') return '父亲已计责';
  return '尚未传给父亲';
}

/** 数据就绪守卫:store 兜底为 {} 时不裸渲染 */
const 就绪 = computed(() => Boolean(data.value?.系统 && data.value?.户));

// ── 脚本心跳(15s 陈旧判死;挂载后先宽限) ──

const 脚本存活 = ref(true);
let 心跳timer: ReturnType<typeof setInterval> | undefined;

// App 级延迟任务统一登记。Vue 组件可能在同一 iframe 内热重载；只靠文档销毁不会取消
// 键盘三拍、自动重试、场景续票或心跳宽限这些已经排队的回调。
const 客户端延迟任务 = new Set<ReturnType<typeof setTimeout>>();
function 安排客户端延迟(任务: () => void, 毫秒: number): ReturnType<typeof setTimeout> {
  const 句柄 = setTimeout(() => {
    客户端延迟任务.delete(句柄);
    任务();
  }, 毫秒);
  客户端延迟任务.add(句柄);
  return 句柄;
}
function 取消客户端延迟(句柄: ReturnType<typeof setTimeout> | undefined): void {
  if (句柄 === undefined) return;
  clearTimeout(句柄);
  客户端延迟任务.delete(句柄);
}
function 清空客户端延迟任务(): void {
  for (const 句柄 of 客户端延迟任务) clearTimeout(句柄);
  客户端延迟任务.clear();
}

// ── 世界周历与消息历史 ──

const 末楼号 = ref(0);
const 时间信息 = computed(() =>
  解析绝对时段(Number((data.value?.系统 as { _绝对时段?: number } | undefined)?._绝对时段 ?? 0)),
);
const 绝对时段 = computed(() => 时间信息.value.绝对时段);
const 时段 = computed(() => 时间信息.value.时段);
const 天数 = computed(() => 时间信息.value.天数);
const 周数 = computed(() => 时间信息.value.周数);
const 星期 = computed(() => 时间信息.value.星期);
const 当前时段显示 = computed(() => 时间信息.value.时段);
const 下一时段显示 = computed(() => 解析绝对时段(绝对时段.value + 1).时段);

// ── 玩家精力 / 体力与本场满意度 ──

const 显示资源详情 = ref<'精力' | '体力' | null>(null);
const 精力上限 = computed(() => 资源上限(data.value, '精力'));
const 体力上限 = computed(() => 资源上限(data.value, '体力'));
const 精力等级 = computed(() => 资源等级(data.value.玩家资源.精力.训练经验));
const 体力等级 = computed(() => 资源等级(data.value.玩家资源.体力.训练经验));
const 精力格数 = computed(() => Math.round((data.value.玩家资源.精力.当前值 / Math.max(1, 精力上限.value)) * 10));
const 体力格数 = computed(() => Math.round((data.value.玩家资源.体力.当前值 / Math.max(1, 体力上限.value)) * 10));
const 性爱场景 = computed(() => data.value.系统._性爱场景);
const 上次性爱结果 = computed(() => data.value.系统._上次性爱结果);
const 性爱进行中 = computed(() => 性爱场景.value.状态 !== '空闲');
const 性爱待失控收尾 = computed(() => 性爱场景.value.状态 === '收尾中');
const 待确认收尾位置 = ref('');
const 亲密抽屉展开 = ref(false);
const 显示性爱结果卡 = ref(false);
const 安若妍H7等待决定 = computed(() => {
  const 路线 = data.value.系统._安若妍不必停;
  const 场景 = data.value.系统._性爱场景;
  return Boolean(
    路线.阶段 === '待H7决定' &&
      路线.绑定亲密场次标识 &&
      场景.状态 !== '空闲' &&
      场景.场次标识 === 路线.绑定亲密场次标识 &&
      Object.keys(场景.参与者).length === 1 &&
      场景.参与者['301']?.已退出 !== true,
  );
});
let 性爱结果timer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => [
    性爱场景.value.场次标识,
    性爱场景.value.状态,
    性爱场景.value.有效楼数,
    性爱场景.value.当前行为,
    性爱场景.value.保护状态,
    性爱场景.value.主焦点门牌,
  ],
  (新值, 旧值) => {
    待确认收尾位置.value = '';
    if (新值[0] !== 旧值?.[0]) 亲密抽屉展开.value = false;
  },
);
watch(
  () => 上次性爱结果.value.场次标识,
  (新标识, 旧标识) => {
    if (!新标识 || 新标识 === 旧标识) return;
    取消客户端延迟(性爱结果timer);
    if (
      上次性爱结果.value.结束方式 === '脚本收尾' &&
      ['不必停预约夜暂缓', '换掉预约夜暂缓'].includes(上次性爱结果.value.最终位置)
    ) {
      显示性爱结果卡.value = false;
      return;
    }
    显示性爱结果卡.value = true;
    性爱结果timer = 安排客户端延迟(() => (显示性爱结果卡.value = false), 8000);
  },
  { flush: 'post' },
);
const 性爱参与者列表 = computed(() =>
  Object.entries(性爱场景.value.参与者).map(([门牌号, 项]) => ({
    门牌: 门牌号 as 门牌,
    妻名: 户静态表[门牌号 as 门牌]?.妻名 ?? 门牌号,
    ...项,
  })),
);
const 性爱主焦点 = computed(
  () =>
    性爱参与者列表.value.find(项 => 项.门牌 === 性爱场景.value.主焦点门牌) ??
    性爱参与者列表.value.find(项 => 项.满意度 < 项.满意目标) ??
    性爱参与者列表.value[0],
);
const 性爱已完成人数 = computed(() => 性爱参与者列表.value.filter(项 => 项.满意度 >= 项.满意目标).length);
const 性爱结果参与者列表 = computed(() =>
  Object.entries(上次性爱结果.value.参与者).map(([门牌号, 项]) => ({
    门牌: 门牌号 as 门牌,
    妻名: 户静态表[门牌号 as 门牌]?.妻名 ?? 门牌号,
    ...项,
  })),
);
const 收尾选项 = computed(() => 构造亲密收尾选项(data.value));
const 资源详情 = computed(() => {
  const 种类 = 显示资源详情.value ?? '精力';
  const 资源 = data.value.玩家资源[种类];
  const 进度 = 距离下级经验(资源.训练经验);
  return { 种类, 资源, 上限: 资源上限(data.value, 种类), ...进度 };
});

// ── 场景与移动(走动零成本纯UI;_场景 与脚本快照共用) ──

const 当前房间 = ref<string | null>(null);
// 保留既有301前台决策接线，同时覆盖《换掉》的两次拍照和最终换照。
const 安若妍H7决策中 = computed(() => 当前房间.value === '301' && (
  安若妍H7等待决定.value || 安若妍换掉等待硬操作(data.value)
));
const 显示地图 = ref(false);
/** A6a:地图/房卡迁入 components/地图.vue 后,独立事件结果经此公开接口翻出(组件内守 open+房卡)。 */
type 地图弹窗公开接口 = { 显示结果: (消息: string) => boolean };
const 地图弹窗 = ref<地图弹窗公开接口 | null>(null);
/** chat 变量不是 Pinia 数据；手机写入时显式拨动它，让撤销按钮立即重算而不只依赖后端兜底。 */
const 时间撤销刷新版本 = ref(0);

/** 这里只负责藏/显按钮；点击后脚本会用最新 MVU、chat、聊天 ID 与消息锚重新完整校验。 */
const 时间撤销可用 = computed(() => {
  const 房间 = 当前房间.value;
  // 明确订阅时钟与末楼刷新；时间事务完成后的 store.pull/卷轴刷新会重新计算撤销资格。
  void 绝对时段.value;
  void 末楼号.value;
  void 时间撤销刷新版本.value;
  if (!是时间撤销地点(房间) || !data.value?.系统) return false;
  try {
    const vars = getVariables({ type: 'chat' });
    let 当前楼 = 末楼号.value;
    try {
      当前楼 = getLastMessageId();
    } catch {
      /* 使用最近一次卷轴水位 */
    }
    return 判定时间撤销点(vars[时间撤销点键], {
      当前数据: data.value,
      当前聊天变量: vars,
      当前聊天ID: 当前聊天ID(),
      当前楼,
      当前锚消息签名: 手机锚消息签名(SillyTavern.chat?.[当前楼]),
    }).有效;
  } catch {
    return false;
  }
});
/** 进房那一刻的消息楼号(随 _场景 持久，只供场景快照与历史定位；不参与世界时间)。 */
const 进房末楼 = ref(0);
/** 工具由头只在这一次“从门外进房”的首轮静默扣一次配额；留在房内续聊不再重复扣。 */
const 本次入房由头已用 = ref(false);
/** 正在与玩家对话的人固定在当前场景；其余住户按绝对时段对应的固定周作息显示。 */
const 粘滞在场 = ref<{ 位置: string | null; 们: 门牌[] }>({ 位置: null, 们: [] });

function 刷粘滞() {
  try {
    const p = _.get(getVariables({ type: 'chat' }), '_粘滞') as { 位置?: string; 们?: 门牌[] } | null;
    粘滞在场.value = {
      位置: p?.位置 === 当前房间.value ? (p.位置 ?? null) : null,
      们: p?.位置 === 当前房间.value && Array.isArray(p.们) ? p.们 : [],
    };
  } catch {
    粘滞在场.value = { 位置: null, 们: [] };
  }
}

/** 赴约显示：旧即时赴约仍是一人跟随；新共同计划在目标时段把全部实际接受成员放到约定地点。 */
const 赴约妻们 = ref<Array<{ m: 门牌; 地点: string }>>([]);
function 刷赴约() {
  try {
    const 变量 = getVariables({ type: 'chat' });
    const p = _.get(变量, '_赴约') as { m?: 门牌; 起楼?: number; 至楼?: number } | null;
    const 楼 = 末楼号.value;
    if (p?.m && (p.起楼 ?? 0) <= 楼 && (p.至楼 ?? -1) >= 楼) {
      // 旧即时赴约：她的位置=玩家所在。
      赴约妻们.value = [{ m: p.m, 地点: 当前房间.value ?? '大堂' }];
      return;
    }
    // 新共同计划只有在赴约时段才把接受成员放到约定地点；待赴约/过期/回档失效不提前现身。
    const 计划 = _.get(变量, '_手机邀约计划') as 手机邀约计划 | null;
    if (手机邀约计划状态(计划, 绝对时段.value, 楼) === '赴约中') {
      赴约妻们.value = 手机邀约计划成员(计划)
        .filter(m => !处于医院硬锁(data.value, m))
        .map(m => ({ m, 地点: 计划!.地点 }));
      return;
    }
    赴约妻们.value = [];
  } catch {
    赴约妻们.value = [];
  }
}
/** 妻位置显示统一口：特殊场景、赴约、连续对话优先，最后才读取固定周作息。 */
function 妻现位(m: 门牌): string {
  if (静音会议正式中.value && 是静音会议候选门牌(m) && 静音会议演出妻.value.includes(m)) return '管理员室';
  const 赴约 = 赴约妻们.value.find(项 => 项.m === m);
  if (赴约) return 赴约.地点;
  if (粘滞在场.value.位置 && 粘滞在场.value.们.includes(m)) return 粘滞在场.value.位置;
  return 妻位置推算(m, 绝对时段.value, data.value.户[m]);
}
watch(显示地图, 开 => {
  if (开) {
    刷赴约(); // 约完人直接开地图(不产楼),开图那刻补一次同步
    刷粘滞();
  }
});

interface 待提交场景状态 {
  进房末楼: number;
  由头已用: boolean;
  非法进入: boolean;
}

interface 客户端时间线身份 {
  世代: number;
  聊天ID: string;
}

function 捕获客户端时间线身份(): 客户端时间线身份 {
  return { 世代: 当前时间线切换世代(), 聊天ID: 当前聊天ID() };
}

function 客户端时间线仍有效(身份: 客户端时间线身份): boolean {
  return 身份.世代 === 当前时间线切换世代() && 身份.聊天ID === 当前聊天ID();
}

let 场景同步时间线世代 = 当前时间线切换世代();

async function 写场景(房间id: string | null, 破门 = false, 待提交状态?: 待提交场景状态): Promise<boolean> {
  const 写入身份 = 捕获客户端时间线身份();
  const 变量 = getVariables({ type: 'chat' });
  if (时间事务阻止普通写入(变量)) return false;
  const 时间写入版本 = 当前时间事务写入版本();
  const 旧场景 = (_.get(变量, '_场景') as 场景聊天状态 | null | undefined) ?? null;
  const 旧房间 = 旧场景?.房间id ?? null;
  const 新场景状态 = 待提交状态 ?? {
    进房末楼: 进房末楼.value,
    由头已用: 本次入房由头已用.value,
    非法进入: 已破门进入.value,
  };
  const 旧轨迹 = (_.get(变量, '_地图轨迹') as string[] | undefined) ?? [];
  const 从 = 旧房间 ? (查房间(旧房间)?.名称 ?? 旧房间) : '楼道';
  const 到 = 房间id ? (查房间(房间id)?.名称 ?? 房间id) : '楼道';
  const 新轨迹 = 旧房间 === 房间id ? 旧轨迹 : [...旧轨迹, `从${从}走到${到}`].slice(-8);
  let 无耗时拜访 = (_.get(变量, '_无耗时拜访') as 无耗时拜访记录 | null | undefined) ?? null;
  // 临时离开住户场景去翻垃圾/查工具再回来，只要世界时段没有变化，就仍是同一次拜访。
  // 记录放 chat 变量而不是模块变量，iframe 刷新后也不会重新索要已经用过的由头。
  if (旧房间 && 旧房间 !== 房间id && 查房间(旧房间)?.类型 === '户' && 旧房间 !== '302') {
    无耗时拜访 = {
      房间id: 旧房间,
      绝对时段: 绝对时段.value,
      进房末楼: 旧场景?.进房末楼 ?? 进房末楼.value,
      由头已用: 旧场景?.由头已用 ?? 本次入房由头已用.value,
      非法进入: !!(旧场景?.非法进入 || 已破门进入.value),
    };
  }
  if (!客户端时间线仍有效(写入身份)) return false;
  let 已写场景 = false;
  await updateVariablesWith(
    vars => {
      if (!客户端时间线仍有效(写入身份) || 时间事务阻止普通写入(vars) ||
          当前时间事务写入版本() !== 时间写入版本) return vars;
      Object.assign(vars, {
      _场景: 房间id
        ? {
            房间id,
            破门,
            非法进入: 新场景状态.非法进入,
            进房末楼: 新场景状态.进房末楼,
            由头已用: 新场景状态.由头已用,
          }
        : null,
      _无耗时拜访: 无耗时拜访,
      _粘滞: null, // 玩家一走动就解除旧对话固定；重回同一房间也不能把已经离开的人“复活”
      _地图轨迹: 新轨迹,
      });
      已写场景 = true;
      return vars;
    },
    { type: 'chat' },
  );
  if (!已写场景 || !客户端时间线仍有效(写入身份)) return false;
  if (旧房间 !== 房间id) {
    清空当前成人CG();
    当前家庭计划CG.value = null;
    清空安若妍不必停CG队列();
    当前生产CG.value = null;
    清空借种CG序列();
    最近CG信号 = null;
    清空CG信号交接(成人CG信号交接);
  }
  return true;
}

function 启动阶段线路剧情(房间id: string, 候选: 阶段线路候选): void {
  if (发送中.value || 当前房间.value !== 房间id) return;
  发送中.value = true;
  const 行动 = `(在${查房间(房间id)?.名称 ?? 房间id}处理${户静态表[候选.门牌].妻名}的关系线索)`;
  待重试行动.value = 行动;
  失败行动.value = '';
  保存待恢复行动(行动);
  流式段.value = [];
  卷轴.value.push({ 谁: '玩家', 文本: [行动] });
  void 滚到底();
  eventEmit('人妻公寓:线路启动剧情', {
    地点: 房间id,
    门牌: 候选.门牌,
    时段: 时段.value,
    预期目标阶段: 候选.目标阶段,
    预期节点: 候选.节点,
  });
}

let 亲密离场处理中: Promise<boolean> | null = null;
let 场景移动中 = false;

async function 确认亲密离场(): Promise<boolean> {
  if (!性爱进行中.value) return true;
  if (亲密离场处理中) {
    await 亲密离场处理中;
    return false;
  }
  const 任务 = (async () => {
    const 确认 = window.confirm('亲密场景还没有收尾。现在离开会让参与角色的好感与堕落下降，仍要离开吗？');
    if (!确认) return false;
    await Promise.resolve(eventEmit('人妻公寓:性爱突然离场'));
    return true;
  })();
  亲密离场处理中 = 任务;
  try {
    return await 任务;
  } finally {
    亲密离场处理中 = null;
  }
}

function 确认离开等待场景剧情(): boolean {
  if (!场景剧情等待当前处理.value) return true;
  return window.confirm(
    `「${场景剧情状态.value?.标题 ?? '当前剧情'}」已经抵达设计地点。现在离开只会让它留在原地等待，不会改到新地点演出。仍要离开吗？`,
  );
}

async function 进入(房间id: string, 破门 = false, 保持地图 = false): Promise<boolean> {
  if (场景移动中) return false;
  if (安若妍H7决策中.value && 房间id !== '301') {
    弹提示(安若妍H7等待决定.value ? '江辰已经站在卧室门边；请先选择继续，或停下并暂缓本次预约夜。' : '请先完成301当前的拍照或换照动作。', 4600);
    return false;
  }
  const 移动身份 = 捕获客户端时间线身份();
  const 准备锁 = 场景剧情准备锁.value;
  if (准备锁) {
    const 当前 = 当前房间.value ?? 场景剧情楼道;
    if (房间id !== 当前) {
      弹提示(`正在触发「${准备锁.标题}」，场景正在锁定，请勿切换地点。`, 4400);
      return false;
    }
  }
  if (房间id !== 当前房间.value && 第二机位现场锁定.value) {
    弹提示(第二机位现场锁提示.value, 4600);
    return false;
  }
  if (录像带V4活动.value && 房间id !== '302') {
    弹提示('录像带监控正在302播放；结束监控前不能切换地点。', 4600);
    return false;
  }
  if (录像带前置中.value && 房间id !== 录像带前置场景.value) {
    弹提示(`「${录像带前置标题.value}」还没有完成，必须留在${录像带前置场景名.value}继续。`, 4400);
    return false;
  }
  if (场景剧情连续锁场.value && 房间id !== 当前房间.value) {
    弹提示(`「${场景剧情状态.value?.标题 ?? '连续现场'}」的连续剧情尚未完成，请留在当前地点回应。`, 4400);
    return false;
  }
  if (场景剧情等待当前处理.value && 房间id !== 当前房间.value && !确认离开等待场景剧情()) {
    return false;
  }
  if (场景剧情活动.value) {
    const 目标 = 场景剧情目标.value;
    if (目标 === null || 目标 === 场景剧情楼道 || 房间id !== 目标) {
      弹提示(`「${场景剧情状态.value?.标题 ?? '当前剧情'}」尚未完成，场景已锁定在${场景剧情目标名.value}。`, 4400);
      return false;
    }
  }
  if (房间id === '医院' && !医院已解锁(data.value)) {
    弹提示('先读取她发来的预产消息，才知道该去医院。', 4200);
    return false;
  }
  // 地图上重复点当前房间只是“确认留在这里”：不算重新进门，也不能刷新由头配额/进房楼戳。
  if (房间id === 当前房间.value) {
    if (!保持地图) 关地图();
    闪转场(查房间(房间id)?.名称 ?? 房间id);
    eventEmit('人妻公寓:检查场景剧情', 房间id);
    return true;
  }
  场景移动中 = true;
  try {
    if (!(await 确认亲密离场())) return false;
    if (!客户端时间线仍有效(移动身份)) {
      同步场景自变量();
      return false;
    }
    const 无耗时拜访 =
      (_.get(getVariables({ type: 'chat' }), '_无耗时拜访') as 无耗时拜访记录 | null | undefined) ?? null;
    const 续接同次拜访 =
      无耗时拜访?.房间id === 房间id && 无耗时拜访.绝对时段 === 绝对时段.value && 查房间(房间id)?.类型 === '户';
    let 新进房末楼 = 无耗时拜访?.进房末楼 ?? 末楼号.value;
    if (!续接同次拜访) {
      try {
        新进房末楼 = getLastMessageId();
      } catch {
        新进房末楼 = 末楼号.value;
      }
    }
    const 新由头已用 = 续接同次拜访 ? 无耗时拜访.由头已用 : false;
    const 新非法进入 = 破门 || (续接同次拜访 && !!无耗时拜访?.非法进入);
    if (
      !(await 写场景(房间id, 破门, {
        进房末楼: 新进房末楼,
        由头已用: 新由头已用,
        非法进入: 新非法进入,
      }))
    ) {
      同步场景自变量();
      return false;
    }
    if (!客户端时间线仍有效(移动身份)) {
      同步场景自变量();
      return false;
    }
    当前房间.value = 房间id;
    进房末楼.value = 新进房末楼;
    本次入房由头已用.value = 新由头已用;
    已破门进入.value = 新非法进入;
    粘滞在场.value = { 位置: null, 们: [] };
    if (!保持地图) 关地图();
    正文幕归属状态.value = 作废正文幕归属(正文幕归属状态.value);
    记待办(房间id);
    闪转场(查房间(房间id)?.名称 ?? 房间id);
    // 头像即时点亮(走到谁身边谁亮;回合结束后脚本按位置系统重算)
    在场.value = { 焦点: 可见门牌.value.filter(m => 妻现位(m) === 房间id), 在场: [] };
    eventEmit('人妻公寓:检查场景剧情', 房间id);
    return true;
  } finally {
    场景移动中 = false;
  }
}

async function 离开房间(): Promise<void> {
  if (场景移动中) return;
  if (安若妍H7决策中.value) {
    弹提示(安若妍H7等待决定.value ? '现在不能按普通离场处理；请选择继续，或使用“停下，本次暂缓”。' : '请先完成301当前的拍照或换照动作。', 4600);
    return;
  }
  const 移动身份 = 捕获客户端时间线身份();
  if (第二机位现场锁定.value) {
    弹提示(第二机位现场锁提示.value, 4600);
    return;
  }
  if (录像带V4活动.value) {
    弹提示('录像带监控正在302播放；请先完成或安全收束当前场次。', 4600);
    return;
  }
  if (场景剧情准备锁.value) {
    弹提示(`正在触发「${场景剧情准备锁.value.标题}」，场景正在锁定，请勿离开。`, 4400);
    return;
  }
  if (录像带前置中.value) {
    弹提示(`「${录像带前置标题.value}」还没有完成，不能离开${录像带前置场景名.value}。`, 4400);
    return;
  }
  if (场景剧情连续锁场.value) {
    弹提示(`「${场景剧情状态.value?.标题 ?? '连续现场'}」的连续现场尚未完成，请留在当前地点回应。`, 4400);
    return;
  }
  if (场景剧情等待当前处理.value && !确认离开等待场景剧情()) return;
  if (场景剧情活动.value && 场景剧情目标.value !== 场景剧情楼道) {
    弹提示(`「${场景剧情状态.value?.标题 ?? '当前剧情'}」尚未完成，不能离开${场景剧情目标名.value}。`, 4400);
    return;
  }
  场景移动中 = true;
  try {
    if (!(await 确认亲密离场())) return;
    if (!客户端时间线仍有效(移动身份)) {
      同步场景自变量();
      return;
    }
    if (!(await 写场景(null))) {
      同步场景自变量();
      return;
    }
    if (!客户端时间线仍有效(移动身份)) {
      同步场景自变量();
      return;
    }
    当前房间.value = null;
    本次入房由头已用.value = false;
    粘滞在场.value = { 位置: null, 们: [] };
    已破门进入.value = false;
    正文幕归属状态.value = 作废正文幕归属(正文幕归属状态.value);
    闪转场('楼道');
    在场.value = { 焦点: [], 在场: [] }; // 身边已无人,头像随之熄灭
    显示地图.value = true; // 走出房门=站上楼道,顺手展开地图选下一处
    eventEmit('人妻公寓:检查场景剧情', '楼道');
  } finally {
    场景移动中 = false;
  }
}

/**
 * 以 chat 变量 _场景 为唯一真值重建场景态(审计 C2):撤回/回档会把 _场景 置 null、
 * 隔离撤回会把它恢复成旧值,客户端旧版从不重读——UI 仍渲染"你在 101 里"而脚本按
 * "站在楼道"组快照,送礼/要钱永久被拒,只有走出去再走回来才能自修。
 * 回合完成/隔离完成/回合失败 三个收口都过一遍;与真值一致时是无害幂等。
 */
function 同步场景自变量(): boolean {
  try {
    const 本次时间线世代 = 当前时间线切换世代();
    const 时间线变化 = 本次时间线世代 !== 场景同步时间线世代;
    场景同步时间线世代 = 本次时间线世代;
    const 场景 = _.get(getVariables({ type: 'chat' }), '_场景') as 场景聊天状态 | null;
    let 缺省末楼 = 末楼号.value;
    try {
      缺省末楼 = getLastMessageId();
    } catch {
      /* 使用界面最后一次拉取的末楼 */
    }
    const 下一状态 = 计算场景同步(
      {
        房间id: 当前房间.value,
        非法进入: 已破门进入.value,
        进房末楼: 进房末楼.value,
        由头已用: 本次入房由头已用.value,
      },
      场景,
      缺省末楼,
    );
    当前房间.value = 下一状态.房间id;
    已破门进入.value = 下一状态.非法进入;
    本次入房由头已用.value = 下一状态.由头已用;
    进房末楼.value = 下一状态.进房末楼;
    if (下一状态.房间变化 || 时间线变化) {
      粘滞在场.value = { 位置: null, 们: [] };
      正文幕归属状态.value = 作废正文幕归属(正文幕归属状态.value);
      清空当前成人CG();
      当前家庭计划CG.value = null;
      清空安若妍不必停CG队列();
      当前生产CG.value = null;
      当前借种CG.value = null;
      最近CG信号 = null;
      清空CG信号交接(成人CG信号交接);
    }
    return true;
  } catch (e) {
    console.error('[人妻公寓客户端] 场景同步失败:', e);
    return false;
  }
}

// ── 转场横幅(走动的即时反馈) ──

const 转场 = ref('');
let 转场计时: ReturnType<typeof setTimeout> | undefined;

function 闪转场(名称: string) {
  转场.value = 名称;
  取消客户端延迟(转场计时);
  转场计时 = 安排客户端延迟(() => (转场.value = ''), 1200);
}

/** 本次进入是否撬门而入(撬进空屋才有事可做;敲门无人应=还站在门外) */
const 已破门进入 = ref(false);

/**
 * 输入框门控(2026-07-17 用户反馈:无人的房间不该给输入框,公共区也一样):
 * 没人=没有对手戏,输入收起——户只能离开或撬门(撬进去=屋里翻找,输入恢复),
 * 公共区该干的事全在行动卡上(翻垃圾/查信箱);豁免你自己的地盘:302(你家)与管理员室。
 */
// ── 工具由头门(2026-07-20 用户拍板):裂缝未确认的户,得有拿得出手的由头才张得开嘴 ──
// 2026-08-04 用户拍板改静默:借口不再显示、不再注入正文(修理叙事让位给楼务系统),
// 但门槛与配额原样保留——工具箱在包才开输入框,每户每天3次在后台照扣。

/** chat软记录 _工具由头[门牌]={日,已用};回档时若日期不符自然作废。 */
const 工具由头记录 = ref<Record<string, 由头日记录>>({});

function 刷新工具由头() {
  const v = _.get(getVariables({ type: 'chat' }), '_工具由头');
  工具由头记录.value = (v && typeof v === 'object' ? v : {}) as Record<string, 由头日记录>;
}

const 需要由头 = computed(() => {
  const id = 当前房间.value;
  if (!id || id === '302' || 查房间(id)?.类型 !== '户') return false;
  const 节 = data.value?.户[id];
  // 2026-07-20 用户加码:裂缝破解只是"看清她",她真进了下个阶段(≥1)才算有登门的名分——
  // 刚读完信还停阶段0的,上门照样要工具由头
  return Boolean(节) && !(节!.妻.裂缝.已确认 && 节!.妻.当前阶段 >= 1) && !已破门进入.value && !本次入房由头已用.value;
});

const 可用由头 = computed(() => {
  const id = 当前房间.value ?? '';
  const 包 = data.value?.背包 ?? [];
  if (!包.includes('工具箱')) return [];
  const 今日 = 天数.value - 1;
  const 记 = 工具由头记录.value[id];
  const 已用 = 记?.日 === 今日 && Array.isArray(记.已用) ? 记.已用 : [];
  // 每日上限按"今天已用次数"扣减(审计 低危12):旧版 slice 在过滤之后,上限实际=工具表大小,
  // 工具表加到第 4 项时每日上限会静默失效
  if (已用.length >= 由头每日次数) return [];
  return Object.keys(由头工具表)
    .filter(w => !已用.includes(w))
    .slice(0, 由头每日次数 - 已用.length);
});

const 可输入 = computed(() => {
  if (安若妍H7决策中.value) return false;
  if (场景剧情活动.value || 场景剧情旧档可认领.value) return false;
  if (场景剧情等待当前处理.value) return false;
  const id = 当前房间.value;
  if (!id) return false;
  if (静音会议中.value) {
    if (!静音会议正式中.value || id !== '管理员室') return false;
    if (静音会议交互幕.value || 静音会议场景.value.交互.状态 === '等待AI' || 静音会议场景.value.阶段 === '收尾') {
      return false;
    }
    if (静音会议场景.value.阶段 === '正文') {
      // 第 1 拍通常由确认按钮自动生成；若该次生成失败，保留输入框让玩家重试固定开场。
      return [1, 2, 3, 5, 6, 7, 9, 10].includes(静音会议当前拍.value);
    }
    if (静音会议场景.value.阶段 === '散会选择') return 静音会议当前拍.value === 12;
    if (静音会议场景.value.阶段 === '会后') {
      return 静音会议当前拍.value >= 13 && 静音会议当前拍.value <= 15;
    }
    if (静音会议场景.value.阶段.includes('自由')) return 静音会议继续已选.value;
    return false;
  }
  if (录像带V4中.value) return false;
  if (录像带中.value) {
    return id === '管理员室' && 录像带阶段.value !== '等待102' && 录像带阶段.value !== '等待202';
  }
  // 荣耀洞进入当前拍后开放输入：真人让玩家推进余下拍；空签正常演完会清场，若生成失败则
  // 必须保留输入入口重试同一签，不能因禁止重抽而把玩家永久锁在隔间。
  if (id === '洗手间' && (data.value?.系统?._荣耀洞拍 ?? -1) >= 0) {
    return true;
  }
  if (id === '302' || id === '管理员室') return true;
  if (房内有人在(id)) {
    // 由头门:低阶段户必须持有工具箱，且该户今日的后台登门配额还没用完。
    if (需要由头.value && !可用由头.value.length) return false;
    return true;
  }
  return 查房间(id)?.类型 === '户' ? 已破门进入.value : false;
});

/**
 * 幕房间:最近一楼(=最近一场戏)发生的地方,回合完成时记下。
 * 底层是一条线性上下文(全角色融在一起),没有"每个房间各存一份对话"——
 * 正文永远只显示"当前正在进行的这一场戏";一旦走动(当前房间≠幕房间),
 * 这场戏就翻篇,正文让位给到场卡;在新地方开口=新的一楼,正文才回来。
 * 走回旧房间不会"复活"旧对话(线性上下文里它已在更早的楼层),而是当作一次新的到场。
 */
const 正文幕归属状态 = ref(创建正文幕归属(null));
const 幕房间 = computed(() => 正文幕归属状态.value.房间);

/** 人还站在最近这场戏发生的地方(正文可见;一走动就=新场景,正文隐去换到场卡) */
const 在幕中 = computed(() => 正文幕属于当前房间(正文幕归属状态.value, 当前房间.value));

const 显示选项 = computed(() => {
  if (发送中.value || 场景剧情锁定.value || !行动选项.value.length) return false;
  if (!当前房间.value) return 在幕中.value && 幕房间.value === null; // 楼道态:序章引导等
  return 可输入.value && 在幕中.value;
});

// ── 行动卡片(gal式:点房弹卡,氛围+在场+可做的事;翻垃圾/撬门都收在卡里) ──

function 关地图() {
  显示地图.value = false;
}

async function 从地图外出(): Promise<void> {
  await 进入('公寓外部');
}

function 发起时间推进(方式: 客户端时间方式): void {
  if (发送中.value) return;
  if (偷窥决策中.value) {
    弹提示('请先判断刚才监控画面里的关键细节。');
    return;
  }
  // 小憩、晨跑与健身直接结算；只有睡眠先生成不入正文记忆的独立反馈。两条路径都要锁住
  // 地图、输入和回档按钮，直到脚本明确回报结束。
  发送中.value = true;
  运行阶段.value =
    方式 === '睡到次日早晨'
      ? '正在休息到次日早晨'
      : 方式 === '晨跑'
        ? '正在进行晨跑训练'
        : 方式 === '健身'
          ? '正在进行体力训练'
          : 方式 === '小憩'
            ? '正在小憩'
            : '正在推进世界时间';
  const 事件名 =
    方式 === '睡到次日早晨'
      ? '人妻公寓:睡到次日早晨'
      : 方式 === '晨跑'
        ? '人妻公寓:晨跑'
        : 方式 === '健身'
          ? '人妻公寓:健身'
          : 方式 === '小憩'
            ? '人妻公寓:小憩'
            : '人妻公寓:推进时段';
  eventEmit(事件名, {
    方式,
    预期绝对时段: 绝对时段.value,
  });
}

const 深夜睡眠提示 = computed(() => {
  if (时段.value !== '深夜') return '';
  if (当前房间.value === '201') {
    const 留宿 = 读取201留宿可用状态(data.value, '201', 绝对时段.value);
    if (留宿.可执行) return '可直接使用201的留宿瓷砖睡到次日早晨';
  }
  return '请回管理员室或 302 睡觉';
});

function 推进固定时段(): void {
  if (发送中.value || 由头写入中.value) return;
  if (时段.value === '深夜') {
    弹提示(`已经是深夜，${深夜睡眠提示.value}。普通等待不能跨到第二天。`, 4000);
    return;
  }
  if (玩家资源已满(data.value)) {
    const 确认 = window.confirm(`你在${当前时段显示.value}什么也没做，确定推进到${下一时段显示.value}吗？`);
    if (!确认) return;
  }
  发起时间推进('推进一时段');
}

function 发起时间撤销(): void {
  if (发送中.value || !时间撤销可用.value) return;
  发送中.value = true;
  运行阶段.value = '正在撤销刚才的时间推进';
  eventEmit('人妻公寓:撤销时间推进');
}

/** 欠租门牌(P3:地图挂"欠租"角标=催租入口可视化) */
function 欠租中(id: string): boolean {
  return (data.value?.户[id]?._欠租笔数 ?? 0) > 0;
}

/** 立面只挂一个短角标；逾期高亮，具体两种处理方式留在房卡动作里。 */
function 管理任务角标(id: string): '' | '楼务' | '逾期' {
  const 任务 = 列出地点管理任务(data.value, id)[0];
  return 任务 ? (任务.逾期已扣 ? '逾期' : '楼务') : '';
}

/** HUD 账夹：只把已有欠租状态图形化，不新增经济数值或玩法判定。 */
const 欠租账 = computed(() =>
  门牌列表
    .map(门牌 => ({ 门牌, 妻名: 户静态表[门牌].妻名, 笔数: data.value?.户[门牌]?._欠租笔数 ?? 0 }))
    .filter(项 => 项.笔数 > 0),
);
const 欠租总笔数 = computed(() => 欠租账.value.reduce((和, 项) => 和 + 项.笔数, 0));

// ── 手机(P4:设备本体在酒馆页面层,游戏界面只管跳动指示与红点) ──

const 母亲视频终幕待接听 = computed(() => 母亲视频通话待接听(data.value));
const 母亲视频终幕已接通 = computed(() => 母亲视频通话已接通(data.value));
const 双重继承最终收束锁 = computed(() => 双重继承等待最终收束(data.value));
const 母亲视频终幕锁提示 = computed(() =>
  data.value?.系统._母亲视频通话终幕.状态 === '终幕中'
    ? '父亲已经挂断 · 母亲的终幕仍在302继续'
    : '视频通话仍在进行中 · 打开右下角手机继续回应父亲',
);
const 母亲视频终幕CG = computed(() => 母亲视频通话当前CG(data.value));
const 母亲视频终幕失效CG = ref('');
const 母亲视频终幕CG地址 = computed(() => {
  const id = 母亲视频终幕CG.value?.id ?? '';
  return id && 母亲视频终幕失效CG.value !== id ? 母亲视频通话CG图片(id) : '';
});
function 母亲视频终幕CG加载失败(): void {
  母亲视频终幕失效CG.value = 母亲视频终幕CG.value?.id ?? '';
}
watch(
  () => 母亲视频终幕CG.value?.id ?? '',
  (新id, 旧id) => {
    if (新id !== 旧id) 母亲视频终幕失效CG.value = '';
  },
);
const 手机来电 = computed(() => (data.value?.系统?._待接来电?.期 ?? -1) >= 0 || 母亲视频终幕待接听.value);
const 手机未读 = ref(false);

/** 这次开手机是不是替玩家退的真全屏——是的话,收手机时自动送回去(2026-07-20 玩家点单) */
let 收手机回全屏 = false;

async function 开手机() {
  const 父亲通话已接通 = Boolean(data.value?.系统?._父亲通话.标识);
  if (场景剧情活动.value && !父亲通话已接通) {
    弹提示(`「${场景剧情状态.value?.标题 ?? '当前剧情'}」还没有完成。请使用“重试本段剧情”。`, 5200);
    return;
  }
  if (场景剧情等待当前处理.value && !父亲通话已接通) {
    弹提示(`「${场景剧情状态.value?.标题 ?? '当前剧情'}」已到触发地点，请先单独开始这一幕。`, 5200);
    return;
  }
  if (静音会议正式中.value && !静音会议手机可打开.value) {
    弹提示(静音会议手机标题.value);
    return;
  }
  // 真全屏时手机壳挂在父文档,永远被全屏元素盖死(2026-07-20 玩家实测)——先退全屏再弹
  const 文档 = document as 全屏文档;
  if (document.fullscreenElement ?? 文档.webkitFullscreenElement) {
    收手机回全屏 = true;
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else 文档.webkitExitFullscreen?.();
    } catch {
      /* 退不掉也照样弹,至少桌面端能见 */
    }
  }
  eventEmit('人妻公寓:开手机', 手机来电.value);
}

/** 天暗后有人在家=窗户亮灯(gal地图的生活感;也是"丈夫在不在家"的免费可视化) */
function 窗灯(房间id: string): boolean {
  if (时段.value !== '傍晚' && 时段.value !== '晚上' && 时段.value !== '深夜') return false;
  return 房内有人在(房间id);
}

// ── 楼内的人:与脚本同一套纯函数推算(永不自相矛盾) ──

/** 已入住且非隐身的户(母亲 302 系统级隐身;P5:_母亲入列 后头像亮起=入列) */
const 可见门牌 = computed(() =>
  门牌列表.filter(m => data.value.户[m] && (!户静态表[m].隐身 || data.value.系统?._母亲入列)),
);

/** 某房间此刻有谁(妻按位置推算;夫在自家时段在家) */
function 房内的人(房间id: string): string[] {
  if (房间id === '管理员室' && 静音会议正式中.value) {
    const 临时名单 = 静音会议演出妻.value.map(门牌号 => 户静态表[门牌号].妻名);
    if (
      静音会议当前拍.value >= 1 &&
      静音会议当前拍.value <= 12 &&
      !['会后', '收尾'].includes(静音会议场景.value.阶段) &&
      !静音会议场景.value.阶段.includes('自由')
    ) {
      const 演出夫 = 静音会议场景.value.演出夫.length
        ? 静音会议场景.value.演出夫.map(值 => (是静音会议候选门牌(值) ? 户静态表[值].夫名 : 值))
        : 静音会议参与妻.value.map(门牌号 => 户静态表[门牌号].夫名);
      临时名单.push(...演出夫.filter(Boolean));
    }
    return [...new Set(临时名单)];
  }
  const 名单: string[] = [];
  for (const m of 可见门牌.value) {
    if (妻现位(m) === 房间id) 名单.push(户静态表[m].妻名);
    if (m === 房间id && 丈夫在楼(data.value.户[m], m, 绝对时段.value) !== '外出' && 户静态表[m].夫名) {
      名单.push(户静态表[m].夫名);
    }
  }
  if (
    房间id === '管理员室' &&
    ['录像带', '录像带双承接'].includes(data.value?.系统?._特殊场景?.id)
  ) {
    for (const 门牌号 of ['102', '202'] as const) {
      const 名 = 户静态表[门牌号].妻名;
      if (!名单.includes(名)) 名单.push(名);
    }
  }
  const 父亲同行 = 双重继承父亲同行地点(data.value, 当前房间.value);
  if (父亲同行 === 房间id && !名单.includes('父亲')) 名单.push('父亲');
  if (房间id === '管理员室' && 双重继承母亲在管理员室(data.value)) {
    if (!名单.includes('母亲')) 名单.push('母亲');
    if (!名单.includes('父亲')) 名单.push('父亲');
  }
  return 名单;
}

function 房内有人在(房间id: string): boolean {
  return 房内的人(房间id).length > 0;
}

/** 当面交互统一门：送礼、要钱等都只能对当前房间里真实亮起的妻子使用。 */
function 妻在玩家身边(m: 门牌): boolean {
  const 房 = 当前房间.value;
  if (!房) return false;
  if (m === '302' && 房 === '302' && data.value.户['302']) return true;
  return 妻现位(m) === 房;
}

const 当前房间名 = computed(() => (当前房间.value ? (查房间(当前房间.value)?.名称 ?? 当前房间.value) : ''));
const 双重继承检查进度 = computed(() => 双重继承公共检查进度(data.value));
function 地点检查标记(地点: string): '' | 'INSPECT' | 'DONE' {
  return 双重继承地图检查标记(data.value, 地点);
}

// ── 到场卡与氛围色(移动的沉浸反馈:每个地点有自己的"开场镜头"和颜色) ──

const 到场标题 = computed(() => 当前房间名.value || '楼道里');

const 到场描写 = computed(() => {
  const id = 当前房间.value;
  if (!id) return '声控灯应了一声亮起来,又在你身后一盏盏熄灭。整栋楼的门都关着,门后各是各的日子。';
  const 房 = 查房间(id);
  if (房?.类型 === '户' && id !== '302' && !data.value.户[id]) {
    return '窗户蒙着灰,门上贴着一张手写的招租启事。';
  }
  if (房?.类型 === '户' && id !== '302' && !房内有人在(id)) {
    return 已破门进入.value ? `${房.氛围}——只是此刻没有人,静得能听见冰箱的嗡嗡声。` : '你敲了敲门。门里没有动静。';
  }
  return 房?.氛围 ?? '';
});

const 到场提示 = computed(() => {
  const id = 当前房间.value;
  if (!id) return '打开地图,看看这栋楼此刻亮着的灯。';
  if (可输入.value) return '在这里做点什么——故事会从这里继续。';
  if (需要由头.value && 房内有人在(id)) {
    const 有箱 = (data.value?.背包 ?? []).includes('工具箱');
    return 有箱
      ? '今天已经上过三次门，再敲就惹人嫌了——明天再来。'
      : '空着手你在人家门口站不住脚——去商店「工具」页签买一只工具箱，带着家伙什才像来办正事的。';
  }
  return '要么改天再来,要么……对着门连点几下。';
});

/** 每个地点的氛围色(洗到正文区背景;日夜两态都吃同一组 RGB,只调透明度) */
const 房间色: Record<string, [string, string]> = {
  '101': ['255, 150, 110', '255, 205, 130'], // 饭菜香的暖橙
  '102': ['120, 170, 220', '175, 205, 235'], // 一尘不染的瓷青
  '201': ['175, 150, 220', '205, 185, 235'],
  '202': ['245, 165, 195', '250, 200, 215'],
  '301': ['235, 150, 170', '245, 190, 200'],
  '302': ['255, 185, 95', '255, 220, 150'], // 你家的灯泡黄
  大堂: ['145, 185, 205', '190, 215, 225'],
  信箱区: ['155, 165, 185', '195, 205, 220'],
  管理员室: ['195, 155, 105', '220, 190, 145'], // 值班桌的木色
  楼梯间: ['135, 145, 170', '180, 190, 210'],
  天台: ['110, 190, 235', '175, 220, 245'], // 天的颜色
  垃圾房: ['145, 165, 125', '185, 195, 160'],
  洗手间: ['150, 185, 180', '195, 220, 210'], // 消毒水的青瓷色
  公寓外部: ['132, 168, 196', '232, 194, 142'],
  晨跑公园: ['105, 168, 132', '230, 196, 128'],
  健身房: ['116, 108, 102', '214, 172, 126'],
};

const 场景色 = computed(() => {
  const c = 房间色[当前房间.value ?? ''] ?? (['165, 175, 195', '205, 215, 230'] as [string, string]);
  return { '--sc-a': c[0], '--sc-b': c[1] };
});

/** 正文区背景图(CSS 变量进 .story 的多层 background,垫在氛围色渐变+白纱之下;图挂了渐变就是兜底) */
const 场景图样式 = computed(() => ({ '--scene-img': `url(${荣耀洞图.value || 背景图(当前房间.value)})` }));

// ── 荣耀洞(P5+ 用户点单):冷却一天一次;进行中按拍换CG——点破=该妻专属服务图(母亲5张),匿名=不露身份特写 ──

const 荣耀洞可用 = computed(() => {
  const 系 = data.value?.系统;
  if (!系 || (系._荣耀洞拍 ?? -1) >= 0) return false;
  // 设计spec:入口只有地点门+冷却+摇签阶段门槛;待办是软引导不硬锁,不作为前置
  const 记 = 规范荣耀洞上次时段(系._荣耀洞上次时段, 绝对时段.value);
  return 绝对时段.value - 记 >= 荣耀洞冷却时段;
});

// 2026-07-19 用户纠偏:视觉件=抠图透明立绘叠加(素材在 立绘/荣耀洞_*),背景恒定隔间图;环境版CG作废
const 荣耀洞图 = computed(() => {
  const 系 = data.value?.系统;
  if (!系 || (系._荣耀洞拍 ?? -1) < 0 || 当前房间.value !== '洗手间') return '';
  return `${素材基址}/背景/荣耀洞.webp`;
});

/** 荣耀洞拥有独立三拍CG；渲染层硬互斥，普通成人CG永远不能盖住它。 */
const 显示成人CG = computed(() => Boolean(当前成人CG.value && !荣耀洞图.value && !当前事件CG.value));

/** 洞戏立绘件:undefined=不在洞戏;''=本拍无件(空军/匿名收尾);否则=件地址 */
const 荣耀洞件 = computed<string | undefined>(() => {
  const 系 = data.value?.系统;
  const 拍 = 系?._荣耀洞拍 ?? -1;
  if (!系 || 拍 < 0 || 当前房间.value !== '洗手间') return undefined;
  const 门 = 系._荣耀洞门牌;
  if (!门 || 门 === '空') return '';
  const 幕 = Math.min(拍, (门 === '302' ? 5 : 3) - 1) + 1;
  if (系._荣耀洞点破) {
    const 名 = 门 === '302' ? '母亲' : 户静态表[门 as 门牌].妻名;
    return `${素材基址}/立绘/荣耀洞_${名}_${幕}.webp`;
  }
  // 匿名(玩家侧机位):1=洞中红唇张嘴等待 2=洞口含入 3=无件(人去洞空)
  return 幕 <= 2 ? `${素材基址}/立绘/荣耀洞_特写_${幕}.webp` : '';
});

// 中途离场=就地收束(用户拍板):人一走出洗手间,脚本清场,后续拍不再上演
watch(当前房间, 房 => {
  if (房 !== '洗手间' && (data.value?.系统?._荣耀洞拍 ?? -1) >= 0) eventEmit('人妻公寓:荣耀洞离场');
});

const 当前成人CG槽位 = ref<CG加载槽位<成人CG项>[]>([]);
const 当前成人CG = computed(() => 当前成人CG槽位.value[0]?.项 ?? null);
interface 家庭计划CG载荷 {
  文件: string;
  标题: string;
  保留夏乔?: boolean;
  来源?:
    | '家庭计划'
    | '第二机位'
    | '回国'
    | '双重继承'
    | '302亲密开场'
    | '许曼君分居'
    | '安若妍不必停'
    | '安若妍换掉'
    | '许曼君离婚'
    | '不再留门';
  实例?: string;
}
const 当前家庭计划CG = ref<家庭计划CG载荷 | null>(null);
const 安若妍不必停CG队列 = ref<家庭计划CG载荷[]>([]);
const 安若妍换掉CG队列 = ref<家庭计划CG载荷[]>([]);
const 安若妍不必停亲密遮挡CG = /^(?:ARY-NBS-0[78]|ARY-NBS-09-[NP]|ARY-NBS-10-[NP]|ARY-NBS-1[12])$/u;
function 安若妍不必停CG覆盖普通亲密(文件: string): boolean {
  return 安若妍不必停亲密遮挡CG.test(文件);
}
function 清空安若妍不必停CG队列(): void {
  安若妍不必停CG队列.value = [];
  安若妍换掉CG队列.value = [];
}
const 离婚结果白闪 = ref(false);
let 离婚结果白闪timer: ReturnType<typeof setTimeout> | undefined;
let 离婚结果白闪帧: number | undefined;

function 触发离婚结果白闪(): void {
  离婚结果白闪.value = false;
  clearTimeout(离婚结果白闪timer);
  if (离婚结果白闪帧 !== undefined) cancelAnimationFrame(离婚结果白闪帧);
  离婚结果白闪帧 = requestAnimationFrame(() => {
    离婚结果白闪帧 = undefined;
    离婚结果白闪.value = true;
    离婚结果白闪timer = setTimeout(() => {
      离婚结果白闪.value = false;
      离婚结果白闪timer = undefined;
    }, 360);
  });
}
interface 生产CG载荷 {
  文件: string;
  标题: string;
  /** 与家庭计划载荷共享事件 CG 渲染形状；生产画面默认不保留立绘。 */
  保留夏乔?: boolean;
}
const 当前生产CG = ref<生产CG载荷 | null>(null);
interface 借种CG载荷 extends 借种CG帧 {
  后续?: 借种CG帧[];
}
const 当前借种CG = ref<借种CG帧 | null>(null);
const 借种CG队列 = ref<借种CG帧[]>([]);
const 借种CG本场已展示 = new Set<string>();
let 借种CG来源键 = '';
function 显示借种CG序列(帧: readonly 借种CG帧[]): void {
  const 有效 = 帧.filter(item => item?.文件);
  if (!有效.length) return;
  当前借种CG.value = 有效[0];
  借种CG队列.value = 有效.slice(1);
}
function 清空借种CG序列(): void {
  当前借种CG.value = null;
  借种CG队列.value = [];
}
function 清空借种CG场次瞬态(): void {
  清空借种CG序列();
  借种CG来源键 = '';
  借种CG本场已展示.clear();
}
const 当前事件CG = computed(() => 当前借种CG.value ?? 当前生产CG.value ?? (当前家庭计划CG.value?.来源 === '不再留门' && (!不再留门CG允许(data.value, 当前家庭计划CG.value.文件, 当前家庭计划CG.value.实例, 当前房间.value) || !不再留门图片(当前家庭计划CG.value.文件)) ? null : 当前家庭计划CG.value));
const 当前家庭计划CG地址 = computed(() => {
  const 载荷 = 当前家庭计划CG.value;
  if (!载荷) return '';
  if (载荷.来源 === '不再留门') return 不再留门CG允许(data.value, 载荷.文件, 载荷.实例, 当前房间.value) ? 不再留门图片(载荷.文件) : '';
  if (载荷.来源 === '第二机位') return 第二机位图片(载荷.文件);
  if (载荷.来源 === '回国') return 回国图片(载荷.文件);
  if (载荷.来源 === '双重继承') return 双重继承图片(载荷.文件);
  if (载荷.来源 === '302亲密开场') return 共居302亲密开场图(载荷.文件);
  if (载荷.来源 === '许曼君分居') return 许曼君分居图片(载荷.文件);
  if (载荷.来源 === '安若妍换掉') return 安若妍换掉图片(载荷.文件) || 安若妍换掉CG占位图;
  if (载荷.来源 === '安若妍不必停') return 安若妍不必停图片(载荷.文件);
  if (载荷.来源 === '许曼君离婚') return 许曼君离婚图片(载荷.文件);
  return 家庭计划图片(载荷.文件);
});
const 当前事件CG请求epoch = ref(0);
watch([当前借种CG, 当前生产CG, 当前家庭计划CG], () => {
  当前事件CG请求epoch.value += 1;
});
const 当前事件CG原始地址 = computed(() =>
  当前借种CG.value
    ? 借种结局图片(当前借种CG.value.文件)
    : 当前生产CG.value
      ? 生产图片(当前生产CG.value.文件)
      : 当前家庭计划CG地址.value,
);
// URL fragment不改变实际资源路径，但把同URL的新DOM请求与旧迟到error分开；组件既有
// data-image-url身份与:key会携带这个epoch，避免回档/重试后的旧失败关闭新画面。
const 当前事件CG地址 = computed(() =>
  当前事件CG原始地址.value
    ? `${当前事件CG原始地址.value.replace(/#.*$/u, '')}#rqgy-event-${当前事件CG请求epoch.value}`
    : '',
);
watch(
  [
    当前房间,
    () => data.value?.系统?._许曼君离婚?.阶段,
    () => data.value?.系统?._许曼君离婚?.H阶段,
    () => data.value?.系统?._许曼君离婚?.H8状态,
    () => data.value?.系统?._许曼君离婚?.终幕目标,
  ],
  () => {
    if (当前借种CG.value || 当前生产CG.value || 当前家庭计划CG.value) return;
    const 文件 = 许曼君离婚检查点CG(data.value, 当前房间.value ?? '');
    if (!文件 || !许曼君离婚图片(文件)) return;
    清空当前成人CG();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { 文件, 标题: 许曼君离婚CG标题(文件), 来源: '许曼君离婚' };
  },
  { immediate: true },
);
const 当前事件CG眉题 = computed(() =>
  当前家庭计划CG.value?.来源 === '安若妍换掉' ? '安若妍 · 换掉' :
  当前事件CG.value === 当前家庭计划CG.value && 当前家庭计划CG.value?.来源 === '不再留门' ? '不再留门' :
  当前借种CG.value
    ? 'BORROW SEED ENDING / 借种结局'
    : 当前生产CG.value
      ? 'PRODUCTION / 生产'
      : 当前家庭计划CG.value?.来源 === '第二机位'
        ? 'SECOND CAMERA / 第二机位'
        : 当前家庭计划CG.value?.来源 === '回国'
          ? 'RETURN HOME / 回国'
          : 当前家庭计划CG.value?.来源 === '双重继承'
            ? 'DOUBLE INHERITANCE / 双重继承'
            : 当前家庭计划CG.value?.来源 === '302亲密开场'
              ? 'POST-ENDING INTIMACY / 302'
              : 当前家庭计划CG.value?.来源 === '许曼君分居'
                ? 'SEPARATION / 许曼君分居'
                : 当前家庭计划CG.value?.来源 === '安若妍不必停'
                  ? 'NO NEED TO STOP / 安若妍301'
                  : 当前家庭计划CG.value?.来源 === '许曼君离婚'
                  ? 'DIVORCE / 许曼君离婚'
                  : 'FAMILY PLAN',
);
const 当前事件CG关闭文案 = computed(() =>
  当前家庭计划CG.value?.来源 === '安若妍换掉' ? (安若妍换掉CG队列.value.length ? '继续查看下一张' : '收起换掉画面') :
  当前事件CG.value === 当前家庭计划CG.value && 当前家庭计划CG.value?.来源 === '不再留门' ? '收起当前画面' :
  当前借种CG.value
    ? '收起借种结局画面'
    : 当前生产CG.value
      ? '收起生产剧情画面'
      : 当前家庭计划CG.value?.来源 === '第二机位'
        ? '收起第二机位画面'
        : 当前家庭计划CG.value?.来源 === '回国'
          ? '收起回国画面'
          : 当前家庭计划CG.value?.来源 === '双重继承'
            ? '收起双重继承画面'
            : 当前家庭计划CG.value?.来源 === '302亲密开场'
              ? '进入亲密场景'
              : 当前家庭计划CG.value?.来源 === '许曼君分居'
                ? '收起许曼君分居画面'
                : 当前家庭计划CG.value?.来源 === '安若妍不必停'
                  ? 安若妍不必停CG队列.value.length
                    ? `继续播放（剩余 ${安若妍不必停CG队列.value.length} 张）`
                    : '收起不必停画面'
                  : 当前家庭计划CG.value?.来源 === '许曼君离婚'
                  ? '收起许曼君离婚画面'
                  : '收起家庭计划画面',
);
function 关闭当前事件CG(): void {
  if (当前家庭计划CG.value?.来源 === '安若妍换掉') {
    当前家庭计划CG.value = 安若妍换掉CG队列.value.shift() ?? null;
    if (!当前家庭计划CG.value) 尝试恢复待处理成人CG();
    return;
  }
  if (当前借种CG.value) {
    当前借种CG.value = 借种CG队列.value.shift() ?? null;
    尝试恢复待处理成人CG();
    return;
  }
  if (当前家庭计划CG.value?.来源 === '安若妍不必停') {
    当前家庭计划CG.value = 安若妍不必停CG队列.value.shift() ?? null;
    if (!当前家庭计划CG.value) 尝试恢复待处理成人CG();
    return;
  }
  if (当前生产CG.value) 当前生产CG.value = null;
  else 当前家庭计划CG.value = null;
  尝试恢复待处理成人CG();
}
function 当前事件CG类型(): string {
  if (当前借种CG.value) return '借种结局';
  if (当前生产CG.value) return '生产';
  return 当前家庭计划CG.value?.来源 ?? '家庭计划';
}
function 当前事件CG加载失败(失败地址: string): void {
  // 图片请求可能在事件节点切换或其他画面抢占后才迟到失败；只允许仍是当前地址的请求收口。
  if (!失败地址 || 失败地址 !== 当前事件CG地址.value) return;
  const 类型 = 当前事件CG类型();
  关闭当前事件CG();
  弹提示(`${类型}画面加载失败，任务进度不受影响。`, 4200);
}
const 成人CG本次失效 = new Set<string>();
const 已解锁CG = ref<Set<string>>(new Set());
let 最近CG信号: CG回合信号 | null = null;
const 成人CG信号交接 = 创建CG信号交接<CG回合信号>();
let 当前成人CG展示键 = '';
let 成人CG请求epoch = 0;

const 当前成人CG地址 = computed(() => (当前成人CG.value ? `${成人CG基址}/${当前成人CG.value.path}` : ''));

function 成人CG地址(项: 成人CG项): string {
  return `${成人CG基址}/${项.path}`;
}

function 新建成人CG槽位(项: 成人CG项): CG加载槽位<成人CG项> {
  成人CG请求epoch += 1;
  return 创建CG加载槽位(项, 成人CG请求epoch);
}

function 清空当前成人CG(): void {
  当前成人CG槽位.value = [];
  当前成人CG展示键 = '';
}

function 读取CG解锁(): void {
  try {
    const raw = JSON.parse(localStorage.getItem(CG解锁存储键) ?? '[]');
    已解锁CG.value = new Set(Array.isArray(raw) ? raw.filter(x => typeof x === 'string' && CG条目(x)) : []);
  } catch {
    已解锁CG.value = new Set();
  }
}

function 处理CG回合信号(
  信号: CG回合信号,
  是加载重试 = false,
  失败身份?: { id: string; epoch: string | undefined },
): void {
  if (!是加载重试) {
    // 这里只屏蔽同一信号内已经失败的候选；新回合应重新尝试，避免一次瞬时断网永久封图。
    成人CG本次失效.clear();
  }
  最近CG信号 = 信号;
  const 借种选择 = 选择借种CG序列(data.value, 信号);
  if (借种选择.接管) {
    清空当前成人CG();
    const 来源 = data.value?.系统._性爱场景.场次标识 || data.value?.系统._上次性爱结果.场次标识 || '借种';
    if (来源 !== 借种CG来源键) {
      借种CG来源键 = 来源;
      借种CG本场已展示.clear();
    }
    const 未展示 = 借种选择.帧.filter(帧 => !借种CG本场已展示.has(帧.文件));
    if (未展示.length) {
      未展示.forEach(帧 => 借种CG本场已展示.add(帧.文件));
      显示借种CG序列(未展示);
    }
    return;
  }
  // 下一场普通亲密或专属素材不匹配的明确行为，必须先清掉旧借种画面再交回通用精确图库。
  if (当前借种CG.value) 清空借种CG序列();
  const 阶段 = 判定亲密场景CG阶段(信号);
  const 动作 = 阶段 ? 判定CG动作(信号, 阶段) : null;
  // 展示键包含图库/门牌/阶段/动作：图库切换必然改变展示键，旧图库画面不能沿用。
  const 目标图库 = 信号.variant ?? 'normal';
  const 展示键 = 阶段 && 信号.门牌 ? `${目标图库}:${信号.门牌}:${阶段}:${动作 ?? 'any'}` : '';
  if (是加载重试 && 失败身份) {
    const 候选 = 选择成人CG组(信号, 已解锁CG.value, 成人CG本次失效);
    成人CG请求epoch += 1;
    const 结果 = 替换失败CG槽位(当前成人CG槽位.value, 失败身份.id, 失败身份.epoch, 候选, 成人CG请求epoch);
    if (!结果.已处理) return;
    当前成人CG槽位.value = 结果.槽位;
    if (!结果.槽位.length) 当前成人CG展示键 = '';
    return;
  }
  if (当前成人CG.value && 应保留成人CG(信号) && 展示键 && 展示键 === 当前成人CG展示键) {
    return;
  }
  const 下一组 = 选择成人CG组(信号, 已解锁CG.value, 成人CG本次失效);
  if (下一组.length) {
    当前成人CG槽位.value = 下一组.map(新建成人CG槽位);
    当前成人CG展示键 = 展示键;
  } else if (!应保留成人CG(信号)) {
    清空当前成人CG();
  } else if (当前成人CG.value && !当前CG可沿用(当前成人CG.value, 信号, 阶段, 动作)) {
    // 角色/图库/阶段不符，或 active/aftermath 强语义动作不符：找不到新图时必须清掉
    // 旧图，不能跨角色/图库/阶段或强语义动作沿用（含真实孕态切换后目标图库为空的情况）。
    清空当前成人CG();
  }
  // 场内的委婉/对话楼或软阶段同角色同图库同阶段没有新候选时沿用当前 CG，不能掉回普通立绘。
}

/** 事件图只是视觉遮挡；最后一帧关闭后恢复遮挡期间最新的普通亲密场景状态。 */
function 尝试恢复待处理成人CG(): void {
  if (荣耀洞图.value || 当前房间.value === '医院') {
    清空CG信号交接(成人CG信号交接);
    return;
  }
  const 待处理 = 取出待处理CG信号(成人CG信号交接, Boolean(当前事件CG.value), getLastMessageId());
  if (待处理) 处理CG回合信号(待处理);
}

/** 回档/撤回把产生 CG 的楼层删掉后，画面不能继续停留在被抹去的成人场景上(2026-08-03 审计 M10)。
 * 正常回合的 CG 信号楼层 ≤ 末楼，此检查恒为无害幂等。 */
function 清理越界成人CG(): void {
  清理越界CG信号(成人CG信号交接, getLastMessageId());
  if (!最近CG信号 || 最近CG信号.楼层 <= getLastMessageId()) return;
  清空当前成人CG();
  最近CG信号 = null;
}

function 成人CG已加载(事件: Event): void {
  const 图片 = 事件.currentTarget as HTMLImageElement | null;
  const 事件id = 图片?.dataset.cgId;
  const 事件epoch = 图片?.dataset.cgEpoch;
  if (!当前成人CG显示槽位.value.some(槽 => 槽.项.id === 事件id && String(槽.epoch) === 事件epoch)) return;
  const 结果 = 完成CG槽位加载(当前成人CG槽位.value, 事件id, 事件epoch);
  if (!结果.已处理) return;
  当前成人CG槽位.value = 结果.槽位;
  const id = 事件id;
  if (id) 记录本局CG(id);
  if (!id || 已解锁CG.value.has(id)) return;
  const next = new Set(已解锁CG.value);
  next.add(id);
  已解锁CG.value = next;
  try {
    localStorage.setItem(CG解锁存储键, JSON.stringify([...next]));
  } catch (e) {
    console.warn('[人妻公寓] CG 已在本次页面解锁，但浏览器拒绝写入收藏存储:', e);
  }
}

function 成人CG加载失败(事件: Event): void {
  const 图片 = 事件.currentTarget as HTMLImageElement | null;
  const id = 图片?.dataset.cgId;
  const epoch = 图片?.dataset.cgEpoch;
  if (!id || !当前成人CG显示槽位.value.some(槽 => 槽.项.id === id && String(槽.epoch) === epoch)) return;
  成人CG本次失效.add(id);
  // 失败集合保证每张图只尝试一次；只补失败槽，另一张已显示的图不跳变。
  // 选择器返回不足两张时自动降级，候选池耗尽后无需固定次数上限。
  if (最近CG信号) 处理CG回合信号(最近CG信号, true, { id, epoch });
}

function 头像图(名: string): string {
  return `${素材基址}/头像/${名}.webp`;
}

/** 图挂了(断网/边缘缓存未热)回退首字圆徽 */
const 头像失效 = ref<Record<string, boolean>>({});

/** 商店道具图(rq0.12 生图入库;挂了回退首字) */
const 本地道具图: Partial<Record<string, string>> = {
  清醒咖啡: 清醒咖啡道具图,
  集中胶囊: 集中胶囊道具图,
  运动饮料: 运动饮料道具图,
  强效营养剂: 强效营养剂道具图,
  安全套: 安全套道具图,
  专注训练手册: 专注训练手册道具图,
  蛋白粉: 蛋白粉道具图,
  住户答谢会: 住户答谢会道具图,
};
function 道具图(id: string): string {
  return 衣柜商品修正图(id) || 本地道具图[id] || `${素材基址}/道具/${id}.webp`;
}

const 道具图失效 = ref<Record<string, boolean>>({});

// ── 立绘(她在这场戏里才入画,人走戏收;
//    2026-07-20 重排:桌面 1~6 人独立横槽;手机 1~3 人横槽、4 人 2×2、5~6 人 3×2,绝不互压) ──

const 立绘失效 = ref<Record<string, boolean>>({});

/** 每位角色同时拥有桌面槽和手机槽；CSS 根据画幅选用，槽位几何永不相交。 */
function 立绘槽(n: number, i: number): Record<string, string> {
  const 桌面宽 = 100 / n;
  const 桌面高 = [0, 98, 92, 84, 76, 70, 66][n] ?? 66;
  let 手机列数 = n;
  let 手机行数 = 1;
  let 手机列 = i;
  let 手机行 = 0;

  if (n === 4) {
    手机列数 = 2;
    手机行数 = 2;
    手机列 = i % 2;
    手机行 = Math.floor(i / 2);
  } else if (n >= 5) {
    手机列数 = 3;
    手机行数 = 2;
    手机行 = Math.floor(i / 3);
    // 五人时第二排居中，不让右下角留下突兀的空洞。
    手机列 = i % 3;
    if (n === 5 && 手机行 === 1) 手机列 += 0.5;
  }

  return {
    '--portrait-desktop-left': `${(i * 桌面宽).toFixed(3)}%`,
    '--portrait-desktop-center': `${((i + 0.5) * 桌面宽).toFixed(3)}%`,
    '--portrait-desktop-width': `${桌面宽.toFixed(3)}%`,
    '--portrait-desktop-height': `${桌面高}%`,
    '--portrait-mobile-left': `${((手机列 * 100) / 手机列数).toFixed(3)}%`,
    '--portrait-mobile-top': `${((手机行 * 100) / 手机行数).toFixed(3)}%`,
    '--portrait-mobile-width': `${(100 / 手机列数).toFixed(3)}%`,
    '--portrait-mobile-height': `${(100 / 手机行数).toFixed(3)}%`,
  };
}

const 立绘列表 = computed<立绘项[]>(() => {
  if (!当前房间.value) return [];
  // 产科使用待产／产后专属整幅画面；公共医院底图下不叠普通或孕态立绘。
  if (当前房间.value === '医院') return [];
  // 荣耀洞戏中:立绘槽由洞件接管(匿名性:常规妻立绘一律不入画)
  const 洞件 = 荣耀洞件.value;
  if (洞件 !== undefined) {
    return 洞件 && !立绘失效.value[洞件] ? [{ src: 洞件, style: 立绘槽(1, 0) }] : [];
  }
  const 静音演员 = 当前房间.value === '管理员室' && 静音会议正式中.value ? 静音会议演出妻.value : undefined;
  const 演出门牌 = [...(静音演员 ?? 可见门牌.value.filter(k => 妻现位(k) === 当前房间.value))];
  if (当前房间.value === '管理员室' && 双重继承母亲在管理员室(data.value) && !演出门牌.includes('302')) {
    演出门牌.push('302');
  }
  const 图 = 演出门牌
    .map(m => {
      // 按实际遮挡关系读主图，旧档的“最后选择内衣”缓存不能盖过外衣。
      const 妻名 = 户静态表[m].妻名;
      const 妻 = data.value.户[m]?.妻;
      const sku = 妻 ? 当前可见立绘SKU(妻) : '';
      return (
        角色立绘候选(
          妻名,
          sku,
          怀孕已公开(data.value, m),
          妻 ? { 妆容SKU: 妻._穿着SKU.妆容, 特殊: 妻.特殊 } : undefined,
        ).find(src => !立绘失效.value[src]) ?? ''
      );
    })
    .filter(src => !立绘失效.value[src])
    .slice(0, 6);
  const n = 图.length;
  return 图.map((src, i) => ({ src, style: 立绘槽(n, i) }));
});

const 第二机位REC = computed(() => 当前房间.value === '102' && 第二机位REC显示(data.value));
const 不再留门REC = computed(() => 当前房间.value === '202' && 不再留门真实录制已绑定(data.value));
const 第二机位现场锁提示 = computed(() => (当前房间.value === '102' ? 第二机位离场锁提示(data.value) : ''));
const 第二机位现场锁定 = computed(() => Boolean(第二机位现场锁提示.value));

function 背景图(房间id: string | null): string {
  const 本地背景: Partial<Record<string, string>> = {
    公寓外部: 公寓外部背景图,
    晨跑公园: 晨跑公园背景图,
    健身房: 健身房背景图,
  };
  if (房间id && 本地背景[房间id]) return 本地背景[房间id]!;
  if (房间id === '医院') return 生产图片('医院/医院_通用地点背景');
  if (房间id === '101') {
    const 借种文件 = 借种101持久背景文件(data.value);
    if (借种文件) return 借种结局图片(借种文件);
  }
  if (房间id === '301') {
    const 地址 = 安若妍换掉图片(安若妍换掉背景文件(data.value));
    if (地址) return 地址;
  }
  if (房间id && 门牌列表.includes(房间id as 门牌)) {
    const 文件 = 房间生产背景键(data.value, 房间id as 门牌);
    if (文件) return 生产图片(文件);
  }
  if (房间id === '101') {
    const 文件 = 家庭计划101背景文件(data.value);
    if (文件) return 家庭计划图片(文件);
  }
  // 201正式离婚背景高于分居背景、低于孕产/育儿；未配置真实素材基址时安全回退。
  if (房间id === '201') {
    const 离婚CG = 许曼君离婚结局背景CG(data.value, 房间id);
    if (离婚CG) {
      const 地址 = 许曼君离婚图片(离婚CG);
      if (地址) return 地址;
    }
  }
  // 201分居环境差分必须低于孕产／育儿背景；已有孩子时由轻量状态层表达分居，不能盖掉长期育儿后果。
  if (房间id === '201') {
    const 文件 = 许曼君分居房间背景文件(data.value, 房间id);
    const 地址 = 文件 ? 许曼君分居图片(文件) : '';
    if (地址) return 地址;
  }
  // 第二机位环境差分低于孕产、借种与家庭计划等更具体的家庭状态，避免资料柜母带覆盖医院／产后房间。
  if (房间id) {
    const 周设备 = 不再留门背景文件(data.value, 房间id);
    if (周设备 && 不再留门图片(周设备)) return 不再留门图片(周设备);
    const 第二机位文件 = 第二机位房间背景文件(data.value, 房间id);
    const 第二机位地址 = 第二机位文件 ? 第二机位图片(第二机位文件) : '';
    if (第二机位地址) return 第二机位地址;
  }
  // 302共居背景低于孕产、医院与具体特殊场景，只替换最终通用房间底图。
  if (房间id === '302') {
    const 共居图 = 共居302背景图(母亲共居背景状态(data.value, 房间id));
    if (共居图) return 共居图;
  }
  // 楼道没有专属图,借楼梯间的(同一栋楼的筒子间气质)
  return `${素材基址}/背景/${房间id && 房间色[房间id] ? 房间id : '楼梯间'}.webp`;
}

/** 头像文件名:妻/母亲用本名,丈夫们共用柯南式影子 */
const 夫名集 = new Set(
  Object.values(户静态表)
    .map(h => h.夫名)
    .filter(Boolean),
);

function 头像名(名: string): string {
  return 名 === '父亲' || 夫名集.has(名) ? '影子' : 名;
}

// ── 头像行(脚本每回合把焦点/在场落 chat 变量 _在场) ──

const 在场 = ref<{ 焦点: string[]; 在场: string[] }>({ 焦点: [], 在场: [] });

function 刷新在场() {
  const v = _.get(getVariables({ type: 'chat' }), '_在场') as { 焦点?: string[]; 在场?: string[] } | undefined;
  在场.value = { 焦点: v?.焦点 ?? [], 在场: v?.在场 ?? [] };
  刷粘滞();
}

const 头像列表 = computed(() =>
  可见门牌.value.map(m => {
    const 妻 = data.value.户[m]?.妻;
    const 冷落状态 = 妻 && 余波有冻结效力(m, 妻, data.value.系统._母亲入列, data.value) ? 妻._冷落余波.状态 : '无';
    const 怀孕公开 = 怀孕已公开(data.value, m);
    const 冷落说明 = 冷落状态 === '待诉苦' ? '冷落状态：等待回应' : 冷落状态 === '安抚中' ? '冷落状态：安抚中' : '';
    return {
      门牌: m,
      妻名: 户静态表[m].妻名,
      态: 静音会议正式中.value
        ? 是静音会议候选门牌(m) && 静音会议演出妻.value.includes(m)
          ? 静音会议场景.value.重点妻 === m || 静音会议场景.value.会后妻.includes(m)
            ? 'focus'
            : 'ambient'
          : 'away'
        : 在场.value.焦点.includes(m)
          ? 'focus'
          : 在场.value.在场.includes(m)
            ? 'ambient'
            : 'away',
      冷落态: 冷落状态 === '待诉苦' ? 'neglect-pending' : 冷落状态 === '安抚中' ? 'neglect-soothing' : '',
      怀孕态: 怀孕公开 ? 'pregnant' : '',
      冷落说明: [冷落说明, 怀孕公开 ? '已告知怀孕' : ''].filter(Boolean).join('；'),
    };
  }),
);

// ── 游戏内输入(固定0楼:行动发给脚本回合引擎,不碰酒馆输入框) ──

const 输入文本 = ref('');
const 发送中 = ref(false);
const 录像带V4活动 = computed(
  () => data.value.系统._特殊场景.id === '录像带V4' && data.value.系统._录像带V4.场景.状态 === '观看中',
);
const 场景剧情状态 = computed(() => (data.value?.系统 ? 读取场景剧情状态(data.value) : null));
const 自然识别中 = ref(false);
const 自然进度待识别 = computed(() => {
  const 记录 = data.value?.系统 ? 读取自然对话记录(data.value) : null;
  const ctx = 记录?.提交上下文;
  if (!ctx || 记录.技术状态 === '已识别' || ctx.时段 !== data.value.系统._绝对时段) return false;
  try { if (ctx.楼层 !== getLastMessageId()) return false; } catch { return false; }
  return 记录.请求.类别 === '冷落安抚';
});
async function 重新识别自然对话() {
  if (自然识别中.value || 发送中.value) return;
  自然识别中.value = true;
  try { await eventEmit('人妻公寓:重新识别已保存对话'); }
  finally { 自然识别中.value = false; }
}
/**
 * 业务已经在脚本候选中建立场景票、但 MVU 尚未完成持久写回的极短窗口。
 * 这层锁不充当第二份真值，只负责在持久活动票可见前阻止快速换房；写回成功后由活动票接管。
 */
const 场景剧情准备锁 = ref<{ 标题: string; 目标场景: string } | null>(null);
let 场景剧情准备事件序号 = 0;
const 场景剧情活动 = computed(() => 场景剧情状态.value?.活动 === true);
const 等待场景剧情状态 = computed(() => (场景剧情状态.value && !场景剧情状态.value.活动 ? 场景剧情状态.value : null));
const 场景剧情队首 = computed(() => 读取队首场景剧情(data.value.系统._待发送事件));
const 场景剧情是入住等待 = computed(() =>
  Boolean(等待场景剧情状态.value && 场景剧情队首.value && 是入住登场事件(场景剧情队首.value.内容)),
);
const 场景剧情旧档入住等待 = computed(() => Boolean(场景剧情是入住等待.value && 场景剧情队首.value?.目标场景 === null));
const 场景剧情旧档可认领 = computed(() =>
  Boolean(等待场景剧情状态.value && 场景剧情队首.value?.目标场景 === null && !场景剧情是入住等待.value),
);
const 当前场景剧情标识 = computed(() => 当前房间.value ?? 场景剧情楼道);
const 场景剧情目标 = computed(() => 场景剧情状态.value?.目标场景 ?? null);
const 场景剧情在目标地点 = computed(() => {
  const 目标 = 场景剧情目标.value;
  return 目标 !== null && 目标 === 当前场景剧情标识.value;
});
const 场景剧情等待当前处理 = computed(() => Boolean(等待场景剧情状态.value && 场景剧情在目标地点.value));
const 已选剧情瓷砖 = computed(() => data.value.系统._场景剧情事务.瓷砖选择);
const 剧情可选瓷砖 = computed(() => {
  const 票 = 场景剧情状态.value;
  if (!票) return [];
  const 全部 = 列出剧情行动瓷砖(data.value, 票.内容, 票.标题);
  return 已选剧情瓷砖.value ? 全部.filter(项 => 项.id === 已选剧情瓷砖.value) : 全部;
});
const 场景剧情连续锁场 = computed(() => Boolean(场景剧情等待当前处理.value && 等待场景剧情状态.value?.连续锁场));
const 场景剧情未知旧档等待 = computed(() =>
  Boolean(等待场景剧情状态.value?.目标场景 === null && !场景剧情是入住等待.value),
);
const 录像带前置场景 = computed(() =>
  data.value.系统._特殊场景.id === '录像带前置' ? data.value.系统._特殊场景.地点 : '',
);
const 录像带前置中 = computed(() => Boolean(录像带前置场景.value));
const 录像带前置场景名 = computed(() => 查房间(录像带前置场景.value)?.名称 ?? 录像带前置场景.value);
const 录像带前置标题 = computed(() => {
  const 门牌号 = data.value.系统._特殊场景.参与妻[0] as 门牌 | undefined;
  return 门牌号 && 户静态表[门牌号] ? `${户静态表[门牌号].妻名}的录像带前置` : '录像带前置剧情';
});
/**
 * 功能锁与移动锁分开：活动票在错误地点恢复时必须允许玩家打开地图并返回目标；
 * 活动票到场后硬锁移动；显式连续锁场的后续拍同样留在原地。普通尚未激活等待票
 * 只锁其他会改状态的入口，离开前明确确认，离开后仍固定在原目标等待，绝不能跟随玩家改演到新地点。
 */
const 普通场景剧情功能锁 = computed(
  () => Boolean(场景剧情准备锁.value) || 场景剧情活动.value || 场景剧情等待当前处理.value || 场景剧情未知旧档等待.value,
);
const 普通场景剧情移动锁 = computed(
  () => Boolean(场景剧情准备锁.value) || (场景剧情活动.value && 场景剧情在目标地点.value) || 场景剧情连续锁场.value,
);
/**
 * 录像带首送有自己的两拍状态机；母亲视频接通后则由微信取得唯一输入权，
 * 地图、普通操作与正文输入全部保持硬锁，收起小手机也不能解除。
 */
const 场景剧情锁定 = computed(
  () =>
    普通场景剧情功能锁.value ||
    录像带前置中.value ||
    录像带V4活动.value ||
    母亲视频终幕已接通.value ||
    双重继承最终收束锁.value,
);
const 场景剧情移动锁 = computed(
  () =>
    普通场景剧情移动锁.value ||
    录像带前置中.value ||
    录像带V4活动.value ||
    母亲视频终幕已接通.value ||
    双重继承最终收束锁.value,
);
// 商店、背包、档案与房内动作的脚本 listener 会同步把整表事务排入 MVU 队列，但脚本的
// 生成/准备事件要到后续任务拍才会把 发送中 点亮。此本地门覆盖两次 click 之间的缝隙。
const 界面事务提交中 = ref(false);
let 界面事务提交世代 = 0;
let 界面事务观察timer: ReturnType<typeof setInterval> | undefined;
const 场景操作锁 = computed(() => 发送中.value || 场景剧情锁定.value || 界面事务提交中.value);
const 不再留门控制提交中 = computed(() => 发送中.value || 界面事务提交中.value);

/** 仅当前《不再留门》前台票可解除自己的普通场景锁；其余忙态和专属硬锁继续关闭。 */
function 不再留门动作允许穿锁(动作: 不再留门动作ID): boolean {
  if (
    发送中.value ||
    界面事务提交中.value ||
    场景移动中 ||
    !普通场景剧情功能锁.value ||
    录像带前置中.value ||
    录像带V4活动.value ||
    母亲视频终幕已接通.value ||
    双重继承最终收束锁.value
  )
    return false;
  return 不再留门控制动作可穿过自身剧情锁(data.value, 动作, 当前房间.value ?? '');
}

const 最终收束操作可用 = computed(
  () =>
    双重继承最终收束锁.value &&
    当前房间.value === '302' &&
    !发送中.value &&
    !界面事务提交中.value &&
    !普通场景剧情功能锁.value &&
    !录像带前置中.value &&
    !母亲视频终幕已接通.value &&
    !场景移动中,
);

function 释放界面事务提交(世代 = 界面事务提交世代): void {
  if (世代 !== 界面事务提交世代) return;
  clearInterval(界面事务观察timer);
  界面事务观察timer = undefined;
  界面事务提交中.value = false;
}

function 观察界面事务收口(本次世代: number): void {
  const 检查 = () => {
    if (本次世代 !== 界面事务提交世代) return;
    // 生成开始后由 发送中 接管；无生成的即时业务则等同步入队的 MVU 事务真正归零。
    if (发送中.value || !MVU操作进行中()) 释放界面事务提交(本次世代);
  };
  检查();
  if (!界面事务提交中.value || 本次世代 !== 界面事务提交世代) return;
  clearInterval(界面事务观察timer);
  界面事务观察timer = setInterval(检查, 50);
}

/** 纯 UI 业务的唯一同步提交门：先占门，再把事件交给脚本同步入队。 */
function 提交界面事务(任务: () => void | Promise<void>, 允许场景剧情锁 = false): boolean {
  if (发送中.value || 界面事务提交中.value || (!允许场景剧情锁 && 场景剧情锁定.value) || 场景移动中) return false;
  if (MVU操作进行中()) {
    弹提示('另一项操作正在保存，请等它完成后再试。');
    return false;
  }
  const 本次世代 = ++界面事务提交世代;
  界面事务提交中.value = true;
  let 派发结果: void | Promise<void>;
  try {
    派发结果 = 任务();
  } catch (error) {
    释放界面事务提交(本次世代);
    throw error;
  }
  // eventEmit 返回 Promise，并保证所有 listener 收口后才完成。必须等派发 Promise 至少
  // 启动/完成一轮，再观察 MVU 队列；否则监听若在微任务中入队，这里会误见“队列为空”而提前解锁。
  void Promise.resolve(派发结果).then(
    () => 观察界面事务收口(本次世代),
    error => {
      释放界面事务提交(本次世代);
      console.error('[人妻公寓客户端] 界面业务事件派发失败:', error);
      弹提示(`操作没有提交：${error instanceof Error ? error.message : String(error)}`, 5200);
    },
  );
  return true;
}

const 录像带V4操作锁 = computed(() => 发送中.value || 界面事务提交中.value);
const {
  录像带V4监控就绪,
  录像带V4快照,
  录像带V4中,
  录像带V4图片地址,
  选择房间: 选择录像带V4房间,
  下一幕: 进入录像带V4下一幕,
  结束监控: 结束录像带V4监控,
  刷新录像带V4界面,
} = useVideoTapeV4({
  data,
  发送中: 录像带V4操作锁,
  请求操作: 载荷 => {
    void 提交界面事务(() => eventEmit('人妻公寓:录像带V4操作', 载荷), true);
  },
  请求完成: () => {
    void 提交界面事务(() => eventEmit('人妻公寓:完成录像带V4'), true);
  },
});

function 录像带V4图片加载失败(地址: string): void {
  if (地址) console.warn('[人妻公寓·录像带V4] 候选画面加载失败；仅关闭当前展示，硬状态不变:', 地址);
}

function 安全退出录像带V4(): void {
  if (录像带V4操作锁.value || !录像带V4中.value || 录像带V4快照.value.可完成) return;
  const 幕次 = 录像带V4快照.value.共享幕次;
  const 安全动作 =
    幕次 >= 4
      ? '系统会立即停止播放，让两名丈夫分别自行复锁，并由陪看人远距核验。'
      : '系统会在解锁前停止播放，两名丈夫保持锁定。';
  const 确认 = window.confirm(
    `${安全动作}\n\n本场不会结算，录像带会收回背包；下次点击“监控”将从第1幕重新开始。仍要安全退出吗？`,
  );
  if (!确认) return;
  void 提交界面事务(() => eventEmit('人妻公寓:安全中断录像带V4'), true);
}

const 场景剧情目标名 = computed(() => {
  const 目标 = 场景剧情目标.value;
  if (目标 === null) return '原触发场景';
  if (目标 === 场景剧情楼道) return '楼道';
  return 查房间(目标)?.名称 ?? 目标;
});
const 场景剧情锁定说明 = computed(() => {
  const 状态 = 场景剧情状态.value;
  if (!状态) return '';
  if (状态.活动) {
    return 场景剧情在目标地点.value
      ? `正在处理「${状态.标题}」。生成失败也会保留在这里，请重试本段剧情，完成前不要离开场景。`
      : `「${状态.标题}」必须回到${场景剧情目标名.value}继续；旧请求不会在其他地点改演。`;
  }
  if (状态.目标场景 === null) return `旧记录「${状态.标题}」没有可靠的原场景，系统不会擅自改演。`;
  if (场景剧情在目标地点.value && 剧情可选瓷砖.value.length) return '选择你在这一幕的行动。';
  if (场景剧情在目标地点.value)
    return `「${状态.标题}」已到触发地点，请单独完成这一段；离开只会让它留在原地，不会改演到别处。`;
  return `「${状态.标题}」正在等待${场景剧情目标名.value}；当前互动不会被它插入。`;
});

const 现场剧情瓷砖 = computed(() => {
  if (!data.value?.系统 || !当前房间.value || 场景剧情等待当前处理.value || (前台硬决策中.value && !静音会议待散会选择.value)) return [];
  if (录像带V4中.value || 母亲视频终幕已接通.value || 双重继承最终收束锁.value || (静音会议中.value && !可输入.value)) return [];
  return 列出现场剧情瓷砖(data.value, 当前房间.value).filter(项 => !项.安抚门牌 || (可输入.value && 妻在玩家身边(项.安抚门牌)));
});
function 点击现场剧情(项: (typeof 现场剧情瓷砖.value)[number]) {
  if (!当前房间.value || !现场剧情瓷砖.value.some(当前 => 当前.id === 项.id)) return;
  const 凭据 = { id: 项.id, 地点: 当前房间.value, 楼: getLastMessageId(), 时段: data.value.系统._绝对时段 };
  if (项.安抚门牌) void 提交房间行动(项.行动, 凭据);
  else 发出(项.行动, 凭据);
}

function 选择剧情行动(选择: string) {
  const 票 = 场景剧情状态.value;
  if (!票 || 发送中.value || !剧情可选瓷砖.value.some(项 => 项.id === 选择)) return;
  const 认领旧档 = 场景剧情旧档可认领.value;
  if (!场景剧情在目标地点.value && !认领旧档) return;
  if (认领旧档 && !window.confirm(`旧档没有记录原地点。要在${当前房间名.value || '楼道'}恢复这段剧情吗？`)) return;
  const 瓷砖 = { id: 票.id, 内容: 票.内容, 请求世代: 票.请求世代, 选择 };
  void 提交界面事务(() => eventEmit('人妻公寓:继续场景剧情', { 瓷砖, 认领旧档 }), true);
}

function 继续场景剧情() {
  if (发送中.value || !场景剧情状态.value || !场景剧情在目标地点.value) return;
  void 提交界面事务(() => eventEmit('人妻公寓:继续场景剧情'), true);
}

function 检查入住登场地点() {
  if (发送中.value || !场景剧情旧档入住等待.value) return;
  void 提交界面事务(() => eventEmit('人妻公寓:继续场景剧情', { 尝试入住: true }), true);
}

function 恢复旧场景剧情() {
  const 状态 = 场景剧情状态.value;
  if (发送中.value || !状态 || 状态.活动 || !场景剧情旧档可认领.value) return;
  const 确认 = window.confirm(
    `旧存档里的「${状态.标题}」没有保存原触发地点，系统不能安全猜测。是否由你确认把它绑定到当前地点“${当前房间名.value || '楼道'}”并在这里完成？`,
  );
  if (!确认) return;
  void 提交界面事务(() => eventEmit('人妻公寓:继续场景剧情', { 认领旧档: true }), true);
}

async function 返回场景剧情地点(): Promise<void> {
  if (发送中.value || !场景剧情活动.value) return;
  const 目标 = 场景剧情目标.value;
  if (目标 === null) {
    弹提示('这条旧剧情没有可靠的原场景记录，系统不会擅自换地点演出。', 5200);
    return;
  }
  if (目标 === 场景剧情楼道) {
    if (当前房间.value) await 离开房间();
    return;
  }
  if (当前房间.value !== 目标) await 进入(目标);
}
/** 场景剧情待重试时只保留专用开始/重试入口；其他状态入口由统一门控暂停。 */
type 变量重生成状态值 = '不可用' | '未配置' | '可用' | '进行中' | '已完成';
const 变量重生成状态 = ref<变量重生成状态值>('不可用');
watch(发送中, 正在生成 => {
  if (正在生成) 亲密抽屉展开.value = false;
});
watch(
  () => !发送中.value && 不再留门录制现场错误(data.value, 当前房间.value ?? ''),
  原因 => { if (原因) eventEmit('人妻公寓:检查场景剧情', 当前房间.value || '楼道'); },
);
const 由头写入中 = ref(false);
// ── 房内动作生成(App A6b:逻辑与破门局部状态迁入 composables/useRoomActions.ts) ──
// App 只注入运行态 refs 与业务事件回调;事件名与载荷保持原样,composable 不直连事件总线。
const { 房间动作, 当前房间动作, 普通房间动作, 确认已到达动作地点 } = useRoomActions({
  data,
  当前房间,
  时段,
  绝对时段,
  发送中: 场景操作锁,
  允许不再留门动作穿锁: 不再留门动作允许穿锁,
  最终收束操作可用,
  时间撤销可用,
  已破门进入,
  荣耀洞可用,
  房内有人在,
  妻现位,
  进入,
  同步场景自变量,
  弹提示,
  发起时间推进,
  发起时间撤销,
  启动阶段线路剧情,
  事件: {
    对饮: id => void 提交界面事务(() => eventEmit('人妻公寓:对饮', id)),
    丈夫礼物: ({ 门牌, 道具id }) => void 提交界面事务(() => eventEmit('人妻公寓:丈夫礼物', { 门牌, 道具id })),
    催租: ({ 门牌, 选择 }) => void 提交界面事务(() => eventEmit('人妻公寓:催租', { 门牌, 选择 })),
    空房偷窃: id => void 提交界面事务(() => eventEmit('人妻公寓:空房偷窃', id)),
    拆除借种摄像头: () => void 提交界面事务(() => eventEmit('人妻公寓:拆除借种摄像头')),
    启动借种: () => void 提交界面事务(() => eventEmit('人妻公寓:启动借种')),
    查看借种阳性结果: () => void 提交界面事务(() => eventEmit('人妻公寓:查看借种阳性结果')),
    拍摄借种三人合照: () => void 提交界面事务(() => eventEmit('人妻公寓:拍摄借种三人合照')),
    拍摄借种产后家庭合照: () => void 提交界面事务(() => eventEmit('人妻公寓:拍摄借种产后家庭合照')),
    停止借种: () => void 提交界面事务(() => eventEmit('人妻公寓:停止借种')),
    借种三人日常: () => void 提交界面事务(() => eventEmit('人妻公寓:借种三人日常')),
    借种朋友圈选择: 选择 => void 提交界面事务(() => eventEmit('人妻公寓:借种朋友圈选择', 选择)),
    打听: m => void 提交界面事务(() => eventEmit('人妻公寓:打听', m)),
    荣耀洞: () => void 提交界面事务(() => eventEmit('人妻公寓:荣耀洞')),
    捡金币: id => void 提交界面事务(() => eventEmit('人妻公寓:捡金币', id)),
    处理管理任务: ({ 任务id, 选项id, 地点 }) =>
      void 提交界面事务(() => eventEmit('人妻公寓:处理管理任务', { 任务id, 选项id, 地点 })),
    开启阶段性癖: m => void 提交界面事务(() => eventEmit('人妻公寓:开启阶段性癖', m)),
    家庭计划动作: (动作: 家庭计划地点动作ID) => void 提交界面事务(() => eventEmit('人妻公寓:家庭计划动作', 动作)),
    第二机位动作: 动作 => void 提交界面事务(() => eventEmit('人妻公寓:第二机位动作', 动作)),
    不再留门动作: 动作 => 请求不再留门动作(动作),
    安若妍不必停动作: 动作 => void 提交界面事务(() => eventEmit('人妻公寓:安若妍不必停动作', 动作)),
    安若妍换掉动作: 动作 => void 提交界面事务(() => eventEmit('人妻公寓:安若妍换掉动作', 动作)),
    安若妍结局后亲密: 选择 => void 提交界面事务(() => eventEmit('人妻公寓:安若妍结局后亲密', 选择)),
    录像带结局后亲密: (门牌号, 选择) => void 提交界面事务(() => eventEmit('人妻公寓:录像带结局后亲密', { 门牌: 门牌号, 选择 })),
    许曼君分居动作: 动作 => void 提交界面事务(() => eventEmit('人妻公寓:许曼君分居动作', 动作)),
    许曼君离婚动作: (动作: 许曼君离婚动作ID) =>
      void 提交界面事务(() => eventEmit('人妻公寓:许曼君离婚动作', 动作)),
    许曼君离婚后日常动作: (动作: 许曼君离婚后日常动作ID) =>
      void 提交界面事务(() => eventEmit('人妻公寓:许曼君离婚后日常动作', 动作)),
    回国动作: (动作: 回国地点动作ID) => void 提交界面事务(() => eventEmit('人妻公寓:回国动作', 动作)),
    双重继承动作: (动作: 双重继承动作ID) =>
      void 提交界面事务(
        () => eventEmit('人妻公寓:双重继承动作', 动作),
        动作 === '归位总钥匙' && 最终收束操作可用.value,
      ),
    母亲共居动作: (动作: 共居动作ID) =>
      void 提交界面事务(() => eventEmit('人妻公寓:302共居动作', 动作)),
    生产动作: (载荷: { 门牌: 门牌; 动作: 生产地点动作ID; 预期绝对时段: number }) =>
      void 提交界面事务(() => eventEmit('人妻公寓:生产动作', 载荷)),
  },
});
// 保留 App 对组合器完整返回契约的接线；当前模板只直接消费普通房间动作。
void 当前房间动作;
const 流式段 = ref<string[]>([]);
const 失败残稿段 = ref<string[]>([]);
let 流式预期正文标签: 外部正文标签 | null = null;
let 流式等待思维闭标签 = false;
// ── 特殊场景「录像带」交互(App A7a:状态机/5 秒与 10 连点/完整失败记账/补偿迁入 composables/useVideoTape.ts) ──
// App 只注入运行态 refs 与业务事件回调;事件名与载荷保持原样,composable 不直连事件总线。
const {
  录像带阶段,
  录像带中,
  录像带本地结果,
  录像带连点目标,
  录像带连点计数,
  录像带补偿可用,
  录像带交互幕,
  请求使用录像带,
  打开102录像,
  连续点击202录像,
  自动重连202,
  重置录像带界面,
} = useVideoTape({
  data,
  发送中,
  清空流式输出: () => {
    流式段.value = [];
  },
  请求使用: () => eventEmit('人妻公寓:使用录像带'),
  请求互动: 房间 => eventEmit('人妻公寓:录像带互动', 房间),
  保存失败交互: 新交互 => {
    data.value.系统._特殊场景.交互 = 新交互;
    (store as unknown as { flush?: () => void }).flush?.();
  },
});
const 录像带任一中 = computed(() => 录像带中.value || 录像带V4中.value);

function 使用录像带() {
  if (
    提交界面事务(() => {
      请求使用录像带();
    })
  ) {
    显示背包.value = false;
  }
}

function 请求不再留门动作(动作: 不再留门动作ID) {
  const 允许穿锁 = 不再留门动作允许穿锁(动作);
  if (提交界面事务(() => eventEmit('人妻公寓:不再留门动作', 动作), 允许穿锁)) 显示背包.value = false;
}

const 运行阶段 = ref('');
const 数据库运行文案 = computed(() => (运行阶段.value.startsWith('数据库') ? 运行阶段.value : ''));
const 生成等待秒 = ref(0);
const 待重试行动 = ref('');
const 失败行动 = ref('');
const 取消后自动重试 = ref(false);
const 可重掷 = ref(false);
const 隔离可重掷 = ref(false);
const 键盘打开 = ref(false);
function 查询行动资源门槛(文本: string) {
  const 系统 = data.value.系统;
  const 免资源 = Boolean(场景剧情活动.value || 场景剧情等待当前处理.value || 系统._特殊场景.id || 静音会议正式中.value);
  return 免资源 || !文本 ? { 可行动: true, 种类: '精力' as const, 提示: '' } : 行动资源门槛(data.value, 文本);
}
const 当前资源门槛 = computed(() => 查询行动资源门槛(输入文本.value.trim()));
function 允许提交行动(文本: string) {
  return !!文本 && 查询行动资源门槛(文本).可行动 && !场景剧情活动.value &&
    !场景剧情准备锁.value && !场景剧情未知旧档等待.value && !场景剧情等待当前处理.value &&
    (!静音会议待散会选择.value || 静音会议会后选择合法.value);
}
const 当前行动可提交 = computed(() => 允许提交行动(输入文本.value.trim()));
const 发送按钮文案 = computed(() =>
  场景剧情活动.value
    ? '使用重试按钮'
    : 场景剧情等待当前处理.value
      ? '选择剧情行动'
      : 场景剧情准备锁.value
        ? '正在准备剧情'
        : 静音会议待散会选择.value
          ? '宣布散会'
          : 性爱待失控收尾.value
            ? '演出收尾'
            : '行动',
);
/** 回合输入组件公开接口:App 不再持有 textarea DOM,聚焦经组件 defineExpose 转发 */
type 回合输入公开接口 = { 聚焦: () => void };
const 回合输入 = ref<回合输入公开接口 | null>(null);
const 键盘视口们: VisualViewport[] = [];
let 键盘定位timer: ReturnType<typeof setTimeout> | undefined;
let 生成等待timer: ReturnType<typeof setInterval> | undefined;

/**
 * 未完成行动只进入宿主 tab 的 sessionStorage，不写游戏变量：刷新 iframe 后仍可恢复，
 * 但不会参与回档、变量解析或跨会话长期保存。聊天、末楼和末楼签名必须同时匹配。
 */
function 取回合恢复存储(): 回合恢复存储 | null {
  try {
    return (window.parent ?? window).sessionStorage;
  } catch {
    try {
      return window.sessionStorage;
    } catch {
      return null;
    }
  }
}

function 当前回合恢复上下文(): 回合恢复上下文 | null {
  const 聊天ID = 当前聊天ID();
  if (!聊天ID) return null;
  let 锚楼: number;
  try {
    锚楼 = getLastMessageId();
  } catch {
    锚楼 = Math.max(0, (SillyTavern.chat?.length ?? 1) - 1);
  }
  return {
    聊天ID,
    锚楼,
    锚签名: 手机锚消息签名(SillyTavern.chat?.[锚楼]),
    时间线世代: 当前时间线切换世代(),
  };
}

function 保存待恢复行动(行动: string, 瓷砖?: 现场瓷砖凭据): void {
  const 存储 = 取回合恢复存储();
  const 上下文 = 当前回合恢复上下文();
  const 文本 = 行动.trim();
  if (!存储 || !上下文 || !文本) return;
  保存回合恢复记录(存储, { ...上下文, 行动: 文本, 瓷砖, 记录时间: Date.now() });
}

function 读取待恢复行动(): string {
  const 存储 = 取回合恢复存储();
  const 上下文 = 当前回合恢复上下文();
  if (!存储 || !上下文) return '';
  return 读取回合恢复记录(存储, 上下文)?.行动 ?? '';
}

function 恢复失败行动(): void {
  if (发送中.value || 失败行动.value) return;
  失败行动.value = 读取待恢复行动();
}

function 清除待恢复行动(): void {
  const 存储 = 取回合恢复存储();
  const 聊天ID = 当前聊天ID();
  if (存储 && 聊天ID) 清除回合恢复记录(存储, 聊天ID);
}

function 开始生成计时() {
  clearInterval(生成等待timer);
  生成等待秒.value = 0;
  const 起 = Date.now();
  生成等待timer = setInterval(() => {
    生成等待秒.value = Math.floor((Date.now() - 起) / 1000);
  }, 1000);
}

function 停止生成计时() {
  clearInterval(生成等待timer);
  生成等待timer = undefined;
  生成等待秒.value = 0;
}

function 让输入露出() {
  if (!键盘打开.value) return;
  // Android 酒馆全屏常用 overlay 键盘：键盘盖住 WebView，但 innerHeight、
  // visualViewport 和 iframe 高度全都不变。优先读取 VirtualKeyboard/视口实测值；
  // 宿主不报告时用手机键盘的保守占屏比兜底，直接把输入栏钉到键盘上沿。
  let 遮挡 = 0;
  const 虚拟键盘 = (
    navigator as Navigator & {
      virtualKeyboard?: { boundingRect?: { height: number } };
    }
  ).virtualKeyboard;
  遮挡 = Math.max(遮挡, Number(虚拟键盘?.boundingRect?.height ?? 0));
  // TauriTavern Android 主动消费 IME inset，不让 WebView/visualViewport 缩放，
  // 再把真实键盘高度写到宿主页 #sheld 的 --tt-ime-bottom。
  try {
    let 窗: Window = window;
    for (let i = 0; i < 8; i++) {
      const 壳 = 窗.document.getElementById('sheld');
      if (壳) {
        const 值 = Number.parseFloat(窗.getComputedStyle(壳).getPropertyValue('--tt-ime-bottom'));
        if (Number.isFinite(值)) 遮挡 = Math.max(遮挡, 值);
      }
      if (窗.parent === 窗) break;
      窗 = 窗.parent;
    }
  } catch {
    /* 跨域祖先不可读时继续使用 Web API 与占屏比兜底 */
  }
  for (const 窗 of [
    window,
    (() => {
      try {
        return window.parent;
      } catch {
        return null;
      }
    })(),
  ]) {
    if (!窗) continue;
    try {
      const 可视 = 窗.visualViewport;
      if (!可视) continue;
      遮挡 = Math.max(遮挡, 窗.innerHeight - 可视.height - 可视.offsetTop);
    } catch {
      /* 跨域父页不可读时只使用本页数据 */
    }
  }
  if (遮挡 < 80 && window.matchMedia('(max-width: 540px)').matches) {
    遮挡 = Math.round(window.innerHeight * 0.43);
  }
  document.documentElement.style.setProperty('--keyboard-inset', `${Math.max(0, Math.round(遮挡))}px`);
  try {
    const frame = window.frameElement as HTMLElement | null;
    frame?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  } catch {
    /* 真全屏或父页禁止滚动时，由固定输入栏兜底 */
  }
}

function 输入聚焦() {
  键盘打开.value = true;
  取消客户端延迟(键盘定位timer);
  // TT 的原生 WindowInsets 回调可能晚于 focus；分三拍读取，最后一拍会拿到
  // #sheld 上更新后的 --tt-ime-bottom。三拍都登记进 App 生命周期，卸载时不会迟到写 DOM。
  键盘定位timer = 安排客户端延迟(让输入露出, 180);
  安排客户端延迟(让输入露出, 480);
  安排客户端延迟(让输入露出, 820);
}

function 输入失焦() {
  取消客户端延迟(键盘定位timer);
  键盘定位timer = 安排客户端延迟(() => {
    键盘打开.value = false;
    document.documentElement.style.removeProperty('--keyboard-inset');
  }, 160);
}
/** 上次回合发生的房间(2026-07-20 玩家点单:人走出房间后撤回/重演一起藏,防跨场景回滚) */
const 回合房间 = ref<string | null>(null);

function 刷新可重掷() {
  const 变量 = getVariables({ type: 'chat' });
  const 记录 = _.get(变量, '_上次回合') as
    { chat快照?: { _场景?: { 房间id?: string } | null }; 可重掷?: boolean } | undefined;
  const 隔离记录 = _.get(变量, '_上次隔离回合') as { 房间?: string } | undefined;
  隔离可重掷.value = Boolean(隔离记录);
  可重掷.value = Boolean(隔离记录 || (记录 && 记录?.可重掷 !== false));
  // 回合开始前的 chat 快照才是“这轮发生在哪”的凭据。不能读当前 _场景：
  // 它既是对象而非房间名，又会在玩家走动后改变，曾导致对象与字符串永远不等、两钮全局消失。
  回合房间.value = 隔离记录?.房间 ?? 记录?.chat快照?._场景?.房间id ?? null;
  刷新工具由头();
}

/**
 * 点行动选项(2026-07-17 用户拍板:移动类选项从"拦"改"接住"——房间与角色名都是有限集,
 * 关键词解析即移动):选项带移动意图且指名地点/人名时,先把人挪过去再发。
 * 找人时用位置推算查她此刻真实在哪:在楼里就带过去;"外出"不是房间=不挪窝照常发,
 * 快照的"她不在场"纪律会让 AI 演一场扑空,真实不穿帮。
 */
// 紧邻匹配(2026-07-17 二版):移动动词后 ≤6 字内出现目标才算移动意图——
// "给101发消息找她确认"(找与101不相邻)不误触;"到"排除 想到/提到/说到 等表意搭配
const 移动动词组 = '去|前往|找|(?<![想提念说听猜料])到';

function 选项移动目标(文本: string): string | null {
  const 试 = (词: string) => new RegExp(`(?:${移动动词组})[^,。;!?、]{0,6}${_.escapeRegExp(词)}`).test(文本);
  const 房 = 房间表.find(r => 试(r.id) || 试(r.名称));
  if (房) return 房.id;
  const 牌 = 可见门牌.value.find(m => 试(户静态表[m].妻名));
  if (牌) {
    const 位 = 妻现位(牌);
    if (查房间(位)) return 位;
  }
  return null;
}

async function 点选项(文本: string) {
  const 本次选项世代 = 行动选项世代.value;
  if (!行动选项仍有效(文本, 本次选项世代)) return;
  if (发送中.value || 场景移动中) return;
  if (静音会议正式中.value) {
    发出(文本);
    return;
  }
  const 目标 = 选项移动目标(文本);
  if (目标 && 目标 !== 当前房间.value) {
    if (!(await 进入(目标))) return;
    // 移动期间可能发生切聊、swipe、回档或新回合；旧按钮即使仍在事件栈中也不得启动。
    if (!行动选项仍有效(文本, 本次选项世代)) return;
  }
  if (!行动选项仍有效(文本, 本次选项世代)) return;
  发出(文本);
}

function 选择亲密收尾(位置: string): void {
  if (发送中.value || !性爱进行中.value || 性爱待失控收尾.value) return;
  待确认收尾位置.value = 待确认收尾位置.value === 位置 ? '' : 位置;
}

function 切换亲密主焦点(门牌号: 门牌): void {
  if (发送中.value || 性爱待失控收尾.value || 性爱主焦点.value?.门牌 === 门牌号) return;
  eventEmit('人妻公寓:切换性爱主焦点', 门牌号);
}

function 确认亲密收尾(): void {
  const 位置 = 待确认收尾位置.value;
  if (!位置 || 发送中.value || !性爱进行中.value || 性爱待失控收尾.value) return;
  if (!收尾选项.value.includes(位置)) {
    待确认收尾位置.value = '';
    return;
  }
  发出(`【亲密收尾:${位置}】主动选择在${位置}收束本场亲密互动。`);
}

function 确认失控收尾(): void {
  if (发送中.value || !性爱待失控收尾.value) return;
  const 位置 = 失控收尾位置(data.value);
  发出(`【失控收尾】体力耗尽，按当前行为在${位置}失控结束。`);
}

/** 发出一条行动(输入框与行动选项按钮共用) */
function 发出(文本: string, 瓷砖?: 现场瓷砖凭据) {
  文本 = 文本.trim();
  if (!文本 || 发送中.value || 场景移动中) return;
  if (偷窥决策中.value) {
    弹提示('请先判断刚才监控画面里的关键细节。');
    return;
  }
  if (场景剧情准备锁.value || 场景剧情活动.value) {
    弹提示('当前场景剧情已经开始，请使用“重试本段剧情”继续，不要用新行动改写它。');
    return;
  }
  if (场景剧情等待当前处理.value) {
    弹提示('请在剧情卡上选择行动。');
    return;
  }
  const 系统 = data.value.系统;
  if (!系统._待发送事件 && !系统._特殊场景.id && !静音会议正式中.value) {
    const 门槛 = 行动资源门槛(data.value, 文本);
    if (!门槛.可行动) {
      弹提示(门槛.提示);
      return;
    }
  }
  if (静音会议正式中.value) {
    if (静音会议交互幕.value || 静音会议场景.value.交互.状态 === '等待AI') return;
    if (静音会议自由待选择.value) return;
    if (静音会议待散会选择.value && !静音会议会后选择合法.value) {
      弹提示('宣布散会前，请选择至少一名留下的妻子。');
      return;
    }
    标记静音会议自由行动开始();
  }
  发送中.value = true;
  待重试行动.value = 文本;
  失败行动.value = '';
  保存待恢复行动(文本, 瓷砖);
  流式段.value = [];
  // 乐观渲染:玩家行动先上卷轴,回合完成后由楼层数据重建
  卷轴.value.push({ 谁: '玩家', 文本: [文本.replace(/\n+/g, ' ')] });
  void 滚到底();
  if (静音会议待散会选择.value) {
    eventEmit('人妻公寓:静音会议散会', {
      行动: 文本,
      会后妻: [...静音会议会后选择.value],
    });
  } else {
    eventEmit('人妻公寓:玩家行动', 文本, 瓷砖);
  }
}

async function 发送() {
  await 提交房间行动(输入文本.value.trim());
}

async function 提交房间行动(文本: string, 瓷砖?: 现场瓷砖凭据) {
  if (!文本 || 发送中.value || 由头写入中.value || 场景移动中 || !允许提交行动(文本)) return;
  const 提交时间线身份 = 当前行动选项时间线身份();
  const 提交房间 = 当前房间.value;
  if (!瓷砖) 输入文本.value = '';
  if (场景剧情等待当前处理.value) {
    发出(文本, 瓷砖);
    return;
  }
  // 静默由头(2026-08-04 用户拍板):进未攻破户不再显示、不再表演修理借口——修理叙事
  // 已由楼务系统承担,借口戏只会让玩家整天都在修水管。次数照旧在后台限制(工具箱在包
  // +每户每天3次),记录沿用 _工具由头 的 {日,已用[]} 形状:工具名退化为内部计数令牌,
  // 回档按日期作废的语义不变。仍先确保记录落库再生成。
  if (需要由头.value && 可用由头.value.length) {
    const 用 = 可用由头.value[0];
    const 门牌号 = 当前房间.value!;
    const 今日 = 天数.value - 1;
    const 旧 = 工具由头记录.value[门牌号];
    const 已用 = 旧?.日 === 今日 && Array.isArray(旧.已用) ? [...旧.已用] : [];
    const 新记录 = { 日: 今日, 已用: [...new Set([...已用, 用])] };
    // 异步预写前先把原行动存进按聊天/锚楼/消息签名隔离的恢复缓存；切聊后只允许旧聊天恢复。
    保存待恢复行动(文本, 瓷砖);
    由头写入中.value = true;
    try {
      const 更新 = _.set({}, `_工具由头.${门牌号}`, 新记录);
      _.set(更新, '_场景', {
        房间id: 门牌号,
        破门: false,
        非法进入: 已破门进入.value,
        进房末楼: 进房末楼.value,
        由头已用: true,
      });
      await insertOrAssignVariables(更新, { type: 'chat' });
      if (提交时间线身份 !== 当前行动选项时间线身份() || 当前房间.value !== 提交房间) {
        // 旧请求只允许留在原聊天恢复缓存；不得把旧输入或旧成功态写进新聊天界面。
        return;
      }
      工具由头记录.value = { ...工具由头记录.value, [门牌号]: 新记录 };
      本次入房由头已用.value = true;
    } catch (e) {
      if (提交时间线身份 === 当前行动选项时间线身份() && 当前房间.value === 提交房间) {
        if (!瓷砖) 输入文本.value = 文本;
        弹提示(`工具箱使用记录没有保存：${e instanceof Error ? e.message : String(e)}`);
      } else {
        console.warn('[人妻公寓客户端] 工具由头写入返回时聊天或场景已变化，旧输入只保留在原聊天恢复缓存:', e);
      }
      return;
    } finally {
      由头写入中.value = false;
    }
    // 不再点名工具、不再框定"检修":只告诉AI这是管理员的一次正当登门,剧情由玩家输入自己带。
    文本 = `(你以公寓管理员的身份敲开了这户的门)${文本}`;
  }
  发出(文本, 瓷砖);
}

function 重掷() {
  if (发送中.value) return;
  发送中.value = true;
  流式段.value = [];
  if (卷轴.value.at(-1)?.谁 === '叙事') 卷轴.value.pop();
  void 滚到底();
  eventEmit(隔离可重掷.value ? '人妻公寓:隔离事件重掷' : '人妻公寓:重掷');
}

/** 只重算最近一回合的变量；脚本收到事件后还会按消息令牌和时间线做第二道校验。 */
function 发起变量重生成() {
  if (发送中.value || 变量重生成状态.value !== '可用') return;
  发送中.value = true;
  变量重生成状态.value = '进行中';
  运行阶段.value = '正在重新生成变量';
  流式段.value = [];
  开始生成计时();
  eventEmit('人妻公寓:重新生成变量');
}

/** 撤回本回合:删掉你的行动与 AI 回应,回到落笔之前 */
function 撤回() {
  if (发送中.value) return;
  if (隔离可重掷.value) {
    发送中.value = true;
    流式段.value = [];
    eventEmit('人妻公寓:隔离事件撤回');
    return;
  }
  const 记录 = _.get(getVariables({ type: 'chat' }), '_上次回合') as { 回合前末楼?: number } | undefined;
  if (!记录 || typeof 记录.回合前末楼 !== 'number') return;
  发送中.value = true;
  流式段.value = [];
  eventEmit('人妻公寓:回档', 记录.回合前末楼);
}

function 取消回合() {
  if (!发送中.value) return;
  eventEmit('人妻公寓:取消生成');
}

function 放弃并重试() {
  if (!发送中.value || !待重试行动.value) return;
  取消后自动重试.value = true;
  取消回合();
}

function 重试失败行动() {
  const 文本 = 失败行动.value.trim();
  if (!文本 || 发送中.value) return;
  失败行动.value = '';
  重发已选行动(文本);
}

function 重发已选行动(文本: string) {
  const 存储 = 取回合恢复存储();
  const 上下文 = 当前回合恢复上下文();
  const 记录 = 存储 && 上下文 ? 读取回合恢复记录(存储, 上下文) : null;
  const 瓷砖 = 记录?.行动 === 文本 ? 记录.瓷砖 : undefined;
  if (瓷砖 && (!现场剧情瓷砖.value.some(项 => 项.id === 瓷砖.id) || 瓷砖.地点 !== 当前房间.value ||
    瓷砖.时段 !== data.value.系统._绝对时段)) {
    弹提示('场景已经变化，请重新点选当前剧情。');
    return;
  }
  发出(文本, 瓷砖);
}

// ── 行动选项(脚本每回合从 <options> 块提取,存 chat 变量) ──

const 行动选项 = ref<string[]>([]);
const 行动选项世代 = ref(0);
let 行动选项时间线身份 = '';
let 行动选项内容签名 = '';

function 当前行动选项时间线身份(): string {
  const 上下文 = 当前回合恢复上下文();
  return 上下文 ? `${上下文.时间线世代}\u0000${上下文.聊天ID}\u0000${上下文.锚楼}\u0000${上下文.锚签名}` : '';
}

function 行动选项仍有效(文本: string, 世代: number): boolean {
  return (
    世代 === 行动选项世代.value && 行动选项时间线身份 === 当前行动选项时间线身份() && 行动选项.value.includes(文本)
  );
}

function 刷新行动选项() {
  const v = _.get(getVariables({ type: 'chat' }), '_行动选项');
  const 新选项 = Array.isArray(v) ? (v as string[]).filter(x => typeof x === 'string' && x.trim()) : [];
  const 新时间线身份 = 当前行动选项时间线身份();
  const 新内容签名 = JSON.stringify(新选项);
  if (新时间线身份 !== 行动选项时间线身份 || 新内容签名 !== 行动选项内容签名) {
    行动选项世代.value += 1;
    行动选项时间线身份 = 新时间线身份;
    行动选项内容签名 = 新内容签名;
  }
  行动选项.value = 新选项;
}

// ── 序章:开始新游戏(A4 难度三档局部状态已移入 序章标题屏.vue,App 只留业务接线) ──

function 开始考验(难度: string) {
  if (!难度 || 发送中.value || !脚本存活.value) return;
  发送中.value = true;
  eventEmit('人妻公寓:开始新游戏', 难度);
}

// ── 待办软引导(开局流程③:拿钥匙看信箱→101报修→102认门→回管理员室;不硬锁) ──

const 待办定义 = [
  { 键: '信箱区', 文字: '去信箱看看租约单子' },
  // 到场即打勾的软引导,文字不能许诺"修好"(2026-08-03 玩家实测:写"修水管"会误以为到场就算修过;
  // 真正动工要在房内点楼务瓷砖,由脚本结算)。
  { 键: '101', 文字: '去 101 看看水管报修' },
  { 键: '102', 文字: '去 102 登门认识住户' },
  { 键: '管理员室', 文字: '回管理员室' },
] as const;

const 待办勾 = ref<Record<string, boolean>>({});
const 待办已划掉 = ref(false);

function 刷新待办() {
  const v = _.get(getVariables({ type: 'chat' }), '_待办') as Record<string, boolean> | undefined;
  待办勾.value = v ?? {};
  待办已划掉.value = Boolean(待办勾.value._划掉);
}

function 记待办(房间id: string) {
  if (待办已划掉.value || !待办定义.some(t => t.键 === 房间id) || 待办勾.value[房间id]) return;
  待办勾.value = { ...待办勾.value, [房间id]: true };
  insertOrAssignVariables({ _待办: 待办勾.value }, { type: 'chat' });
}

function 划掉待办() {
  待办已划掉.value = true;
  insertOrAssignVariables({ _待办: { ...待办勾.value, _划掉: true } }, { type: 'chat' });
}

const 待办列表 = computed(() => 待办定义.map(t => ({ ...t, 完成: Boolean(待办勾.value[t.键]) })));
const 显示待办 = computed(() => !待办已划掉.value && 末楼号.value < 24 && 待办列表.value.some(t => !t.完成));

// ── 档案卡 ──

const 选中门牌 = ref<门牌 | null>(null);
const CG图库门牌 = ref<门牌 | null>(null);

function 打开CG图库(门牌号: 门牌): void {
  CG图库门牌.value = 门牌号;
}

function 关闭CG图库(): void {
  CG图库门牌.value = null;
}

function 开口要钱(门牌号: 门牌) {
  提交界面事务(() => eventEmit('人妻公寓:要钱', 门牌号));
}

function 晋阶(门牌号: 门牌) {
  if (提交界面事务(() => eventEmit('人妻公寓:请求晋阶', 门牌号))) 选中门牌.value = null;
}

// ── 背包(道具可用:布设/送礼/读信) ──

const 显示背包 = ref(false);

/** 信物品名 → 门牌(五渠道揭晓实物:拼合的信/观察笔记/考古辑录/街坊札记/酒后真言) */
function 信物门牌(名: string): 门牌 | null {
  const m = 名.match(/^(?:拼合的信|观察笔记|考古辑录|街坊札记|酒后真言)·(.+)$/);
  if (!m) return null;
  return (门牌列表.find(k => 户静态表[k].妻名 === m[1]) ?? null) as 门牌 | null;
}

function 许曼君离婚封存盒使用原因(): string {
  const 地点 = 当前房间.value ?? '';
  if (许曼君离婚地点动作(data.value, 地点).some(动作 => 动作.id === '使用红色封存盒')) return '';
  if (data.value.系统._许曼君离婚.阶段 !== '已购买') return '这只红色封存盒已经使用、已经进入后续流程，或当前存档状态已经变化。';
  if (地点 !== '201') return '请先亲自到201，再从背包使用红色封存盒。';
  if (!['傍晚', '晚上'].includes(时段.value)) return '只能在201的傍晚或晚上使用。';
  return '许曼君不在201，或当前亲密、医院、电话、特殊场景／强剧情尚未结束。';
}

/** 134张道具不再都伪装成同一种商品缩略图：按真实用途进入四套卡片语法。 */
function 道具视觉信息(配?: 道具配置, 可读信 = false): { 类: 道具视觉类型; 标: string; 图: string } {
  if (可读信) return { 类: 'evidence', 标: '证物', 图: 'letter' };
  if (配?.剧情占位) return { 类: 'scene', 标: '路线占位', 图: 'scene' };
  if (配?.特殊剧情占位) return { 类: 'scene', 标: '场景占位', 图: 'scene' };
  if (配?.类别 === '特殊场景') return { 类: 'scene', 标: '场景票', 图: 'scene' };
  if (配 && ['工具', '补给', '运作', '药物', '性癖'].includes(配.类别)) return { 类: 'action', 标: '操作', 图: 'tool' };
  return { 类: 'product', 标: '物品', 图: 配?.类别 === '服饰' ? 'dress' : 'gift' };
}

const 背包列表 = computed(() =>
  (data.value?.背包 ?? []).map(id => {
    const 配 = 查道具(id);
    const 剧情线路 = 剧情道具线路(id);
    const 线路使用原因 = 剧情线路 ? 剧情线使用阻断(data.value, 剧情线路) : '';
    const 信门牌 = 信物门牌(id);
    const 房 = 当前房间.value ? 查房间(当前房间.value) : undefined;
    const 在户内 = !!房 && 房.类型 === '户' && 房.id !== '302' && Boolean(data.value.户[房.id]);
    const 是户向运作 = 配?.类别 === '运作' && ['钓鱼团购券', '夜班内推', '外地项目介绍', '代订惊喜'].includes(id);
    const 全局运作候选 =
      配?.类别 === '运作' && !是户向运作
        ? 列出阶段线路候选详情(data.value, { 类型: '运作', 标识: id, 楼层: 绝对时段.value })
        : [];
    const 全局线路候选 = 全局运作候选.length === 1 ? 全局运作候选[0] : undefined;
    const 母亲 = data.value.户['302']?.妻;
    const 安眠药圆场对象 =
      id === '安眠药'
        ? 可见门牌.value
            .filter(m => 妻在玩家身边(m) && 安眠药可圆场(data.value, m))
            .map(m => ({ 门牌: m, 妻名: 户静态表[m].妻名, 提示: '交给她处理即将到来的丈夫登门' }))
        : [];
    const 母亲赠送项 = 母亲
      ? {
          门牌: '302' as 门牌,
          妻名: '妈',
          可送: !配?.服饰 || 母亲.当前阶段 !== 0 || (母亲.裂缝.已确认 && 是母亲破墙服饰(id)),
          提示:
            配?.服饰 && 母亲.当前阶段 === 0
              ? !母亲.裂缝.已确认
                ? '先从裂缝线索看懂她'
                : 是母亲破墙服饰(id)
                  ? '这件也许真是为她本人挑的'
                  : '她不会把这件当成自己的'
              : '',
        }
      : null;
    return {
      id,
      名称: 配?.名称 ?? id,
      描述: 配?.描述 ?? (信门牌 ? '四条线索拼在一起的东西。读它=看清她的裂缝' : ''),
      视觉: 道具视觉信息(配, !!信门牌),
      // 读信:碎片集齐后的揭晓时刻
      可读信: !!信门牌 && !data.value.户[信门牌]?.妻.裂缝.已确认,
      信门牌,
      // 摄像头:须在已入住户的房内且屋里没人
      可使用承接票: !!承接票线路(id) && (id !== '家庭计划套件' || data.value.系统._家庭计划.阶段 === '未开始'),
      线路使用原因,
      可布设: id === '针孔摄像头' && 在户内 && !房内有人在(当前房间.value!),
      可使用录像带:
        id === '录像带' &&
        (旧录像带遗留商品可见() ? 当前房间.value === '管理员室' : !录像带V4已经使用(data.value)),
      录像带使用文案: 旧录像带遗留商品可见() ? '在管理员室播放' : '使用并开始筹备',
      录像带使用原因: id === '录像带' && !旧录像带遗留商品可见() ? 录像带V4使用阻断(data.value) : '',
      可使用不再留门: id === '不再留门' && !data.value.系统._不再留门.道具已使用,
      不再留门使用原因: id === '不再留门' ? 不再留门动作阻断(data.value, '使用道具', 当前房间.value ?? '') : '',
      路线说明: id === '不再留门' ? 读取不再留门档案提示(data.value)?.下一步 : '',
      证据图: id === '何俊生的街外照片' && 不再留门CG允许(data.value, 'ZXM-NMD-02') ? 不再留门图片('ZXM-NMD-02') : '',
      证据说明: id === '何俊生的街外照片' ? 读取不再留门档案提示(data.value)?.补充 : '',
      可筹备静音会议:
        id === '静音会议' &&
        当前房间.value === '管理员室' &&
        !data.value.系统._特殊场景.id &&
        !data.value.系统._已完成特殊场景.includes('静音会议'),
      可使用回国归档册:
        id === 回国经营归档册ID &&
        当前房间.value === '管理员室' &&
        data.value.系统._回国.阶段 === '待使用经营归档册' &&
        !data.value.系统._特殊场景.id,
      可使用双重继承:
        id === 双重继承场景票ID &&
        当前房间.value === '管理员室' &&
        data.value.系统._双重继承.阶段 === '待使用双重继承' &&
        !data.value.系统._特殊场景.id,
      可使用许曼君离婚: id === 许曼君离婚商品ID,
      许曼君离婚使用原因: id === 许曼君离婚商品ID ? 许曼君离婚封存盒使用原因() : '',
      // 安全套只允许在空闲时为下一场准备；进行中不展示一个注定会被后端拒绝的按钮。
      可用资源: !!配?.资源效果 && !(id === '安全套' && 性爱进行中.value),
      // 礼物等可送出:须与她同处一室；普通药物不走“送”，安眠药只在丈夫登门圆场窗口例外。
      // 阶段性癖不会进入背包；302特例仍允许回家时给妈送破墙服饰。
      可送对象:
        id === '安眠药'
          ? 安眠药圆场对象
          : !配?.常驻 &&
              !承接票线路(id) &&
              id !== '录像带' &&
              id !== '静音会议' &&
              id !== 第二机位套件ID &&
              id !== 沈静仪母带ID &&
              id !== 回国经营归档册ID &&
              id !== 回国私人物件箱ID &&
              id !== 回国已上锁箱ID &&
              id !== 双重继承场景票ID &&
              !信门牌 &&
              id !== '针孔摄像头' &&
              (配?.类别 !== '特殊场景' || id === '男用贞操带') &&
              !['补给', '运作', '工具', '药物', '性癖'].includes(配?.类别 ?? '')
            ? [
                ...可见门牌.value
                  .filter(m => 妻在玩家身边(m) && (id !== '男用贞操带' || 录像带贞操锁可送门牌(m)))
                  .map(m => (m === '302' && 母亲赠送项 ? 母亲赠送项 : { 门牌: m, 妻名: 户静态表[m].妻名 })),
                ...(当前房间.value === '302' && 母亲赠送项 ? [母亲赠送项] : []),
              ].filter((v, i, a) => a.findIndex(x => x.门牌 === v.门牌) === i)
            : [],
      // 运作道具(P3):全局运作直接“使用”；户向四件按丈夫点名（须该户已入住且有夫）。
      可用运作: 配?.类别 === '运作' && !是户向运作 && 全局运作候选.length <= 1,
      全局线路候选,
      全局运作对象: 全局运作候选.length > 1 ? 全局运作候选 : [],
      运作对象: 是户向运作
        ? 可见门牌.value
            .filter(m => 户静态表[m].夫名)
            .map(m => ({ 门牌: m, 夫名: 户静态表[m].夫名, 时段可用: id !== '夜班内推' || 时段.value === '晚上' }))
        : [],
    };
  }),
);

function 用运作(道具id: string, 门牌号?: 门牌, 候选?: 阶段线路候选) {
  if (
    提交界面事务(() =>
      eventEmit('人妻公寓:使用运作', {
        道具id,
        门牌: 门牌号,
        预期目标阶段: 候选?.目标阶段,
        预期节点: 候选?.节点,
      }),
    )
  ) {
    显示背包.value = false;
  }
}

function 用资源道具(道具id: string) {
  if (提交界面事务(() => eventEmit('人妻公寓:使用资源道具', 道具id))) 显示背包.value = false;
}

function 使用承接剧情票(id: string) {
  if (提交界面事务(() => eventEmit('人妻公寓:使用承接剧情票', id))) 显示背包.value = false;
}

function 使用回国经营归档册() {
  if (提交界面事务(() => eventEmit('人妻公寓:使用回国经营归档册'))) 显示背包.value = false;
}

function 使用双重继承场景票() {
  if (提交界面事务(() => eventEmit('人妻公寓:使用双重继承场景票'))) 显示背包.value = false;
}

function 使用许曼君离婚封存盒() {
  if (提交界面事务(() => eventEmit('人妻公寓:许曼君离婚动作', '使用红色封存盒' satisfies 许曼君离婚动作ID))) {
    显示背包.value = false;
  }
}

// ── 商店(P3 八页签框架:工具/人情/运作常驻,余者随进度亮起——商店自己就是进度条) ──

const 显示商店 = ref(false);

function 旧录像带遗留商品可见(): boolean {
  return 录像带沿用旧流程(data.value);
}

function 录像带剧情商品可见(道具id: '录像带' | '男用贞操带'): boolean {
  if (旧录像带遗留商品可见()) return true;
  return 道具id === '录像带'
    ? 录像带V4录像带可购买(data.value)
    : 录像带V4贞操锁可购买数量(data.value) > 0;
}

function 录像带贞操锁可送门牌(门牌号: 门牌): boolean {
  if (门牌号 !== '102' && 门牌号 !== '202') return false;
  const V4 = data.value.系统._录像带V4;
  if (V4.录像带已购买 || V4.阶段 !== '未开始') {
    return 录像带V4已经使用(data.value) && V4.阶段 === '待购赠锁' && !V4.赠锁[门牌号].已接收;
  }
  return !data.value.系统._特殊场景前置.includes(`录像带:${门牌号}`);
}

const 货架 = computed(() => {
  const 全部 = Object.values(道具表).filter(d => {
    const 剧情可见 = 剧情商品货架可见(data.value, d);
    if (剧情可见 !== null) return 剧情可见;
    const 基础可见 = (d.价格 ?? 0) > 0 || d.特殊剧情占位 || (!!d.剧情占位 && 角色剧情占位已上架(data.value, d.id));
    if (!基础可见) return false;
    if (d.id === 第二机位任务ID) return 第二机位任务已上架(data.value);
    if (d.id === 第二机位套件ID) return 第二机位套件已上架(data.value);
    if (d.id === '不再留门') return true;
    if (d.id === '便携录制套件') return 不再留门套件可购买(data.value);
    if (d.id === 回国经营归档册ID) return 回国经营归档册已上架(data.value);
    if (d.id === 回国私人物件箱ID) return 回国私人物件箱已上架(data.value);
    if (d.id === 双重继承场景票ID) return 双重继承商店已上架(data.value);
    if (d.id === '录像带' || d.id === '男用贞操带') return 录像带剧情商品可见(d.id);
    return true;
  });
  const 按类 = (类: 道具配置['类别']) => 全部.filter(d => d.类别 === 类);
  const 户们 = Object.values(data.value?.户 ?? {});
  const 最高阶段 = 户们.reduce((高, 节点) => Math.max(高, 节点.妻.当前阶段), 0);
  const 架: { 页签: string; 商品: 道具配置[]; 空文案?: string }[] = [
    { 页签: '工具', 商品: 按类('工具') },
    { 页签: '补给', 商品: 按类('补给') },
    { 页签: '人情', 商品: 按类('人情') },
    { 页签: '运作', 商品: 按类('运作') },
  ];
  if (户们.some(节点 => 节点.妻.裂缝.已确认)) 架.push({ 页签: '礼物', 商品: 按类('礼物') });
  // 进度页签:亮起即奖励
  // 服饰(P5 已上架):只上"≤全楼最高阶段+1"档的货——买得到的永远比走到的多一档(进度奖励)
  if (最高阶段 >= 2)
    架.push({
      页签: '服饰',
      商品: 按类('服饰').filter(d => (d.服饰?.档 ?? 9) <= Math.min(5, 最高阶段 + 1)),
      空文案: '新一季衣装正在打包发货——很快上架。',
    });
  // 特殊场景：三个现有场景与六个待设计占位始终可见；男用贞操带等无场景配置商品常驻。
  if (最高阶段 >= 3)
    架.push({
      页签: '特殊场景',
      商品: 按类('特殊场景').filter(d => d.id !== 家庭计划套件ID || 家庭计划已上架(data.value)),
      空文案: '有些节目要等合适的人到齐才开演。',
    });
  if (最高阶段 >= 4 && !全部阶段性癖已完成(data.value)) {
    架.push({
      页签: '性癖',
      商品: Object.values(道具表).filter(d => d.类别 === '性癖'),
      空文案: '六段关系主题会随各自的 L4→L5 线路开放。',
    });
  }
  // 药物页签不常驻(P5):母亲首夜线路或丈夫登门圆场窗口开启时才展示。
  if (母亲药物窗口已开启(data.value) || 丈夫登门药物窗口已开启(data.value)) {
    架.push({ 页签: '药物', 商品: 按类('药物'), 空文案: '柜台下面的东西,问了才有。' });
  }
  return 架;
});

function 商品锁定原因(商品: 道具配置): string[] {
  if (剧情商品货架可见(data.value, 商品) === false) return ['当前线路尚未开放，或这件物品已经领取、购买或完成'];
  if (商品.id === '不再留门') return [不再留门购买阻断(data.value)].filter(Boolean);
  if (商品.剧情占位) return 角色剧情占位锁定原因(商品.id);
  if (商品.特殊剧情占位) return [];
  if (商品.id === '男用贞操带') return [];
  if (商品.id === '录像带' && !旧录像带遗留商品可见()) {
    return 录像带V4录像带可购买(data.value) ? [] : ['须先完成两条承接，并将两份真实母带归档到302'];
  }
  const 性癖门牌 = 阶段性癖门牌(商品.id);
  if (性癖门牌) {
    const 状态 = 读取阶段性癖状态(data.value, 性癖门牌);
    return 状态.状态 === '未解锁' ? [`${户静态表[性癖门牌].妻名}的 L4→L5 阶段入口尚未开放`] : [];
  }
  const 场景 = 查特殊场景(商品.id);
  if (!场景) return [];
  const 前置 = 特殊场景锁定状态(data.value as never, 商品.id);
  const 缺少 = [...前置.缺少];
  if (场景.允许时段 && !场景.允许时段.includes(时段.value)) 缺少.push(`须在${场景.允许时段.join('或')}开演`);
  return 缺少;
}

function 商品购买文案(商品: 道具配置): string {
  if (商品.剧情占位) return '设计待完成';
  if (商品.特殊剧情占位) return '设计待完成';
  if (商品.id === 家庭计划套件ID) {
    const 状态 = 家庭计划卡状态(data.value);
    if (状态 !== '可购买') return 状态;
  }
  const 性癖门牌 = 阶段性癖门牌(商品.id);
  if (性癖门牌) {
    const 状态 = 读取阶段性癖状态(data.value, 性癖门牌).状态;
    if (状态 === '可开启') return data.value.现金 < (商品.价格 ?? 0) ? '钱不够' : '开启';
    if (状态 === '已支付可开启') return '已支付·开启';
    return 状态;
  }
  if (商品锁定原因(商品).length) return '未解锁';
  if (data.value.现金 < (商品.价格 ?? 0)) return '钱不够';
  if (商品.价格 === 0 && 剧情商品货架可见(data.value, 商品) === true) return '领取';
  const 允许 = 查特殊场景(商品.id)?.允许时段;
  return 允许 && !允许.includes(时段.value) ? `${允许.join('或')}开演` : '买下';
}

function 商品不可购买(商品: 道具配置): boolean {
  if (商品.剧情占位) return true;
  if (商品.特殊剧情占位) return true;
  if (商品.id === 家庭计划套件ID && 家庭计划卡状态(data.value) !== '可购买') return true;
  const 性癖门牌 = 阶段性癖门牌(商品.id);
  if (性癖门牌) {
    const 状态 = 读取阶段性癖状态(data.value, 性癖门牌).状态;
    if (状态 === '已支付可开启') return false;
    if (状态 !== '可开启') return true;
  }
  return 商品锁定原因(商品).length > 0 || data.value.现金 < (商品.价格 ?? 0);
}

function 商品价格文案(商品: 道具配置): string {
  if (商品.价格 === 0 && 剧情商品货架可见(data.value, 商品) === true) return '免费领取';
  const 路线占位 = 查角色剧情占位(商品.id);
  if (路线占位) return 角色剧情占位价格文案(路线占位);
  if (商品.特殊剧情占位) return '特殊剧情占位';
  if (商品.id === 家庭计划套件ID && 家庭计划卡状态(data.value) !== '可购买') return '已购买';
  const 性癖门牌 = 阶段性癖门牌(商品.id);
  if (性癖门牌) {
    const 状态 = 读取阶段性癖状态(data.value, 性癖门牌).状态;
    if (状态 === '剧情获得') return '剧情获得';
    if (状态 === '已支付可开启') return '已支付';
    if (状态 === '已完成') return '永久完成';
  }
  return `¥${商品.价格 ?? 0}`;
}

function 买(道具id: string) {
  const 商品 = 查道具(道具id);
  // 已打开的旧商品卡可能滞后一拍；点击时重读资格，宿主仍保留最终购买审查。
  if (商品 && 剧情商品货架可见(data.value, 商品) === false) return;
  if (查角色剧情占位(道具id)) return;
  if (查道具(道具id)?.特殊剧情占位) return;
  if (提交界面事务(() => eventEmit('人妻公寓:购买', 道具id)) && 查性癖(道具id)) 显示商店.value = false;
}

function 送出(道具id: string, 门牌号: 门牌) {
  if (提交界面事务(() => eventEmit('人妻公寓:送礼', { 道具id, 门牌: 门牌号 }))) 显示背包.value = false;
}

function 操作衣柜(动作: import('../../脚本/游戏逻辑/衣柜系统').衣柜动作) {
  提交界面事务(() => eventEmit('人妻公寓:衣柜动作', 动作));
}

// ── 侦探:翻垃圾 / 摄像头 / 偷窥选细节 / 读信 ──

const 垃圾袋列表 = computed(() => 可见门牌.value.map(m => ({ 门牌: m, 妻名: 户静态表[m].妻名 })));
const 垃圾选择开 = ref(false);

function 选垃圾袋(门牌号: 门牌) {
  // 轨迹是翻查提示的输入，不是可提前乐观写入的装饰：与业务事件共用同一门，写失败保留弹窗重试。
  提交界面事务(async () => {
    const 变量 = getVariables({ type: 'chat' });
    const 旧轨迹 = (_.get(变量, '_地图轨迹') as string[] | undefined) ?? [];
    await insertOrAssignVariables(
      { _地图轨迹: [...旧轨迹, `在垃圾房翻查${门牌号}室的垃圾`].slice(-8) },
      { type: 'chat' },
    );
    垃圾选择开.value = false;
    await eventEmit('人妻公寓:翻垃圾', 门牌号);
  });
}

function 布设() {
  if (!当前房间.value) return;
  if (提交界面事务(() => eventEmit('人妻公寓:布设摄像头', 当前房间.value!))) 显示背包.value = false;
}

const 显示监控 = ref(false);

/**
 * 监控列表改响应式(2026-07-17 用户反馈:装完摄像头按钮不立刻弹):手动刷新的 ref 会在
 * store 拉回新账之前读到旧数据,之后又无人再刷;computed 跟着 store 走,数据一到位自动弹。
 * 布设名单只读 stat 主账，与背包在同一个楼层快照中同生共死。
 */
const 借种监控待确认 = computed(() => 当前房间.value === '302' && 借种离线监控待确认(data.value));

function 提交借种监控断线确认() {
  if (!借种监控待确认.value) return;
  void 提交界面事务(() => eventEmit('人妻公寓:确认借种断线'));
}

const 监控列表 = computed<门牌[]>(() => {
  const 布设 = (data.value?.系统 as { _摄像头布设?: Record<string, boolean> } | undefined)?._摄像头布设 ?? {};
  return 门牌列表.filter(m => 布设[m]);
});

async function 打开监控入口(): Promise<void> {
  if (!录像带V4监控就绪.value) {
    显示监控.value = true;
    return;
  }
  if (!(await 确认已到达动作地点('302'))) return;
  if (!录像带V4监控就绪.value) {
    弹提示('录像带监控资格已经变化，请重新查看微信确认。', 4800);
    return;
  }
  if (提交界面事务(() => eventEmit('人妻公寓:启动录像带V4监控'))) {
    显示监控.value = false;
    显示地图.value = false;
    显示商店.value = false;
    显示背包.value = false;
    显示史册.value = false;
  }
}

async function 看监控(门牌号: 门牌) {
  if (场景操作锁.value || 场景移动中) return;
  // 2026-07-17 用户拍板:看监控=回302自己屋里看,再跑偷窥AI回合出正文,完成后弹选择。
  // 先完成真实移动；取消亲密离场或场景写入失败时，不能提前消耗监控冷却或开启演出。
  if (!(await 确认已到达动作地点('302'))) return;
  if (提交界面事务(() => eventEmit('人妻公寓:查看摄像头', 门牌号))) 显示监控.value = false;
}

const 偷窥待选 = ref<{ 门牌: 门牌; 拍: number; 选项: string[] } | null>(null);
const 偷窥决策中 = computed(() => Boolean(偷窥待选.value));
const 偷窥决策收起 = ref(false);
let 上次偷窥决策签名 = '';

function 刷新偷窥待选() {
  const 挂起 = _.get(getVariables({ type: 'chat' }), '_侦探.偷窥待选') as { 门牌: 门牌; 拍: number } | null;
  if (!挂起) {
    偷窥待选.value = null;
    上次偷窥决策签名 = '';
    偷窥决策收起.value = false;
    return;
  }
  const 本拍 = 查裂缝(挂起.门牌)?.偷窥?.[挂起.拍];
  const 新签名 = 本拍 ? `${挂起.门牌}:${挂起.拍}` : '';
  if (新签名 !== 上次偷窥决策签名) 偷窥决策收起.value = false;
  上次偷窥决策签名 = 新签名;
  偷窥待选.value = 本拍 ? { ...挂起, 选项: 本拍.选项 } : null;
}

function 选细节(i: number) {
  if (!偷窥待选.value || 界面事务提交中.value) return;
  const 门牌号 = 偷窥待选.value.门牌;
  // 选择卡是持久挂起的硬决策：提交期间只禁用按钮，等脚本真正提交后再由刷新函数清掉。
  // 若核心写入失败，原挂起仍在，回合失败收口重读后会恢复，不做乐观消费。
  提交界面事务(() => eventEmit('人妻公寓:偷窥选细节', { 门牌: 门牌号, 选项: i }));
}

const 读信门牌 = ref<门牌 | null>(null);

function 打开信(门牌号: 门牌) {
  显示背包.value = false;
  读信门牌.value = 门牌号;
}

function 合上信() {
  const m = 读信门牌.value;
  if (!m) return;
  if (提交界面事务(() => eventEmit('人妻公寓:读信', m))) 读信门牌.value = null;
}

// ── 档案卡:线索列表与裂缝节 ──

const 裂缝证物槽 = computed(() => {
  const 渠道 = 选中门牌.value ? 查裂缝(选中门牌.value)?.渠道 : undefined;
  const 同类 = (标: string, 图: string) => Array.from({ length: 4 }, () => ({ 标, 图 }));
  if (渠道 === '翻垃圾') return 同类('垃圾证物', 'trash');
  if (渠道 === '摄像头') return 同类('监控观察', 'cctv');
  if (渠道 === '打听') return 同类('邻里口供', 'peep');
  if (渠道 === '丈夫') return 同类('丈夫酒话', 'favor');
  if (渠道 === '朋友圈') return 同类('旧动态', 'book');
  if (渠道 === '特例双拼')
    return [
      { 标: '父亲来电', 图: 'phone' },
      { 标: '电话余音', 图: 'phone' },
      { 标: '旧动态', 图: 'book' },
      { 标: '旧动态', 图: 'book' },
    ];
  return 同类('未明线索', 'search');
});

// ── 剧情卷轴:全部楼层清洗后重建(伪单楼) ──

const 卷轴 = ref<卷轴条[]>([]);
/** A8a:正文卷轴迁入 components/正文卷轴.vue 后,滚到底经此公开接口(组件内守根滚动 DOM)。 */
type 正文卷轴公开接口 = { 滚到底: () => void };
const 正文卷轴 = ref<正文卷轴公开接口 | null>(null);
const 显示史册 = ref(false);
const 史册容器 = ref<HTMLElement | null>(null);
const 史册最早楼 = ref(0);
const 史册加载中 = ref(false);
const 史册有更早 = computed(() => 史册最早楼.value > 0);
const 事件提示词文本 = ref('');

function 打开事件提示词(提示词: string) {
  事件提示词文本.value = 提示词;
}

async function 史册到最新() {
  await nextTick();
  const 容器 = 史册容器.value;
  if (容器) 容器.scrollTo({ top: 容器.scrollHeight, behavior: 'smooth' });
}

async function 打开史册() {
  显示史册.value = true;
  await nextTick();
  const 容器 = 史册容器.value;
  if (容器) 容器.scrollTop = 容器.scrollHeight;
}

/**
 * 母亲视频通话的玩家行动只存在于小手机气泡；主舞台只显示脚本持久化的现场正文，
 * 避免同一句微信回答在手机与正文各出现一次。普通场景仍从最后一条玩家行动起演当前幕。
 */
const 母亲视频现场正文条目 = computed<卷轴条[]>(() => {
  if (!母亲视频终幕已接通.value) return [];
  const 记录 = data.value?.系统._母亲视频通话终幕.现场正文记录 ?? [];
  return 记录.map(条 => ({
    谁: '叙事',
    文本: 提取正文舞台文本(条.文)
      .split(/\n+/)
      .map(段 => 段.trim())
      .filter(Boolean),
    事件id: `母亲视频通话:${条.序号}:${条.CG}`,
    _排序: 条.序号,
  }));
});

const 双重继承终幕后转场条目 = computed<卷轴条[]>(() =>
  双重继承最终收束锁.value
    ? [
        {
          谁: '叙事',
          文本: ['手机里的画面已经暗下去。机场那头的声音彻底消失，母亲也把手机接回了手中。302里只剩下你和她。'],
          事件id: '双重继承:终幕后确定性转场',
          _排序: Number.MAX_SAFE_INTEGER,
        },
      ]
    : [],
);

const 当前幕 = computed(() => {
  if (母亲视频终幕已接通.value) return 母亲视频现场正文条目.value;
  if (双重继承最终收束锁.value) return 双重继承终幕后转场条目.value;
  const 列表 = 卷轴.value;
  if (!列表.length) return [];
  let 起 = 列表.length - 1;
  while (起 > 0 && 列表[起].谁 !== '玩家') 起 -= 1;
  return 列表[起].谁 === '玩家' ? 列表.slice(起) : 列表;
});

// 预设美化仅检测并提醒，不在游戏内重跑正则或复制其 HTML/CSS/动画。
let 已提示美化正则签名 = '';

function 刷新美化正则提醒(): void {
  const 正则们: ReturnType<typeof getTavernRegexes> = [];
  try {
    正则们.push(...getTavernRegexes({ type: 'global' }));
  } catch (error) {
    console.warn('[人妻公寓客户端] 读取全局正则用于美化检测失败:', error);
  }
  try {
    正则们.push(...getTavernRegexes({ type: 'preset', name: 'in_use' }));
  } catch (error) {
    console.warn('[人妻公寓客户端] 读取预设正则用于美化检测失败:', error);
  }

  const 名称们 = 检测AI输出美化正则(正则们);
  const 签名 = 名称们.slice().sort().join('\u0000');
  if (!签名) {
    已提示美化正则签名 = '';
    return;
  }
  if (签名 === 已提示美化正则签名) return;
  已提示美化正则签名 = 签名;
  弹提示(
    `检测到正文显示美化正则：${名称们.join('、')}。游戏只使用最终纯文字，请在当前预设中关闭这些美化正则；删除/隐藏思维链的正则可以保留。`,
    10000,
  );
}

async function 滚到底() {
  await nextTick();
  正文卷轴.value?.滚到底();
}

let 卷轴请求序号 = 0;

async function 读取卷轴范围(范围: 楼层范围, 当前末楼: number): Promise<卷轴条[]> {
  const 消息组 = (await getChatMessages(`${范围.起楼}-${范围.末楼}`)) ?? [];
  const 条目: 卷轴条[] = [];
  for (const 消息 of 消息组) {
    const 是玩家 = 消息.role === 'user';
    const 原文 = 消息.message ?? '';
    const 净文 = 提取正文舞台文本(原文);
    if (!净文) continue;
    // 0 楼藏着界面占位标记,整楼写回会砸掉客户端,不开放编辑
    const 可编辑 = 消息.message_id > 0 ? { 原文 } : {};
    if (是玩家) {
      条目.push({
        谁: '玩家',
        文本: [净文.replace(/\n+/g, ' ')],
        楼: 消息.message_id,
        _排序: 消息.message_id * 10000,
        ...可编辑,
      });
    } else {
      条目.push({
        谁: '叙事',
        文本: 净文
          .split(/\n+/)
          .map(s => s.trim())
          .filter(Boolean),
        楼: 消息.message_id,
        _排序: 消息.message_id * 10000,
        可回档: 消息.message_id > 0 && 消息.message_id < 当前末楼,
        ...可编辑,
      });
    }
  }
  const 事件日志 = _.get(getVariables({ type: 'chat' }), '_隔离事件.日志');
  if (Array.isArray(事件日志)) {
    for (const 原 of 事件日志) {
      const 锚楼 = Number(原?.锚楼 ?? -1);
      if (锚楼 < 范围.起楼 || 锚楼 > 范围.末楼) continue;
      if (!原 || (原.谁 !== '玩家' && 原.谁 !== '叙事') || typeof 原.文本 !== 'string') continue;
      const 净文 = 提取正文舞台文本(原.文本);
      if (!净文) continue;
      条目.push({
        谁: 原.谁,
        文本:
          原.谁 === '玩家'
            ? [净文.replace(/\n+/g, ' ')]
            : 净文
                .split(/\n+/)
                .map((s: string) => s.trim())
                .filter(Boolean),
        事件id: String(原.id ?? ''),
        事件提示词: typeof 原.提示词 === 'string' ? 原.提示词 : undefined,
        _排序: 锚楼 * 10000 + 100 + Number(原.序 ?? 0),
      });
    }
  }
  条目.sort((a, b) => (a._排序 ?? 0) - (b._排序 ?? 0));
  return 条目;
}

/** 正常回合只重建固定末页；编辑已展开的旧楼时，保留玩家主动翻开的范围。 */
async function 取卷轴(保留已加载史册 = false) {
  const 请求序号 = ++卷轴请求序号;
  const 请求时间线世代 = 当前时间线切换世代();
  史册加载中.value = false;
  try {
    刷新美化正则提醒();
    const 末楼 = getLastMessageId();
    const 范围 = 保留已加载史册 ? { 起楼: Math.max(0, Math.min(史册最早楼.value, 末楼)), 末楼 } : 末页楼层范围(末楼);
    const 条目 = await 读取卷轴范围(范围, 末楼);
    if (请求序号 !== 卷轴请求序号 || 请求时间线世代 !== 当前时间线切换世代()) return;
    if (编辑开始时间线世代 >= 0 && 编辑开始时间线世代 !== 请求时间线世代) 清空编辑状态();
    末楼号.value = 末楼;
    史册最早楼.value = 范围.起楼;
    卷轴.value = 条目;
    待回档楼.value = null;
    await nextTick();
    if (请求时间线世代 !== 当前时间线切换世代()) return;
    正文卷轴.value?.滚到底();
  } catch (e) {
    console.error('[人妻公寓客户端] 取卷轴失败:', e);
  }
}

async function 加载更早史册() {
  if (史册加载中.value) return;
  const 范围 = 更早楼层范围(史册最早楼.value);
  if (!范围) return;
  const 请求序号 = ++卷轴请求序号;
  const 请求时间线世代 = 当前时间线切换世代();
  const 容器 = 史册容器.value;
  const 原高度 = 容器?.scrollHeight ?? 0;
  const 原位置 = 容器?.scrollTop ?? 0;
  史册加载中.value = true;
  try {
    刷新美化正则提醒();
    const 当前末楼 = getLastMessageId();
    const 新页 = await 读取卷轴范围(范围, 当前末楼);
    if (请求序号 !== 卷轴请求序号 || 请求时间线世代 !== 当前时间线切换世代()) return;
    卷轴.value = 合并卷轴页(卷轴.value, 新页);
    史册最早楼.value = 范围.起楼;
    await nextTick();
    if (请求时间线世代 !== 当前时间线切换世代()) return;
    if (容器) 容器.scrollTop = 原位置 + Math.max(0, 容器.scrollHeight - 原高度);
  } catch (e) {
    console.error('[人妻公寓客户端] 加载更早往事失败:', e);
  } finally {
    if (请求序号 === 卷轴请求序号 && 请求时间线世代 === 当前时间线切换世代()) 史册加载中.value = false;
  }
}

// ── 回档(两段式确认) ──

const 待回档楼 = ref<number | null>(null);

function 点回档(楼: number | undefined) {
  if (楼 === undefined || 发送中.value) return;
  if (待回档楼.value !== 楼) {
    待回档楼.value = 楼;
    return;
  }
  待回档楼.value = null;
  显示史册.value = false;
  发送中.value = true;
  流式段.value = [];
  eventEmit('人妻公寓:回档', 楼);
}

// ── 羽笔改写(直接改楼层原文,楼层变量快照不动) ──

const 编辑中楼 = ref<number | null>(null);
const 编辑文本 = ref('');
const 编辑保存中 = ref(false);
let 编辑开始时间线世代 = -1;

function 清空编辑状态(): void {
  编辑中楼.value = null;
  编辑文本.value = '';
  编辑开始时间线世代 = -1;
}

function 取消编辑(): void {
  if (编辑保存中.value) return;
  清空编辑状态();
}

function 开编辑(条: 卷轴条) {
  if (发送中.value || 编辑保存中.value || 条.楼 === undefined || 条.原文 === undefined) return;
  编辑中楼.value = 条.楼;
  编辑文本.value = 条.原文;
  编辑开始时间线世代 = 当前时间线切换世代();
}

async function 存编辑() {
  if (编辑保存中.value) return;
  if (编辑开始时间线世代 !== 当前时间线切换世代()) {
    取消编辑();
    弹提示('消息分支已经变化，请重新打开要改写的内容。', 4200);
    return;
  }
  const 楼 = 编辑中楼.value;
  const 原草稿 = 编辑文本.value;
  const 文 = 原草稿.trim();
  if (楼 === null || !文) return;
  const 保存时间线世代 = 编辑开始时间线世代;
  编辑保存中.value = true;
  错误信息.value = '';
  try {
    await setChatMessages([{ message_id: 楼, message: 文 }], { refresh: 'none' });
    if (保存时间线世代 !== 当前时间线切换世代()) {
      清空编辑状态();
      return;
    }
    await 取卷轴(true);
    if (保存时间线世代 !== 当前时间线切换世代()) {
      清空编辑状态();
      return;
    }
    if (编辑中楼.value === 楼 && 编辑文本.value === 原草稿 && 编辑开始时间线世代 === 保存时间线世代) {
      清空编辑状态();
    }
  } catch (e) {
    if (保存时间线世代 === 当前时间线切换世代()) {
      错误信息.value = '改写失败:' + (e instanceof Error ? e.message : String(e));
    } else {
      清空编辑状态();
      console.warn('[人妻公寓客户端] 改写返回时消息时间线已经变化，旧结果不写入新界面:', e);
    }
  } finally {
    编辑保存中.value = false;
  }
}

// ── 界面偏好/沉浸全屏:共享单例 useUIPrefs(App 首次带时段/画幅/错误回调,设置弹窗组件共享同一实例) ──

const {
  设置开,
  暗色,
  移动端,
  成人CG双列,
  全屏中,
  显示移动端全屏引导,
  切换主题,
  切换全屏,
  打开移动端全屏,
  继续窗口模式,
  进真全屏,
  立绘显示,
  初始化,
  销毁,
} = useUIPrefs({
  timePeriod: 时段,
  syncViewport: 同步画幅,
  reportFullscreenError: 消息 => {
    错误信息.value = 消息;
  },
});

/** 760px 以上才真正挂载第二张；窄窗与手机不下载、也不误计第二张解锁。 */
const 当前成人CG显示槽位 = computed(() => 选择CG显示槽位(当前成人CG槽位.value, 成人CG双列.value));

/** 同源浏览器 Window 在运行时暴露 eval，可动态 import 酒馆正在运行的模块实例；标准 Window 类型未声明该成员，此处局部做结构扩展，不改全局 Window。 */
type 宿主窗口接口 = Window & { eval: (source: string) => unknown };

async function 读取酒馆原生提示词模块(宿主窗口: 宿主窗口接口): Promise<酒馆原生提示词模块 | null> {
  try {
    // 固定路径只在已验证可读的同源宿主窗口执行，确保复用酒馆正在运行的模块实例及其内存状态。
    const 候选 = (await 宿主窗口.eval('import("/script.js")')) as Partial<酒馆原生提示词模块> | null;
    if (typeof 候选?.promptItemize !== 'function' || !Array.isArray(候选.itemizedPrompts)) return null;
    return 候选 as 酒馆原生提示词模块;
  } catch (e) {
    console.warn('[人妻公寓客户端] 无法导入酒馆原生提示词模块，退回消息按钮:', e);
    return null;
  }
}

/** 复用酒馆每条消息「… → Prompt」的原生入口；传入楼号，只打开这一回合。 */
// 关闭监测轮询提到模块级:原生窗口最长挂 5 分钟,期间界面若被销毁必须能在 onUnmounted 收掉(2026-08-03 审计 L10)
let 原生弹窗轮询: number | undefined;

/**
 * 新版优先直接读取 itemizedPrompts.rawPrompt；本函数只服务旧酒馆或缺失 rawPrompt 的兼容回退。
 * SillyTavern 的 promptItemize 只负责打开“提示词拆分”，右侧原始提示词仍由弹窗内
 * `#showRawPrompt` 展开。必须在调用 promptItemize 前先监听宿主文档，避免错过同步挂载的按钮。
 */
function 等待酒馆显示原始提示词按钮(弹窗文档: Document): Promise<HTMLElement | null> {
  const 已有按钮 = new Set(弹窗文档.querySelectorAll<HTMLElement>('#showRawPrompt'));
  const 查找新按钮 = (): HTMLElement | null =>
    [
      ...弹窗文档.querySelectorAll<HTMLElement>(
        'dialog[open] #showRawPrompt, [role="dialog"] #showRawPrompt, .popup[open] #showRawPrompt',
      ),
    ].find(按钮 => !已有按钮.has(按钮)) ?? null;
  const 立即按钮 = 查找新按钮();
  if (立即按钮) return Promise.resolve(立即按钮);

  const 宿主视窗 = 弹窗文档.defaultView ?? window;
  return new Promise(resolve => {
    let 已完成 = false;
    let 超时号 = 0;
    const 观察器 = new 宿主视窗.MutationObserver(() => {
      const 按钮 = 查找新按钮();
      if (按钮) 完成(按钮);
    });
    const 完成 = (按钮: HTMLElement | null): void => {
      if (已完成) return;
      已完成 = true;
      观察器.disconnect();
      宿主视窗.clearTimeout(超时号);
      resolve(按钮);
    };
    观察器.observe(弹窗文档.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    超时号 = 宿主视窗.setTimeout(() => 完成(null), 3000);
    const 按钮 = 查找新按钮();
    if (按钮) 完成(按钮);
  });
}

async function 打开楼层提示词(楼: number) {
  const 读取身份 = { 聊天ID: 当前聊天ID(), 世代: 当前时间线切换世代() };
  const 仍在原聊天 = () => 读取身份.聊天ID === 当前聊天ID() && 读取身份.世代 === 当前时间线切换世代();
  try {
    const 消息 = (await getChatMessages(楼))[0];
    if (!仍在原聊天()) return;
    const 已保存 = 读取消息提示词记录(消息?.extra, 读取提示词聊天头());
    if (已保存) {
      事件提示词文本.value = 已保存;
      return;
    }
  } catch (e) {
    console.warn('[人妻公寓客户端] 读取正文提示词快照失败，尝试宿主历史记录:', e);
  }
  const 同源窗口们: Window[] = [];
  try {
    let 窗: Window = window;
    for (let i = 0; i < 8; i++) {
      // 读取 document 本身就是同源校验；一旦遇到跨域祖先，catch 会保留此前收集结果。
      void 窗.document;
      if (!同源窗口们.includes(窗)) 同源窗口们.push(窗);
      if (窗.parent === 窗) break;
      窗 = 窗.parent;
    }
  } catch {
    // 跨域祖先不可读时，仍保留已经收集到的同源窗口。
  }
  const 文档们 = 同源窗口们.map(窗 => 窗.document);
  const 宿主窗口 = 同源窗口们.find(窗 => Boolean(窗.document.querySelector('#chat'))) ?? 同源窗口们.at(-1) ?? window;
  const 宿主文档 = 宿主窗口.document;
  const 楼号 = Math.trunc(楼);
  let 入口: HTMLElement | null = null;
  let 入口文档: Document = document;
  for (const 根文档 of 文档们) {
    const 消息 = [...根文档.querySelectorAll<HTMLElement>('.mes[mesid]')].find(
      el => Number(el.getAttribute('mesid')) === 楼号,
    );
    入口 = 消息?.querySelector<HTMLElement>('.mes_prompt') ?? null;
    if (入口) {
      入口文档 = 根文档;
      break;
    }
  }

  // 宿主窗口来自同源窗口列表(已过 document 同源检查)或 window，同源必有 eval；只在此做一次局部结构断言。
  const 原生模块 = await 读取酒馆原生提示词模块(宿主窗口 as 宿主窗口接口);
  if (!仍在原聊天()) return;
  if (原生模块) {
    let 提示词记录;
    try {
      提示词记录 = await 读取酒馆提示词记录({
        楼: 楼号,
        聊天ID: String((宿主窗口 as unknown as { SillyTavern?: { getContext: () => { getCurrentChatId: () => string } } }).SillyTavern?.getContext().getCurrentChatId() ?? ''),
        索引: 原生模块.itemizedPrompts,
        存储: async () => {
          const lib = await (宿主窗口 as 宿主窗口接口).eval('import("/lib.js")') as {
            localforage?: { createInstance: (选项: { name: string }) => { getItem: (键: string) => Promise<unknown> } };
          };
          return lib.localforage?.createInstance({ name: 'SillyTavern_Prompts' });
        },
      });
    } catch (e) {
      console.warn('[人妻公寓客户端] 读取宿主提示词历史失败，尝试原生窗口:', e);
    }
    if (!仍在原聊天()) return;
    // rawPrompt 保留宿主组装的消息；后装 fetch 扩展可能再追加内容，不能冒充发送边界快照。
    if (提示词记录?.rawPrompt !== undefined && 提示词记录.rawPrompt !== null) {
      const 完整提示词 = 从酒馆原始提示词构造快照(提示词记录.rawPrompt, 提示词记录.presetName);
      事件提示词文本.value = 完整提示词.replace('【完整提示词快照】', '【组装提示词快照】');
      return;
    }
    if (!原生模块.itemizedPrompts.some(item => Number(item?.mesId) === 楼号)) {
      弹提示('没有找到本回合生成时保存的完整提示词，无法用当前预设还原过去的请求。', 5500);
      return;
    }
  } else {
    if (!入口) {
      弹提示('暂时无法调用酒馆原生提示词入口，请在酒馆消息菜单中重试。', 5000);
      return;
    }
    const 样式 = 入口文档.defaultView?.getComputedStyle(入口) ?? getComputedStyle(入口);
    if (样式.display === 'none') {
      弹提示('这一回合没有保存可查看的提示词。', 4000);
      return;
    }
  }

  const 文档 = document as 全屏文档;
  const 原本全屏 = Boolean(document.fullscreenElement ?? 文档.webkitFullscreenElement);
  if (原本全屏) {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else 文档.webkitExitFullscreen?.();
    } catch {
      /* 即使退出失败也尝试唤起原生窗口 */
    }
  }

  let 弹窗文档 = 宿主文档;
  if (!原生模块) 弹窗文档 = 入口文档;
  // 官方源码没有单独导出的 showRawPrompt 函数；它是 promptItemize 弹窗里的原生按钮。
  // 先监听，再打开提示词拆分，最后只点击该原生按钮，直接得到截图中的完整框架与右侧原文。
  const 原始提示词按钮任务 = 等待酒馆显示原始提示词按钮(弹窗文档);
  if (原生模块) {
    // promptItemize 会等弹窗关闭才 resolve，不能 await，否则无法继续自动点击显示原始提示词。
    const 原生调用 = 原生模块.promptItemize(原生模块.itemizedPrompts, 楼号);
    void Promise.resolve(原生调用).catch(e => {
      console.warn('[人妻公寓客户端] 打开酒馆原生提示词窗口失败:', e);
      弹提示('酒馆原生提示词窗口打开失败，请稍后重试。', 4000);
    });
  } else {
    if (!入口) return;
    // 兼容无法动态导入模块的酒馆版本；原生监听的是 pointerup，不是 click。
    const Pointer事件 = 入口文档.defaultView?.PointerEvent ?? PointerEvent;
    入口.dispatchEvent(new Pointer事件('pointerup', { bubbles: true, cancelable: true }));
  }

  const 原始提示词按钮 = await 原始提示词按钮任务;
  if (原始提示词按钮) {
    原始提示词按钮.click();
  } else {
    console.warn('[人妻公寓客户端] 已唤起提示词拆分，但未找到酒馆原生 #showRawPrompt 按钮');
    弹提示('提示词拆分已打开，但“显示原始提示词”未自动展开，请点击左上角第一个按钮。', 5000);
  }

  // 原生窗口挂在父文档；若本按钮替玩家退出了全屏，等原生窗口真正关闭后再恢复。
  if (原本全屏) {
    let 看见窗口 = false;
    let 次数 = 0;
    window.clearInterval(原生弹窗轮询);
    原生弹窗轮询 = window.setInterval(() => {
      次数++;
      const 有窗口 = Boolean(弹窗文档.querySelector('dialog[open], [role="dialog"], .popup[open]'));
      看见窗口 ||= 有窗口;
      if ((看见窗口 && !有窗口) || 次数 > 1200) {
        window.clearInterval(原生弹窗轮询);
        原生弹窗轮询 = undefined;
        if (看见窗口) void 进真全屏().catch(e => console.warn('[人妻公寓客户端] 原生提示词关闭后恢复全屏失败:', e));
      }
    }, 250);
  }
}

// 首次进入序章时主动说明安装顺序；状态/检测/安装动作整体在 首次准备.vue，App 只留开关与入口。
// autoOpen(就绪且序章未完成) 由组件读版本化 storage key 后自动打开。
const 首次说明开 = ref(false);
function 打开首次说明() {
  首次说明开.value = true;
}

/** 首次准备组件的轻提示(未检测插件等)转发到 App toast；confirm/alert 仍在组件内走宿主窗口。 */
function 转发首次准备提示(文本: string, 时长: number) {
  弹提示(文本, 时长);
}

/** 隐藏正文(gal惯例小开关:渐隐文字层欣赏立绘;只由按钮开关,再按恢复;不入偏好不持久) */
const 正文隐藏 = ref(false);

// ── 重开一局(两段式确认;真重置在脚本侧:删楼+清过程变量,完成后 iframe 自刷回标题屏) ──

const 重开确认 = ref(false);

// 弹窗一关就撤销"待确认"武装态,防下次误触(轮询生命周期由设置弹窗组件 watch 设置开 自理)
watch(设置开, 开 => {
  if (!开) 重开确认.value = false;
  if (!开) eventEmit('人妻公寓:查询变量重生成状态');
});

function 点重开() {
  // 生成中不受理(审计 C6):脚本侧回合进行中会拒绝重开,乐观置上的 发送中 若无人回事件
  // 就永久闩死;脚本侧同样已改为拒绝时回 回合失败,双保险
  if (发送中.value) return;
  if (!重开确认.value) {
    重开确认.value = true;
    return;
  }
  重开确认.value = false;
  设置开.value = false;
  发送中.value = true; // 清场期间锁输入,收到"已重开"即整页重建
  eventEmit('人妻公寓:重开一局');
}

// ── 提示 toast ──

const 提示文本 = ref('');
/** 带【】的重要反馈按 FIFO 驻留；发送中只暂时隐藏，绝不替玩家自动吞掉。 */
const 拾获卡队列 = ref<string[]>([]);
const 拾获卡 = computed(() => 拾获卡队列.value[0] ?? '');
let 提示timer: ReturnType<typeof setTimeout> | undefined;

function 弹提示(文本: string, 时长 = 2600) {
  提示文本.value = 文本;
  取消客户端延迟(提示timer);
  提示timer = 安排客户端延迟(() => (提示文本.value = ''), 时长);
}

function 追加拾获提示(现有: readonly string[], 原文: unknown): string[] {
  const 文本 = typeof 原文 === 'string' ? 原文.trim() : '';
  if (!文本 || !文本.startsWith('【') || 现有.includes(文本)) return [...现有];
  return [...现有, 文本];
}

function 收下首条拾获提示(现有: readonly string[]): string[] {
  return 现有.slice(1);
}

function 收下拾获卡(): void {
  拾获卡队列.value = 收下首条拾获提示(拾获卡队列.value);
}

// ── 特殊场景「静音会议」完整状态域(App A7b2 迁入 composables/useMuteMeeting.ts) ──
// App 只注入跨区块能力与 6 个业务事件;状态机/timer/Pointer/组合图/会后循环与资源清理全在 composable。
const {
  静音会议场景,
  静音会议中,
  静音会议正式中,
  静音会议当前拍,
  是静音会议候选门牌,
  静音会议参与妻,
  静音会议演出妻,
  静音会议重点妻名,
  静音会议阶段短名,
  静音会议拍数文案,
  静音会议筹备步骤,
  静音会议筹备妻,
  静音会议筹备议题,
  静音会议筹备提交中,
  静音会议议题列表,
  静音会议候选列表,
  静音会议筹备可确认,
  静音会议筹备妻名,
  静音会议筹备夫名,
  请求打开静音会议筹备,
  取消静音会议筹备,
  切换静音会议筹备妻,
  查看静音会议确认,
  发送静音会议通知,
  静音会议手机已开放,
  静音会议手机可打开,
  静音会议手机标题,
  静音会议互动id,
  静音会议互动待操作,
  静音会议等待AI重试,
  静音会议B目标,
  静音会议C模式,
  静音会议长按中,
  静音会议连点计数,
  静音会议互动失败次数,
  静音会议互动补偿可用,
  静音会议交互幕,
  静音会议互动标题,
  静音会议互动说明,
  静音会议连点目标,
  静音会议连点点亮妻,
  静音会议互动结果,
  静音会议A按下,
  静音会议A抬起,
  选择静音会议B目标,
  静音会议B按下,
  静音会议B抬起,
  选择静音会议C模式,
  静音会议C按下,
  静音会议C抬起,
  静音会议指针取消,
  静音会议互动补偿通过,
  重试静音会议互动续拍,
  静音会议画面状态,
  静音会议显示组合图,
  静音会议当前图地址,
  静音会议图加载成功,
  静音会议图加载失败,
  静音会议会后选择,
  静音会议继续已选,
  静音会议待散会选择,
  静音会议会后选择合法,
  静音会议会后选择提示,
  静音会议自由待选择,
  静音会议收尾待重试,
  切换静音会议会后妻,
  继续静音会议会后活动,
  请求结束静音会议,
  重置静音会议时间线界面,
  同步静音会议界面,
  处理静音会议回合完成前,
  处理静音会议回合失败前,
  处理静音会议自由回合失败,
  处理静音会议提示,
  标记静音会议自由行动开始,
} = useMuteMeeting({
  data,
  sending: 发送中,
  clearStream: () => {
    流式段.value = [];
  },
  pullState: () => (store as unknown as { pull?: () => void }).pull?.(),
  toast: 弹提示,
  lockMeetingUI: () => {
    当前房间.value = '管理员室';
    正文幕归属状态.value = 创建正文幕归属('管理员室');
    显示地图.value = false;
    显示商店.value = false;
    显示背包.value = false;
    显示监控.value = false;
    显示史册.value = false;
    选中门牌.value = null;
    CG图库门牌.value = null;
    垃圾选择开.value = false;
  },
  focusInput: () => {
    回合输入.value?.聚焦();
  },
  useMeeting: () => eventEmit('人妻公寓:使用静音会议'),
  cancelPreparation: () => eventEmit('人妻公寓:取消静音会议筹备'),
  startMeeting: payload => eventEmit('人妻公寓:启动静音会议', payload),
  reportInteractionFailure: payload => eventEmit('人妻公寓:静音会议互动失败', payload),
  submitInteraction: (payload, recovery) =>
    eventEmit(recovery ? '人妻公寓:静音会议互动补偿' : '人妻公寓:静音会议互动', payload),
  endMeeting: () => eventEmit('人妻公寓:结束静音会议'),
});

type 前台决策输入模式 = 'none' | 'blocked' | 'summary';

/**
 * 只有必须先理解当前正文再作答的硬生命周期进入前台决策态。
 * 普通 AI 行动建议与录像带操作各有自己的可选/特殊场景语义，不能被批量升级成全局锁。
 */
const 前台硬决策中 = computed(
  () => 偷窥决策中.value || 静音会议待散会选择.value || 安若妍H7决策中.value,
);
const 前台决策输入模式 = computed<前台决策输入模式>(() =>
  偷窥决策中.value || 安若妍H7决策中.value ? 'blocked' : 静音会议待散会选择.value ? 'summary' : 'none',
);

// ── 房内操作抽屉可见性(App 只算可见动作数、垃圾入口与统一抑制,展开/自动收起在组件内状态机) ──
// 普通动作只在任一录像带场景之外计入；垃圾入口本身保持原地点语义，但V4硬锁会统一抑制操作。
const 垃圾入口可见 = computed(() => 当前房间.value === '垃圾房' && 垃圾袋列表.value.length > 0);
/** 普通强剧情期间抽屉不保留陈旧瓷砖；最终钥匙仍沿用既有精确穿锁例外。 */
const 抽屉普通房间动作 = computed(() =>
  场景剧情锁定.value && !双重继承最终收束锁.value ? [] : 普通房间动作.value,
);
const 普通动作可见数 = computed(() => (录像带任一中.value ? 0 : 抽屉普通房间动作.value.length));
const 可见房内动作数 = computed(() =>
  双重继承最终收束锁.value
    ? 普通动作可见数.value
    : 场景剧情锁定.value
      ? 0
      : 普通动作可见数.value + (垃圾入口可见.value ? 1 : 0),
);
/** 结局后302动作会长期增加；桌面也只在这个房间折叠，其他房间继续直接展示两列瓷砖。 */
const 桌面302共居操作折叠 = computed(
  () => !移动端.value && 当前房间.value === '302' && 母亲共居已开启(data.value),
);
// 发送中 / 静音会议在桌面与手机都抑制；键盘门只在手机生效——桌面输入框 focus 时 键盘打开
// 不隐藏房内动作(桌面行为原样),与旧 keyboard-open CSS 仅在 max-width:540px 媒体内命中等价。
const 房内操作抑制 = computed(
  () =>
    发送中.value ||
    静音会议正式中.value ||
    (移动端.value && 键盘打开.value) ||
    (场景剧情锁定.value && !双重继承最终收束锁.value),
);

watch(安若妍H7决策中, 决策中 => {
  if (!决策中) return;
  显示地图.value = false;
  显示商店.value = false;
  显示背包.value = false;
  显示监控.value = false;
  显示史册.value = false;
  选中门牌.value = null;
  CG图库门牌.value = null;
  垃圾选择开.value = false;
  读信门牌.value = null;
  亲密抽屉展开.value = false;
  键盘打开.value = false;
  document.documentElement.style.removeProperty('--keyboard-inset');
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
});

/**
 * 接通当拍收掉所有可能在电话之前打开的旧弹窗。按钮硬锁仍保留，但玩家收起手机后
 * 不应看见一张停在背后的地图、商店、档案或监控窗口，误以为这些入口仍可操作。
 */
watch(
  母亲视频终幕已接通,
  已接通 => {
    if (!已接通) return;
    显示地图.value = false;
    显示商店.value = false;
    显示背包.value = false;
    显示监控.value = false;
    显示史册.value = false;
    选中门牌.value = null;
    CG图库门牌.value = null;
    垃圾选择开.value = false;
    读信门牌.value = null;
    亲密抽屉展开.value = false;
    // 事件CG是纯界面瞬态，不受预约函数的持久强场景检查覆盖；若玩家此前没有手动收起，
    // 必须在视频接通时主动清掉，否则它会盖住同帧视频背景与现场正文。
    清空借种CG序列();
    当前生产CG.value = null;
    当前家庭计划CG.value = null;
    清空安若妍不必停CG队列();
  },
  { immediate: true },
);

/** 背包票进入筹备(A5a 契约)：guard 与关背包顺序保留，重置/使用事件/800ms pull/sync 在 composable 请求打开。 */
function 打开静音会议筹备() {
  if (发送中.value || 静音会议中.value) return;
  if (
    提交界面事务(() => {
      请求打开静音会议筹备();
    })
  ) {
    显示背包.value = false;
  }
}

// ── 错误护栏 ──

const 错误信息 = ref('');
onErrorCaptured(err => {
  错误信息.value = err instanceof Error ? `${err.message}\n${(err.stack ?? '').split('\n')[1] ?? ''}` : String(err);
  console.error('[人妻公寓客户端]', err);
  return false;
});

/** 宿主完成聊天替换后，只允许捕获该次共享世代的重建任务写回界面。 */
async function 重建客户端聊天界面(切换世代: number): Promise<void> {
  if (切换世代 !== 当前时间线切换世代()) return;
  try {
    await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
  } catch (error) {
    if (切换世代 === 当前时间线切换世代()) {
      console.warn('[人妻公寓客户端] 切换聊天后暂时无法拉取新 Store，等待宿主后续刷新:', error);
    }
    return;
  }
  if (切换世代 !== 当前时间线切换世代()) return;
  await nextTick();
  if (切换世代 !== 当前时间线切换世代()) return;
  同步场景自变量();
  await 取卷轴();
  if (切换世代 !== 当前时间线切换世代()) return;
  刷新可重掷();
  刷赴约();
  刷新在场();
  刷新行动选项();
  刷新待办();
  刷新偷窥待选();
  同步静音会议界面();
  恢复失败行动();
  eventEmit('人妻公寓:查询变量重生成状态');
  eventEmit('人妻公寓:同步孕产微信已读');
  eventEmit('人妻公寓:同步家庭计划微信已读');
}

/**
 * CHAT_CHANGED 可能在同一 iframe 内 A→B→A。聊天 ID、楼号甚至文本都可恢复同值，
 * 因此当拍先作废全部客户端瞬态，再到下一任务拍按共享时间线世代重建。
 */
function 客户端聊天切换(): void {
  卷轴请求序号 += 1;
  行动选项世代.value += 1;
  行动选项.value = [];
  行动选项时间线身份 = '';
  行动选项内容签名 = '';
  场景剧情准备事件序号 += 1;
  场景剧情准备锁.value = null;
  清空客户端延迟任务();
  停止生成计时();
  界面事务提交世代 += 1;
  释放界面事务提交(界面事务提交世代);
  发送中.value = false;
  由头写入中.value = false;
  运行阶段.value = '';
  流式段.value = [];
  失败残稿段.value = [];
  流式预期正文标签 = null;
  流式等待思维闭标签 = false;
  输入文本.value = '';
  待重试行动.value = '';
  失败行动.value = '';
  取消后自动重试.value = false;
  可重掷.value = false;
  隔离可重掷.value = false;
  变量重生成状态.value = '不可用';
  生成等待秒.value = 0;
  键盘打开.value = false;
  document.documentElement.style.removeProperty('--keyboard-inset');
  重置录像带界面();
  重置静音会议时间线界面();
  清空当前成人CG();
  当前家庭计划CG.value = null;
  清空安若妍不必停CG队列();
  当前生产CG.value = null;
  清空借种CG场次瞬态();
  最近CG信号 = null;
  清空CG信号交接(成人CG信号交接);
  当前房间.value = null;
  进房末楼.value = 0;
  本次入房由头已用.value = false;
  已破门进入.value = false;
  粘滞在场.value = { 位置: null, 们: [] };
  赴约妻们.value = [];
  在场.value = { 焦点: [], 在场: [] };
  工具由头记录.value = {};
  正文幕归属状态.value = 创建正文幕归属(null);
  卷轴.value = [];
  末楼号.value = 0;
  史册最早楼.value = 0;
  史册加载中.value = false;
  清空编辑状态();
  显示地图.value = false;
  显示商店.value = false;
  显示背包.value = false;
  显示监控.value = false;
  显示史册.value = false;
  选中门牌.value = null;
  CG图库门牌.value = null;
  垃圾选择开.value = false;
  读信门牌.value = null;
  事件提示词文本.value = '';
  显示资源详情.value = null;
  显示胜任详情.value = false;
  显示风闻详情.value = false;
  显示性爱结果卡.value = false;
  待确认收尾位置.value = '';
  亲密抽屉展开.value = false;
  正文隐藏.value = false;
  设置开.value = false;
  首次说明开.value = false;
  重开确认.value = false;
  转场.value = '';
  提示文本.value = '';
  拾获卡队列.value = [];
  错误信息.value = '';
  偷窥待选.value = null;
  待办勾.value = {};
  待办已划掉.value = false;
  手机未读.value = false;
  时间撤销刷新版本.value += 1;

  安排客户端延迟(() => {
    const 切换世代 = 当前时间线切换世代();
    void 重建客户端聊天界面(切换世代);
  }, 0);
}

// ── 挂载:事件接线 + 状态恢复 ──

/** 结算等待玩家当前使用的界面收起；手机壳位于宿主文档，单独观察其实际开合。 */
function 通关展示忙碌(): boolean {
  let 手机开 = false;
  try { 手机开 = Boolean(document.getElementById('rq-phone-root')?.classList.contains('open') || window.parent.document.getElementById('rq-phone-root')?.classList.contains('open')); } catch { /* 跨域宿主不读取其DOM。 */ }
  return !就绪.value || Boolean(data.value.系统._坏结局) || 手机开 || 发送中.value || 界面事务提交中.value || 场景移动中
    || 场景剧情锁定.value || Boolean(data.value.系统._特殊场景.id) || 性爱进行中.value
    || Boolean(静音会议筹备步骤.value) || 静音会议筹备提交中.value
    || 显示地图.value || 显示商店.value || 显示背包.value || 显示监控.value || 显示史册.value
    || Boolean(选中门牌.value || CG图库门牌.value || 读信门牌.value || 事件提示词文本.value)
    || 设置开.value || 首次说明开.value || 垃圾选择开.value || Boolean(偷窥待选.value)
    || Boolean(显示资源详情.value) || 显示胜任详情.value || 显示风闻详情.value
    || 显示性爱结果卡.value || Boolean(拾获卡.value);
}

const {
  打开: 通关纪念开, 当前: 通关当前成绩, 首次: 首次通关成绩, 庆祝: 通关庆祝成绩,
  保存中: 通关保存中, 错误: 通关保存错误, 查看: 查看通关纪念, 关闭: 关闭通关纪念,
  记录CG: 记录本局CG,
} = useSettlement({
  data, 就绪, 展示忙碌: 通关展示忙碌,
  写入忙碌: () => 发送中.value || 界面事务提交中.value || MVU操作进行中(),
  聊天ID: 当前聊天ID,
  场景: () => 当前房间.value,
});

onMounted(() => {
  恢复失败行动();
  读取CG解锁();
  void 取卷轴();
  刷新可重掷();
  刷新在场();
  刷新行动选项();
  刷新待办();
  刷新偷窥待选();
  eventOn(tavern_events.CHAT_CHANGED, 客户端聊天切换);

  for (const 视口 of [
    window.visualViewport,
    (() => {
      try {
        return window.parent?.visualViewport;
      } catch {
        return null;
      }
    })(),
  ]) {
    if (!视口 || 键盘视口们.includes(视口)) continue;
    键盘视口们.push(视口);
    视口.addEventListener('resize', 让输入露出);
    视口.addEventListener('scroll', 让输入露出);
  }

  eventOn('人妻公寓:场景剧情状态', async () => {
    try {
      await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
    } catch {
      /* store 未带 pull 时靠轮询兜底 */
    }
    await nextTick();
    同步场景自变量();
    刷新行动选项();
  });
  eventOn(
    '人妻公寓:场景剧情准备状态',
    async (载荷: { 进行中?: boolean; 标题?: string; 目标场景?: string; 显示提示?: boolean }) => {
      const 本次序号 = ++场景剧情准备事件序号;
      if (!载荷?.进行中) {
        try {
          await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
        } catch {
          /* store 未带 pull 时靠轮询兜底；临时锁仍在本次序号复核后释放 */
        }
        await nextTick();
        if (本次序号 !== 场景剧情准备事件序号) return;
        场景剧情准备锁.value = null;
        同步场景自变量();
        return;
      }
      场景剧情准备锁.value = {
        标题: String(载荷.标题 ?? '正在触发场景剧情'),
        目标场景: String(载荷.目标场景 ?? ''),
      };
      // 准备窗口发生在业务 await 与持久活动票之间；立即收起所有可改状态的旧弹窗，
      // 防止玩家在商店、背包、监控或地图的陈旧按钮上并发提交第二笔业务。
      显示地图.value = false;
      显示商店.value = false;
      显示背包.value = false;
      显示监控.value = false;
      选中门牌.value = null;
      CG图库门牌.value = null;
      垃圾选择开.value = false;
      读信门牌.value = null;
      if (载荷.显示提示 !== false) {
        弹提示(`正在触发「${场景剧情准备锁.value.标题}」，请勿退出或切换当前场景。`, 4200);
      }
    },
  );
  eventOn('人妻公寓:生成开始', () => {
    场景剧情准备事件序号 += 1;
    场景剧情准备锁.value = null;
    // 脚本侧发起的回合(查看监控等)也要锁输入+亮书写态；重要反馈由发送中门暂时隐藏，结束后继续展示。
    // “保留最后有效流”只能发生在同一次生成内，绝不把上一回合正文带进新 generation。
    const 流式边界 = 当前预设流式边界();
    流式预期正文标签 = 流式边界.期望正文标签;
    流式等待思维闭标签 = 流式边界.等待思维闭标签;
    流式段.value = [];
    失败残稿段.value = [];
    发送中.value = true;
    运行阶段.value = '正在准备本回合';
    // 脚本忙门会拒绝并行业务；界面同时收起已经打开的旧弹窗，避免玩家点击后只收到失败提示。
    显示地图.value = false;
    显示商店.value = false;
    显示背包.value = false;
    显示监控.value = false;
    开始生成计时();
    if (静音会议中.value) 同步静音会议界面();
  });
  eventOn('人妻公寓:变量重生成状态', (载荷: { 状态?: 变量重生成状态值 }) => {
    if (载荷?.状态) 变量重生成状态.value = 载荷.状态;
  });
  eventOn('人妻公寓:变量重生成开始', () => {
    发送中.value = true;
    变量重生成状态.value = '进行中';
    运行阶段.value = '正在重新生成变量';
    显示地图.value = false;
    显示商店.value = false;
    显示背包.value = false;
    显示监控.value = false;
    流式段.value = [];
    开始生成计时();
  });
  eventOn(
    '人妻公寓:变量重生成结束',
    async (载荷: { 成功?: boolean; 取消?: boolean; 状态?: 变量重生成状态值; 提示?: string }) => {
      停止生成计时();
      发送中.value = false;
      运行阶段.value = '';
      流式段.value = [];
      变量重生成状态.value = 载荷?.状态 ?? (载荷?.成功 ? '已完成' : '可用');
      if (载荷?.成功) {
        await 取卷轴();
        try {
          await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
        } catch {
          /* store 未带 pull 时靠轮询兜底 */
        }
        await nextTick();
        刷新在场();
      }
      if (载荷?.提示) 弹提示(载荷.提示, 载荷.成功 ? 3600 : 5200);
    },
  );
  eventOn('人妻公寓:失败残稿', (文本: string) => {
    const 净文 = 提取正文舞台文本(文本);
    失败残稿段.value = 净文
      ? 净文
          .split(/\n+/)
          .map(段 => 段.trim())
          .filter(Boolean)
      : [];
  });
  eventOn('人妻公寓:流式', (文本: string) => {
    if (!运行阶段.value.startsWith('数据库')) 运行阶段.value = 'AI正在生成正文';
    // 已知预设正文封套时，封套出现前保持空白，避免 assistant prefill 后的裸思维链短暂泄露。
    const 当前净文 = 流式段.value.join('\n');
    const 净文 = 更新有效流式正文(
      当前净文,
      提取正文舞台文本(文本, {
        期望正文标签: 流式预期正文标签,
        等待思维闭标签: 流式等待思维闭标签,
        流式: true,
      }),
      内容 => 内容,
    );
    流式段.value = 净文
      ? 净文
          .split(/\n+/)
          .map(s => s.trim())
          .filter(Boolean)
      : [];
    void 滚到底();
  });
  eventOn('人妻公寓:运行阶段', (阶段: string) => {
    运行阶段.value = typeof 阶段 === 'string' ? 阶段 : '';
  });
  eventOn('人妻公寓:时间推进结束', (成功: boolean) => {
    时间撤销刷新版本.value += 1;
    if (成功) return; // 成功路径由“回合完成”统一拉取新时钟和地图。
    流式预期正文标签 = null;
    流式等待思维闭标签 = false;
    发送中.value = false;
    运行阶段.value = '';
    同步场景自变量();
    try {
      (store as unknown as { pull?: () => void }).pull?.();
    } catch {
      /* store 未带 pull 时靠轮询兜底 */
    }
  });
  eventOn('人妻公寓:CG回合信号', (信号: CG回合信号) => {
    // 《最后一笔》H3成功后由普通201亲密舞台接管。横向DIV-07只负责目标选择，
    // 不能继续作为“可恢复遮挡”压住H3本楼已经成立的竖向普通／孕肚CG。
    if (
      当前家庭计划CG.value?.来源 === '许曼君离婚' &&
      String(信号?.行动 ?? '').includes('【许曼君离婚H3】')
    ) {
      当前家庭计划CG.value = null;
    }
    // 荣耀洞/医院是语义硬隔离，普通成人 CG 永久丢弃；借种、生产、家庭计划事件图只是
    // 临时视觉遮挡，保留遮挡期间最新信号，最后一帧关闭后再恢复，不能无声吞掉。
    const 阻塞 = 荣耀洞图.value || 当前房间.value === '医院' ? '硬隔离' : 当前事件CG.value ? '可恢复遮挡' : '无';
    const 交接结果 = 接收CG信号(成人CG信号交接, 信号, 阻塞);
    if (交接结果 !== '立即处理') {
      清空当前成人CG();
      最近CG信号 = null;
      return;
    }
    处理CG回合信号(信号);
  });
  eventOn('人妻公寓:家庭计划CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '家庭计划' };
  });
  eventOn('人妻公寓:不再留门CG', (载荷: { 文件: string; 实例: string; 聊天ID: string }) => {
    const 通知身份 = 捕获客户端时间线身份();
    if (!载荷?.文件 || 载荷.聊天ID !== 通知身份.聊天ID) return;
    try {
      // 提交后的通知可能早于 Store 轮询；先只读同步，再按当前时间线与场景验收。
      if (!store.pull() || !同步场景自变量()) return;
    } catch (e) {
      console.warn('[人妻公寓客户端] 《不再留门》画面通知同步失败:', e);
      return;
    }
    if (!客户端时间线仍有效(通知身份)) return;
    if (!不再留门CG允许(data.value, 载荷.文件, 载荷.实例, 当前房间.value) || !不再留门图片(载荷.文件)) return;
    清空当前成人CG(); 当前生产CG.value = null; 清空借种CG序列(); 清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 标题: 不再留门CG标题(载荷.文件), 来源: '不再留门' };
  });
  eventOn('人妻公寓:第二机位CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '第二机位' };
  });
  eventOn('人妻公寓:回国CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '回国' };
  });
  eventOn('人妻公寓:双重继承CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '双重继承' };
  });
  eventOn('人妻公寓:302亲密开场CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件 || !共居302亲密开场图(载荷.文件)) return;
    // 专属开场只在上层短暂覆盖；收起后继续显示同一成功首楼已选中的普通亲密CG。
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '302亲密开场' };
  });
  eventOn('人妻公寓:许曼君分居CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '许曼君分居' };
  });
  eventOn('人妻公寓:安若妍换掉CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件) return;
    const 画面: 家庭计划CG载荷 = { ...载荷, 来源: '安若妍换掉' };
    if ([当前家庭计划CG.value, ...安若妍换掉CG队列.value].some(item => item?.来源 === '安若妍换掉' && item.文件 === 画面.文件)) return;
    if (!安若妍换掉CG覆盖普通场次(画面.文件)) 清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    if (当前家庭计划CG.value?.来源 === '安若妍换掉') 安若妍换掉CG队列.value.push(画面);
    else { 清空安若妍不必停CG队列(); 当前家庭计划CG.value = 画面; }
  });
  eventOn('人妻公寓:安若妍不必停CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件 || !安若妍不必停图片(载荷.文件)) return;
    const 画面: 家庭计划CG载荷 = { ...载荷, 来源: '安若妍不必停' };
    const 已排入 = [当前家庭计划CG.value, ...安若妍不必停CG队列.value].some(
      项 => 项?.来源 === '安若妍不必停' && 项.文件 === 画面.文件,
    );
    if (已排入) return;
    // H6—H9只在上层遮挡普通亲密CG；关闭最后一帧后必须恢复遮挡期间最新的普通画面。
    if (!安若妍不必停CG覆盖普通亲密(画面.文件)) 清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    if (当前家庭计划CG.value?.来源 === '安若妍不必停') 安若妍不必停CG队列.value.push(画面);
    else {
      清空安若妍不必停CG队列();
      当前家庭计划CG.value = 画面;
    }
  });
  eventOn('人妻公寓:许曼君离婚CG', (载荷: 家庭计划CG载荷) => {
    if (!载荷?.文件 || !许曼君离婚图片(载荷.文件)) return;
    清空当前成人CG();
    当前生产CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前家庭计划CG.value = { ...载荷, 来源: '许曼君离婚' };
    if (/^XMJ-DIV-1[1-3]$/u.test(载荷.文件)) 触发离婚结果白闪();
  });
  eventOn('人妻公寓:生产CG', (载荷: 生产CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前家庭计划CG.value = null;
    清空借种CG序列();
    清空安若妍不必停CG队列();
    当前生产CG.value = 载荷;
  });
  eventOn('人妻公寓:借种CG', (载荷: 借种CG载荷) => {
    if (!载荷?.文件) return;
    清空当前成人CG();
    当前家庭计划CG.value = null;
    清空安若妍不必停CG队列();
    当前生产CG.value = null;
    显示借种CG序列([载荷, ...(载荷.后续 ?? [])]);
  });
  eventOn('人妻公寓:回合完成', async (选项?: 回合完成正文选项) => {
    场景剧情准备锁.value = null;
    停止生成计时();
    try {
      清除待恢复行动();
      待重试行动.value = '';
      失败行动.value = '';
      取消后自动重试.value = false;
      流式段.value = [];
      失败残稿段.value = [];
      流式预期正文标签 = null;
      流式等待思维闭标签 = false;
      重置录像带界面();
      处理静音会议回合完成前();
      同步场景自变量(); // 回档把 _场景 清空后 UI 必须跟着回楼道(审计 C2)
      清理越界成人CG(); // 回档也走本事件收口,被抹掉楼层上的成人画面一并退场(审计 M10)
      正文幕归属状态.value = 应用回合完成正文幕(正文幕归属状态.value, 当前房间.value, 选项);
      // 先同步消息历史，再刷新 MVU；时间事务必须等新时钟真正 pull 完成后才能重新点按钮。
      await 取卷轴();
      刷新可重掷();
      try {
        await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
      } catch {
        /* store 未带 pull 时靠轮询兜底 */
      }
      await nextTick();
      刷赴约();
      刷新在场();
      刷新行动选项();
      刷新偷窥待选();
      同步静音会议界面();
      const 后续场景剧情 = 场景剧情状态.value;
      if (
        后续场景剧情 &&
        !后续场景剧情.活动 &&
        后续场景剧情.目标场景 !== null &&
        后续场景剧情.可在当前场景开始(当前房间.value)
      ) {
        // 前一回合的生成租约会在当前事件退栈后释放；下一帧再尝试，确保同地点后续票逐张连续演出。
        安排客户端延迟(() => eventEmit('人妻公寓:检查场景剧情', 当前房间.value || '楼道'), 0);
      }
      eventEmit('人妻公寓:查询变量重生成状态');
    } finally {
      发送中.value = false;
      运行阶段.value = '';
    }
  });
  eventOn('人妻公寓:隔离事件完成', async (载荷?: { 类型?: string }) => {
    流式预期正文标签 = null;
    流式等待思维闭标签 = false;
    发送中.value = false;
    运行阶段.value = '';
    停止生成计时();
    流式段.value = [];
    同步场景自变量(); // 隔离撤回会把 _场景 恢复成事件前旧值(审计 C2)
    清理越界成人CG(); // 撤回删楼后同样不得残留成人画面(审计 M10)
    // 撤回物理删除了刚才的独立演出；客户端没有足够的持久凭据证明存活旧楼属于当前房间，
    // 因而只能作废当前幕，不能仅凭恢复后的房间名把旧正文冒充成这一条时间线的新幕。
    正文幕归属状态.value =
      载荷?.类型 === '撤回' ? 作废正文幕归属(正文幕归属状态.value) : 创建正文幕归属(当前房间.value);
    await 取卷轴();
    刷新可重掷();
    try {
      await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
    } catch {
      /* store 未带 pull 时靠轮询兜底 */
    }
    await nextTick();
    刷赴约();
    刷新在场();
    刷新行动选项();
    刷新偷窥待选();
    刷新录像带V4界面();
  });
  eventOn('人妻公寓:回合失败', async (原因: string) => {
    场景剧情准备锁.value = null;
    // 先维持输入/移动锁，等消息、MVU 与场景事务重新拉齐后再开放界面；否则活动剧情
    // 刚失败的瞬间会短暂露出“离开”按钮，让玩家抢在事务卡刷新前逃离原场景。
    运行阶段.value = '';
    停止生成计时();
    处理静音会议回合失败前();
    // 互动事件已经失败，持久阶段仍是可重试真值；本地“已接通”画面、连点数与 5 秒窗必须作废。
    重置录像带界面();
    同步场景自变量(); // 监控回合失败时脚本已把 _场景 回滚,画面跟着回原位(审计 C4)
    const 待重试 = 待重试行动.value.trim() || 读取待恢复行动();
    const 将自动重试 = 取消后自动重试.value && !!待重试;
    处理静音会议自由回合失败(将自动重试);
    if (待重试) 失败行动.value = 待重试;
    待重试行动.value = '';
    流式段.value = [];
    流式预期正文标签 = null;
    流式等待思维闭标签 = false;
    偷窥待选.value = null; // 先收起失败拍的本地卡；重拉后以脚本持久挂起为准。
    // 回合失败=这一轮没发生,是提示不是事故——走可消散 toast,不占常驻错误横幅(2026-07-17 用户反馈)
    if (!原因.startsWith('已取消')) {
      const 活动剧情 = data.value.系统._场景剧情事务;
      弹提示(
        活动剧情.id
          ? `「${活动剧情.标题 || '当前场景剧情'}」的触发结果已经保存，但正文没有完成：${原因}。请留在原场景重试。`
          : `回合失败,这一轮没有发生:${原因}`,
        6000,
      );
    }
    // 引擎只在临时楼删除与 chat 快照恢复完成后广播失败；这里仍完整重拉
    // 消息/MVU/在场三路真值，不能保留生成期间 store 曾观察到的临时 assistant 快照。
    try {
      await 取卷轴();
      刷新可重掷();
      try {
        await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
      } catch {
        /* store 未带 pull 时靠轮询兜底 */
      }
      await nextTick();
      刷赴约();
      刷新在场();
      刷新行动选项();
      // 监控生成失败时脚本已清账，结果仍为空；若只是答案提交失败，持久挂起仍在并在这里恢复。
      刷新偷窥待选();
      刷新录像带V4界面();
    } finally {
      发送中.value = false;
    }
    if (将自动重试) {
      取消后自动重试.value = false;
      // 等回滚后的消息、MVU 与 Vue 画面都重新对齐，再重发原行动。
      安排客户端延迟(() => {
        失败行动.value = '';
        if (场景剧情活动.value) eventEmit('人妻公寓:继续场景剧情');
        else 重发已选行动(待重试);
      }, 0);
    } else {
      取消后自动重试.value = false;
    }
  });
  eventOn('人妻公寓:已重开', () => {
    清除待恢复行动();
    // 楼层与过程变量已清；这里只重建游戏 iframe 的 UI。变量 API 保存在父页 extensionSettings，
    // 不属于聊天/新局数据，重开不得清空，也不需要重新打开 MVU 面板或读取模型来激活。
    window.location.reload();
  });
  eventOn('人妻公寓:监控回合', () => {
    // 查看入口已经成功回到302；这里只按宿主真值同步画面，不能再发起一次未经等待的移动。
    同步场景自变量();
  });
  eventOn('人妻公寓:录像带V4状态', async () => {
    try {
      await Promise.resolve((store as unknown as { pull?: () => void | Promise<void> }).pull?.());
    } catch {
      /* 轮询仍会兜底；VTR正文只读当前聊天的专用日志。 */
    }
    await nextTick();
    同步场景自变量();
    刷新录像带V4界面();
    if (录像带V4中.value) {
      显示地图.value = false;
      显示商店.value = false;
      显示背包.value = false;
      显示监控.value = false;
      显示史册.value = false;
      选中门牌.value = null;
      CG图库门牌.value = null;
      清空当前成人CG();
      当前家庭计划CG.value = null;
      当前生产CG.value = null;
      清空借种CG序列();
      清空安若妍不必停CG队列();
    }
  });
  eventOn('人妻公寓:特殊场景状态', () => {
    try {
      (store as unknown as { pull?: () => void }).pull?.();
    } catch {
      /* 轮询仍会兜底 */
    }
    nextTick(同步静音会议界面);
  });
  eventOn('人妻公寓:手机状态', (状: { 未读?: boolean }) => {
    时间撤销刷新版本.value += 1;
    手机未读.value = !!状?.未读;
    eventEmit('人妻公寓:同步孕产微信已读');
    eventEmit('人妻公寓:同步家庭计划微信已读');
    刷赴约(); // 约出来是纯手机操作不产楼,靠这条通知让地图位置即时跟上
    if (当前房间.value) {
      在场.value = {
        焦点: 可见门牌.value.filter(m => 妻在玩家身边(m)),
        在场: [],
      };
    }
  });
  eventOn('人妻公寓:手机收起', async () => {
    时间撤销刷新版本.value += 1;
    // 开手机时替玩家退过真全屏,收起就送回去;收起点按=用户手势,同源iframe吃得到激活态
    if (!收手机回全屏) return;
    收手机回全屏 = false;
    if (document.fullscreenElement ?? (document as 全屏文档).webkitFullscreenElement) return;
    try {
      await 进真全屏();
    } catch (e) {
      console.warn('[人妻公寓客户端] 收手机自动回全屏被浏览器拒绝(留在窗口态):', e);
    }
  });
  eventOn('人妻公寓:提示', (消息: string) => {
    处理静音会议提示();
    const 文本 = typeof 消息 === 'string' ? 消息.trim() : '';
    // 地图行动卡开着:结果以"线索卡"翻出(动画),不走 toast(组件内守 open+房卡)
    if (文本 && !地图弹窗.value?.显示结果(文本)) {
      // 连续结算可能同步发出多条【】提示；按 FIFO 去重入队，当前卡未收下时后续项不得覆盖它。
      if (文本.startsWith('【')) 拾获卡队列.value = 追加拾获提示(拾获卡队列.value, 文本);
      else 弹提示(文本);
    }
    // 侦探/商店操作是纯 UI 回合(不产楼):软计数即时刷新,store 拉新(监控列表是 computed 自动跟)
    刷新偷窥待选();
    try {
      (store as unknown as { pull?: () => void }).pull?.();
    } catch {
      /* store 未带 pull 时靠轮询兜底 */
    }
  });

  // 恢复场景(刷新页面/重开酒馆后仍在原房间)
  const 场景 = _.get(getVariables({ type: 'chat' }), '_场景') as 场景聊天状态 | null;
  当前房间.value = 场景?.房间id ?? null;
  已破门进入.value = !!场景?.非法进入;
  本次入房由头已用.value = !!场景?.由头已用;
  正文幕归属状态.value = 创建正文幕归属(当前房间.value); // 刷新恢复:已有正文与选项视为当前场景的
  try {
    进房末楼.value = 场景?.进房末楼 ?? getLastMessageId();
  } catch {
    进房末楼.value = 0;
    本次入房由头已用.value = false;
  }
  刷赴约();
  同步静音会议界面();

  // 恢复界面偏好 + media/fullscreen 监听 + 移动端默认 CSS 画幅（useUIPrefs 单例统一初始化）
  初始化();
  eventEmit('人妻公寓:查询变量重生成状态');
  eventEmit('人妻公寓:同步孕产微信已读');
  eventEmit('人妻公寓:同步家庭计划微信已读');

  // 脚本心跳检测
  const 心跳tick = () => {
    try {
      const _top = (window.parent ?? window) as unknown as { sessionStorage?: Storage };
      const beat = Number(_top.sessionStorage?.getItem?.('人妻公寓_脚本心跳') ?? 0);
      脚本存活.value = beat > 0 && Date.now() - beat < 15000;
    } catch {
      脚本存活.value = true; // 跨域读不到就不误报
    }
  };
  安排客户端延迟(心跳tick, 3000);
  心跳timer = setInterval(心跳tick, 5000);
});

onUnmounted(() => {
  销毁();
  // eventOn 只会在整个 iframe 关闭时自动卸载；Vue/HMR 重挂载仍在同一 iframe，必须主动清空旧回调。
  eventClearAll();
  clearInterval(心跳timer);
  clearInterval(生成等待timer);
  clearTimeout(离婚结果白闪timer);
  if (离婚结果白闪帧 !== undefined) cancelAnimationFrame(离婚结果白闪帧);
  释放界面事务提交();
  window.clearInterval(原生弹窗轮询);
  清空客户端延迟任务();
  for (const 视口 of 键盘视口们) {
    视口.removeEventListener('resize', 让输入露出);
    视口.removeEventListener('scroll', 让输入露出);
  }
  键盘视口们.length = 0;
});
</script>

<style scoped>

.play-area { display: flex; flex: 1; flex-direction: column; min-height: 0; }
.play-sidebar { display: contents; }
.play-sidebar > :deep(.aux-disclosure) { margin-top: 4px; }
/* 辅助入口横向共用高度；展开内容覆盖舞台并独立滚动，收起不会改动任何业务锁。 */
.stage-tools { position: relative; display: flex; flex: none; flex-wrap: wrap; gap: 4px; margin-top: 4px; min-width: 0; }
.stage-tools:empty { display: none; }
.stage-tools > :deep(.aux-disclosure), .stage-tools > :deep(.in-room-acts), .stage-tools > :deep(.option-drawer) { position: static; flex: 1 1 160px; min-width: 0; margin: 0; }
.stage-tools :deep(.drawer-handle), .stage-tools :deep(.option-drawer-handle) { min-height: 44px; margin-top: 0; padding: 7px 10px; }
.stage-tools :deep(.drawer-panel), .stage-tools :deep(.option-drawer-panel) { z-index: 28; }
.stage-tools :deep(.handle-label) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stage-tools > .peep-card { flex-basis: 100%; max-height: min(40dvh, 300px); overflow-y: auto; }
.stage-tools .peep-head { position: sticky; top: 0; background: var(--paper-card); }
.stage-tools .peep-collapse { flex: none; min-height: 44px; }
.page > :deep(.aux-disclosure) { margin-top: 4px; }
.page > :deep(.aux-disclosure) .todo-bar { flex-wrap: wrap; }

.mobile-fullscreen-cta {
  display: none;
}

@media (max-width: 540px) {
  .mobile-fullscreen-cta {
    display: grid;
    position: fixed;
    z-index: 120;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(88vw, 360px);
    min-height: 116px;
    padding: 13px 18px;
    border: 2px solid rgba(255, 255, 255, 0.9);
    border-radius: 18px;
    background: linear-gradient(135deg, #8e5270, #4b385f);
    color: #fff;
    box-shadow:
      0 10px 34px rgba(21, 10, 26, 0.48),
      inset 0 1px 0 rgba(255, 255, 255, 0.22);
    grid-template-columns: 30px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    font-family: inherit;
  }
  .mobile-fullscreen-cta :deep(svg) {
    width: 30px;
    height: 30px;
    flex: none;
  }
  .mobile-fullscreen-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 4px;
    text-align: left;
  }
  .mobile-fullscreen-cta b {
    font-size: 17px;
    line-height: 1.2;
  }
  .mobile-fullscreen-cta small {
    font-size: 11px;
    line-height: 1.35;
    color: rgba(255, 255, 255, 0.82);
  }
  .mobile-fullscreen-actions {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .mobile-fullscreen-actions button {
    min-height: 44px;
    padding: 7px 9px;
    border: 1px solid rgba(255, 255, 255, 0.72);
    border-radius: 10px;
    color: #fff;
    font: 700 12px/1.2 inherit;
    cursor: pointer;
  }
  .mobile-fullscreen-primary {
    background: rgba(255, 255, 255, 0.2);
  }
  .mobile-fullscreen-window {
    background: transparent;
  }
}
/* ═══════════════════════════════════════════════════════════════
   学マス系流行日系(2026-07-16 用户给样「初星育成」前端解析定调)
   语法:暖白渐变底(global.css)/玻璃白卡大圆角软影/荧光粉·天蓝·柠黄
   点色/mono kicker 小标/hero 三色渐变(粉→蓝→黄)/悬停上浮+彩色辉光
   ═══════════════════════════════════════════════════════════════ */

/* ── 画框:场景即背景(渐变+格纸在 global),组件各自成玻璃卡 ── */

.apt {
  box-sizing: border-box;
  height: var(--frame-h, 620px);
  padding: 8px;
}

.page {
  position: relative;
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 8px 12px 10px;
}

.err {
  white-space: pre-wrap;
  word-break: break-all;
  background: #fdeeec;
  color: #a4423a;
  border: 1px solid var(--red);
  border-radius: 10px;
  padding: 6px 8px;
  margin-bottom: 8px;
  font-size: 0.75em;
}

/* ── kicker + 题头(初星签名:mono 小标 + 粗黑标题 + 三色渐变短杠) ── */

.ui-kicker {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
  text-transform: uppercase;
}

.masthead {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: center;
  font-size: 1.12em;
  font-weight: 900;
  letter-spacing: 0.34em;
  text-indent: 0.34em;
  color: var(--ink);
  padding: 0 0 6px;
  margin-bottom: 6px;
  position: relative;
}

.masthead::after {
  content: '';
  position: absolute;
  bottom: 2px;
  left: 50%;
  transform: translateX(-50%);
  width: 52px;
  height: 4px;
  border-radius: 3px;
  background: linear-gradient(130deg, #ff8ab9, #4ab7ff 46%, #ffd24f);
}

.masthead.ending {
  color: var(--red);
}

.hint {
  font-size: 0.8em;
  color: var(--ink-soft);
  margin: 4px 0;
}

.center {
  text-align: center;
}

.heartbeat {
  flex: none;
  font-family: var(--font-mono);
  font-size: 0.68em;
  color: var(--green);
  text-align: center;
  margin-top: auto;
}

.heartbeat.dead {
  color: var(--red);
}

/* ── 按钮:白玻璃胶囊,悬停上浮+辉光;rite=粉色主按钮 ── */

.btn {
  padding: 6px 18px;
  font-family: inherit;
  font-size: 0.92em;
  font-weight: 600;
  color: var(--ink);
  background: var(--glass);
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  box-shadow: 0 2px 8px rgba(30, 26, 38, 0.08);
  cursor: pointer;
  transition:
    transform var(--motion-base) ease,
    box-shadow var(--motion-base) ease,
    border-color var(--motion-base) ease,
    background var(--motion-base) ease;
}

.btn:hover:not(:disabled) {
  transform: translateY(-2px);
  border-color: rgba(38, 169, 244, 0.6);
  box-shadow: 0 8px 20px rgba(38, 169, 244, 0.22);
}

.btn:active:not(:disabled) {
  transform: translateY(0);
}

.btn:focus-visible {
  outline: 2px solid var(--focus-ring-color);
  outline-offset: 2px;
}

.btn:disabled {
  opacity: 0.42;
  cursor: default;
}

.btn.mini {
  padding: 2px 9px;
  font-size: 0.78em;
}

.btn.rite {
  align-self: center;
  padding: 8px 32px;
  font-size: 0.95em;
  letter-spacing: 0.16em;
  color: #fff;
  background: linear-gradient(180deg, #ff6cab, #ff4f9a);
  border-color: rgba(255, 79, 154, 0.5);
  box-shadow: 0 8px 22px rgba(255, 79, 154, 0.35);
}

.btn.rite:hover:not(:disabled) {
  border-color: rgba(255, 79, 154, 0.85);
  box-shadow: 0 12px 26px rgba(255, 79, 154, 0.42);
}

/* ── 计数条:玻璃卡里的一排 chip ── */

.meta-row {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  justify-content: center;
  padding: 5px 8px;
  margin-bottom: 7px;
  background: var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: var(--radius);
  box-shadow: var(--card-shadow);
  backdrop-filter: blur(6px);
}

.meta-row > span:not(.meta-btns) {
  padding: 2px 10px;
  border: 1px solid var(--line-soft);
  background: #fff;
  border-radius: 999px;
  font-size: 0.76em;
  font-weight: 700;
  color: var(--ink-soft);
}

.meta-row .hot {
  color: #fff !important;
  background: var(--red) !important;
  border-color: var(--red) !important;
}

.meta-btns {
  display: inline-flex;
  gap: 5px;
  margin-left: 4px;
}

/* ── 头像行:白圈圆徽,焦点粉圈辉光 ── */

.avatar-row {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  justify-content: center;
  margin-bottom: 6px;
}

.avatar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  cursor: pointer;
  opacity: 0.45;
  filter: saturate(0.3);
  transition: all 0.25s;
}

.avatar.focus,
.avatar.ambient {
  opacity: 1;
  filter: none;
}

.avatar-glyph {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 2px solid #fff;
  background: linear-gradient(160deg, #ffe3ee, #ffd0e2);
  color: #d4407a;
  font-size: 1.15em;
  font-weight: 800;
  box-shadow: 0 3px 10px rgba(30, 26, 38, 0.16);
}

.avatar.ambient .avatar-glyph {
  border-color: rgba(255, 79, 154, 0.52);
  box-shadow:
    0 0 0 1px rgba(255, 79, 154, 0.08),
    0 3px 12px rgba(255, 79, 154, 0.2);
}

.avatar.focus .avatar-glyph {
  border-color: var(--pink);
  box-shadow: 0 4px 14px rgba(255, 79, 154, 0.4);
  animation: avatar-bounce 0.4s ease;
}

.scene-choice-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: .5rem; width: 100%; }
.scene-choice-tile.btn { min-height: 44px; white-space: normal; padding: .6rem .85rem; text-align: left; }
/* 冷落余波优先覆盖位置辉光；离场仍保留原透明度，避免把冷落误认成“正在现场”。 */
.avatar.neglect-pending .avatar-glyph {
  border-color: #596bb9;
  box-shadow:
    0 0 0 2px rgba(89, 107, 185, 0.18),
    0 0 16px rgba(89, 107, 185, 0.48);
}

.avatar.neglect-soothing .avatar-glyph {
  border-color: #a96819;
  box-shadow:
    0 0 0 2px rgba(169, 104, 25, 0.16),
    0 0 15px rgba(169, 104, 25, 0.42);
}

/* 只有微信告知真正落库后才出现；玫瑰金外圈覆盖冷落色，但不改变在场/离场透明度。 */
.avatar.pregnant .avatar-glyph {
  border-color: #d58a93;
  box-shadow:
    0 0 0 2px rgba(213, 138, 147, 0.2),
    0 0 18px rgba(224, 143, 153, 0.56),
    0 3px 12px rgba(109, 61, 70, 0.2);
}

@keyframes avatar-bounce {
  40% {
    transform: translateY(-3px);
  }
}

/* 头像图版本(AI 生成素材;加载失败回退首字圆徽) */
.avatar-glyph.img {
  object-fit: cover;
  object-position: top;
  background: linear-gradient(160deg, #fff4f9, #ffe3ee);
}

.avatar-name {
  font-size: 0.78em;
  color: var(--ink-soft);
}

.avatar.focus .avatar-name {
  color: var(--pink);
  font-weight: 700;
}

/* ── 待办条:柠黄便签 ── */

.todo-bar {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 12px;
  font-size: 0.73em;
  color: var(--ink-soft);
  background: #fff9e2;
  border: 1px solid rgba(255, 202, 53, 0.55);
  border-radius: 10px;
  padding: 4px 10px;
  margin-bottom: 6px;
}

.todo-item.done {
  color: var(--green);
  text-decoration: line-through;
}

.todo-bar .btn {
  margin-left: auto;
}

/* ── 卷轴:玻璃阅读卡(正文用衬线,小说质感) ── */

/* 正文舞台(rq0.14 立绘分层):背景四层与边框在 wrap,立绘 z1 钉右下,滚动层 z2 浮最上 */
.story-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 四层:氛围色渐变 > 薄纱(背景放开看,可读性交给正文磨砂垫板) > 地点背景图(素材) > 玻璃底(图挂了的兜底) */
  background:
    linear-gradient(
      180deg,
      rgba(var(--sc-a, 165, 175, 195), 0.14),
      rgba(var(--sc-b, 205, 215, 230), 0.05) 42%,
      transparent 72%
    ),
    linear-gradient(rgba(255, 250, 245, 0.32), rgba(255, 250, 245, 0.42)),
    var(--scene-img, none) var(--scene-pos, center) / var(--scene-size, cover) no-repeat,
    var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: var(--radius);
  box-shadow: var(--card-shadow);
  backdrop-filter: blur(6px);
  transition: background 0.5s ease;
}

.story-wrap.story-divorce-flash::after {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  background: #fff;
  content: '';
  animation: divorce-result-flash 0.36s cubic-bezier(0.16, 1, 0.3, 1) both;
}

@keyframes divorce-result-flash {
  0% { opacity: 0; }
  18% { opacity: 0.82; }
  100% { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .story-wrap.story-divorce-flash::after {
    display: none;
    animation: none;
  }
}

/* 展开亲密管理时，正文舞台可能只剩一个 48px 底栏高；允许抽屉从舞台底边向上覆盖，
   而不是继承残余高度后被 overflow:hidden 裁成不可点击的窄缝。 */
.story-wrap.story-intimacy-open {
  overflow: visible;
}

.story-wrap.story-intimacy-open .intimacy-stage-dock {
  top: auto;
  height: min(260px, calc(100dvh - 24px));
}

.story-wrap.story-special-interaction {
  background: #0d1117;
}

/* 母亲视频终幕：与小手机读取同一CG，但主舞台只保留暗化、柔化的氛围层。 */
.mother-video-lock-note {
  margin: 8px 0;
  padding: 9px 12px;
  border: 1px solid rgba(123, 173, 220, 0.34);
  border-radius: 10px;
  background: rgba(20, 29, 42, 0.82);
  color: #dcecff;
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
  letter-spacing: 0.02em;
  box-shadow: 0 4px 16px rgba(4, 10, 18, 0.18);
}

.story-wrap.story-mother-video {
  background: #14161c;
}

.mother-video-stage {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background: #14161c;
}

.mother-video-stage img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 42%;
  filter: blur(8px) brightness(0.44) saturate(0.78);
  transform: scale(1.06);
}

.mother-video-stage::after {
  position: absolute;
  inset: 0;
  content: '';
  background:
    linear-gradient(90deg, rgba(13, 15, 21, 0.62), rgba(13, 15, 21, 0.22) 42%, rgba(13, 15, 21, 0.42)),
    linear-gradient(180deg, rgba(10, 12, 17, 0.18), rgba(10, 12, 17, 0.54));
}

/* 成人CG：窄窗单图、宽桌面最多双图。两槽等权 contain；余白由首图统一模糊铺底。 */
.adult-cg-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: rgba(12, 10, 16, 0.94);
}

.adult-cg-stage::before {
  position: absolute;
  inset: -28px;
  content: '';
  background: var(--adult-cg-img) center / cover no-repeat;
  filter: blur(22px) brightness(0.42) saturate(0.82);
  transform: scale(1.08);
}

.adult-cg-stage::after {
  position: absolute;
  inset: 0;
  content: '';
  background: linear-gradient(90deg, rgba(8, 7, 12, 0.22), transparent 28% 72%, rgba(8, 7, 12, 0.22));
}

.adult-cg-grid {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  box-sizing: border-box;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
}

.adult-cg-frame {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.adult-cg-stage img {
  /* 脱离 grid 的固有尺寸计算：每张竖图都以自己的等权槽位为完整 contain 画框。 */
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center;
  filter: drop-shadow(0 10px 28px rgba(0, 0, 0, 0.42));
}

.adult-cg-frame.loading img {
  opacity: 0;
}

@media (min-width: 760px) {
  .adult-cg-stage-double .adult-cg-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(8px, 1.1vw, 14px);
    padding: 0 clamp(6px, 0.8vw, 10px);
  }
}

/* 纯画面欣赏(正文隐藏)+成人CG:仅两者同时成立才把 CG 提到亲密底栏(z12)之上完整展示,
   恢复按钮同步提到 CG 之上保证显示正文按钮仍可点;恢复正文后 class 消失,dock/抽屉原样回来,不卸载不重置 */
.story-wrap.story-adult-cg.story-visual-only .adult-cg-stage {
  z-index: 20;
}

.story-wrap.story-adult-cg.story-visual-only .story-hide-btn {
  z-index: 21;
}

/* 立绘槽负责定位与裁边；图片只按槽高等比缩放。这样同场角色不会因透明画布宽度不同被 contain 二次缩矮。 */
.portrait-slot {
  position: absolute;
  left: var(--portrait-desktop-left);
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  width: var(--portrait-desktop-width);
  height: var(--portrait-desktop-height);
  pointer-events: none;
  transition:
    left 0.35s ease,
    top 0.35s ease,
    width 0.35s ease,
    height 0.35s ease,
    opacity 0.35s ease;
}

.story-wrap.story-family-plan-portrait .portrait-slot {
  z-index: 2;
}

.portrait {
  flex: none;
  width: auto;
  height: 100%;
  max-width: none;
  max-height: none;
  pointer-events: none;
  filter: drop-shadow(0 0 1.2px rgba(255, 255, 255, 0.85)) drop-shadow(0 0 1.2px rgba(255, 255, 255, 0.85))
    drop-shadow(0 8px 20px rgba(20, 24, 40, 0.35));
}

/* 单人镜头略偏右，给左侧正文保留呼吸；仍处于自己的 78% 宽槽内。 */
.portrait-count-1 .portrait-slot {
  left: 22%;
  width: 78%;
  height: var(--portrait-desktop-height);
}

/* 荣耀洞件与背景共用同一张16:9舞台坐标：不能套普通人物槽，否则洞口接触点会随端宽漂移。 */
.portrait-slot-glory {
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.portrait-glory {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center;
}

/* 背景必须始终铺满正文舞台；contain 只属于上方的透明抠图件，不能传给背景层。 */
.story-glory {
  --scene-pos: center;
  --scene-size: cover;
}

:global(html.rq-dark) .portrait {
  filter: brightness(0.84) drop-shadow(0 0 1.2px rgba(255, 255, 255, 0.5)) drop-shadow(0 8px 20px rgba(0, 0, 0, 0.55));
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.story-hide-btn {
  position: absolute;
  top: 8px;
  right: 10px;
  z-index: 3;
  width: var(--control-icon-sm);
  height: var(--control-icon-sm);
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(4px);
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(20, 24, 40, 0.18);
  transition: transform var(--motion-fast) ease;
}

.story-hide-btn:hover {
  transform: translateY(-1px);
}

.story-hide-btn:focus-visible {
  outline: 2px solid var(--focus-ring-color);
  outline-offset: 2px;
}

:global(html.rq-dark) .story-hide-btn {
  background: rgba(30, 32, 46, 0.72);
  border-color: rgba(255, 255, 255, 0.2);
}

/* 转场横幅:gal 式地点閃卡 */
.loc-banner {
  position: absolute;
  top: 30%;
  left: 50%;
  z-index: 50;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  padding: 10px 30px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 999px;
  box-shadow: var(--shadow);
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.loc-banner b {
  font-size: 1.1em;
  font-weight: 900;
  letter-spacing: 0.3em;
  text-indent: 0.3em;
  color: var(--ink);
}

.db-running-banner {
  position: absolute;
  top: 12px;
  left: 50%;
  z-index: 70;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  width: max-content;
  max-width: calc(100% - 112px);
  padding: 9px 15px;
  border: 1px solid rgba(92, 185, 255, 0.42);
  border-radius: 14px;
  color: #eef8ff;
  background: rgba(18, 36, 58, 0.92);
  box-shadow: 0 8px 28px rgba(0, 18, 38, 0.34);
  backdrop-filter: blur(12px);
  pointer-events: none;
}

.db-running-banner > span:last-child {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.db-running-banner b {
  overflow: hidden;
  font-size: 0.86em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-running-banner small {
  opacity: 0.72;
  font-size: 0.7em;
}

.db-running-pulse {
  width: 10px;
  height: 10px;
  flex: none;
  border-radius: 50%;
  background: #62c5ff;
  box-shadow: 0 0 0 0 rgba(98, 197, 255, 0.5);
  animation: db-pulse 1.3s ease-out infinite;
}

@keyframes db-pulse {
  70% {
    box-shadow: 0 0 0 8px rgba(98, 197, 255, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(98, 197, 255, 0);
  }
}

@media (max-width: 720px) {
  .db-running-banner {
    top: 8px;
    max-width: calc(100% - 92px);
    padding: 8px 11px;
  }

  .db-running-banner small {
    display: none;
  }
}

.loc-flash-enter-active {
  animation: loc-in 0.3s cubic-bezier(0.34, 1.4, 0.64, 1);
}

.loc-flash-leave-active {
  transition: all 0.35s ease;
  opacity: 0;
  transform: translate(-50%, -8px);
}

@keyframes loc-in {
  from {
    opacity: 0;
    transform: translate(-50%, 14px) scale(0.92);
  }
  to {
    transform: translate(-50%, 0) scale(1);
  }
}

.story-entry {
  position: relative;
  margin-bottom: 8px;
  /* 磨砂垫板:背景图放开看,字浮在自己的可读底上(gal 文字框的卷轴版);浓度由设置滑杆控 */
  background: rgba(255, 252, 247, var(--entry-veil, 0.66));
  backdrop-filter: blur(3px);
  border-radius: 10px;
  padding: 4px 10px;
}

.story-player {
  color: var(--blue);
  font-size: 0.86em;
  font-weight: 600;
  margin: 6px 0;
  padding-left: 9px;
  border-left: 3px solid var(--blue);
  border-radius: 1px;
}

.narr {
  font-family: var(--font-prose);
  /* 字色三级:玩家自选 > 主题墨色(rq-dark 自动翻浅) */
  color: var(--prose-ink, var(--prose-default, var(--ink)));
  font-size: var(--prose-size, 0.9em);
  line-height: 1.85;
  margin: 5px 0;
  text-indent: 2em;
}

.entry-edit {
  position: absolute;
  top: -2px;
  right: 0;
  background: none;
  border: none;
  color: var(--ink-faint);
  opacity: 0;
  cursor: pointer;
  font-size: 0.85em;
  transition: opacity 0.2s;
}

.entry-prompt {
  position: absolute;
  z-index: 2;
  top: 1px;
  right: 27px;
  min-width: 56px;
  min-height: 28px;
  padding: 4px 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-sheet);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: max(11px, 0.66em);
  font-weight: 700;
  line-height: 1.35;
  opacity: 0;
  cursor: pointer;
  transition:
    opacity 0.2s,
    color 0.2s,
    border-color 0.2s,
    background 0.2s;
}

.entry-prompt::after {
  position: absolute;
  inset: -8px -4px;
  content: '';
}

.story-entry:hover .entry-edit,
.story-entry:hover .entry-prompt,
.entry-prompt:focus-visible {
  opacity: 1;
}

.entry-prompt:focus-visible {
  outline: 2px solid var(--field-focus);
  outline-offset: 2px;
}

.entry-prompt:hover {
  color: var(--ink);
  background: var(--blue-soft);
  border-color: color-mix(in srgb, var(--blue) 56%, var(--line));
}

@media (hover: none), (pointer: coarse) {
  .entry-prompt {
    opacity: 1;
  }
}

.edit-area {
  width: 100%;
  box-sizing: border-box;
  background: #fff;
  color: var(--ink);
  border: 1.5px solid var(--blue);
  border-radius: 10px;
  padding: 6px 8px;
  font-family: var(--font-prose);
  font-size: 0.88em;
  line-height: 1.6;
}

.edit-acts {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 4px;
}

.candle-row {
  text-align: right;
  margin: 0;
}

.candle {
  background: none;
  border: none;
  color: var(--ink-faint);
  cursor: pointer;
  font-size: 0.9em;
  transition: color 0.2s;
}

.candle:hover {
  color: var(--blue);
}

.candle.armed {
  color: var(--red);
  font-size: 0.76em;
}

/* ── 场景条 / 选项 / 输入 ── */

.scene-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8em;
  padding: 6px 2px 0;
}

.scene-story-lock {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 7px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--yellow) 48%, var(--line));
  border-radius: 12px;
  background: color-mix(in srgb, var(--yellow) 12%, var(--surface-sheet));
  box-shadow: 0 6px 18px rgba(74, 58, 28, 0.08);
}

.scene-story-lock-copy {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.scene-story-lock-copy small {
  color: var(--ink-faint);
  font: 700 0.65em/1.3 var(--font-mono);
  letter-spacing: 0.08em;
}

.scene-story-lock-copy b {
  color: var(--ink);
  font-size: 0.88em;
}

.scene-story-lock-copy p {
  margin: 1px 0 0;
  color: var(--ink-soft);
  font-size: 0.74em;
  line-height: 1.5;
}

.scene-story-retry {
  flex: none;
  min-height: 36px;
  padding: 7px 12px;
  border: 1px solid color-mix(in srgb, var(--blue) 45%, var(--line));
  border-radius: 9px;
  background: var(--surface-sheet);
  color: var(--blue);
  font-weight: 700;
  cursor: pointer;
}

.scene-story-retry:disabled {
  cursor: wait;
  opacity: 0.58;
}

/* 亲密场景占用正文舞台：平时只露出底栏，管理时从舞台底边向上展开。 */
.intimacy-stage-dock {
  position: absolute;
  inset: 0;
  z-index: 12;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  pointer-events: none;
  transition: background 0.24s ease;
}

/* 收起态是持续可见的状态栏，不是遮罩：让它作为 story-wrap 的末尾 flex 项真实占高，
   正文滚动层会自动让出完整底栏高度，最大字号和移动端也不会被固定像素垫片截住。 */
.intimacy-stage-dock:not(.open) {
  position: relative;
  inset: auto;
  flex: none;
}

.intimacy-stage-dock.open {
  pointer-events: auto;
  background: rgba(37, 25, 39, 0.28);
  backdrop-filter: blur(2px);
}

.intimacy-summary {
  position: relative;
  z-index: 2;
  flex: none;
  min-height: 48px;
  width: 100%;
  display: grid;
  grid-template-columns: minmax(110px, 1fr) auto auto auto;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  color: var(--ink);
  background: linear-gradient(110deg, rgba(255, 230, 239, 0.96), rgba(247, 242, 253, 0.96)), var(--glass);
  border: 0;
  border-top: 1px solid rgba(222, 91, 142, 0.42);
  border-radius: 0 0 calc(var(--radius) - 1px) calc(var(--radius) - 1px);
  box-shadow: 0 -5px 18px rgba(85, 46, 75, 0.14);
  cursor: pointer;
  pointer-events: auto;
  text-align: left;
}

.intimacy-summary:active:not(:disabled) {
  transform: translateY(1px);
}

.intimacy-summary:focus-visible,
.intimacy-people article:focus-visible,
.intimacy-collapse:focus-visible {
  outline: 2px solid #bf3f72;
  outline-offset: -3px;
}

.intimacy-summary-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.intimacy-summary-copy small,
.intimacy-summary-progress small {
  color: var(--ink-faint);
  font-size: 0.58em;
}

.intimacy-summary-copy b {
  overflow: hidden;
  color: #a83261;
  font-size: 0.78em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.intimacy-summary-progress {
  display: flex;
  align-items: baseline;
  gap: 3px;
  white-space: nowrap;
}

.intimacy-summary-progress b {
  color: #b43768;
  font: 900 0.74em/1 var(--font-mono);
}

.intimacy-summary-stamina,
.intimacy-summary-action {
  padding: 4px 8px;
  border-radius: 999px;
  white-space: nowrap;
  font-size: 0.64em;
  font-weight: 800;
}

.intimacy-summary-stamina {
  color: #a83261;
  background: rgba(255, 255, 255, 0.62);
  border: 1px solid rgba(222, 91, 142, 0.22);
}

.intimacy-summary-action {
  color: #fff;
  background: #b93e70;
}

.intimacy-stage-dock.critical .intimacy-summary {
  border-top-color: rgba(194, 47, 65, 0.62);
}

.intimacy-stage-dock.critical .intimacy-summary-stamina {
  color: #a6273a;
  background: rgba(255, 220, 224, 0.84);
}

.intimacy-panel {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: 100%;
  max-height: calc(100% - 48px);
  overflow-y: auto;
  padding: 10px 12px 9px;
  color: var(--ink);
  background:
    linear-gradient(120deg, rgba(255, 228, 238, 0.98), rgba(244, 239, 251, 0.98) 58%, rgba(255, 252, 247, 0.98)),
    var(--glass);
  border: 1px solid rgba(222, 91, 142, 0.3);
  border-bottom: 0;
  border-radius: 15px 15px 0 0;
  box-shadow:
    inset 3px 0 0 rgba(239, 79, 121, 0.56),
    0 -12px 32px rgba(66, 45, 76, 0.2);
  scrollbar-width: thin;
}

.intimacy-stage-dock.critical .intimacy-panel {
  border-color: rgba(211, 61, 75, 0.5);
  box-shadow:
    inset 3px 0 0 var(--red),
    0 5px 18px rgba(211, 61, 75, 0.13);
}

.intimacy-panel > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 7px;
}

.intimacy-collapse {
  padding: 4px 9px;
  color: #9d315c;
  background: rgba(255, 255, 255, 0.64);
  border: 1px solid rgba(190, 61, 112, 0.28);
  border-radius: 999px;
  font-size: 0.64em;
  font-weight: 800;
  cursor: pointer;
}

.intimacy-panel > header span {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.intimacy-panel > header small {
  color: #c94779;
  font: 800 var(--font-micro) / 1 var(--font-mono);
  letter-spacing: 0.16em;
}

.intimacy-panel > header b {
  font-size: 0.84em;
  letter-spacing: 0.08em;
}

.intimacy-panel > header em {
  padding: 3px 8px;
  color: #c94779;
  background: rgba(255, 255, 255, 0.58);
  border: 1px solid rgba(222, 91, 142, 0.24);
  border-radius: 999px;
  font: 800 0.68em/1.2 var(--font-display);
  font-style: normal;
}

.intimacy-people {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.intimacy-people article {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 7px;
  background: rgba(255, 255, 255, 0.56);
  border: 1px solid rgba(102, 83, 122, 0.12);
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.intimacy-people article:hover:not(.disabled) {
  transform: translateY(-1px);
  border-color: rgba(203, 58, 113, 0.38);
}

.intimacy-people article.focused {
  border-color: #c53f74;
  box-shadow:
    inset 0 0 0 1px rgba(197, 63, 116, 0.2),
    0 4px 12px rgba(135, 53, 95, 0.12);
}

.intimacy-people article.disabled {
  cursor: default;
}

.intimacy-people article.satisfied {
  border-color: rgba(230, 153, 45, 0.44);
  background: linear-gradient(110deg, rgba(255, 231, 166, 0.62), rgba(255, 255, 255, 0.55));
}

.intimacy-avatar,
.intimacy-avatar img {
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 50%;
}

.intimacy-avatar {
  display: grid;
  place-items: center;
  overflow: hidden;
  color: #fff;
  background: linear-gradient(145deg, #ef6e9d, #8b72ca);
  border: 2px solid rgba(255, 255, 255, 0.78);
}

.intimacy-avatar img {
  object-fit: cover;
}

.intimacy-satisfaction {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.intimacy-satisfaction > b {
  font-size: 0.72em;
}

.intimacy-person-title {
  display: flex;
  align-items: center;
  gap: 5px;
}

.intimacy-person-title > b {
  font-size: 0.72em;
}

.intimacy-person-title > em {
  padding: 1px 5px;
  color: #fff;
  background: #bd3d70;
  border-radius: 999px;
  font-size: 0.5em;
  font-style: normal;
  font-weight: 800;
}

.intimacy-person-title > em.complete {
  color: #795114;
  background: rgba(238, 188, 79, 0.35);
}

.intimacy-satisfaction > small {
  color: var(--ink-faint);
  font-size: 0.58em;
}

.intimacy-satisfaction > small.intimacy-preference {
  max-width: 190px;
  overflow: hidden;
  color: var(--ink-faint);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.intimacy-satisfaction > small.intimacy-preference.hit {
  color: #bd4975;
  font-weight: 800;
}

.petals {
  display: flex;
  gap: 2px;
  font-size: 0.58em;
  line-height: 1;
}

.petals i {
  color: rgba(55, 46, 65, 0.14);
  font-style: normal;
}

.petals i.on {
  color: #ef5d91;
  text-shadow: 0 0 5px rgba(239, 93, 145, 0.35);
}

.intimacy-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}

.intimacy-meta span {
  padding: 2px 7px;
  color: var(--ink-faint);
  background: rgba(255, 255, 255, 0.48);
  border-radius: 999px;
  font-size: 0.58em;
}

.intimacy-meta b {
  color: var(--ink-soft);
}

.intimacy-warning {
  margin: 6px 0 0;
  padding: 5px 7px;
  color: #a83144;
  background: rgba(255, 220, 224, 0.66);
  border-left: 3px solid var(--red);
  border-radius: 6px;
  font-size: 0.65em;
  line-height: 1.4;
}

.intimacy-finishes {
  position: sticky;
  bottom: -9px;
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 7px -4px 0;
  padding: 7px 4px 1px;
  background: linear-gradient(180deg, rgba(250, 244, 250, 0), rgba(250, 244, 250, 0.96) 22%);
}

.intimacy-sheet-enter-active,
.intimacy-sheet-leave-active {
  transition:
    transform 0.28s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.2s ease;
}

.intimacy-sheet-enter-from,
.intimacy-sheet-leave-to {
  opacity: 0;
  transform: translateY(22px);
}

@media (prefers-reduced-motion: reduce) {
  .intimacy-stage-dock,
  .intimacy-sheet-enter-active,
  .intimacy-sheet-leave-active,
  .intimacy-people article {
    transition: none;
  }
}

.intimacy-finish-label {
  flex: 0 0 100%;
  color: var(--ink-faint);
  font-size: 0.56em;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.finish-tile {
  min-height: 27px;
  padding: 4px 10px;
  color: #a33461;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 226, 237, 0.84));
  border: 1px solid rgba(222, 91, 142, 0.32);
  border-radius: 8px;
  font: 800 0.65em/1.2 inherit;
  cursor: pointer;
}

.finish-tile:hover:not(:disabled) {
  color: #fff;
  background: linear-gradient(180deg, #f26f9e, #df4f83);
  transform: translateY(-1px);
}

.finish-tile.selected {
  color: #fff;
  background: linear-gradient(180deg, #e96a99, #cd3f76);
  border-color: #b63065;
  box-shadow: 0 0 0 2px rgba(222, 79, 132, 0.15);
}

.finish-tile.confirm {
  margin-left: auto;
  color: #fff;
  background: linear-gradient(180deg, #8f77cf, #7159b2);
  border-color: #654caa;
}

.finish-tile.danger {
  color: #fff;
  background: linear-gradient(180deg, #e86573, #bb3547);
  border-color: #a93243;
}

.finish-tile:disabled {
  opacity: 0.45;
  cursor: default;
}

.scene-result-card {
  flex: none;
  margin-top: 6px;
  padding: 9px 10px 10px;
  color: var(--ink);
  background:
    linear-gradient(125deg, rgba(255, 227, 157, 0.2), rgba(255, 252, 247, 0.78) 45%, rgba(230, 218, 255, 0.2)),
    var(--glass);
  border: 1px solid rgba(199, 144, 54, 0.34);
  border-radius: 15px;
  box-shadow:
    inset 3px 0 0 rgba(219, 159, 61, 0.68),
    0 5px 16px rgba(66, 45, 76, 0.08);
  backdrop-filter: blur(8px);
}

.scene-result-card > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.scene-result-card > header span {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.scene-result-card > header small {
  color: #b17727;
  font: 800 var(--font-micro) / 1 var(--font-mono);
  letter-spacing: 0.16em;
}

.scene-result-card > header b {
  font-size: 0.84em;
  letter-spacing: 0.08em;
}

.scene-result-card > header em {
  padding: 3px 8px;
  color: #97621c;
  background: rgba(255, 255, 255, 0.58);
  border: 1px solid rgba(199, 144, 54, 0.24);
  border-radius: 999px;
  font: 800 0.68em/1.2 var(--font-display);
  font-style: normal;
}

.scene-result-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
}

.scene-result-meta span {
  padding: 2px 7px;
  color: var(--ink-faint);
  background: rgba(255, 255, 255, 0.48);
  border-radius: 999px;
  font-size: 0.58em;
}

.scene-result-meta b {
  color: var(--ink-soft);
}

.scene-result-people {
  display: grid;
  grid-auto-columns: minmax(210px, 1fr);
  grid-auto-flow: column;
  gap: 6px;
  margin-top: 7px;
  overflow-x: auto;
  scrollbar-width: thin;
}

.scene-result-people article {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.58);
  border: 1px solid rgba(102, 83, 122, 0.12);
  border-left: 3px solid #d09a3f;
  border-radius: 10px;
}

.scene-result-people article.duration-太短 {
  border-left-color: #8d78c8;
}

.scene-result-people article.duration-过久 {
  border-left-color: #d64678;
  background: rgba(255, 232, 240, 0.68);
}

.scene-result-people article.duration-失控 {
  border-left-color: var(--red);
  background: rgba(255, 228, 231, 0.62);
}

.scene-result-copy {
  min-width: 0;
  display: grid;
  flex: 1;
  gap: 2px;
}

.scene-result-copy > span {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
}

.scene-result-copy > span > b {
  font-size: 0.72em;
}

.scene-result-copy strong {
  flex: none;
  padding: 2px 6px;
  color: #9b6921;
  background: rgba(255, 235, 184, 0.72);
  border-radius: 999px;
  font-size: 0.58em;
}

.duration-太短 .scene-result-copy strong {
  color: #6d56a9;
  background: rgba(231, 225, 255, 0.76);
}

.duration-过久 .scene-result-copy strong {
  color: #ad2d62;
  background: rgba(255, 216, 231, 0.8);
}

.duration-失控 .scene-result-copy strong {
  color: #a83144;
  background: rgba(255, 210, 217, 0.78);
}

.scene-result-copy > small {
  color: var(--ink-faint);
  font-size: 0.58em;
}

.scene-result-copy p {
  margin: 1px 0;
  color: var(--ink-soft);
  font-size: 0.63em;
  line-height: 1.4;
}

.scene-result-copy > small.scene-result-preference {
  overflow: hidden;
  color: #b44a75;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-result-enter-active,
.scene-result-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.scene-result-enter-from,
.scene-result-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.scene-name {
  color: #fff;
  white-space: nowrap;
  background: var(--blue);
  border-radius: 999px;
  padding: 2px 12px;
  font-weight: 700;
  box-shadow: 0 3px 10px rgba(38, 169, 244, 0.3);
}

.scene-occ {
  flex: 1;
  color: var(--ink-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.option-chip {
  text-align: left;
  background: var(--glass);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8em;
  padding: 6px 11px;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(30, 26, 38, 0.06);
  transition: all 0.18s;
}

/* gal 式选择条(rq0.12):水彩纸条底图居中排字,图挂了退玻璃白条 */
.option-chip.gal {
  display: grid;
  place-items: center;
  min-height: 44px;
  text-align: center;
  font-size: 0.82em;
  font-weight: 600;
  letter-spacing: 0.03em;
  line-height: 1.35;
  padding: 7px 12px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 14px;
  background:
    var(--opt-img, none) center / cover no-repeat,
    linear-gradient(
      90deg,
      rgba(255, 255, 255, 0.4),
      rgba(255, 255, 255, 0.88) 16%,
      rgba(255, 255, 255, 0.88) 84%,
      rgba(255, 255, 255, 0.4)
    ),
    var(--glass);
  box-shadow: 0 3px 10px rgba(30, 26, 38, 0.1);
}

.option-chip.gal:hover:not(:disabled) {
  border-color: rgba(255, 79, 154, 0.55);
  box-shadow: 0 6px 18px rgba(255, 79, 154, 0.22);
  transform: translateY(-1px);
}

:global(html.rq-dark) .option-chip.gal {
  background:
    linear-gradient(
      90deg,
      rgba(44, 46, 64, 0.55),
      rgba(44, 46, 64, 0.94) 16%,
      rgba(44, 46, 64, 0.94) 84%,
      rgba(44, 46, 64, 0.55)
    ),
    #2c2e40;
  border-color: rgba(255, 255, 255, 0.16);
}

.option-chip:hover:not(:disabled) {
  border-color: rgba(38, 169, 244, 0.55);
  box-shadow: 0 6px 16px rgba(38, 169, 244, 0.18);
  transform: translateY(-1px);
}

/* ── 遮罩与玻璃面板 ── */

/* gal 式遮罩(2026-07-17 用户提案重设计):斜纹绢帘+粉蓝双色晕影+中心聚焦,替代死黑蒙版 */
.mask {
  position: absolute;
  inset: 0;
  z-index: 30;
  background:
    repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.045) 0 2px, transparent 2px 6px),
    radial-gradient(120% 90% at 50% 0%, rgba(255, 79, 154, 0.12), transparent 55%),
    radial-gradient(130% 100% at 50% 110%, rgba(38, 169, 244, 0.14), transparent 60%),
    radial-gradient(140% 140% at 50% 50%, rgba(24, 22, 34, 0.3), rgba(16, 14, 26, 0.6)), rgba(20, 22, 30, 0.2);
  backdrop-filter: blur(4px) saturate(0.9);
  display: grid;
  place-items: center;
  padding: 12px;
  border-radius: 12px;
}

.sheet {
  position: relative;
  box-sizing: border-box;
  width: min(480px, 96%);
  max-height: 94%;
  display: flex;
  flex-direction: column;
  background: var(--surface-sheet);
  border: 1px solid var(--surface-sheet-border);
  border-radius: var(--radius-sheet);
  padding: 14px 16px;
  box-shadow: var(--shadow);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(38, 169, 244, 0.4) transparent;
}

.sheet-close {
  position: absolute;
  top: 8px;
  right: 10px;
  z-index: 5;
  width: var(--control-icon-sm);
  height: var(--control-icon-sm);
  display: grid;
  place-items: center;
  background: var(--field-bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  color: var(--ink-soft);
  font-size: 0.8em;
  cursor: pointer;
  transition:
    color var(--motion-fast) ease,
    background var(--motion-fast) ease,
    border-color var(--motion-fast) ease,
    transform var(--motion-fast) ease;
}

.sheet-close:hover {
  color: #fff;
  background: var(--pink);
  border-color: var(--pink);
}

.sheet-close:focus-visible {
  outline: 2px solid var(--focus-ring-color);
  outline-offset: 2px;
}

.sheet-title {
  text-align: center;
  color: var(--ink);
  font-weight: 900;
  letter-spacing: 0.32em;
  text-indent: 0.32em;
  font-size: 1em;
  margin-bottom: 8px;
}

.sheet-title::after {
  content: '';
  display: block;
  width: 46px;
  height: 4px;
  margin: 5px auto 0;
  border-radius: 3px;
  background: linear-gradient(130deg, #ff8ab9, #4ab7ff 46%, #ffd24f);
}

.sheet-body {
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
}

.chronicle {
  scrollbar-color: var(--pink) rgba(0, 0, 0, 0.08);
  scrollbar-width: auto;
}

.chronicle::-webkit-scrollbar {
  width: 10px;
}

.chronicle::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.06);
  border-radius: 999px;
}

.chronicle::-webkit-scrollbar-thumb {
  background: linear-gradient(var(--pink), var(--blue));
  border: 2px solid transparent;
  border-radius: 999px;
  background-clip: padding-box;
}

.history-latest {
  align-self: flex-end;
  margin: -2px 4px 6px 0;
  padding: 4px 10px;
  color: var(--ink-soft);
  font: 600 0.72em/1.2 inherit;
  background: var(--glass);
  border: 1px solid var(--line-soft);
  border-radius: 999px;
  cursor: pointer;
}

.history-earlier-row {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  justify-content: center;
  padding: 4px 0 12px;
  background: linear-gradient(var(--paper, #fff) 65%, transparent);
}

.history-earlier {
  padding: 7px 14px;
  color: var(--ink-soft);
  font: 600 0.76em/1.2 inherit;
  background: var(--glass);
  border: 1px solid var(--line-soft);
  border-radius: 999px;
  cursor: pointer;
}

.history-earlier:disabled {
  cursor: wait;
  opacity: 0.58;
}

/* 手机 dock 钮(P4):来电=铃振跳动,未读=红点 */
.dock-btn.budge {
  position: relative;
}

.dock-btn.budge::after {
  content: '';
  position: absolute;
  top: 6px;
  right: 14px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #fa5151;
}

.dock-btn.ring {
  animation: dock-ring 0.6s ease-in-out infinite;
  color: #fa5151;
}

@keyframes dock-ring {
  0%,
  100% {
    transform: rotate(0);
  }
  25% {
    transform: rotate(-8deg) scale(1.05);
  }
  75% {
    transform: rotate(8deg) scale(1.05);
  }
}

/* 弹卡动画(anime pop) */
.card-pop-enter-active {
  animation: card-pop-in 0.28s cubic-bezier(0.34, 1.4, 0.64, 1);
}

.card-pop-leave-active {
  transition: all 0.15s ease;
  opacity: 0;
  transform: translateY(10px);
}

@keyframes card-pop-in {
  from {
    opacity: 0;
    transform: translateY(26px) scale(0.94);
  }
}

/* 线索卡:柠黄便签翻出 */
.clue-card {
  margin-top: 8px;
  background: #fff9e2;
  border: 1.5px dashed rgba(255, 202, 53, 0.9);
  border-radius: 12px;
  padding: 8px 11px;
  font-size: 0.8em;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  color: var(--ink);
  transform-origin: top center;
}

.clue-flip-enter-active {
  animation: clue-flip-in 0.42s cubic-bezier(0.34, 1.3, 0.64, 1);
}

@keyframes clue-flip-in {
  from {
    opacity: 0;
    transform: perspective(500px) rotateX(-72deg);
  }
}

/* ═══ 难度三档卡 ═══ */

.diff-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin: 12px 0 16px;
}

.diff-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 16px;
  color: var(--ink);
  font-family: inherit;
  padding: 14px 10px;
  cursor: pointer;
  box-shadow: var(--card-shadow);
  transition: all 0.2s;
}

.diff-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 24px rgba(38, 169, 244, 0.2);
}

.diff-card.chosen {
  border-color: rgba(255, 79, 154, 0.6);
  box-shadow: 0 12px 28px rgba(255, 79, 154, 0.28);
  transform: translateY(-3px);
}

.diff-name {
  color: var(--ink);
  font-size: 1em;
  font-weight: 900;
  letter-spacing: 0.24em;
  text-indent: 0.24em;
  text-align: center;
}

.diff-card.chosen .diff-name {
  color: var(--pink);
}

.diff-desc {
  font-size: 0.74em;
  color: var(--ink-soft);
  line-height: 1.6;
  min-height: 3.2em;
}

.diff-meta {
  font-family: var(--font-mono);
  font-size: 0.7em;
  color: var(--blue);
  text-align: center;
}

/* 垃圾选择弹窗(留在 App 抽屉外:遮罩层级 145 与行为不变;瓷砖样式已迁 房内操作抽屉.vue) */

.garbage-mask {
  position: fixed;
  z-index: 145;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(12, 12, 18, 0.68);
  backdrop-filter: blur(5px);
}

.garbage-modal {
  position: relative;
  width: min(600px, 94vw);
  max-height: min(72vh, 620px);
  overflow: hidden auto;
  padding: 18px;
  color: var(--ink);
  background: var(--paper-card);
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: var(--shadow);
}

.garbage-modal h3 {
  margin: 4px 0 2px;
}

.garbage-modal > p {
  margin: 0 0 12px;
  color: var(--ink-soft);
  font-size: 0.76em;
}

.garbage-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
  gap: 9px;
}

.garbage-tile {
  position: relative;
  min-height: 132px;
  overflow: hidden;
  padding: 0;
  color: #fff;
  text-align: left;
  background: linear-gradient(150deg, #454b59, #252832);
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 13px;
  cursor: pointer;
  box-shadow: 0 5px 14px rgba(15, 15, 22, 0.18);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.garbage-tile:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 22px rgba(15, 15, 22, 0.28);
}

.garbage-tile img,
.garbage-fallback {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.garbage-tile::after {
  content: '';
  position: absolute;
  inset: 35% 0 0;
  background: linear-gradient(transparent, rgba(8, 9, 14, 0.9));
}

.garbage-tile b,
.garbage-tile em {
  position: absolute;
  z-index: 2;
  left: 9px;
}

.garbage-tile b {
  bottom: 25px;
  font: 900 1.08em/1 var(--font-display);
}

.garbage-tile em {
  bottom: 8px;
  font-size: 0.72em;
  font-style: normal;
}

.garbage-fallback {
  display: grid;
  place-items: center;
  color: rgba(255, 255, 255, 0.7);
  font: 900 2.2em/1 var(--font-display);
  background: linear-gradient(135deg, #6f7180, #30333e);
}

.btn.ghost {
  background: transparent;
  border: 1px solid var(--line-soft);
  color: var(--ink-soft);
}

/* ═══ 在场头像徽章(到场卡/场景条/房卡:认脸不认字) ═══ */

.who-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.who-chip img,
.who-chip > b {
  box-sizing: border-box;
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 2px solid #fff;
  border-radius: 50%;
  object-fit: cover;
  object-position: top;
  background: linear-gradient(160deg, #ffe3ee, #ffd0e2);
  box-shadow: 0 2px 8px rgba(30, 26, 38, 0.2);
  color: #d4407a;
  font-size: 0.8em;
  font-style: normal;
}

.who-chip em {
  font-style: normal;
  font-size: 0.82em;
  color: var(--ink-soft);
}

.who-chip.mini img,
.who-chip.mini > b {
  width: 24px;
  height: 24px;
  border-width: 1.5px;
}

.scene-occ {
  display: inline-flex;
  align-items: center;
}

.scene-occ .who-chip.mini + .who-chip.mini {
  margin-left: -6px;
}

/* ═══ 偷窥余像 / 读信 ═══ */

.peep-card {
  flex: none;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid rgba(140, 115, 255, 0.4);
  border-radius: 14px;
  padding: 9px 11px;
  margin-top: 6px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 6px 18px rgba(140, 115, 255, 0.18);
  animation: card-pop-in 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.peep-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 6px;
}

.peep-head > span {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.peep-head b {
  color: var(--violet);
  font-weight: 700;
}

.peep-head small {
  color: var(--ink-faint);
  font-size: 0.68em;
  line-height: 1.4;
}

.peep-collapse {
  flex: none;
  min-height: 44px;
  padding: 7px 11px;
  color: var(--violet);
  background: var(--glass);
  border: 1px solid rgba(140, 115, 255, 0.34);
  border-radius: 999px;
  font: 700 0.7em/1.2 inherit;
  cursor: pointer;
}

.peep-collapse:focus-visible {
  outline: 2px solid var(--violet);
  outline-offset: 2px;
}

.peep-options {
  min-height: 0;
  display: grid;
  gap: 4px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(140, 115, 255, 0.45) transparent;
}

.peep-card.collapsed .peep-options {
  display: none;
}

/* ═══ 坏结局 ═══ */

.ending-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.ending-line {
  font-family: var(--font-prose);
  color: var(--ink);
  font-size: 0.95em;
  text-align: center;
  max-width: 34em;
  line-height: 1.9;
}

.chronicle {
  position: relative;
  padding: 2px 4px 2px 30px;
}

.chronicle::before {
  content: '';
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 14px;
  width: 2px;
  border-radius: 999px;
  background: linear-gradient(var(--blue), var(--pink) 48%, var(--yellow));
  opacity: 0.42;
}

.chronicle-entry {
  border: 1px solid color-mix(in srgb, var(--line-soft) 74%, transparent);
  box-shadow: 0 2px 8px rgba(48, 39, 54, 0.045);
}

.chronicle-entry.player {
  border-color: color-mix(in srgb, var(--blue) 32%, var(--line-soft));
}

.chronicle-mark {
  position: absolute;
  top: 9px;
  left: -27px;
  z-index: 1;
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  color: var(--pink);
  background: color-mix(in srgb, var(--paper) 94%, transparent);
  border: 1px solid color-mix(in srgb, var(--pink) 42%, var(--line));
  border-radius: 50%;
  box-shadow: 0 2px 6px rgba(42, 31, 47, 0.13);
}

.chronicle-entry.player .chronicle-mark {
  color: var(--blue);
  border-color: color-mix(in srgb, var(--blue) 48%, var(--line));
}

.chronicle-mark .ic {
  width: 12px;
  height: 12px;
}

/* ═══ 右上角 meta 钮(主题/全屏) ═══ */

.corner-btns {
  position: absolute;
  top: 6px;
  right: 8px;
  z-index: 20;
  display: inline-flex;
  gap: 6px;
}

.corner-btns.above-setup {
  z-index: 60;
}

/* ═══ HUD:数据专属框架(时间块+瓦片,与按钮分离) ═══ */

.hud {
  flex: none;
  display: flex;
  align-items: stretch;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: 7px;
  background: var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: var(--radius);
  box-shadow: var(--card-shadow);
  backdrop-filter: blur(6px);
}

.hud-time {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0;
  padding-right: 12px;
  border-right: 1px dashed var(--line-soft);
  min-width: 138px;
}

.hud-time b {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 1.02em;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.hud-time .ic {
  width: 15px;
  height: 15px;
  color: var(--blue);
}

.hud-stats {
  flex: 1;
  display: grid;
  grid-template-columns: 0.68fr repeat(4, minmax(64px, 1fr));
  gap: 8px;
}

/* 电池条(胜任=绿→黄→红报警,风闻=反向;格子随值点亮) */
.battery {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 3px 9px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: #fff;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
}

button.battery {
  appearance: none;
  cursor: pointer;
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    opacity 0.16s ease;
}

button.battery:hover {
  transform: translateY(-1px);
  border-color: rgba(86, 112, 142, 0.42);
  box-shadow: 0 4px 12px rgba(57, 55, 76, 0.1);
}

button.battery:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--blue) 70%, white);
  outline-offset: 2px;
}

.battery.resource.energy .cells i.on {
  background: linear-gradient(180deg, #63c8ff, #477bea);
}

.battery.resource.stamina .cells i.on {
  background: linear-gradient(180deg, #ff87ae, #ef4f79);
}

.battery.resource.active {
  border-color: rgba(239, 79, 121, 0.58);
  box-shadow: 0 0 0 2px rgba(239, 79, 121, 0.11);
}

.battery.resource.muted {
  opacity: 0.62;
}

.battery.resource.warn .cells i.on {
  background: var(--red);
}

.battery small {
  font-size: 0.64em;
  color: var(--ink-faint);
  font-weight: 700;
}

.battery .cells {
  display: flex;
  gap: 1.5px;
  align-items: center;
  height: 9px;
}

.battery .cells i {
  flex: 1;
  height: 100%;
  border-radius: 1.5px;
  background: rgba(36, 33, 38, 0.1);
  transition:
    background 0.35s ease,
    box-shadow 0.35s ease;
}

/* 胜任:安全绿 */
.battery .cells i.on {
  background: var(--green);
}

/* 风闻:警示橙红 */
.battery.risk .cells i.on {
  background: var(--yellow);
}

/* 报警态（胜任进入当前难度危险段／风闻达到既有风险线）：亮格转红+末格呼吸 */
.battery.warn .cells i.on {
  background: var(--red);
}

/* 呼吸=最后一格亮着的(下一格不亮或已是末格) */
.battery.warn .cells i.on:has(+ i:not(.on)),
.battery.warn .cells i.on:last-of-type {
  animation: cell-pulse 1s ease-in-out infinite;
}

@keyframes cell-pulse {
  50% {
    box-shadow: 0 0 6px var(--red);
    opacity: 0.6;
  }
}

.battery b {
  align-self: flex-end;
  font-family: var(--font-display);
  font-size: 0.78em;
  color: var(--ink-soft);
  line-height: 1;
}

.battery.warn b {
  color: var(--red);
}

.battery.rumor.rumor-level-0 b {
  color: var(--ink-faint);
}

.battery.rumor.rumor-level-1 .cells i.on,
.battery.rumor.rumor-level-1 b {
  color: #9a6b12;
  background-color: #d9ad43;
}

.battery.rumor.rumor-level-2 .cells i.on,
.battery.rumor.rumor-level-2 b {
  color: #b45722;
  background-color: #df7a3d;
}

.battery.rumor.rumor-level-3 .cells i.on,
.battery.rumor.rumor-level-3 b {
  color: #bb3f54;
  background-color: #d45468;
}

.battery.rumor.rumor-level-4 .cells i.on,
.battery.rumor.rumor-level-4 b {
  color: #842b4b;
  background-color: #9e3658;
}

.battery.rumor b {
  background: none !important;
}

.rumor-cells {
  gap: 3px !important;
}

/* 玩家状态详情：沿用日式 gal 的暖纸卡与双色状态墨水。 */
.resource-detail-mask {
  z-index: 76;
  display: grid;
  place-items: center;
  padding: 18px;
}

.resource-detail-card {
  --resource-accent: #477bea;
  position: relative;
  width: min(390px, 92vw);
  box-sizing: border-box;
  padding: 24px 24px 22px;
  overflow: hidden;
  color: var(--ink);
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--resource-accent) 9%, transparent), transparent 48%),
    var(--paper-card);
  border: 1px solid color-mix(in srgb, var(--resource-accent) 36%, var(--line));
  border-radius: 20px;
  box-shadow: 0 22px 60px rgba(28, 25, 39, 0.28);
}

.resource-detail-card.stamina {
  --resource-accent: #ef4f79;
}

.resource-detail-card::after {
  content: '';
  position: absolute;
  left: 22px;
  right: 22px;
  bottom: 10px;
  height: 3px;
  background: linear-gradient(90deg, var(--resource-accent), transparent);
  border-radius: 999px;
  opacity: 0.72;
}

.resource-detail-card h3 {
  margin: 7px 0 3px;
  color: var(--resource-accent);
  font: 900 1.2em/1.2 var(--font-display);
  letter-spacing: 0.08em;
}

.resource-detail-value {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin: 3px 0 12px;
}

.resource-detail-value b {
  color: var(--resource-accent);
  font: 900 2.8em/1 var(--font-display);
}

.resource-detail-value span {
  color: var(--ink-faint);
  font: 800 1em/1 var(--font-display);
}

.resource-detail-card p {
  margin: 6px 0;
  color: var(--ink-soft);
  font-size: 0.8em;
}

.resource-detail-card > small,
.resource-detail-card > em {
  display: block;
  margin-top: 10px;
  color: var(--ink-faint);
  font-size: 0.7em;
  line-height: 1.55;
}

.resource-detail-card > em {
  color: var(--resource-accent);
  font-style: normal;
  font-weight: 800;
}

/* 风闻账详情：四档颜色与 HUD 保持一致，列表只显示最近三条来源。 */
.rumor-detail-mask {
  z-index: 77;
  display: grid;
  place-items: center;
  padding: 18px;
}

.rumor-detail-card {
  --rumor-accent: #74808d;
  position: relative;
  width: min(520px, 94vw);
  max-height: min(720px, calc(100dvh - 36px));
  box-sizing: border-box;
  padding: 23px;
  overflow-y: auto;
  color: var(--ink);
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--rumor-accent) 9%, transparent), transparent 42%), var(--paper-card);
  border: 1px solid color-mix(in srgb, var(--rumor-accent) 42%, var(--line));
  border-radius: 20px;
  box-shadow: 0 22px 60px rgba(28, 25, 39, 0.3);
}

.rumor-detail-card.rumor-level-1 {
  --rumor-accent: #b28324;
}

.rumor-detail-card.rumor-level-2 {
  --rumor-accent: #cb652c;
}

.rumor-detail-card.rumor-level-3 {
  --rumor-accent: #c3465b;
}

.rumor-detail-card.rumor-level-4 {
  --rumor-accent: #922f50;
}

.rumor-detail-card.competence-detail-card {
  --rumor-accent: #318b62;
}

.competence-detail-card .rumor-guidance p.hot {
  background: color-mix(in srgb, var(--red) 9%, transparent);
  border-color: color-mix(in srgb, var(--red) 36%, var(--line-soft));
}

.competence-detail-card .rumor-event-list em.down {
  color: var(--red);
}

.rumor-detail-head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 14px;
  margin: 7px 0 2px;
}

.rumor-detail-head span {
  display: grid;
  gap: 1px;
}

.rumor-detail-head small,
.rumor-events h4 {
  color: var(--ink-faint);
  font-size: 0.68em;
  font-weight: 800;
}

.rumor-detail-head h3 {
  margin: 0;
  color: var(--rumor-accent);
  font: 900 1.35em/1.1 var(--font-display);
  letter-spacing: 0.08em;
}

.rumor-detail-head > b {
  color: var(--rumor-accent);
  font: 900 2.6em/0.9 var(--font-display);
}

.rumor-summary {
  margin: 7px 0 13px;
  color: var(--ink-soft);
  font-size: 0.78em;
}

.rumor-thresholds {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 12px;
}

.rumor-thresholds span {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 5px 3px;
  color: var(--ink-faint);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
  border: 1px solid var(--line-soft);
  border-radius: 8px;
}

.rumor-thresholds span.active {
  color: var(--rumor-accent);
  background: color-mix(in srgb, var(--rumor-accent) 10%, transparent);
  border-color: color-mix(in srgb, var(--rumor-accent) 42%, var(--line-soft));
}

.rumor-thresholds b {
  font: 900 0.82em/1 var(--font-display);
}

.rumor-thresholds small {
  overflow: hidden;
  font-size: 0.62em;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rumor-alerts,
.rumor-guidance {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.rumor-alerts p,
.rumor-guidance p {
  display: grid;
  gap: 3px;
  margin: 0;
  padding: 8px 9px;
  color: var(--ink-soft);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
  border: 1px solid var(--line-soft);
  border-radius: 10px;
}

.rumor-alerts p.hot {
  background: color-mix(in srgb, var(--rumor-accent) 10%, transparent);
  border-color: color-mix(in srgb, var(--rumor-accent) 40%, var(--line-soft));
}

.rumor-alerts b,
.rumor-guidance b {
  color: var(--rumor-accent);
  font-size: 0.72em;
}

.rumor-alerts span,
.rumor-guidance span {
  font-size: 0.68em;
  line-height: 1.45;
}

.rumor-events {
  margin: 14px 0 12px;
}

.rumor-events h4 {
  margin: 0 0 6px;
}

.rumor-event-list {
  display: grid;
  gap: 6px;
}

.rumor-event-list article {
  padding: 8px 10px;
  background: color-mix(in srgb, var(--ink) 3%, transparent);
  border-left: 3px solid color-mix(in srgb, var(--rumor-accent) 72%, transparent);
  border-radius: 4px 10px 10px 4px;
}

.rumor-event-list article > header,
.rumor-event-list article > footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rumor-event-list article > header b {
  overflow: hidden;
  font-size: 0.76em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rumor-event-list article > header em {
  flex: none;
  color: var(--rumor-accent);
  font: 900 0.78em/1 var(--font-display);
  font-style: normal;
}

.rumor-event-list article > header em.down {
  color: var(--green);
}

.rumor-event-list article > small,
.rumor-event-list article > footer,
.rumor-empty {
  color: var(--ink-faint);
  font-size: 0.62em;
}

.rumor-event-list article > p {
  margin: 4px 0;
  color: var(--ink-soft);
  font-size: 0.7em;
  line-height: 1.4;
}

.rumor-event-list article > footer {
  justify-content: flex-start;
}

.rumor-empty {
  margin: 0;
  padding: 10px;
  text-align: center;
  border: 1px dashed var(--line-soft);
  border-radius: 10px;
}

.hstat {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0;
  padding: 3px 10px;
  background: #fff;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
}

.hstat small {
  font-size: 0.64em;
  color: var(--ink-faint);
  font-weight: 700;
}

.hstat b {
  font-family: var(--font-display);
  font-size: 0.98em;
  color: var(--ink);
  line-height: 1.15;
}

.hstat.hot {
  border-color: var(--red);
}

.hstat.hot b {
  color: var(--red);
}

.rent-ledger {
  min-width: 126px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 7px;
  overflow: hidden;
  color: var(--ink-soft);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, #fff7e9 88%, var(--paper)),
    color-mix(in srgb, #f1dfc4 58%, var(--paper))
  );
  border: 1px solid rgba(153, 100, 47, 0.3);
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.6);
}

.rent-ledger > .ic {
  width: 22px;
  height: 22px;
  color: #a76435;
}

.rent-ledger span {
  min-width: 58px;
  display: flex;
  flex-direction: column;
}

.rent-ledger small {
  color: #91633f;
  font: 700 var(--font-micro) / 1.1 var(--font-mono);
  letter-spacing: 0.08em;
}

.rent-ledger b {
  color: var(--ink);
  font: 800 0.72em/1.2 var(--font-display);
  white-space: nowrap;
}

.rent-ledger > i {
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  font: 700 var(--font-micro) / 1 var(--font-mono);
  font-style: normal;
  color: #885226;
  background: rgba(255, 255, 255, 0.64);
  border: 1px solid rgba(148, 91, 43, 0.25);
  border-radius: 4px;
}

/* ═══ 底部功能 dock(gal 式:大图标+标签,融进背景的悬浮条) ═══ */

.dock {
  flex: none;
  display: flex;
  gap: 6px;
  padding: 7px 8px;
  margin-top: 7px;
  background: var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 16px;
  box-shadow: var(--card-shadow);
  backdrop-filter: blur(6px);
}

.dock-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 2px 5px;
  font-family: inherit;
  color: var(--ink-soft);
  background: transparent;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.16s;
}

.dock-btn .ic {
  width: 26px;
  height: 26px;
}

.dock-btn span {
  font-size: 0.68em;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.dock-btn:hover:not(:disabled) {
  color: var(--blue);
  background: rgba(38, 169, 244, 0.1);
  transform: translateY(-2px);
}

.dock-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.dock-btn.primary {
  color: #fff;
  background: linear-gradient(180deg, #ff6cab, #ff4f9a);
  box-shadow: 0 4px 14px rgba(255, 79, 154, 0.35);
}

.dock-btn.primary:hover:not(:disabled) {
  color: #fff;
  background: linear-gradient(180deg, #ff5da2, #f04390);
  transform: translateY(-2px);
}

.btn.icon {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ui-kicker.light {
  color: rgba(255, 255, 255, 0.82);
}

.ui-kicker.center {
  text-align: center;
}

/* ═══ 状态瓦片(初星 status card:小灰标 + 展示字体数值) ═══ */

/* ═══ 新元素的夜间覆盖 ═══ */

:global(html.rq-dark) .hstat,
:global(html.rq-dark) .battery {
  background: #2c2e40;
}

:global(html.rq-dark) .resource-detail-card,
:global(html.rq-dark) .rumor-detail-card,
:global(html.rq-dark) .intimacy-panel,
:global(html.rq-dark) .scene-result-card {
  background: linear-gradient(130deg, rgba(239, 79, 121, 0.12), rgba(71, 123, 234, 0.07) 56%, transparent), #292b3b;
}

:global(html.rq-dark) .intimacy-summary {
  color: var(--ink);
  background: linear-gradient(110deg, rgba(65, 39, 55, 0.98), rgba(43, 42, 61, 0.98));
  border-top-color: rgba(239, 79, 121, 0.42);
}

:global(html.rq-dark) .intimacy-summary-stamina,
:global(html.rq-dark) .intimacy-collapse {
  color: #f09aba;
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.14);
}

:global(html.rq-dark) .intimacy-finishes {
  background: linear-gradient(180deg, rgba(41, 43, 59, 0), rgba(41, 43, 59, 0.98) 22%);
}

:global(html.rq-dark) .rumor-thresholds span,
:global(html.rq-dark) .rumor-alerts p,
:global(html.rq-dark) .rumor-guidance p,
:global(html.rq-dark) .rumor-event-list article {
  background-color: rgba(255, 255, 255, 0.055);
  border-color: rgba(255, 255, 255, 0.09);
}

:global(html.rq-dark) .rumor-thresholds span.active,
:global(html.rq-dark) .rumor-alerts p.hot {
  background-color: color-mix(in srgb, var(--rumor-accent) 16%, transparent);
  border-color: color-mix(in srgb, var(--rumor-accent) 50%, rgba(255, 255, 255, 0.09));
}

:global(html.rq-dark) .intimacy-people article,
:global(html.rq-dark) .intimacy-panel > header em,
:global(html.rq-dark) .intimacy-meta span,
:global(html.rq-dark) .scene-result-card > header em,
:global(html.rq-dark) .scene-result-meta span,
:global(html.rq-dark) .scene-result-people article {
  background: rgba(255, 255, 255, 0.07);
}

:global(html.rq-dark) .battery .cells i {
  background: rgba(255, 255, 255, 0.12);
}

:global(html.rq-dark) .hud,
:global(html.rq-dark) .dock {
  border-color: rgba(255, 255, 255, 0.08);
}

/* ═══ 夜间模式:scoped 里写死的浅色逐条覆盖(token 部分已在 global.css 换) ═══
   地图 .galmap 子树刻意不覆盖——立面插画自带昼夜(天色+窗灯) ═══ */

:global(html.rq-dark) .meta-row > span:not(.meta-btns) {
  background: #2c2e40;
}

:global(html.rq-dark) .meta-row,
:global(html.rq-dark) .diff-card {
  border-color: rgba(255, 255, 255, 0.08);
}

/* 夜间:深纱压背景图;2026-07-19 玩家手机截图实测:亮色场景图(白墙房间/白裙立绘)会把
   半透明深纱衬成浅灰,浅色字浮在上面看不清——深纱加厚 */
:global(html.rq-dark) .story-wrap {
  background:
    linear-gradient(
      180deg,
      rgba(var(--sc-a, 165, 175, 195), 0.14),
      rgba(var(--sc-b, 205, 215, 230), 0.05) 42%,
      transparent 72%
    ),
    linear-gradient(rgba(24, 26, 40, 0.58), rgba(24, 26, 40, 0.68)),
    var(--scene-img, none) var(--scene-pos, center) / var(--scene-size, cover) no-repeat,
    var(--glass);
}

:global(html.rq-dark) .sheet {
  background: var(--surface-sheet);
  border-color: var(--surface-sheet-border);
}

:global(html.rq-dark) .sheet-close,
:global(html.rq-dark) .edit-area {
  background: var(--field-bg);
  color: var(--ink);
}

:global(html.rq-dark) .peep-card,
:global(html.rq-dark) .loc-banner {
  background: rgba(34, 36, 50, 0.96);
  border-color: rgba(255, 255, 255, 0.1);
}

:global(html.rq-dark) .todo-bar,
:global(html.rq-dark) .clue-card {
  background: rgba(255, 202, 53, 0.1);
}

:global(html.rq-dark) .err {
  background: #3a2220;
  color: #f5c3bb;
}

:global(html.rq-dark) .avatar-glyph {
  background: linear-gradient(160deg, rgba(255, 79, 154, 0.3), rgba(255, 79, 154, 0.16));
  border-color: #3a3d52;
  color: #ff9ec4;
}

:global(html.rq-dark) .avatar.ambient .avatar-glyph {
  border-color: rgba(255, 158, 196, 0.68);
  box-shadow:
    0 0 0 1px rgba(255, 158, 196, 0.12),
    0 3px 12px rgba(255, 79, 154, 0.24);
}

:global(html.rq-dark) .avatar.focus .avatar-glyph {
  border-color: var(--pink);
}

:global(html.rq-dark) .avatar.neglect-pending .avatar-glyph {
  border-color: #8193e2;
  box-shadow:
    0 0 0 2px rgba(129, 147, 226, 0.2),
    0 0 18px rgba(111, 132, 221, 0.58);
}

:global(html.rq-dark) .avatar.neglect-soothing .avatar-glyph {
  border-color: #d59a4a;
  box-shadow:
    0 0 0 2px rgba(213, 154, 74, 0.18),
    0 0 17px rgba(213, 154, 74, 0.5);
}

:global(html.rq-dark) .avatar.pregnant .avatar-glyph {
  border-color: #f0aeb4;
  box-shadow:
    0 0 0 2px rgba(240, 174, 180, 0.2),
    0 0 20px rgba(225, 132, 145, 0.64),
    0 3px 12px rgba(0, 0, 0, 0.32);
}

/* ── 窗口化电脑紧凑档：只重排视觉，不把电脑误判为手机业务。 ── */
@media (min-width: 541px) and (max-width: 900px) {
  .page {
    padding: 6px 10px 8px;
  }

  .masthead {
    padding-bottom: 4px;
    margin-bottom: 4px;
  }

  .hud {
    flex-direction: column;
    gap: 6px;
    padding: 6px 10px;
    margin-bottom: 5px;
  }

  .hud-time {
    min-width: 0;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding-right: 0;
    padding-bottom: 4px;
    border-right: 0;
    border-bottom: 1px dashed var(--line-soft);
  }

  .hud-stats {
    width: 100%;
    grid-template-columns: 0.72fr repeat(4, minmax(0, 1fr));
    gap: 5px;
  }

  .battery,
  .hstat {
    min-width: 0;
    padding-right: 6px;
    padding-left: 6px;
  }

  .avatar-row {
    gap: 3px 9px;
    margin-bottom: 4px;
  }

  .avatar-glyph {
    width: 46px;
    height: 46px;
  }

  .dock {
    padding: 5px 7px;
    margin-top: 5px;
  }

  .dock-btn {
    padding: 5px 2px 4px;
  }

  .dock-btn .ic {
    width: 22px;
    height: 22px;
  }

  .dock-btn span {
    font-size: var(--font-micro);
  }
}

/* ── 移动端紧凑档(2026-07-18 用户反馈:手机上正文只剩一小条)──
   原则:正文区 story-wrap 是 flex:1,只要把上下所有周边框架等比压扁,
   省出来的高度会自动全部归正文;不动任何逻辑,纯视觉压缩 */
@media (max-width: 540px) {
  /* 手机全屏立绘：1~3 人横向独立槽；4~6 人转为两排半身镜头。
     每个槽的几何盒互不相交，槽内图片统一按高度缩放，超宽部分只做无损裁边。 */
  :global(html.rqgy-full) .portrait-slot {
    left: var(--portrait-mobile-left);
    top: var(--portrait-mobile-top);
    bottom: auto;
    width: var(--portrait-mobile-width);
    height: var(--portrait-mobile-height);
    clip-path: inset(0 2px 0 2px);
  }

  :global(html.rqgy-full) .portrait-count-1 .portrait-slot {
    left: 8%;
    top: 0;
    width: 92%;
    height: 100%;
  }

  :global(html.rqgy-full) .portrait-count-1 .portrait-slot-glory {
    inset: 0;
    width: 100%;
    height: 100%;
    clip-path: none;
  }

  :global(html.rqgy-full) .story-glory {
    --scene-pos: center;
    --scene-size: cover;
  }

  /* 四人以上保留脸和上半身，比六人挤成一条细立绘更容易辨认。 */
  :global(html.rqgy-full) .portraits-many .portrait-slot {
    clip-path: inset(2px);
    mask-image: linear-gradient(to bottom, #000 82%, transparent 100%);
    -webkit-mask-image: linear-gradient(to bottom, #000 82%, transparent 100%);
  }

  .page {
    padding: 4px 7px 6px;
  }

  /* 硬决策只重排当前前台：正文保留可读下限，答案区在剩余高度内自己滚动。
     普通建议与特殊场景不套这条门，避免把可选操作误升级成全局阻塞。 */
  .page.foreground-decision .story-wrap {
    min-height: clamp(180px, 32dvh, 260px);
  }

  .page.foreground-decision .peep-card {
    flex: 1 1 240px;
    min-height: 54px;
    max-height: min(40dvh, 300px);
  }

  .page.foreground-decision .peep-card.collapsed {
    flex: none;
    max-height: none;
  }

  .peep-head {
    padding-bottom: 5px;
  }

  .peep-card.collapsed .peep-head {
    padding-bottom: 0;
  }

  /* 题头:kicker 行整行让位,标题缩一号 */
  .ui-kicker.center:not(.light) {
    display: none;
  }

  .masthead {
    font-size: 0.84em;
    letter-spacing: 0.22em;
    padding: 0 0 4px;
    margin-bottom: 3px;
  }

  .masthead::after {
    width: 40px;
    height: 3px;
  }

  /* 数据 HUD:半高 */
  .hud {
    flex-direction: column;
    gap: 6px;
    padding: 4px 8px;
    margin-bottom: 4px;
  }

  .hud-time {
    min-width: 0;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding-right: 0;
    border-right: 0;
  }

  .hud-time b {
    font-size: 0.88em;
  }

  .hud-time .ui-kicker {
    font-size: var(--font-micro);
  }

  .battery {
    min-width: 0;
    padding: 2px 4px;
  }

  .battery .cells {
    height: 7px;
  }

  .hud-stats {
    width: 100%;
    grid-template-columns: 0.72fr repeat(4, minmax(0, 1fr));
    gap: 3px;
  }

  .battery small,
  .hstat small {
    overflow: hidden;
    font-size: var(--font-micro);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .battery b,
  .hstat b {
    font-size: 0.68em;
  }

  .hstat {
    min-width: 0;
    padding: 2px 4px;
  }

  .rent-ledger {
    min-width: 34px;
    padding: 3px 5px;
  }

  .rent-ledger > .ic {
    width: 19px;
    height: 19px;
  }

  .rent-ledger span,
  .rent-ledger > i {
    display: none;
  }

  /* 头像行:52→40px */
  .avatar-row {
    gap: 2px 8px;
    margin-bottom: 3px;
  }

  .avatar-glyph {
    width: 40px;
    height: 40px;
    border-width: 1.5px;
  }

  .avatar-name {
    font-size: var(--font-micro);
  }

  /* 场景条/选项/输入/撤回行:半高半距 */
  .scene-bar {
    gap: 6px;
    font-size: 0.74em;
    padding: 4px 2px 0;
  }

  .scene-story-lock {
    align-items: stretch;
    flex-direction: column;
    gap: 7px;
    margin-top: 5px;
    padding: 8px 9px;
  }

  .scene-story-retry {
    width: 100%;
    min-height: 34px;
  }

  .intimacy-panel,
  .scene-result-card {
    margin-top: 3px;
    padding: 6px 7px;
    border-radius: 11px;
  }

  .intimacy-stage-dock .intimacy-panel {
    max-height: calc(100% - 46px);
    margin-top: 0;
    padding: 7px 8px 6px;
    border-radius: 11px 11px 0 0;
  }

  .intimacy-summary {
    min-height: 46px;
    grid-template-columns: minmax(78px, 1fr) auto auto auto;
    gap: 5px;
    padding: 6px 7px;
  }

  .intimacy-summary-stamina,
  .intimacy-summary-action {
    padding: 3px 6px;
  }

  .intimacy-people {
    grid-template-columns: minmax(0, 1fr);
  }

  .intimacy-panel > header,
  .scene-result-card > header {
    margin-bottom: 4px;
  }

  .intimacy-people article {
    min-width: 0;
    padding: 3px 5px;
  }

  .intimacy-avatar,
  .intimacy-avatar img {
    width: 27px;
    height: 27px;
  }

  .intimacy-meta,
  .intimacy-finishes,
  .scene-result-meta,
  .scene-result-people {
    margin-top: 4px;
  }

  .scene-result-people {
    grid-auto-columns: minmax(190px, 86%);
  }

  .finish-tile {
    min-height: 24px;
    padding: 3px 8px;
  }

  .resource-detail-mask,
  .rumor-detail-mask {
    padding: 9px;
  }

  .resource-detail-card,
  .rumor-detail-card {
    width: 100%;
    padding: 20px 18px 19px;
  }

  .rumor-detail-card {
    max-height: calc(100dvh - 18px);
  }

  .rumor-alerts,
  .rumor-guidance {
    grid-template-columns: 1fr;
  }

  .option-chip {
    font-size: 0.74em;
    padding: 5px 9px;
  }

  /* 底部 dock:图标 26→20px,整体半高 */
  .dock {
    gap: 4px;
    padding: 3px 6px;
    margin-top: 4px;
    border-radius: 12px;
  }

  .dock-btn {
    gap: 1px;
    padding: 4px 2px 3px;
  }

  .dock-btn .ic {
    width: 20px;
    height: 20px;
  }

  .dock-btn span {
    font-size: var(--font-micro);
  }
}
/* ═══ 特殊场景：静音会议 ═══ */

.story-wrap.story-mute-meeting .story {
  padding-top: 48px;
}

.dock.mute-meeting-dock {
  border-color: rgba(74, 158, 124, 0.3);
}

.dock-btn.meeting-live {
  color: #23805c;
  background: rgba(70, 187, 133, 0.11);
  animation: mute-phone-breathe 2.1s ease-in-out infinite;
}

.dock-btn.meeting-frozen {
  filter: grayscale(0.75);
}

@keyframes mute-phone-breathe {
  50% {
    color: #147048;
    background: rgba(59, 195, 126, 0.2);
    box-shadow: inset 0 0 0 1px rgba(57, 173, 116, 0.25);
  }
}

.second-camera-rec {
  position: absolute;
  top: 14px;
  right: 54px;
  z-index: 34;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid rgba(255, 255, 255, 0.44);
  border-radius: 999px;
  color: #fff;
  background: rgba(18, 12, 12, 0.7);
  box-shadow: 0 5px 18px rgba(0, 0, 0, 0.28);
  font-size: 10px;
  letter-spacing: 0.1em;
  pointer-events: none;
  backdrop-filter: blur(7px);
}

.second-camera-rec__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ff4f52;
  box-shadow: 0 0 0 4px rgba(255, 79, 82, 0.17);
  animation: second-camera-rec-pulse 1.2s ease-in-out infinite;
}

.second-camera-rec b,
.second-camera-rec em {
  font: inherit;
  font-style: normal;
}

.second-camera-rec em {
  opacity: 0.72;
}

@keyframes second-camera-rec-pulse {
  50% {
    opacity: 0.42;
  }
}

.scene-plot-lock {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 8px 0;
  padding: 10px 12px;
  border: 1px solid rgba(222, 170, 70, 0.55);
  border-radius: 12px;
  background: rgba(248, 225, 164, 0.18);
  box-shadow: 0 8px 24px rgba(24, 18, 10, 0.1);
}

.scene-plot-lock__mark {
  flex: none;
  display: grid;
  place-items: center;
  min-width: 42px;
  height: 28px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(222, 170, 70, 0.22);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.scene-plot-lock__copy {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 2px;
}

.scene-plot-lock__copy small {
  font-size: 10px;
  opacity: 0.72;
}

.scene-plot-lock__copy b {
  font-size: 13px;
}

.scene-plot-lock__copy p {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  opacity: 0.86;
}

.scene-plot-lock__actions {
  flex: none;
  display: flex;
  align-items: center;
}

.scene-plot-lock__actions em {
  font-size: 11px;
  font-style: normal;
  opacity: 0.72;
}

@media (max-width: 540px) {
  /* 软键盘弹起后把非输入功能收起，配合把宿主 iframe 底边滚入可视区。 */
  .keyboard-open .dock,
  .keyboard-open .in-room-acts,
  .keyboard-open .peep-card {
    display: none;
  }

  .scene-plot-lock {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .scene-plot-lock__actions {
    width: 100%;
    justify-content: flex-end;
  }
}

@media (min-width: 640px) and (max-height: 520px) {
  .apt { height: min(var(--frame-h, 100dvh), 100dvh); padding: 4px; }
  .page { padding: 4px 8px; }
  .page > .ui-kicker { display: none; }
  .masthead { margin: 0 0 3px; font-size: 1.1em; line-height: 1.2; }
  .hud { margin: 0 0 4px; padding: 5px 8px; }
  .avatar-row { gap: 8px; margin: 0 0 4px; }
  .avatar { gap: 1px; }
  .avatar-glyph, .avatar > img { width: 28px; height: 28px; }
  .avatar-name { font-size: 0.6em; }
  .play-area { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 36%); gap: 7px; }
  .play-area > .story-wrap { height: 100%; min-height: 0; margin: 0; }
  .play-sidebar { display: block; min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 3px 5px; scrollbar-width: thin; }
  .play-sidebar .stage-tools { display: flex; flex-direction: column; }
  .play-sidebar .stage-tools > :deep(*) { flex: none; }
  .play-sidebar :deep(.aux-panel), .play-sidebar :deep(.drawer-panel), .play-sidebar :deep(.option-drawer-panel) { position: static; max-height: min(55dvh, 230px); margin-top: 4px; }
  .play-sidebar > .scene-bar { margin-top: 0; }
  .dock { flex: none; margin-top: 4px; padding: 0; }
  .dock-btn { min-height: 36px; padding: 4px 8px; }
}
@media (max-width: 540px) and (max-height: 700px) {
  .page { padding-top: 4px; padding-bottom: 4px; }
  .avatar-row { margin-top: 2px; margin-bottom: 2px; }
  .avatar-glyph, .avatar > img { width: 32px; height: 32px; }
  .stage-tools { flex-wrap: nowrap; }
  .stage-tools > :deep(.aux-disclosure), .stage-tools > :deep(.in-room-acts), .stage-tools > :deep(.option-drawer) { flex: 1 1 0; }
  .stage-tools :deep(.aux-handle), .stage-tools :deep(.drawer-handle), .stage-tools :deep(.option-drawer-handle) { gap: 4px; padding: 6px; }
  .stage-tools :deep(.aux-handle .ic), .stage-tools :deep(.drawer-handle .handle-arrow), .stage-tools :deep(.option-drawer-handle .ic), .stage-tools :deep(.aux-handle small) { display: none; }
  .stage-tools :deep(.option-drawer-handle span) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stage-tools > .peep-card { flex: 1 1 100%; }
}
</style>
