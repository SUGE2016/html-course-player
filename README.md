# HTML Course Player

**一套播放器，承载 HTML 课件、本地 PPTX 和课堂互动。**

面向编程课、技术分享和课堂演示：课件负责内容，播放器提供导航、代码高亮、局部放大和页内提问。直接投屏浏览器所在桌面即可。

[快速开始](#快速开始) · [本地 PPTX](#本地-pptx) · [课堂互动](#课堂互动) · [接入自己的课件](#接入自己的课件) · [路线图](https://github.com/SUGE2016/html-course-player/issues/1) · [MIT](LICENSE)

作者：Peter XU

![HTML 课件：代码高亮、页内提问入口和学生接入二维码](docs/images/html-player.jpg)

*HTML 示例中的代码页。提问入口与课堂工具直接放在播放器内。*

## 快速开始

克隆或下载仓库后，在仓库根目录执行对应命令。服务模式需要 **Node.js 24+**。

| 想做什么 | 启动方式 | 浏览器入口 |
| --- | --- | --- |
| 查看 HTML 示例 | `npm run demo` | [127.0.0.1:4189](http://127.0.0.1:4189/) |
| 体验页内互动 | `npm ci`，再运行 `npm run interactive` | [教师课件 :4280](http://127.0.0.1:4280/) · [学生端 :4282](http://127.0.0.1:4282/) |
| 打开本机 PPTX | `npm --prefix examples/pptx-lab ci`，再运行 `npm --prefix examples/pptx-lab start` | [本地 PPTX 播放器 :4198](http://127.0.0.1:4198/player.html) |

只查看 HTML 课件时，也可以直接打开 [examples/basic/index.html](examples/basic/index.html)，无需安装依赖。首次安装互动服务或 PPTX 解析依赖需要联网，运行资源来自本机。

以上默认地址仅供本机体验。学生使用自己的电脑或手机时，需要同一局域网、教师电脑实际 IP 和端口；`127.0.0.1` 不适用于学生设备。配置见 [互动服务说明](classroom/README.md)。

## 本地 PPTX

本地 PPTX 导入目前为实验功能。选择电脑上的 `.pptx`，使用公共播放器的页面导航、缩放与视窗移动。文件在浏览器内存中解析，**不上传、不在服务端保存**；旧 `.ppt` 请先在本机另存为 `.pptx`。

![PPTX 本地播放：内嵌视频、页面导航和重播控件](docs/images/pptx-player.jpg)

*十页虚构 PPTX 示例中的视频页，包含真实嵌入的 H.264/AAC 视频。*

| 内容 | 当前支持 |
| --- | --- |
| 文字与图形 | 保留原页序，显示文字、图片和常见图形；可搜索标题或页码 |
| 常见动画 | 逐条出现、消失、淡入淡出、直线飞入、对象点击触发 |
| 内嵌媒体 | 播放、暂停；切页停止，返回原页从零点待播 |
| 课堂提问 | 通过独立 JSON 配置按页码关联题目，复用现有互动服务 |

复杂路径、强调、高级转场及部分特殊对象尚未完整还原；兼容性面板会列出已识别的差异。字体依赖本机，音视频受浏览器解码能力影响。支持范围、限制和互动配置见 [PPTX 使用说明](examples/pptx-lab/README.md)。

## 课堂互动

点击当前页的提问按钮，即可在课件内展开题目和实时分布。支持单选、判断、投票，以及连续多轮作答、历史轮次查看与两轮对比；答案和分布可以显示或隐藏。课末由教师确认“课堂之星”。

![页内互动：题目、代码和学生作答分布与课件同屏](docs/images/classroom-interaction.jpg)

*虚构示例：1 名演示学生提交答案，统计面板显示当前分布。*

运行 `npm run interactive` 后，学生端可用 **001（演示甲）**、**002（演示乙）** 体验，姓名由名册关联。学生可输入 IP＋端口或扫码进入。

首次启动创建空 SQLite 数据库，重启保留记录；`Ctrl+C` 关闭演示服务。名册、作答、轮次和表彰记录保存在教师电脑。局域网开放、数据目录及自定义题库见 [互动服务说明](classroom/README.md)。

## 看清细节，不打断讲解

![局部放大：150% 缩放、比例输入和视窗移动按钮](docs/images/viewport-zoom.jpg)

*代码放大至 150%。拖动、滚轮和工具条可用于调整阅读位置。*

| 操作 | 用法 |
| --- | --- |
| 翻页 / 播放下一步 | 左右方向键；PPTX 的空格和右方向键先播放动画，再翻页 |
| 快速跳转 | 按 G，输入页码或标题，按 Enter |
| 局部放大 | Alt＋单击；PPTX 也提供“放大视窗”按钮 |
| 移动与微调 | 放大后拖动、方向键、滚轮或工具条；缩放输入精确到 1% |
| 恢复整页 | “退出放大”按钮或 Esc |
| 学生接入二维码 | HTML 互动示例中点击小二维码放大，点击“收起二维码”恢复全宽 |

HTML 的放大修饰键默认在 Linux 上为 Ctrl，其他系统为 Alt，可通过 `reveal.zoomKey` 配置；PPTX 入口使用 Alt。

## 接入自己的课件

HTML 与 PPTX 使用两种内容适配方式，共用导航、缩放和互动组件。HTML 可自由编写内容；PPTX 保留本地文件导入方式，提问点作为独立配置关联。

```text
player/                 公共播放器、主题、插件和内容适配器
examples/basic/         三页 HTML 示例，无互动服务依赖
examples/interactive/   带页内提问的 HTML 示例
examples/pptx-lab/      本地 PPTX 导入与公共播放器入口
classroom/              Node.js 互动服务及虚构样例数据
```

复制 `examples/basic/` 为 `examples/my-course/`，修改 `course.js` 和 `slides.js`：

```js
const slides = [
  { title: '课程标题', html: '<p>这里是正文。</p>' },
  {
    title: '一个例子',
    html: '<pre><code class="language-python">print(2 + 3)</code></pre>'
  }
];
```

```sh
node player/serve.cjs --chapter examples/my-course --port 4189
```

`course.js` 导航分组的 `from`、`to` 从 **0** 开始，包含两端。正文支持表格、SVG、图片和自定义动画；图片放入自己的 `assets/`，额外样式在 `index.html` 中加载。HTML 和脚本须来自可信作者，会直接渲染与执行。

<details>
<summary>插件配置：课堂互动、二维码与本地终端</summary>

**课堂互动**：在 `COURSE_CONFIG` 中设置 `chapter: 'Demo'`，在 `plugins` 中配置：

```js
classroom: {
  origin: 'http://127.0.0.1:4281',
  points: [[2, 'demo-add', '判断返回值']]
}
```

并在 `player.js` 后加载 `player/plugins/classroom.js`。这里的页码从 **1** 开始，题目 ID、章节与页码须与题库一致。

**二维码**：HTML 课件配置课堂互动后自动启用，小浮窗根据页面内容寻找空位，点击放大时临时分栏；也可单独配置 `joinQR: {origin: 'http://127.0.0.1:4281'}`，或用 `joinQR: {enabled: false}` 关闭。PPTX 入口当前使用互动面板内的接入信息。请使用 HTTP 预览，并允许课件来源嵌入互动服务。

播放器每 5 秒通过只读 `/embedded?mode=join` 同步接入地址和二维码。断线隐藏旧二维码，恢复后重试；该同步不发起题目、不写入作答记录。教师电脑 IP 变更后，按互动服务说明重新公布地址。

**本地终端**：在 `plugins` 中配置 `terminal: {url: 'http://127.0.0.1:7681/', title: '本地终端'}`，并在 `player.js` 后加载 `player/plugins/terminal.js`。通过 Alt+T 或悬浮入口打开。终端服务需自行部署，限制访问范围并配置认证与权限。

</details>

<details>
<summary>宿主与 DSH / Studio 集成接口</summary>

互动服务可独立运行，也可作为 Node.js 模块接入，见 [服务说明](classroom/README.md)。课程清单与受限静态预览接口见 [COURSE_FORMAT](player/COURSE_FORMAT.md)。

页内提问入口为 `/embedded?chapter=Demo&page=2&question=demo-add`；表彰使用 `mode=stars`。嵌入页面通过 `classroom:ready`、`classroom:close` 通知父页面，再次打开表彰可接收 `classroom:stars-open`。收发消息须校验来源窗口与 origin。

[路线图与任务](https://github.com/SUGE2016/html-course-player/issues/1) · [项目架构方向](docs/ROADMAP.md)

</details>

## 数据与测试

公开仓库仅包含通用代码和虚构样例。真实课件、题库、名册及运行记录放在 Git 忽略的 `private/`、`classroom/data/` 或仓库外目录。本文截图均来自仓库示例。

```sh
# HTML 播放器与互动服务
npm test
npm run test:classroom

# PPTX 导入、动画、媒体、ZIP 校验与键盘操作
npm --prefix examples/pptx-lab test
```

## 许可证

项目代码采用 [MIT](LICENSE)。Reveal.js 等组件的许可见 [第三方组件](player/THIRD_PARTY.md)；PPTX 解析使用 `@meshesha/pptxjs` 与 `fflate`（MIT），详见 [PPTX 使用说明](examples/pptx-lab/README.md)。
