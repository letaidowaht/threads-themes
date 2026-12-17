# Threads Themes

Threads Themes 可以把 Threads 換成郵件信箱的外觀。你可以選擇安裝 Chrome / Edge 擴充套件（Manifest V3）或使用者腳本（Tampermonkey / Greasemonkey）。提供三種主題：**新版 Outlook（深色）**、**Gmail（淺色）**，以及把貼文偽裝成待 review PR 列表的 **GitHub（深色）**，另外還有圖片模糊、老闆鍵（`Esc`）、分頁偽裝等功能。功能說明請看 [threads-outlook-extension/README.md](threads-outlook-extension/README.md)。

- 下載：[最新版本](https://github.com/letaidowaht/threads-themes/releases/latest)
- 安裝頁：GitHub Pages（由 `pages.yml` 部署）

## 安裝使用者腳本

1. 安裝 [Tampermonkey](https://www.tampermonkey.net/) 或 Firefox 的 [Greasemonkey](https://addons.mozilla.org/firefox/addon/greasemonkey/)。使用 Chromium 系瀏覽器時，請在 Tampermonkey 的擴充功能詳細資料中開啟「允許使用者指令碼」（Allow User Scripts）。
2. 在安裝頁點「安裝使用者腳本」並確認安裝，或從[最新版本](https://github.com/letaidowaht/threads-themes/releases/latest)下載 `threads-themes.user.js`，在腳本管理器中匯入。若該版本尚未提供腳本，可依下方開發步驟自行建置。
3. 重新整理 [Threads](https://www.threads.com/)。請勿同時啟用本專案的擴充套件和腳本，以免載入兩次。

從 Outlook 的「檢視」、Gmail 的齒輪選單或 GitHub 的 Settings 分頁切換主題。按 `Esc` 切換工作郵件，按 `Alt+Shift+O` 在原版 Threads 與信箱之間切換。腳本管理器的選單也可以切換介面、設定分頁偽裝、顯示信箱、收件人名稱及分頁標題。其他已開啟的分頁重新整理後套用設定。

## 文件

- [彈出視窗（popup）說明](docs/popup.md)：每個選項的作用、設定怎麼傳到頁面、已知問題

## 專案結構

```
docs/                        文件（例如 popup 說明與截圖）
threads-outlook-extension/   擴充套件原始碼（在 Chrome 選「載入未封裝項目」時選這個資料夾）
site/                        安裝說明頁（GitHub Pages）
scripts/                     npm 腳本：檢查、打包、同步版本號（只用 Node 內建模組，不需要安裝套件）
.github/workflows/           CI、自動發佈 release、Pages 部署
```

## 開發

需要 Node.js 22.2 以上，不用執行 `npm install`，因為沒有任何相依套件。

```bash
npm run check   # 檢查 manifest、檔案參照、JS 語法，以及版本號是否一致
npm run build   # 在 dist/ 產生兩份擴充套件 ZIP、threads-themes.user.js 和 site/
node --test scripts/userscript.test.mjs  # 建置後檢查腳本、安裝連結及設定讀取
```

`scripts/userscript.mjs` 依照 manifest 的版本、網址和載入順序，將兩套 CSS、啟動程式和內容腳本包成單一檔案。GitHub Pages 使用同一份腳本，安裝連結指向 `./threads-themes.user.js`。測試 PR 時可以從 CI 的 artifact 取得腳本。

## 協作規則（給人和 AI 都適用）

修改這個 repo 之前請先讀這一節。AI 代理（Claude Code、Codex、Copilot 等）也要遵守。

### 流程

1. **不要直接 push 到 `main`。** 先開分支（`feat/…`、`fix/…`、`chore/…`、`release/x.y.z`），再開 PR，CI（`ci-check`）通過才能合併。
2. 開 PR 前，在本機先跑 `npm run check && npm run build`，兩個都要通過。
3. Commit 訊息使用 [Conventional Commits](https://www.conventionalcommits.org/)，例如 `feat: …`、`fix: …`、`chore(release): v1.2.0`。
4. **版本號只能用 `npm run bump:*` 改**，不要手動改 `manifest.json` 或 `package.json` 的 version，也不要自己建立 tag 或 release，這些都交給 Release workflow。Chrome 的版本號只接受 1 到 4 段數字，不能用 `-beta` 這類後綴。
5. **不新增 npm 相依套件。** `scripts/` 只用 Node 內建模組；真的需要套件時，先在 PR 裡說明理由。
6. **PR 確認沒問題後，再請維護者 review。** 本機檢查通過、Chrome 手動測過（見下方的手動測試清單）、CI 也通過之後，在 PR 留言 `@letaidowaht` 說明可以 review 了；有權限的話，也可以直接在 PR 右側的 **Reviewers** 指定。還在修改中的 PR 請先開成 Draft。

### 隱私

- 擴充套件**不能發出任何網路請求**，也不能把資料送到外部；所有處理都在本機完成。
- repo 裡不能出現個人資料：真實姓名、email、帳號、截圖都不行（根目錄的 `*.png` 已經被 `.gitignore` 排除）。範例資料一律用假資料。
- Commit 一律使用 GitHub noreply email。

### 程式架構規則

| 檔案 | 職責 |
|---|---|
| `src/i18n.js` | 介面語言。`t("中文原文")` 以中文原文當鍵值，英文翻譯寫在同一個檔案的 `EN` 裡；預設跟隨瀏覽器（電腦）語系 |
| `src/boot.js` | `document_start` 執行。**只能做同步的事**：從 `localStorage` 讀快取，然後幫 `<html>` 加上 class。不能等 `chrome.storage` |
| `src/content.js` | 設定、啟用與停用、分頁偽裝、MutationObserver、同步 boot 快取 |
| `src/threads-parser.js` | 從 Threads 的 DOM 抓資料，只回傳純資料 |
| `src/outlook-ui.js` | 渲染整個 UI（兩種主題共用同一份 DOM） |
| `src/outlook.css` / `src/theme-gmail.css` / `src/theme-github.css` | Outlook 樣式，以及 Gmail、GitHub 的覆寫樣式 |

- **防止閃爍**：隱藏 Threads 的規則必須掛在 `html.to-outlook-boot` 或 `html.to-outlook-active` 上。不能有任何一個畫面露出原本的 Threads 頁面。
- **渲染**：列表、資料夾這類會頻繁更新的區塊，用 `setHtml()`（內容沒變就跳過）或 `patchKeyedChildren()`（逐列更新），不要直接整塊重寫 `innerHTML`。每一列都要有穩定的 key（例如 `p:<postId>`）。
- **安全**：從 Threads 抓到的文字，插入 HTML 之前一律先經過 `escapeHtml()`。
- **主題**：Gmail 的樣式只寫在 `theme-gmail.css`，而且要用 `html.to-theme-gmail` 限定範圍；GitHub 同理，寫在 `theme-github.css` 並用 `html.to-theme-github` 限定。只屬於某個主題的元素，用 `.to-gm-only`、`.to-gh-only` 或 `.to-ol-only` 標記。GitHub 本身只有英文介面，所以 GitHub 主題的外框文字（分頁、按鈕、PR 狀態）刻意不經過 `t()`。
- **Parser**：Threads 的 class 名稱常常變，請改用結構特徵判斷，例如 `[data-pressable-container]` 和 `/@user/post/ID` 連結。動態牆上的貼文一定有 `postHref`；右側欄（趨勢、追蹤建議）不能混進貼文列表。首頁開了多個欄位（例如「為你推薦」＋「已儲存」）時，每欄在自己的捲動容器裡捲動，視窗本身不會捲動：只能抓主欄位的貼文，載入更多也要捲主欄位（見 `getMainFeedColumn()`）。內文只取到動作列（讚 / 留言 / 轉發 / 分享）為止，動作列和之後的內容（數字、排序、回覆框）一律略過（見 `findActionBar()`）；新增雜訊過濾時優先用結構判斷，不要再加文字比對。
- **新增設定**時，要同時更新三份 `DEFAULT_SETTINGS`（`background.js`、`content.js`、`popup/popup.js`）和 popup 的 UI。如果 `boot.js` 需要用到這個設定，也要寫進 `syncBootCache()`。
- 新增檔案時，記得加進 `manifest.json`（`npm run check` 會檢查參照的檔案是否存在）。
- **介面文字（多語系）**：新增的介面文字一律寫成繁體中文並經過 `t()`（`threads-parser.js` 裡是 `tr()`），再到 `src/i18n.js` 的 `EN` 補上英文；`npm run check` 會檢查有沒有漏翻。中文原文就是鍵值，所以中文介面不受影響。`threads-parser.js` 裡用來辨認 Threads 介面的中英文比對規則不要翻譯。

### 手動測試清單

目前沒有自動化的 UI 測試，所以 PR 描述裡請寫上你在 Chrome 實際測過哪些項目：

- [ ] 重新載入擴充套件，再重新整理 Threads，畫面不會閃出原本的頁面
- [ ] 捲到列表底部載入更多，新郵件接在後面，列表不會跳動
- [ ] 切換 Outlook、Gmail 和 GitHub 主題，分頁標題與圖示會跟著改變
- [ ] `Esc` 老闆鍵、開啟貼文、展開回覆串都正常
- [ ] 關閉擴充套件之後，Threads 完全恢復原狀
- [ ] 在 popup 切換「介面語言」為 English 和繁體中文，畫面與分頁標題都會跟著改變

## 分支與發佈流程

`main` 有分支保護：不能直接 push，所有變更都要透過 PR 合併，而且必須通過 CI（`ci-check`）。

| 時機 | Workflow | 做什麼 |
|---|---|---|
| 開 PR 到 `main` | **CI** | check + build，測試腳本並將 ZIP 與使用者腳本存為 artifact；這是合併前的必要檢查 |
| 合併進 `main` | **Release** | 再跑一次 check + build；如果是新版本號，自動建立 tag 和 GitHub Release，附上 ZIP 與使用者腳本 |
| 合併進 `main` | **Deploy install page** | 部署安裝頁到 GitHub Pages |

一般修改：

```bash
git switch -c feat/my-change
# ...修改、commit...
git push -u origin HEAD   # 到 GitHub 開 PR，CI 通過後合併
```

發佈新版本時，在 PR 裡調整版本號就好，不用自己建立 tag：

```bash
git switch -c release/1.1.1
npm run bump:patch        # 或 bump:minor / bump:major，會同步更新 package.json 和 manifest.json
git commit -am "chore(release): v1.1.1"
git push -u origin HEAD   # 開 PR，合併後 Release workflow 會自動建立 v1.1.1
```

第一次使用 Pages 前，要先到 repo 的 Settings → Pages，把 Source 設成「GitHub Actions」。

## 授權

本專案採用 [MIT 授權條款](LICENSE)。
