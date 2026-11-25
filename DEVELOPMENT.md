# BGXiong Infinite Canvas 开发规范

## 触摸板平移方向

宿主可通过 `getTrackpadPanDirection` 分轴反转双指平移。偏好在无修饰键的像素级输入被判定为平移后应用，惯性沿调整后的方向继续。默认沿用下述方向，捏合、鼠标缩放、修饰键滚轮及中键拖曳沿各自路径运行。

双指往哪滑，画布节点就在屏幕上往哪走。中键拖动和触屏双指移动都直接使用指针或双指中点的屏幕位移，是确认方向的参照。

1. [`canvasWheel.ts`](src/utils/canvasWheel.ts) 按 `deltaMode` 换算像素，并区分触摸板平移、鼠标滚轮和捏合。两个轴都保留 DOM 滚动方向。
2. [`canvasWheelGestureSession.ts`](src/utils/canvasWheelGestureSession.ts) 判定平移后，将同方向的滚动增量交给 [`wheelPanGesture.ts`](src/utils/wheelPanGesture.ts) 合帧与处理惯性。
3. [`wheelZoomCoalescer.ts`](src/utils/wheelZoomCoalescer.ts) 统一将滚动转换成画布位移：`panTo(panX - dx, panY - dy)`。宿主、解析器和手势会话都禁止再单独反转横轴。

2026-11-18 实机对照中，Windows WebView2 双指右划上报 `deltaX = -102`。带有额外反转的 `rc.6` 将节点向左移动 102 px。修复后的 `rc.7` 用 `-(-102)` 得到向右 102 px。原开发窗口的双指左右滑复测均跟手，日志里也分别观察到负滚动值产生正画布位移、正滚动值产生负画布位移。

### 修改与验收

- 先固定宿主实际加载的包版本和摘要。在空白画布上分别做一次明确的单向右划和左划，记录物理方向及节点实际移动方向，并在同一手势时段对照 `IC_CANVAS_WHEEL` 的 `wheel_raw.deltaX`、`wheel_flush.panDelta.dx`、`appliedDPan.x`。高频日志有节流，应用端同一帧可能合并多个原始事件。
- 用真实输入值回归 [`canvasWheelGestureSession.test.ts`](src/utils/__tests__/canvasWheelGestureSession.test.ts)，并在宿主加载锁定包后断言实际渲染层的平移。覆盖左右、斜向、中键对照、Ctrl 滚轮和捏合。合成事件用来回放已确认的输入，物理方向由实机对照确认。
- 变更后在目标宿主实测左右跟手，保存包摘要和实机记录。实机未能重现或确认时，记录实际观察结果，先查事件来源和包身份再决定是否修改算法。
