# 瑶瑶小厨 · Cooking for You

两人共用的中文点餐应用。手机主屏幕和桌面浏览器访问同一个服务。黄绿色主题、Hello Kitty 主厨和八张菜品插画均随项目提供。

## 本机体验

使用 Node.js 24，在项目根目录执行 `node server.js --demo`，打开 http://127.0.0.1:3210 。无需安装依赖。右上角点「宝贝」或「大厨」切换角色。体验模式免密码，仅绑定本机，数据保存在 data/demo，请勿用隧道或反向代理公开体验模式。

1. 宝贝在菜单点加号、打开餐袋、填写留言并确认下单。点爱心可收藏。
2. 大厨在接单台打开制作教程，查看用量和步骤。接单后点「做好啦」通知点餐页更新状态。
3. 双方都能在菜品管理新增、编辑、下架、重新上架或确认删除。可选九种封面。教程每行一步，下单后保留当时的菜谱。

## 两台设备正式使用

需要单实例 Node.js 服务、持久磁盘和 HTTPS 域名。GitHub 仓库保存源码，静态托管无法运行本项目的 API。

在服务器的私密环境变量配置中分别设置 GUEST_PASSWORD 和 CHEF_PASSWORD，使用两个密码，每个至少 8 位，建议使用不同的随机密码。不要把密码写进 Git。然后任选一种方式启动。

- 本机反向代理用 `node server.js`，默认监听 127.0.0.1:3210。可配置 HOST、PORT 和 DATA_DIR（默认 data/live）。
- Docker 在已导出上述两个变量的服务器执行以下命令，保留 kitty-data 卷。

```sh
docker build -t kitty-kitchen .
docker run -d --name kitty-kitchen --restart unless-stopped \
  -p 127.0.0.1:3210:3210 -v kitty-data:/data \
  -e GUEST_PASSWORD -e CHEF_PASSWORD kitty-kitchen
```

将域名根路径全部反向代理至该端口，启用 HTTPS，禁用代理缓存。两人打开同一网址并选择各自身份。iPhone 可在 Safari 分享菜单中选择「添加到主屏幕」，Android 可通过浏览器菜单安装。正式登录 Cookie 需要安全连接，会话最长七天，重启服务后重新登录。

菜单、收藏和订单在前台每三秒刷新，餐袋和未提交的留言仅保留在当前页面。需要联网，无后台推送。单实例使用 SQLite 存储完整数据，定期停服备份 DATA_DIR。示例菜仅在首次建库时导入。

## 测试

执行 `node --test kitchen.test.js imports.test.js sync/worker.test.js`，使用临时数据库验证双角色权限、收藏、下单去重、下架、菜谱快照和订单进度。

## Cloudflare 免费套餐与 iPhone 安装

云端入口是 worker.js。静态资源和接口使用同一域名。一个 SQLite Durable Object 保存两个账号的菜单、订单、收藏和会话。云端首次启动会导入示例菜单，本机测试订单不会上传。部署时保持 Worker 名、绑定、类名及对象名称不变，以继续使用同一数据库。

1. 使用 Node 24 和 npm，在项目根目录运行 `npx wrangler@4 login --scopes account:read user:read workers_scripts:write`。
2. 在受保护的本地文件 data/cloud.json 中设置 GUEST_PASSWORD 和 CHEF_PASSWORD 两个 JSON 字段。每个至少 8 位，建议使用不同的随机密码。该文件不要提交或放入 public。
3. 运行 `npx wrangler@4 deploy --secrets-file data/cloud.json`。首次使用需注册免费的 workers.dev 子域名。只选 Workers Free。不要在已有同名项目上覆盖部署。
4. 两部 iPhone 用 Safari 打开部署返回的 HTTPS 地址，点分享 → 添加到主屏幕 → 如有「作为网页 App 打开」则开启 → 添加。各自从桌面图标进入，输入账号和密码登录。不要使用局域网测试二维码。
5. 一部用 Wi-Fi，另一部用蜂窝网络，保持应用在前台。下单后等约 3 秒，检查接单台，再反向检查制作进度和修改菜品后的菜单。需要联网，不提供后台通知。

菜品和教程由双方在菜品管理中保存，随后自动同步。历史订单使用下单时的版本。修改程序代码后需再次运行部署命令，再重新打开应用获取新界面。仅推送 GitHub 不会自动部署。免费额度耗尽时服务可能暂时不可用。

本地验证使用独立测试密码和空白存储。将两项密码写入本地 .dev.vars，运行 `npx wrangler@4 dev --local --port 8791 --persist-to .wrangler/test-1`，在另一终端执行 `TEST_LOCAL_WORKER=1 node --env-file=.dev.vars --test kitchen.test.js`。每次重测请更换空白测试目录，避免上次数据影响断言。

## WtwCymCooking

主入口 https://wtwcym.hellokitty-kitchen.workers.dev 通过服务绑定调用原应用。原数据库继续使用。旧后缀已更换，请从新网址重新添加到 iPhone 主屏幕。账号 cym 为宝贝，wtw 为大厨。正式环境仅接受账号和密码，角色由服务端决定。旧会话需重新登录。

应用更新时部署原 Worker 即可。只在首次启动或修改入口配置时执行 `npx wrangler@4 deploy -c wrangler.alias.jsonc`。新入口不保存密码或订单。

## 需求文档与迭代

[Google Docs 原文](https://docs.google.com/document/d/1_Xggpsq69IF6K7dQrD4cOTRcNPD0h_x0yvcl4yCav7g/edit) 单向导出为 [docs/requirements.md](docs/requirements.md)。该文件是源文档的镜像，不在 GitHub 手工编辑。原文中的候选功能、字段示例与当前版本可能存在差别。文档更新不执行代码、不自动部署。

独立的 yaoyao-doc-sync 定时任务每分钟尝试一次。使用 `npx wrangler@4 deploy -c sync/wrangler.jsonc` 部署，通过下方手机入口配置令牌，或设置该任务专属的 GITHUB_TOKEN 加密变量，令牌仅授予 Cooking-Menu 仓库 Contents 读写权限。不要把令牌放在点餐服务、仓库或 Google 文档里。网页仅提供受设置码保护的配置功能。源文档必须允许凭链接读取。更改权限、导出失败或令牌过期时保留现有副本，可在 Cloudflare 日志查看错误并恢复权限。内容相同跳过提交，更新时校验原文件 SHA。同步为分钟级轮询，受 Google 导出缓存和网络延迟影响。原生评论和修订历史不在 Markdown 内。

### 首轮已开发功能

- 大厨在接单台管理厨房状态和公告，查看待接单与制作中数量。营业中与备菜中允许提交，休息打烊只暂停新单，原订单可继续处理。
- 餐袋支持按设备当地时间预约、选择用餐场景。每道菜可选择辣度、分量、加料和忌口，同一道菜的所有份数共用一份设置。未提交内容保存在当前浏览器，提交成功或主动退出后清除。
- 接单台的备料清单按未完成订单的菜谱快照和份数合并同名同单位食材，可勾选并复制待采购项。使用顿号、逗号、分号或换行分隔食材，例如「番茄 2 个、鸡蛋 1 个」。分量和加料没有固定换算比例，须对照订单手动调整。总需求改变时对应勾选会清除。清单只对大厨可见。

### 手机配置同步令牌

同步 Worker 的独立设置页为 https://yaoyao-doc-sync.hellokitty-kitchen.workers.dev/ 。设置码只在有效期内可用，一旦保存就无法覆盖。禁止分享带有设置码的二维码。输入令牌后会先向 GitHub 验证仓库文档读取权限，验证成功才写入独立的 SyncVault。令牌使用 AES-GCM 加密，密钥保存在 Cloudflare 的 VAULT_KEY Secret。保留该密钥和现有 Durable Object 绑定，切勿重新生成密钥覆盖现有密文。SETUP_HASH 和 SETUP_UNTIL 分别设置一次性设置码的 SHA-256 摘要（Base64）和截止时间（毫秒时间戳）。若已配置直接托管的 GITHUB_TOKEN，定时同步会优先使用它并锁定手机入口。首次写入 GitHub 是否成功应在文档变更后核对提交记录。

## V1.3 菜品管理与导入

- 宝贝从「今日菜单 → 菜品管理」进入，大厨使用「菜品管理」页签。双方都能看到下架草稿和编辑教程。宝贝的普通点餐页和订单不返回教程，接单、厨房设置和备料仍仅限大厨。
- 食材请按「鸡蛋 2 个、牛奶 100 毫升」填写，步骤每行一步。系统检查常用单位及步骤是否为空，无法判断实际配料是否齐全。旧菜保留上架状态，修改后缺用量或步骤需先下架暂存。删除仅隐藏菜品并清理收藏，历史订单和引用的封面保留。
- 「图片 / 正文导入」可按下方格式一次粘贴最多 12 道菜。逐道核对，重名时选择新增、覆盖或跳过。上架前请检查识别结果。小红书仅尝试读取公开笔记的标题、描述和最多四张公开配图。无法读取时点「改用正文或截图」，保留分享链接。
- 本机照片保存在 DATA_DIR/media。云端自定义封面需先配置私有 R2 存储桶 yaoyao-kitchen-media，使用 `npx wrangler@4 deploy -c wrangler.r2.jsonc` 部署并在后续部署沿用此配置。图片经浏览器缩至最长边 1280px，优先 WebP，不支持时用 JPEG。仅登录后可读取。公开笔记的候选图片可能在预览时写入 R2，取消导入不会自动清理。
- 识别需在 kitty-kitchen 服务设置 Secret GEMINI_API_KEY，可用 GEMINI_MODEL 覆盖默认模型 gemini-3.1-flash-lite。仅在勾选同意后发送图文。未接通时，正文分栏和手动编辑仍可使用。不要将密钥写入配置文件。

```text
菜名：番茄炒蛋
分类：家常菜
用时：10
食材：鸡蛋 2 个、番茄 2 个、油 1 勺、盐 1 克
步骤：鸡蛋打散，热油炒熟盛出。
番茄切块炒出汁，加鸡蛋和盐翻匀。
菜名：下一道菜
```
