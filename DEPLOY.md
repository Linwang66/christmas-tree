# 部署到自己的服务器

这个站点是**零依赖的 Node.js 静态服务器**：不需要 `npm install`，把整个目录传上去、用 Node 跑起来就行。

> 关键前提：`.task` 模型和 `vendor/` 目录必须一起上传，缺了任何一个手势识别都会失效。

---

## 一、上传并解压

```bash
scp christmas-tree-deploy.zip user@你的服务器:/var/www/
ssh user@你的服务器
cd /var/www
unzip christmas-tree-deploy.zip
cd christmas-tree
```

解压后 `server.js` 所在目录就是站点根目录。

---

## 二、启动

默认端口 `5173`，可以用环境变量或命令行参数改成任意端口：

```bash
PORT=8080 node server.js        # 环境变量（推荐，PaaS 平台也认这个）
node server.js 8080             # 命令行参数
```

Windows：

```bat
set PORT=8080 && node server.js
```

看到下面这行就成功了：

```
✅ Server running at http://127.0.0.1:8080
```

### 后台常驻

**pm2（最省事）**

```bash
npm i -g pm2
PORT=8080 pm2 start server.js --name xmas-tree
pm2 save && pm2 startup
```

**systemd**

```ini
# /etc/systemd/system/xmas-tree.service
[Unit]
Description=Christmas Tree
After=network.target

[Service]
WorkingDirectory=/var/www/christmas-tree
Environment=PORT=8080
ExecStart=/usr/bin/node server.js
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload && systemctl enable --now xmas-tree
```

---

## 三、放行端口

```bash
# ufw
ufw allow 8080/tcp

# firewalld
firewall-cmd --permanent --add-port=8080/tcp && firewall-cmd --reload
```

云服务器还要在控制台的**安全组**里放行同一个端口，否则外网依旧连不上。

---

## 四、⚠️ 摄像头必须走 HTTPS

浏览器只在 **HTTPS** 或 **localhost** 下允许 `getUserMedia`。用 `http://你的服务器IP:8080` 打开，点「开启摄像头」会直接被拒（只能玩「无摄像头漫游」）。

正式给别人看，建议用 nginx 反代 + 免费证书：

```bash
apt install nginx certbot python3-certbot-nginx
```

```nginx
# /etc/nginx/sites-available/xmas
server {
    listen 80;
    server_name your-domain.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/xmas /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d your-domain.com      # 自动签证书 + 改配置
```

`certbot` 跑完就是 `https://your-domain.com`，摄像头可以正常授权。`/api/photos` 接口走反代也没问题。

---

## 五、登录暗号

`login.js` 里的 `PASSWORD` 是**前端**校验，挡的是随手拿到链接的人，不是访问控制。暗号在源码里是明文的，懂技术的人可以直接跳过。

真要防护，两条路：

1. 用 nginx 的 Basic Auth（几行配置，最省事）：
   ```bash
   apt install apache2-utils
   htpasswd -c /etc/nginx/.htpasswd yourname
   ```
   ```nginx
   location / {
       auth_basic "A Christmas Wish";
       auth_basic_user_file /etc/nginx/.htpasswd;
       proxy_pass http://127.0.0.1:8080;
   }
   ```
2. 或者把校验挪到 `server.js` 里（服务端校验通过后才发页面）。需要就说一声。

---

## 六、照片

- 想让照片自动上树：把图片丢进**站点根目录**（和 `server.js` 同级），刷新页面即可，按修改时间排序。
- 目录里的图片任何人都能通过 `/图片名` 访问——**别放私人照片到公网服务器**。
- 用「回忆」面板上传的照片只存在访客自己的浏览器里，不会落到服务器上。

---

## 七、常见问题

| 现象 | 原因 |
| --- | --- |
| 打开是空白 / 404 | 不是在本目录启动，或 `index.html` 不在 `server.js` 同级 |
| 手势一直不识别 | `hand_landmarker.task` 或 `vendor/mediapipe/wasm/` 没传全（二进制文件容易被 Git/FTP 破坏） |
| 摄像头点不动 | 用的是 http + 公网 IP，需要 HTTPS 或 localhost |
| 端口被占 | `EADDRINUSE`，换个 `PORT` 或干掉占用的进程 |
| 样式正常但没树 | WebGL 被浏览器/显卡禁用，换 Chrome/Edge 试试 |
