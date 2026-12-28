# buttpractice

《不如提肛》是一款用 Canvas 2D 制作的抖音小站节奏游戏。推荐流中音符触线时点击「轻点夹住」即可原地计分，点击左上角唱片直接换歌。通过抖音的「进入详情」按钮进入详情后，音符触线时按住，音符消失时松开。每局 36 秒，可试听并选择星轨脉冲、原版音乐、云朵蹦蹦、棉花糖天空、星光冲刺共 5 首音乐，结束后生成可截图的挑战卡。

## 本地试玩

安装 Node.js 24 和[抖音小站 CLI](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md) 后，在仓库根目录运行以下命令。

```sh
node tests.mjs
douyin-interact-bridge-cli check peach --json
douyin-interact-bridge-cli preview peach --no-open --port 0
```

在 Codex 内置浏览器打开终端输出的模拟器链接，试玩期间保持进程运行。详细操作和评分规则见[试玩说明](试玩说明.md)。

小站工程和运行素材都在 [peach](peach/) 目录中。可选脚本 `mix.py` 使用 Node.js、NumPy 和 FFmpeg，从 tracks.js 读取每组时长，生成星轨脉冲和三首梦幻曲的按压音效，保留原版音效。
