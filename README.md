# 喵喵小厨 · Kitty Kitchen

两人共用的中文点餐应用。手机主屏幕和桌面浏览器访问同一个服务。暖黄主题、猫咪主厨和八张菜品插画均随项目提供。

## 本机体验

使用 Node.js 24，在项目根目录执行 `node server.js --demo`，打开 http://127.0.0.1:3210 。无需安装依赖。右上角点「宝贝」或「大厨」切换角色。体验模式免密码，仅绑定本机，数据保存在 data/demo，请勿用隧道或反向代理公开体验模式。

1. 宝贝在菜单点加号、打开餐袋、填写留言并确认下单。点爱心可收藏。
2. 大厨在接单台打开制作教程，查看用量和步骤。接单后点「做好啦」通知点餐页更新状态。
3. 大厨在菜品管理新增、编辑、下架或重新上架。可选九种封面。教程每行一步，下单后保留当时的菜谱。

## 两台设备正式使用

需要单实例 Node.js 服务、持久磁盘和 HTTPS 域名。GitHub 仓库保存源码，静态托管无法运行本项目的 API。

在服务器的私密环境变量配置中分别设置 GUEST_PASSWORD 和 CHEF_PASSWORD，使用两个不同的随机密码，均至少 12 位。不要把密码写进 Git。然后任选一种方式启动。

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

执行 `node --test`，使用临时数据库验证双角色权限、收藏、下单去重、下架、菜谱快照和订单进度。
