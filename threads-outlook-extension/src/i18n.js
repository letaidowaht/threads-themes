// UI language for the content scripts, the popup and the userscript.
// Keys are the Traditional Chinese text itself, so the Chinese UI stays exactly
// as written; EN holds the English text. An English value may be a function of
// the variables (for plurals). Never translate the patterns in threads-parser.js
// that recognise Threads' own UI.
(() => {
  'use strict';

  if (window.TO_I18N) return;

  const SUPPORTED = ['zh-TW', 'en'];

  const plural = (one, many) => (vars) => (Number(vars.n) === 1 ? one : many);

  const EN = {
    // Time and dates
    '上午': 'AM',
    '下午': 'PM',
    '剛剛': 'Just now',
    '今天': 'Today',
    '昨天': 'Yesterday',
    '本週': 'This week',
    '更早': 'Older',
    '今日行事曆排程 — {date}': "Today's schedule — {date}",

    // Default disguise settings and tab titles
    '目前使用者': 'Current user',
    '郵件 - Outlook': 'Mail - Outlook',

    // Top bar and menus
    '展開/摺疊資料夾窗格': 'Expand/collapse folder pane',
    '檔案': 'File',
    '首頁': 'Home',
    '檢視': 'View',
    '說明': 'Help',
    '搜尋郵件、寄件者或主題...': 'Search mail, people or subjects...',
    '搜尋郵件': 'Search mail',
    '清除搜尋': 'Clear search',
    '顯示搜尋選項': 'Show search options',
    '已連線': 'Connected',
    '已同步': 'Up to date',
    '工作模式 (Esc 返回)': 'Work mode (Esc to return)',
    '支援': 'Support',
    '設定': 'Settings',
    '詢問 Gemini (Esc)': 'Ask Gemini (Esc)',
    'Google 應用程式': 'Google apps',
    'Google 帳戶': 'Google Account',
    '重新同步貼文清單': 'Resync message list',
    '已同步最新郵件': 'Synced latest mail',
    '載入更多貼文': 'Load more messages',
    '切換至原版 Threads 介面': 'Switch to the original Threads view',
    '切換至 Outlook（深色）': 'Switch to Outlook (dark)',
    '切換至 Gmail（淺色）': 'Switch to Gmail (light)',
    '切換至 GitHub（深色）': 'Switch to GitHub (dark)',
    '預設模糊圖片與影片': 'Blur images and videos by default',
    '滑鼠懸停微預覽圖片': 'Preview blurred images on hover',
    '主旨顯示 [外部郵件] 前綴': 'Show [External] in subjects',
    '顯示左側資料夾窗格': 'Show folder pane',
    '切換回原版 Threads': 'Switch back to Threads',
    '快速鍵說明': 'Keyboard shortcuts',
    '開啟偽裝撰寫草稿（工作筆記）': 'Open a draft (work notes)',
    '切換至原版 Threads 發文': 'Post on the original Threads',
    '⚡ 立即同步 / 載入更多貼文': '⚡ Sync now / load more',
    '🛡️ 立即啟用老闆鍵 (Esc)': '🛡️ Boss key now (Esc)',
    '👁️ 切換全部圖片模糊設定': '👁️ Toggle image blurring',
    '↩️ 暫時關閉 Outlook 模式': '↩️ Turn off Outlook mode for now',
    '全部郵件': 'All mail',
    '僅顯示未讀取': 'Unread only',
    '僅顯示含附件 (圖片/影片)': 'Has attachments (images/videos)',
    '依原始時間順序': 'By date',
    '依熱門度 (讚數)': 'By popularity (likes)',
    '依討論度 (回覆數)': 'By activity (replies)',

    // Boss key and DM bar
    '← 返回信箱偽裝': '← Back to inbox',
    '切換工作郵件畫面 (Esc)': 'Show work mail (Esc)',
    '老闆鍵 (Esc)': 'Boss key (Esc)',
    '已切換至工作郵件檢視 (按 Esc 返回)': 'Showing work mail (press Esc to return)',
    '已返回郵件同步檢視': 'Back to synced mail',

    // Folders, rails and ribbon
    '[外部郵件]': '[External] ',
    '主要': 'Primary',
    '促銷內容': 'Promotions',
    '社交網路': 'Social',
    '最新快訊': 'Updates',
    '{n} 則新郵件': '{n} new',
    '選取': 'Select',
    '重新整理': 'Refresh',
    '更多': 'More',
    '顯示全部': 'Show all',
    '全部': 'All',
    '第 1-{n} 封，共 {n} 封': '1–{n} of {n}',
    '較新': 'Newer',
    '較舊': 'Older',
    '已加星號': 'Starred',
    '未加星號': 'Not starred',
    '日曆': 'Calendar',
    '行事曆': 'Calendar',
    '聯絡人': 'Contacts',
    '連絡人': 'People',
    '取得外掛程式': 'Get add-ons',
    '郵件': 'Mail',
    'Copilot / 老闆鍵 (Esc)': 'Copilot / boss key (Esc)',
    'To Do (已標記旗標)': 'To Do (flagged)',
    '重點討論': 'Key discussions',
    'OneDrive (含附件貼文)': 'OneDrive (with attachments)',
    '更多應用程式與設定': 'More apps and settings',
    '新郵件': 'New mail',
    '更多選項': 'More options',
    '還原項目': 'Restore',
    '刪除 / 隱藏此貼文': 'Delete / hide',
    '封存': 'Archive',
    '清理': 'Sweep',
    '展開回覆串': 'Expand conversation',
    '轉寄 / 轉發': 'Forward / repost',
    '快速步驟': 'Quick steps',
    '已讀取/未讀取': 'Read/Unread',
    '全部標記為已讀取': 'Mark all as read',
    '標記旗標': 'Flag',
    '同步最新郵件': 'Sync latest mail',
    '同步': 'Sync',
    '撰寫': 'Compose',
    '收件匣': 'Inbox',
    '已延後': 'Snoozed',
    '寄件備份': 'Sent Items',
    'gmail:寄件備份': 'Sent',
    '草稿': 'Drafts',
    '垃圾桶': 'Trash',
    '標籤': 'Labels',
    '建立新標籤': 'Create new label',
    '我的最愛': 'Favorites',
    '已刪除的項目': 'Deleted Items',
    '00_系統公告': '00_Announcements',
    '01_重點追蹤': '01_Follow-up',
    '02_專案通知': '02_Project updates',
    '03_最新趨勢話題': '03_Trending topics',
    '04_追蹤建議': '04_Suggested contacts',
    '05_即時通訊 (私訊)': '05_Chat',
    '即時通訊 (私訊)': 'Chat',
    '已標記旗標': 'Flagged',
    '聯絡人清單': 'Contact list',
    '載入最新/更多郵件': 'Load new/more mail',
    '篩選郵件': 'Filter',
    '排序方式': 'Sort',

    // Toasts
    '正在自動載入更多回覆…': 'Loading more replies…',
    '正在切回「為你推薦」載入完整郵件…': 'Switching back to "For you" to load all mail…',
    '正在載入對話清單，請再點一次對象': 'Loading conversations. Click the contact again.',
    '正在開啟原貼文…': 'Opening the original post…',
    '找不到原貼文卡片，請重新同步或切換原版私訊': 'Original post not found. Resync or switch to the original chat.',
    '已附加 {n} 個檔案，按「傳送」即可送出': plural('Attached 1 file. Click "Send" to send it.', 'Attached {n} files. Click "Send" to send them.'),
    '找不到圖片上傳欄位，請先選擇對話或點「原版私訊」': 'No upload field found. Pick a conversation or click "Original chat".',
    '已傳送圖片與訊息': 'Image and message sent',
    '已傳送訊息': 'Message sent',
    '找不到私訊輸入框，請先選擇對話或切換原版檢視': 'No message box found. Pick a conversation or switch to the original view.',
    '項目已不在頁面上，請重新同步': 'This item is no longer on the page. Resync and try again.',
    '正在載入 {name} 的郵件…': 'Loading mail from {name}…',
    '正在載入「{title}」相關郵件…': 'Loading mail about "{title}"…',
    '已更新追蹤狀態': 'Follow status updated',
    '已將 {name} 加入連絡人': 'Added {name} to contacts',
    '找不到原始追蹤按鈕，請重新同步': 'Follow button not found. Resync and try again.',
    '已更新讀取狀態': 'Read status updated',
    '已標記為未讀取': 'Marked as unread',
    '已標記為已讀取': 'Marked as read',
    '已將目前清單全部標記為已讀取': 'Marked all as read',
    '已還原至收件匣': 'Restored to Inbox',
    '已移至「已刪除的項目」': 'Moved to Deleted Items',
    '已取消旗標': 'Flag cleared',
    '已加上重點旗標': 'Flagged',
    '已同步讚狀態至 Threads': 'Like synced to Threads',
    '請確認已在 Threads 登入後再互動': 'Sign in to Threads first',
    '已觸發 Threads 轉發': 'Repost sent to Threads',
    '請先開啟原始貼文或登入 Threads': 'Open the original post or sign in to Threads first',
    '僅顯示來自 {name} 的郵件': 'Showing mail from {name} only',
    '已重新同步私訊': 'Chats resynced',
    '正在展開樓中樓回覆…': 'Expanding nested replies…',
    '正在開啟子討論串…': 'Opening the sub-thread…',
    '正在展開子回覆…': 'Expanding replies…',
    '正在開啟此留言的子回覆串…': 'Opening replies to this comment…',
    '正在載入更多回覆…': 'Loading more replies…',
    '已複製貼文連結': 'Link copied',
    '已將草稿儲存至「草稿」資料夾': 'Draft saved to Drafts',
    '已貼上 {n} 張圖片，按「傳送」即可送出': plural('Pasted 1 image. Click "Send" to send it.', 'Pasted {n} images. Click "Send" to send them.'),
    '貼上圖片失敗，請改點左側「圖片」按鈕上傳': 'Could not paste the image. Use the "Image" button instead.',
    '原始影片已不在目前頁面，請點擊「開啟原文」觀看': 'The video is no longer on the page. Click "Open original" to watch it.',
    '瀏覽器不支援串流鏡像，請點擊「開啟原文」觀看': 'This browser cannot mirror the stream. Click "Open original" to watch it.',
    '此影片無法直接鏡像播放，請點擊「開啟原文」觀看': 'This video cannot be mirrored. Click "Open original" to watch it.',

    // Message list
    '沒有符合搜尋條件的私訊對話': 'No conversations match your search',
    '正在同步私訊對話清單…': 'Syncing conversations…',
    '重新同步': 'Resync',
    '切換原版私訊檢視': 'Switch to the original chat view',
    '即時訊息': 'Chat',
    'Re: {name} 的訊息': 'Re: Message from {name}',
    '尚未同步到趨勢話題': 'No trending topics synced yet',
    '尚未同步到追蹤建議': 'No suggestions synced yet',
    '請回到「收件匣」首頁並將視窗放寬，Threads 才會載入右側資訊': 'Go back to Inbox and widen the window so Threads loads the side panel.',
    '追蹤中': 'Following',
    '{n} 封': plural('1 message', '{n} messages'),
    '尚未同步到任何聯絡人': 'No contacts synced yet',
    '正在從伺服器同步郵件中…': 'Syncing mail from the server…',
    '此資料夾目前沒有符合條件的郵件': 'No mail in this folder matches your filters',
    '重新同步 / 載入更多': 'Resync / load more',
    '目前位於單一討論串／子頁面': 'You are viewing a single conversation',
    '返回收件匣載入全部': 'Back to Inbox to load all',
    '正在從伺服器同步更多郵件…': 'Syncing more mail from the server…',
    '返回「收件匣」載入其他郵件': 'Go back to Inbox to load other mail',
    '載入更多郵件': 'Load more mail',

    // Compose
    '新郵件草稿': 'New message draft',
    '儲存草稿': 'Save draft',
    '關閉': 'Close',
    '收件者': 'To',
    '輸入收件者信箱...': 'Enter recipient email...',
    '副本': 'Cc',
    '選填': 'Optional',
    '主旨': 'Subject',
    '新增主旨': 'Add a subject',
    '在此輸入郵件內容或工作筆記...': 'Type your message or work notes here...',

    // Chat view
    '尚未讀取到訊息內容（或對話尚未載入）': 'No messages read yet (or the conversation is still loading)',
    '請從左側清單選擇一則私訊對話': 'Select a conversation from the list',
    '若 Threads 要求輸入端對端加密 PIN 碼，請先點右上角「原版私訊」解鎖後再返回。': 'If Threads asks for your end-to-end encryption PIN, click "Original chat" at the top right to unlock it, then come back.',
    '轉寄貼文': 'Forwarded post',
    '開啟原貼文 ↗': 'Open original post ↗',
    '開啟原貼文': 'Open original post',
    '圖片附件': 'Image attachment',
    '圖片未載入，請切換原版私訊': 'Image not loaded. Switch to the original chat.',
    '已附加 {n} 個檔案：{names}（按「傳送」即可送出）': plural('Attached 1 file: {names} (click "Send" to send it)', 'Attached {n} files: {names} (click "Send" to send them)'),
    '隱藏圖片': 'Hide images',
    '顯示圖片': 'Show images',
    '回覆此郵件…（Enter 傳送、Shift+Enter 換行、Ctrl+V 貼上圖片）': 'Reply… (Enter to send, Shift+Enter for a new line, Ctrl+V to paste an image)',
    '請先從左側選擇對話即可回覆…': 'Select a conversation to reply…',
    '若需輸入 PIN 或傳送附件可暫時切換': 'Switch here to enter a PIN or send attachments',
    '原版私訊': 'Original chat',
    '附加圖片或影片（也支援直接 Ctrl+V 貼上圖片）': 'Attach an image or video (or paste an image with Ctrl+V)',
    '圖片': 'Image',
    '傳送': 'Send',
    '剪貼簿圖片_{n}.png': 'clipboard-image-{n}.png',

    // Side items (trending topics, suggestions)
    '趨勢摘要通知': 'Trending digest',
    '連絡人建議：{name}': 'Suggested contact: {name}',
    '（無摘要）': '(No summary)',
    '載入相關郵件': 'Load related mail',
    '檢視此寄件者的郵件': 'View mail from this sender',
    '追蹤中 ✓': 'Following ✓',
    '加入連絡人 (追蹤)': 'Add to contacts (follow)',

    // Reading pane
    '摘要此電子郵件': 'Summarize this email',
    '收件者:': 'To:',
    '反應': 'React',
    '回覆': 'Reply',
    '轉寄': 'Forward',
    '轉發': 'Repost',
    '關閉預覽窗格': 'Close reading pane',
    '關閉預覽窗格 (返回桌布)': 'Close reading pane',
    '已封鎖影像和指令碼。': 'Images and scripts are blocked.',
    '顯示內容': 'Show content',
    '隱藏內容': 'Hide content',
    '報告': 'Report',
    '{n} 張圖片': plural('1 image', '{n} images'),
    '{n} 段影片': plural('1 video', '{n} videos'),
    '外部縮圖／回覆附件': 'link previews / reply attachments',
    '👍 讚數：': '👍 Likes: ',
    '💬 回覆：': '💬 Replies: ',
    '🔁 轉發：': '🔁 Reposts: ',
    '🏷️ 分類：': '🏷️ Category: ',
    '在新分頁開啟原文 ↗': 'Open original in a new tab ↗',
    '篩選此作者的貼文': 'Show posts from this sender',
    '按讚': 'Like',
    '檢視回覆串': 'View replies',
    '複製連結': 'Copy link',
    '已顯示附件內容（{parts}）。': 'Showing attachments ({parts}).',
    '已封鎖影像和指令碼。（含 {parts}，按空白鍵或點擊顯示）': 'Images and scripts are blocked. ({parts}; press Space or click to show)',
    '燈箱檢視': 'Open viewer',
    '（此貼文無文字內容）': '(This message has no text)',
    '正在載入回覆串…': 'Loading replies…',
    '收合回覆串 ({n} 則)': 'Hide replies ({n})',
    '檢視回覆串 ({n} 則)': 'View replies ({n})',
    '開啟原文 ↗': 'Open original ↗',
    '點擊放大檢視 (← → 切換)': 'Click to enlarge (← → to browse)',
    '點擊解除模糊': 'Click to unblur',
    '圖片附件 #{n}': 'Image attachment #{n}',
    '圖片未載入，請開啟原文': 'Image not loaded. Open the original.',
    '圖片附件 #{n}（點擊顯示）': 'Image attachment #{n} (click to show)',
    '影片附件 #{n}（預設靜音）': 'Video attachment #{n} (muted)',
    '播放 / 暫停': 'Play / pause',
    '播放進度': 'Playback position',
    '靜音 / 取消靜音': 'Mute / unmute',
    '全螢幕': 'Full screen',
    '暫停': 'Pause',
    '播放': 'Play',
    '取消靜音': 'Unmute',
    '靜音': 'Mute',
    '轉寄自': 'Forwarded from',
    '（引用內容）': '(Quoted content)',
    '正在從伺服器擷取郵件回覆串，請稍候…': 'Fetching replies from the server…',
    '目前尚無可顯示的回覆內容。': 'No replies to show yet.',
    '回覆 @{name}': 'Reply to @{name}',
    '作者': 'Author',
    '查看此留言的子回覆': 'View replies to this comment',
    '（無文字）': '(No text)',
    '顯示回覆': 'Show replies',
    '載入更多回覆': 'Load more replies',
    '← 上一張': '← Previous',
    '下一張 →': 'Next →',
    '關閉 (Esc)': 'Close (Esc)',

    // Shortcut help
    '鍵盤快速鍵與操作說明': 'Keyboard shortcuts',
    '老闆鍵（切換為模擬工作郵件 / 返回）': 'Boss key (show work mail / return)',
    '上一封 / 下一封郵件': 'Previous / next message',
    '開啟或收起目前郵件的回覆串': 'Open or close replies for this message',
    '顯示或隱藏目前郵件的圖片與影片': 'Show or hide images and videos in this message',
    '燈箱內切換上下張圖片': 'Previous / next image in the viewer',
    '全站開關 Outlook 模式': 'Turn Outlook mode on or off',
    '知道了': 'Got it',

    // Subjects and previews built from posts
    '{topic} 討論通知': '{topic} discussion',
    '傳送了 {n} 段影片附件': plural('Sent a video attachment', 'Sent {n} video attachments'),
    '傳送了 {n} 張圖片附件': plural('Sent an image attachment', 'Sent {n} image attachments'),
    '轉寄：{name} 的訊息': 'Fw: Message from {name}',
    '來自 {name} 的新訊息': 'New message from {name}',
    '（此郵件包含多媒體附件）': '(This message has media attachments)',
    '點擊以檢視完整內容': 'Click to view the full message',
    '聯絡人 {n}': 'Contact {n}',
    '點擊檢視私訊內容': 'Click to view the conversation',
    '影片縮圖': 'Video thumbnail',

    // Popup
    '檢查目前分頁狀態…': 'Checking this tab…',
    '啟用 / 停用 Outlook 模式': 'Turn Outlook mode on / off',
    '🛡️ 一鍵老闆鍵 (Esc)': '🛡️ Boss key (Esc)',
    '隱私與顯示設定': 'Privacy and display',
    '顯示 Outlook「已封鎖影像」橫幅': 'Shows the Outlook "images blocked" banner',
    '游標移上模糊圖時可快速預覽': 'Hover over a blurred image to peek at it',
    '主旨加上 [外部郵件] 前綴': 'Add [External] to subjects',
    '更貼近企業信箱列表外觀': 'Looks more like a work mailbox',
    '偽裝分頁標題與圖示': 'Disguise the tab title and icon',
    '將分頁改為 Outlook 圖示與標題': 'Uses the Outlook icon and title for the tab',
    '個人化偽裝資訊': 'Disguise details',
    '介面主題': 'Theme',
    '新版 Outlook（深色）': 'New Outlook (dark)',
    'Gmail（淺色）': 'Gmail (light)',
    'GitHub（深色）': 'GitHub (dark)',
    '介面語言': 'Language',
    '自動（跟隨系統）': 'Automatic (system)',
    '左側顯示信箱帳號': 'Account email shown on the left',
    '收件者名稱': 'Recipient name',
    '瀏覽器分頁標題': 'Browser tab title',
    '郵件 - Outlook（Gmail、GitHub 主題保留此預設值時會自動改用對應標題）': 'Mail - Outlook (the Gmail and GitHub themes use their own title while this is the default)',
    '老闆鍵': 'Boss key',
    '切換郵件': 'Next message',
    '顯示媒體': 'Show media',
    '運作中 · 已同步 {n} 則貼文': plural('Running · 1 message synced', 'Running · {n} messages synced'),
    '目前為原版 Threads 介面': 'Showing the original Threads',
    '請重新整理 Threads 分頁以啟用': 'Reload the Threads tab to start',
    '請重新整理 Threads 分頁': 'Reload the Threads tab',
    '請前往 threads.com 分頁使用': 'Open a threads.com tab to use this',
    '目前分頁不是 Threads': 'This tab is not Threads',
    '🛡️ 老闆鍵已啟用': '🛡️ Boss key on',

    // Userscript menu
    '切換信箱／原版 Threads': 'Toggle inbox / original Threads',
    '切換主題（Outlook／Gmail／GitHub）': 'Switch theme (Outlook / Gmail / GitHub)',
    '切換分頁偽裝': 'Toggle tab disguise',
    '設定{label}': 'Set {label}',
    '顯示信箱': 'account email',
    '收件人名稱': 'recipient name',
    '分頁標題': 'tab title',
    '{label}（留空恢復預設值）': '{label} (leave empty for the default)'
  };

  // Text settings whose stock value depends on the language. Any stock value,
  // in any language, counts as "not customised".
  const DEFAULT_TEXT = {
    accountEmail: { 'zh-TW': 'work@company.com.tw', en: 'work@company.com' },
    recipientName: { 'zh-TW': '目前使用者', en: 'Current user' },
    tabTitle: { 'zh-TW': '郵件 - Outlook', en: 'Mail - Outlook' }
  };

  const WEEKDAYS = {
    'zh-TW': ['週日', '週一', '週二', '週三', '週四', '週五', '週六'],
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  };

  // Follow the browser's UI language, which on Windows and macOS is the
  // system display language by default. Not navigator.language: that is the
  // first preferred language for web pages and can differ from the UI.
  // Userscripts have no chrome.i18n; Intl's default locale is the UI language too.
  function detect() {
    let ui = '';
    try {
      ui = globalThis.chrome?.i18n?.getUILanguage?.() || '';
    } catch (_) {}
    try {
      ui = ui || Intl.DateTimeFormat().resolvedOptions().locale || '';
    } catch (_) {}
    ui = ui || navigator.language || '';
    return /^zh\b/i.test(ui) ? 'zh-TW' : 'en';
  }

  let lang = detect();
  const pad = (n) => String(n).padStart(2, '0');

  const I18N = {
    get lang() {
      return lang;
    },
    get locale() {
      return lang === 'en' ? 'en-US' : 'zh-TW';
    },
    // pref: 'auto', 'zh-TW' or 'en'. Returns true when the language changed.
    setLanguage(pref) {
      const next = SUPPORTED.includes(pref) ? pref : detect();
      const changed = next !== lang;
      lang = next;
      document.documentElement?.classList.toggle('to-lang-en', lang === 'en');
      return changed;
    },
    // vars.ctx picks a context-specific English text ("ctx:key") when one exists.
    t(key, vars) {
      const ctxKey = vars?.ctx ? `${vars.ctx}:${key}` : null;
      let text = key;
      if (lang === 'en') {
        if (ctxKey && Object.hasOwn(EN, ctxKey)) text = EN[ctxKey];
        else if (Object.hasOwn(EN, key)) text = EN[key];
      }
      if (typeof text === 'function') text = text(vars || {});
      if (vars) text = text.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(vars, k) ? String(vars[k]) : m));
      return text;
    },
    list(items) {
      return items.join(lang === 'en' ? ', ' : '、');
    },
    clock(date) {
      const h = date.getHours();
      if (lang === 'en') return `${h % 12 || 12}:${pad(date.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
      return `${h < 12 ? '上午' : '下午'} ${pad(h % 12 || 12)}:${pad(date.getMinutes())}`;
    },
    weekday(date) {
      return WEEKDAYS[lang][date.getDay()];
    },
    ymd(date) {
      const y = date.getFullYear();
      const m = pad(date.getMonth() + 1);
      const d = pad(date.getDate());
      return lang === 'en' ? `${m}/${d}/${y}` : `${y}/${m}/${d}`;
    },
    defaultText(key) {
      return DEFAULT_TEXT[key]?.[lang] ?? '';
    },
    isDefaultText(key, value) {
      return !value || Object.values(DEFAULT_TEXT[key] || {}).includes(value);
    },
    // A text setting as shown: the user's own value, else this language's default.
    setting(key, value) {
      return I18N.isDefaultText(key, value) ? I18N.defaultText(key) : value;
    },
    keys: () => Object.keys(EN)
  };

  window.TO_I18N = I18N;
  I18N.setLanguage('auto');
})();
