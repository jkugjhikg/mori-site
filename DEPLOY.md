# 部署到 GitHub Pages

可以。这个站是纯静态的（HTML + CSS + JS，没有构建步骤、没有后端、没有外部资源），最适合 GitHub Pages。

部署后地址形如：

```
https://<你的GitHub用户名>.github.io/mori-site/
```

> 免费版 GitHub Pages 要求仓库是 **Public**。  
> 私有仓库想用 Pages，需要 GitHub Pro / Team / Enterprise。

---

## 方案 A：网页上传（不需要安装 Git，最省事）

### 1. 新建仓库

1. 登录 <https://github.com>。
2. 右上角 `+` → **New repository**。
3. Repository name 填 `mori-site`。
4. 选择 **Public**。
5. 不要勾选 “Add a README file”（保持空仓库最省事）。
6. 点 **Create repository**。

### 2. 上传网站文件

1. 在新建的仓库页面，点 **uploading an existing file**。
2. 打开 Windows 资源管理器，进入：

   ```
   D:\Music\mori-site
   ```

3. 选中里面的 **文件**（不是外面的 `mori-site` 文件夹）：

   ```
   index.html
   style.css
   main.js
   README.md
   DEPLOY.md
   .nojekyll
   ```

4. 把它们拖进 GitHub 的上传区域。
5. 下方 Commit changes 填一句说明，例如 `deploy MORI site`，点 **Commit changes**。

> ⚠️ 一定要让 `index.html` 位于仓库**根目录**。  
> 如果上传后路径变成 `mori-site/index.html`，首页会 404，需要把文件移到根目录。

> 如果上传框里看不到 `.nojekyll`：在仓库里点 **Add file → Create new file**，文件名填 `.nojekyll`，内容留空或写一行注释，提交即可。它不是必需的，但加上可以避免 GitHub 用 Jekyll 处理静态文件。

### 3. 开启 Pages

1. 进入仓库的 **Settings**。
2. 左侧选 **Pages**。
3. **Build and deployment** → Source 选 **Deploy from a branch**。
4. Branch 选 **main**，文件夹选 **/ (root)**。
5. 点 **Save**。

等待 1–3 分钟，Pages 页面顶部会出现：

```
Your site is live at https://<用户名>.github.io/mori-site/
```

第一次打开如果 404，通常只是还在构建，等一会儿再刷新。

### 4. 验证

- 首页能正常显示 MORI 森屿；
- 点「进入体验」后有声音和滚动效果；
- 手机打开也正常；
- 如果样式丢失，检查 `style.css`、`main.js` 是否在仓库根目录，且大小写与引用一致。

---

## 方案 B：Git 命令行（装过 Git 后）

```powershell
cd D:\Music\mori-site

git init -b main
git add .
git commit -m "deploy MORI site"

git remote add origin https://github.com/<你的用户名>/mori-site.git
git push -u origin main
```

然后按上面的「开启 Pages」操作即可。以后改完网站：

```powershell
git add .
git commit -m "update"
git push
```

Pages 会自动重新构建。

---

## 常见问题

| 问题 | 原因 / 解决 |
|---|---|
| 访问 404 | Pages 没开启、分支选错、`index.html` 不在根目录，或刚部署还没构建完 |
| 页面没有样式 | `style.css` 没上传、上传到了子目录，或文件名大小写不一致 |
| 没有声音 | 必须先点「进入体验」；浏览器不允许无交互自动播放；检查左下角是否静音 |
| 手机上很卡 | 关闭其他标签页；页面有 Canvas 走廊和全屏噪点动画，低端机可能掉帧 |
| 想绑定自己的域名 | Settings → Pages → Custom domain，按提示配置 DNS CNAME |
| 不想公开源码 | GitHub Pages 免费版不支持私有仓库；可改用 Cloudflare Pages（支持私有仓库） |

## 国内访问提示

`*.github.io` 在国内网络下有时会慢或间歇性打不开。如果主要给国内用户看，建议同一套文件再部署一份到 Cloudflare Pages / Netlify / Vercel，或使用自己的域名 + 国内 CDN。它们都直接吃这个静态目录，不需要改代码。

## 当前目录里需要上传的文件

```
index.html
style.css
main.js
README.md
DEPLOY.md
.nojekyll
```
