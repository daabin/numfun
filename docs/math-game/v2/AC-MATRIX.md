# 数字小乐园 v2 · 验收对照表（AC-01…AC-15）

交付版本：`feature/math-game-v2`。自动化证据位于 `test/*.test.mjs`；运行证据见交付证据目录（`evidence/`）。
状态：**GREEN**=自动化覆盖；**PARTIAL**=部分自动化、其余需人工/QA 复核；**QA**=待测试与部署（QA）阶段独立取证。

| AC | 内容摘要 | 状态 | 证据 / 责任 |
| --- | --- | --- | --- |
| AC-01 | `file://` 可玩、Network 零请求、Console 零 error | GREEN（本地） | 无头 Chrome 通关零异常（`evidence/browser-smoke.log`）；资源门禁禁止任何 URL（`test/resource.test.mjs`）。DevTools Network 计数由 QA 复核。 |
| AC-02 | 首页四入口、任意页返回、360/768/1280 无横向滚动 | PARTIAL | 状态机与返回实测（browser-smoke）；三视口截图与无横向滚动 → QA。 |
| AC-03 | 12 关数据驱动、完成解锁、星级、刷新保留 | GREEN（逻辑）+ PARTIAL（刷新） | 12 关数据（`test/data.test.mjs`）、星级（`test/logic.difficulty.test.mjs`）、存档保留（`test/logic.save.test.mjs`/`store.test.mjs`）；解锁 UI 实测锁定 11→10（browser-smoke）。刷新持久化由 QA 在真实浏览器复核。 |
| AC-04 | 6 玩法可玩、每种≥2 次、答错可重试无惩罚 | GREEN | 6 生成器合法性（`test/logic.generate.test.mjs`）；5 局覆盖 6 渲染分支（browser-smoke）；无扣分/倒计时代码。 |
| AC-05 | 300 局自动校验 + 同种子一致 | GREEN | `test/logic.deck.test.mjs`（300 局、确定性、槽位 20–45%）。 |
| AC-06 | 三级升降档、70% 玩家 100 局不越界 | GREEN | `test/logic.difficulty.test.mjs`。 |
| AC-07 | ≥24 角色/≥12 轮廓/6 表情；10 角色 360px 可见 | PARTIAL | 目录与完整性（`test/data.test.mjs`）；10 角色布局 CSS 自动换行；360px 完整可见截图 → QA。 |
| AC-08 | 反馈 ≤100ms；仅 transform/opacity；减弱无位移粒子；隐藏暂停 | PARTIAL | 动效仅 transform/opacity（静态检查）；reduced-motion 与 visibilitychange 暂停已实现（`math-game.ui.js`/css）；≤100ms 计时与截图 → QA。 |
| AC-09 | 连玩 20 局 DOM/监听不增长 | QA | 单局游玩屏 DOM 125 节点（browser-smoke）；20 局前后对比 → QA。 |
| AC-10 | ≥10 音效+2 音乐、首次手势前不播放、独立开关持久化、峰值≤-1dBFS | PARTIAL | 12 音效/2 音乐（`test/resource.test.mjs`）；首次手势解锁与开关持久化已实现；峰值（OfflineAudioContext）→ QA。 |
| AC-11 | 刷新保留、损坏/抛错仍可玩、重置二次确认 | GREEN | `test/logic.save.test.mjs`、`test/store.test.mjs`；重置二次确认（`math-game.ui.js`）。 |
| AC-12 | 家长角今日/7 天正确、只读、本地声明、断网可用 | PARTIAL | 页面渲染且今日题数实测（browser-smoke）；7 天趋势正确性与断网 → QA。 |
| AC-13 | 近两年浏览器/iOS15+、键盘通关、按钮≥64px、对比度、aria-live | QA | 已实现 64px 按钮、aria-live、原生 button 键盘可达；跨浏览器/iOS/对比度实测 → QA。 |
| AC-14 | `node --test` 全绿；新增 AC-05/06/11 与资源门禁；MATH-GAME.md 更新；无 TODO/FIXME；AC 对照表 | GREEN | `node --test` 55/55（`evidence/verify-test.log`）；资源门禁测试；`MATH-GAME.md` v2；无 TODO/FIXME（resource 测试）；本表即对照表。 |
| AC-15 | 未改非目标文件；无 URL/位图/库；`node build.js` 退出 0 且 index.html 不变 | GREEN | `git status` 干净、`node build.js` 退出 0 且不改 `index.html`（`evidence/verify-build.log`）；资源门禁测试。 |

## 未验证 / 待 QA 事项

- 三视口（360/768/1280）截图、无横向滚动、首屏可交互耗时、10s FPS、20 局 DOM/监听增长（AC-02/07/08/09）。
- 音频峰值（≤-1dBFS）、iOS `file://` 音频解锁与存档、键盘独立通关、减弱动效人工清单（AC-08/10/13）。
- 跨浏览器可用性抽样（Chrome/Edge/Firefox/Safari/iOS Safari 15+）（AC-13）。
- 刷新持久化的真实浏览器复核（AC-03/11）。

以上不属于单元/静态门禁可判定项，按工单由「测试与部署（QA）」独立取证。
