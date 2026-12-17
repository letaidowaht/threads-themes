(() => {
  'use strict';

  const now = Date.now();
  const HOUR = 3600 * 1000;
  const DAY = 24 * HOUR;

  const ZH_EMAILS = [
    {
      id: 'boss-1',
      isBossMock: true,
      author: '專案管理系統 PM-Desk',
      email: 'pm-notify@northwind-corp.example',
      avatarLetter: 'P',
      avatarColor: '#1b4d7a',
      subject: '【週報提醒】Q4 客戶服務入口改版進度追蹤（第 49 週）',
      preview: '請各模組負責人於今日 17:00 前更新本週里程碑完成率與下週待辦事項...',
      timestamp: now - 2 * HOUR,
      timeLabel: '上午 09:15',
      fullTimeLabel: '週五 2026/12/11 上午 09:15',
      bucket: '今天',
      unread: true,
      blockedBanner: false,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">專案進度自動通知</div>
          <h3 class="to-mock-heading">Q4 客戶服務入口改版 — 第 49 週進度彙整</h3>
          <p>各位專案成員您好，</p>
          <p>提醒您於今日下午 <strong>17:00</strong> 前至專案看板更新本週工作進度，以便系統於週五晚間自動彙整週報寄送給主管檢閱。</p>
          <div class="to-mock-box">
            <div><strong>專案代號：</strong>NW-2026-Q4-PORTAL</div>
            <div><strong>目前整體完成度：</strong>78%（符合原訂排程）</div>
            <div><strong>下個里程碑：</strong>UAT 整合測試驗收（2026/12/18）</div>
            <div><strong>待確認項目：</strong>報表匯出欄位規格與權限矩陣</div>
          </div>
          <p>若有跨組相依阻礙或時程調整需求，請直接於看板留言標註 PM 協助協調。</p>
          <p class="to-mock-sign">此郵件由內部專案追蹤系統自動發送。<br>專案管理辦公室 (PMO)</p>
        </div>
      `
    },
    {
      id: 'boss-2',
      isBossMock: true,
      author: '雲端維運監控中心 CloudOps',
      email: 'ops-report@northwind-corp.example',
      avatarLetter: 'C',
      avatarColor: '#174e74',
      subject: '[系統通報] 夜間批次報表排程效能最佳化完成報告（回應時間降低 42%）',
      preview: '已完成主資料庫查詢索引重建與快取分層調整，晨間尖峰 CPU 負載穩定維持在 35% 以下...',
      timestamp: now - 20 * HOUR,
      timeLabel: '週四 下午 03:40',
      fullTimeLabel: '週四 2026/12/10 下午 03:40',
      bucket: '昨天',
      unread: true,
      blockedBanner: true,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">基礎設施維運報告 · CloudOps</div>
          <h3 class="to-mock-heading">夜間批次作業與資料庫查詢最佳化結果</h3>
          <p><strong>變更單號：CHG-2026-88412 &nbsp;|&nbsp; 執行狀態：已完成驗證</strong></p>
          <p>維運團隊已於昨日離峰時段完成核心報表叢集之複合索引重建，並將每日對帳批次拆分至獨立唯讀節點執行。</p>
          <div class="to-mock-box">
            <div><strong>觀測指標對比：</strong></div>
            <ul style="margin:6px 0 0 18px; padding:0; line-height:1.8;">
              <li>每日銷售彙總報表產出時間：<strong>48 分鐘 → 19 分鐘</strong></li>
              <li>資料庫 P95 查詢延遲：<strong>310 ms → 178 ms</strong></li>
              <li>上午 09:00 登入尖峰 CPU 使用率：<strong>穩定低於 35%</strong></li>
            </ul>
          </div>
          <p>目前所有服務健康檢查均為正常（HTTP 200），後續將持續觀察 72 小時並納入月度容量規劃報告。</p>
          <p class="to-mock-sign">雲端平台與基礎架構維運組 敬上</p>
        </div>
      `
    },
    {
      id: 'boss-3',
      isBossMock: true,
      author: '財務行政服務台 Finance Desk',
      email: 'finance-desk@northwind-corp.example',
      avatarLetter: 'F',
      avatarColor: '#1c5d58',
      subject: '【行政提醒】12 月份差旅費用與專案採購請款單關帳時程通知',
      preview: '配合年度結算作業，本月各項費用報支單請於 12/22 (週二) 中午 12:00 前送出主管簽核...',
      timestamp: now - 2 * DAY,
      timeLabel: '週三 下午 02:18',
      fullTimeLabel: '週三 2026/12/09 下午 02:18',
      bucket: '本週',
      unread: false,
      blockedBanner: false,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">財務處年度結算公告</div>
          <h3 class="to-mock-heading">12 月份費用報支與請款作業截止日</h3>
          <p>各位同仁好，</p>
          <p>因應 2026 年度財務結帳作業，敬請有差旅交通費、業務交際費或專案零星採購需報銷之同仁留意以下時間點：</p>
          <div class="to-mock-box">
            <div><strong>線上送單截止：</strong>2026/12/22（週二）12:00</div>
            <div><strong>紙本憑證繳交：</strong>2026/12/23（週三）17:00 前送至 6 樓財務櫃台</div>
            <div><strong>預計撥款日期：</strong>2026/12/30（週三）</div>
          </div>
          <p>逾期提交之單據將自動順延至 2027 年 1 月份帳期處理，感謝您的配合。</p>
        </div>
      `
    },
    {
      id: 'boss-4',
      isBossMock: true,
      author: '內部知識庫 Wiki Digest',
      email: 'wiki-digest@northwind-corp.example',
      avatarLetter: 'W',
      avatarColor: '#5c3c6b',
      subject: '本週技術文件更新摘要：API 介面規格書 v2.4 與測試環境部署手冊',
      preview: '您追蹤的 3 份文件有最新修訂：新增 Webhook 簽章驗證範例、修正分頁參數說明...',
      timestamp: now - 3 * DAY,
      timeLabel: '週二 上午 10:50',
      fullTimeLabel: '週二 2026/12/08 上午 10:50',
      bucket: '本週',
      unread: false,
      blockedBanner: true,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">Confluence / 內部知識庫每週摘要</div>
          <h3 class="to-mock-heading">近期修訂文件清單</h3>
          <p>以下為您訂閱空間中近 7 日內更新之重點文件：</p>
          <div class="to-mock-box">
            <div>1. <strong>外部合作夥伴 API 規格書 v2.4</strong> — 補齊 Webhook HMAC-SHA256 驗簽範例</div>
            <div>2. <strong>Staging 測試環境快速部署指南</strong> — 更新容器映像檔標籤與環境變數清單</div>
            <div>3. <strong>客服工單 SLA 分級處理流程</strong> — 調整 P2 事件升級通知門檻</div>
          </div>
          <p>若對文件內容有疑問，歡迎於頁面下方留言區直接標記維護者討論。</p>
        </div>
      `
    },
    {
      id: 'boss-5',
      isBossMock: true,
      author: '人力資源部 HR Portal',
      email: 'hr-learning@northwind-corp.example',
      avatarLetter: 'H',
      avatarColor: '#2c5b8c',
      subject: '【教育訓練】跨部門協作與專案風險管理實務工作坊 — 開放報名',
      preview: '本場線上講座將於下週三 14:00 舉行，全程參與可認列年度學習時數 2 小時...',
      timestamp: now - 4 * DAY,
      timeLabel: '週一 下午 04:05',
      fullTimeLabel: '週一 2026/12/07 下午 04:05',
      bucket: '本週',
      unread: false,
      blockedBanner: false,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">企業學習發展中心</div>
          <h3 class="to-mock-heading">跨部門協作與專案風險管理實務工作坊</h3>
          <p>各位同仁您好，</p>
          <p>12 月份內部職能分享講座現已開放報名，將由資深顧問透過實際案例解析需求變更控管與利害關係人溝通技巧。</p>
          <div class="to-mock-box">
            <div><strong>時間：</strong>2026/12/16（週三）14:00 ~ 16:00</div>
            <div><strong>形式：</strong>線上直播會議（報名成功後自動寄發會議連結）</div>
            <div><strong>學習時數：</strong>2 小時</div>
          </div>
          <p class="to-mock-sign">人力資源部 人才發展組</p>
        </div>
      `
    }
  ];

  const ZH_CALENDAR = [
    { time: '09:30 - 10:00', title: '每日站立會議 (Daily Standup)', location: '線上會議室 A', color: '#0f6cbd' },
    { time: '10:30 - 11:30', title: 'Q4 客戶服務入口改版進度同步', location: '會議室 502 / 線上同步', color: '#498205' },
    { time: '14:00 - 15:00', title: '報表系統效能檢討與容量規劃', location: '線上會議室 B', color: '#c4314b' },
    { time: '16:00 - 16:30', title: '跨部門需求確認與測試排程對齊', location: '會議室 301', color: '#8764b8' }
  ];

  // English set: written as real English work mail, not a translation.
  // `bucket` stays a Chinese key; the list header translates it.
  const EN_EMAILS = [
    {
      id: 'boss-1',
      isBossMock: true,
      author: 'PM-Desk Project Tracker',
      email: 'pm-notify@northwind-corp.example',
      avatarLetter: 'P',
      avatarColor: '#1b4d7a',
      subject: 'Reminder: Q4 Customer Portal Redesign — Week 49 status update due today',
      preview: 'Workstream leads, please update this week\'s milestone progress and next week\'s tasks by 5:00 PM today...',
      timestamp: now - 2 * HOUR,
      timeLabel: '9:15 AM',
      fullTimeLabel: 'Fri 12/11/2026 9:15 AM',
      bucket: '今天',
      unread: true,
      blockedBanner: false,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">Automated project status reminder</div>
          <h3 class="to-mock-heading">Q4 Customer Portal Redesign — Week 49 roll-up</h3>
          <p>Hi team,</p>
          <p>Please update your progress on the project board by <strong>5:00 PM today</strong>. The weekly report is compiled automatically on Friday evening and sent to leadership for review.</p>
          <div class="to-mock-box">
            <div><strong>Project code:</strong> NW-2026-Q4-PORTAL</div>
            <div><strong>Overall progress:</strong> 78% (on schedule)</div>
            <div><strong>Next milestone:</strong> UAT sign-off (Dec 18, 2026)</div>
            <div><strong>Open items:</strong> report export fields and the permissions matrix</div>
          </div>
          <p>If you're blocked by another team or need to move a date, leave a comment on the board and tag the PM.</p>
          <p class="to-mock-sign">This message was sent automatically by the project tracking system.<br>Project Management Office (PMO)</p>
        </div>
      `
    },
    {
      id: 'boss-2',
      isBossMock: true,
      author: 'CloudOps Monitoring',
      email: 'ops-report@northwind-corp.example',
      avatarLetter: 'C',
      avatarColor: '#174e74',
      subject: '[Change complete] Nightly batch reporting tuned — response times down 42%',
      preview: 'Index rebuild and cache tiering are done. Morning peak CPU is holding below 35%...',
      timestamp: now - 20 * HOUR,
      timeLabel: 'Thu 3:40 PM',
      fullTimeLabel: 'Thu 12/10/2026 3:40 PM',
      bucket: '昨天',
      unread: true,
      blockedBanner: true,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">Infrastructure operations report · CloudOps</div>
          <h3 class="to-mock-heading">Nightly batch and database query tuning results</h3>
          <p><strong>Change ID: CHG-2026-88412 &nbsp;|&nbsp; Status: Completed and verified</strong></p>
          <p>During yesterday's maintenance window we rebuilt the composite indexes on the core reporting cluster and moved the daily reconciliation batch to a dedicated read replica.</p>
          <div class="to-mock-box">
            <div><strong>Before and after:</strong></div>
            <ul style="margin:6px 0 0 18px; padding:0; line-height:1.8;">
              <li>Daily sales summary report runtime: <strong>48 min → 19 min</strong></li>
              <li>Database P95 query latency: <strong>310 ms → 178 ms</strong></li>
              <li>CPU at the 9:00 AM sign-in peak: <strong>steady below 35%</strong></li>
            </ul>
          </div>
          <p>All service health checks are green (HTTP 200). We'll keep monitoring for 72 hours and include the results in the monthly capacity planning report.</p>
          <p class="to-mock-sign">Cloud Platform &amp; Infrastructure Operations</p>
        </div>
      `
    },
    {
      id: 'boss-3',
      isBossMock: true,
      author: 'Finance Desk',
      email: 'finance-desk@northwind-corp.example',
      avatarLetter: 'F',
      avatarColor: '#1c5d58',
      subject: 'Action required: December expense reports and purchase requests close on Dec 22',
      preview: 'To support year-end close, please submit all expense reports for manager approval by 12:00 PM on Tue, Dec 22...',
      timestamp: now - 2 * DAY,
      timeLabel: 'Wed 2:18 PM',
      fullTimeLabel: 'Wed 12/9/2026 2:18 PM',
      bucket: '本週',
      unread: false,
      blockedBanner: false,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">Year-end close notice from Finance</div>
          <h3 class="to-mock-heading">December expense and reimbursement deadlines</h3>
          <p>Hi everyone,</p>
          <p>As we close the books for 2026, please note the following dates if you have travel, client entertainment or small project purchases to claim:</p>
          <div class="to-mock-box">
            <div><strong>Online submission deadline:</strong> Tue, Dec 22, 2026, 12:00 PM</div>
            <div><strong>Paper receipts:</strong> drop off at the 6th floor Finance desk by 5:00 PM on Wed, Dec 23</div>
            <div><strong>Expected payment date:</strong> Wed, Dec 30, 2026</div>
          </div>
          <p>Anything submitted after the deadline will be processed in the January 2027 cycle. Thanks for your help.</p>
        </div>
      `
    },
    {
      id: 'boss-4',
      isBossMock: true,
      author: 'Wiki Digest',
      email: 'wiki-digest@northwind-corp.example',
      avatarLetter: 'W',
      avatarColor: '#5c3c6b',
      subject: 'Weekly docs digest: Partner API spec v2.4 and staging deployment guide updated',
      preview: '3 pages you follow were updated: new webhook signature examples, clarified pagination parameters...',
      timestamp: now - 3 * DAY,
      timeLabel: 'Tue 10:50 AM',
      fullTimeLabel: 'Tue 12/8/2026 10:50 AM',
      bucket: '本週',
      unread: false,
      blockedBanner: true,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">Confluence weekly digest</div>
          <h3 class="to-mock-heading">Recently updated pages</h3>
          <p>Here are the key pages updated in your spaces over the last 7 days:</p>
          <div class="to-mock-box">
            <div>1. <strong>Partner API Specification v2.4</strong> — added webhook HMAC-SHA256 signature verification examples</div>
            <div>2. <strong>Staging Environment Quick Deployment Guide</strong> — updated container image tags and environment variables</div>
            <div>3. <strong>Support Ticket SLA Escalation Process</strong> — adjusted the P2 escalation threshold</div>
          </div>
          <p>Questions about a page? Leave a comment at the bottom and mention the page owner.</p>
        </div>
      `
    },
    {
      id: 'boss-5',
      isBossMock: true,
      author: 'HR Learning Portal',
      email: 'hr-learning@northwind-corp.example',
      avatarLetter: 'H',
      avatarColor: '#2c5b8c',
      subject: 'Registration open: Cross-functional collaboration and project risk management workshop',
      preview: 'This live online session runs next Wednesday at 2:00 PM and counts for 2 hours of annual learning credit...',
      timestamp: now - 4 * DAY,
      timeLabel: 'Mon 4:05 PM',
      fullTimeLabel: 'Mon 12/7/2026 4:05 PM',
      bucket: '本週',
      unread: false,
      blockedBanner: false,
      bodyHtml: `
        <div class="to-mock-card">
          <div class="to-mock-kicker">Learning &amp; Development</div>
          <h3 class="to-mock-heading">Cross-functional collaboration and project risk management workshop</h3>
          <p>Hi everyone,</p>
          <p>Registration is now open for December's internal workshop. A senior consultant will walk through real cases on managing scope changes and communicating with stakeholders.</p>
          <div class="to-mock-box">
            <div><strong>When:</strong> Wed, Dec 16, 2026, 2:00 – 4:00 PM</div>
            <div><strong>Format:</strong> live online session (the meeting link is emailed after you register)</div>
            <div><strong>Learning credit:</strong> 2 hours</div>
          </div>
          <p class="to-mock-sign">Human Resources, Talent Development</p>
        </div>
      `
    }
  ];

  const EN_CALENDAR = [
    { time: '9:30 – 10:00 AM', title: 'Daily standup', location: 'Online meeting room A', color: '#0f6cbd' },
    { time: '10:30 – 11:30 AM', title: 'Q4 Customer Portal Redesign sync', location: 'Room 502 / online', color: '#498205' },
    { time: '2:00 – 3:00 PM', title: 'Reporting performance review and capacity planning', location: 'Online meeting room B', color: '#c4314b' },
    { time: '4:00 – 4:30 PM', title: 'Cross-team requirements and test schedule alignment', location: 'Room 301', color: '#8764b8' }
  ];

  // GitHub theme boss key: pull requests waiting for review instead of mail.
  const pr = (id, author, title, hours, state, unread, body) => ({
    id,
    isBossMock: true,
    author,
    email: `${author}@users.noreply.github.example`,
    avatarLetter: author[0].toUpperCase(),
    avatarColor: ['#1b4d7a', '#2f6b3a', '#7a3b1b', '#5b2f7a', '#1e6091', '#7a1b4d', '#3d5a1b'][Number(id.slice(-1)) % 7],
    subject: title,
    preview: '',
    timestamp: now - hours * HOUR,
    timeLabel: '',
    fullTimeLabel: '',
    bucket: hours < 24 ? '今天' : '本週',
    unread,
    ghState: state,
    blockedBanner: false,
    bodyHtml: `<div class="to-mock-card to-gh-prbody">${body}</div>`
  });
  const prBody = (h) => `
    <h3 class="to-mock-heading">${h.summaryTitle}</h3>
    <p>${h.summary}</p>
    <h3 class="to-mock-heading">${h.changesTitle}</h3>
    <ul>${h.changes.map((c) => `<li>${c}</li>`).join('')}</ul>
    <h3 class="to-mock-heading">${h.testTitle}</h3>
    <ul class="to-gh-tasklist">${h.tests.map(([done, c]) => `<li><input type="checkbox" disabled ${done ? 'checked' : ''}> ${c}</li>`).join('')}</ul>
  `;

  const ZH_H = { summaryTitle: '摘要', changesTitle: '變更內容', testTitle: '測試計畫' };
  const EN_H = { summaryTitle: 'Summary', changesTitle: 'Changes', testTitle: 'Test plan' };

  const ZH_PRS = [
    pr('boss-1', 'kevin-lin', 'feat(checkout): 結帳頁支援 Apple Pay 與 Google Pay', 2, 'open', true, prBody({ ...ZH_H,
      summary: '在單頁結帳流程加入行動支付選項，裝置不支援時自動隱藏按鈕。',
      changes: ['新增 <code>PaymentRequestButton</code> 元件', '後端 <code>/api/payments/intent</code> 加上錢包類型參數', '更新結帳頁的 E2E 測試'],
      tests: [[true, '單元測試通過'], [true, 'Staging 用測試卡完成付款'], [false, 'iOS Safari 實機驗證']] })),
    pr('boss-2', 'amy-chen', 'perf(reports): 夜間批次報表改用唯讀副本，查詢時間降低 42%', 5, 'open', true, prBody({ ...ZH_H,
      summary: '把每日對帳批次移到唯讀副本，並重建報表叢集的複合索引。',
      changes: ['新增 <code>REPORTING_READ_REPLICA_URL</code> 設定', '重建 <code>orders(created_at, status)</code> 索引', '批次排程從 02:00 改為 03:30'],
      tests: [[true, 'P95 查詢延遲 310 ms → 178 ms'], [true, '報表數字與舊版逐筆比對一致'], [true, 'Rollback 腳本演練']] })),
    pr('boss-3', 'jason-wu', 'fix(auth): 修正 SSO 登入後 refresh token 未輪替的問題', 9, 'open', false, prBody({ ...ZH_H,
      summary: '登入後第一次換發 token 時沒有作廢舊的 refresh token，這個 PR 補上輪替與重放偵測。',
      changes: ['<code>TokenService.rotate()</code> 寫入新 token 前先作廢舊 token', '偵測到重放時強制登出該使用者的所有工作階段', '補上稽核紀錄'],
      tests: [[true, '新增重放攻擊的整合測試'], [false, '資安團隊 review']] })),
    pr('boss-4', 'mei-huang', 'chore(deps): 升級 React 19 與相關套件', 20, 'open', false, prBody({ ...ZH_H,
      summary: '例行相依套件升級，順便移除已棄用的 <code>defaultProps</code> 寫法。',
      changes: ['react / react-dom 18.3 → 19.1', '更新 eslint 規則', '移除 3 個不再使用的 polyfill'],
      tests: [[true, 'CI 全部通過'], [true, '主要頁面視覺回歸測試無差異']] })),
    pr('boss-5', 'tony-lee', 'docs(api): 更新合作夥伴 API v2.4 規格與 staging 部署說明', 30, 'open', false, prBody({ ...ZH_H,
      summary: '同步本週與合作夥伴確認的欄位調整，並補上 staging 部署步驟。',
      changes: ['OpenAPI 規格新增 <code>settlement_currency</code> 欄位', '補上 webhook 重試策略說明', '新增 staging 部署 checklist'],
      tests: [[true, '規格通過 lint'], [false, '合作夥伴確認']] })),
    pr('boss-6', 'amy-chen', 'refactor(dashboard): 拆分 KPI 卡片元件並加上快取', 50, 'merged', false, prBody({ ...ZH_H,
      summary: '把首頁 KPI 區塊拆成獨立元件，資料改用 SWR 快取 60 秒。',
      changes: ['新增 <code>KpiCard</code> 與 <code>useKpi()</code>', '移除重複的 API 呼叫'],
      tests: [[true, '首頁載入時間 1.8 s → 1.1 s']] })),
    pr('boss-7', 'kevin-lin', 'feat(i18n): 新增日文介面（實驗性）', 75, 'closed', false, prBody({ ...ZH_H,
      summary: '先關閉，等翻譯廠商交件後另開 PR。',
      changes: ['新增 <code>ja.json</code> 語系檔'],
      tests: [[false, '翻譯校稿']] }))
  ];

  const EN_PRS = [
    pr('boss-1', 'kevin-lin', 'feat(checkout): support Apple Pay and Google Pay', 2, 'open', true, prBody({ ...EN_H,
      summary: 'Adds wallet payments to the one-page checkout. The buttons hide on devices that do not support them.',
      changes: ['New <code>PaymentRequestButton</code> component', 'Wallet type parameter on <code>/api/payments/intent</code>', 'Updated checkout E2E tests'],
      tests: [[true, 'Unit tests pass'], [true, 'Test card payment on staging'], [false, 'Verify on an iOS Safari device']] })),
    pr('boss-2', 'amy-chen', 'perf(reports): run nightly batch on the read replica (42% faster queries)', 5, 'open', true, prBody({ ...EN_H,
      summary: 'Moves the daily reconciliation batch to the read replica and rebuilds the reporting indexes.',
      changes: ['New <code>REPORTING_READ_REPLICA_URL</code> setting', 'Rebuilt <code>orders(created_at, status)</code> index', 'Batch moved from 02:00 to 03:30'],
      tests: [[true, 'P95 latency 310 ms → 178 ms'], [true, 'Report totals match the old job row by row'], [true, 'Rollback script rehearsed']] })),
    pr('boss-3', 'jason-wu', 'fix(auth): rotate refresh tokens after SSO sign-in', 9, 'open', false, prBody({ ...EN_H,
      summary: 'The first token refresh after sign-in did not revoke the old refresh token. This adds rotation and replay detection.',
      changes: ['<code>TokenService.rotate()</code> revokes the old token first', 'Replay detection signs the user out of every session', 'Audit log entries'],
      tests: [[true, 'Integration test for token replay'], [false, 'Security team review']] })),
    pr('boss-4', 'mei-huang', 'chore(deps): upgrade to React 19', 20, 'open', false, prBody({ ...EN_H,
      summary: 'Routine dependency upgrade. Also removes the deprecated <code>defaultProps</code> pattern.',
      changes: ['react / react-dom 18.3 → 19.1', 'Updated eslint rules', 'Removed 3 unused polyfills'],
      tests: [[true, 'CI green'], [true, 'No visual regressions on key pages']] })),
    pr('boss-5', 'tony-lee', 'docs(api): partner API v2.4 spec and staging deployment guide', 30, 'open', false, prBody({ ...EN_H,
      summary: 'Syncs the field changes agreed with partners this week and documents the staging deployment.',
      changes: ['<code>settlement_currency</code> field in the OpenAPI spec', 'Webhook retry policy', 'Staging deployment checklist'],
      tests: [[true, 'Spec passes lint'], [false, 'Partner sign-off']] })),
    pr('boss-6', 'amy-chen', 'refactor(dashboard): split KPI cards and cache their data', 50, 'merged', false, prBody({ ...EN_H,
      summary: 'Splits the home page KPI block into components and caches the data with SWR for 60 seconds.',
      changes: ['New <code>KpiCard</code> and <code>useKpi()</code>', 'Removed duplicate API calls'],
      tests: [[true, 'Home page load 1.8 s → 1.1 s']] })),
    pr('boss-7', 'kevin-lin', 'feat(i18n): Japanese UI (experimental)', 75, 'closed', false, prBody({ ...EN_H,
      summary: 'Closing for now. A new PR will follow once the translations are delivered.',
      changes: ['New <code>ja.json</code> locale file'],
      tests: [[false, 'Translation review']] }))
  ];

  const byLanguage = (zh, en) => () => (window.TO_I18N?.lang === 'en' ? en : zh);
  Object.defineProperty(window, 'TO_FAKE_EMAILS', { get: byLanguage(ZH_EMAILS, EN_EMAILS), configurable: true });
  Object.defineProperty(window, 'TO_FAKE_CALENDAR', { get: byLanguage(ZH_CALENDAR, EN_CALENDAR), configurable: true });
  Object.defineProperty(window, 'TO_FAKE_PRS', { get: byLanguage(ZH_PRS, EN_PRS), configurable: true });
})();
