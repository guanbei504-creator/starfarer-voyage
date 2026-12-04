[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/guanbei504-creator/starfarer-voyage/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/guanbei504-creator/starfarer-voyage/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# 星渊远航 · Starfarer Voyage

一局完整的 2D 太空探索游戏：开单人勘测船「拾星号」，在原创的烛龙星系里绘星图、找遗物、算油耗，在 12 天期限内回家。

## 玩法

- **飞**：WASD / 方向键推进（带惯性漂移与尾焰），S 制动，滚轮缩放星图；恒星与行星都有引力，小行星带会撞伤船体。
- **勘测**：靠近行星或空间站、减速到 60 以下，按住 E 读条 3 秒完成勘测，拿矿石、数据与燃料。
- **扫描**：Q / 空格 / 点击画布放出扫描波，耗 5 点能量，发现藏起来的遗迹信号。
- **抉择**：燃料只够走一条紧凑路线；冰水世界霜镜能补油，母港晨曦站能加满修船——先去哪、回不回得来，都是算计。
- **目标**：勘测 4 颗行星与残阳站，找回 3 件遗物，12 天内返回晨曦站复命。超时或船体归零即失败。

## 试玩

```sh
node serve.ts
# 打开 http://localhost:8080
```

纯静态文件，`game/index.html` 在桌面 Chrome 离线可玩，零网络请求；音效由 WebAudio 现場合成，不带音频文件。

## 结构

| 文件 | 干什么 |
|---|---|
| `game/index.html` + `game/style.css` | 页面骨架与舰桥界面 |
| `game/src/config.js` | 全部调参、星球与遗迹数据 |
| `game/src/world.js` | 造星系：天体、小行星带、遗迹落点 |
| `game/src/physics.js` | 推力、漂移、引力、碰撞 |
| `game/src/render.js` | 画星系：星云、行星、飞船、星图 |
| `game/src/audio.js` | WebAudio 合成音效 |
| `game/src/input.js` | 键盘与鼠标输入 |
| `game/src/ui.js` | 资源栏、任务清单、发现日志 |
| `game/src/game.js` | 状态机、勘测、扫描、胜负、截图摆拍 |
| `game/src/main.js` | 启动与主循环 |
| `main.ts` | 交卷程序：拷 `game/` 与 `screenshots/`、写 `dossier.json` |

## 参赛

make.fun 比赛 `best-space-exploration-game-20261204-1200`（做最好的太空探索游戏），2026-12-04 至 2026-12-07。
