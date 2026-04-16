// =================================================================
// 🎙️ Genesys 錄音下載系統 (每小時全量抓取 + 智慧電話解析 + 完美除錯版)
// =================================================================

const GENESYS_API_CONFIG = {
  CLIENT_ID: '5373ce19-89e8-4fa2-82c2-4dc09d75e16b', 
  CLIENT_SECRET: 'VZM7IRwauA_c1OpTpgqJtyJBMpzCcOGNNa3p4FYomDY', 
  ENVIRONMENT: 'mypurecloud.jp',
  TIME_ZONE: 'Asia/Taipei'
};

// 📂 你的 Google Drive 目標資料夾 ID
const TARGET_FOLDER_ID = '1VGIey3X8i2vkUQlNlkYrqW7oDy4yyvZr';

// =================================================================
// 🟢 步驟一：每小時搜尋並掛號 (加入「總結狀態黑名單」過濾)
// =================================================================
function step1_dispatchHourlyJobs() {
  console.log("🚀 [步驟一] 啟動每小時全量抓取任務...");
  
  const token = getGenesysToken_();
  if (!token) {
    console.error("❌ 無法取得 Token，請檢查 API 金鑰");
    return;
  }

  const userMap = getUserIdNameMap_(token); 
  const wrapUpMap = getWrapUpIdNameMap_(token);

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const hourBaseStr = Utilities.formatDate(oneHourAgo, GENESYS_API_CONFIG.TIME_ZONE, "yyyy-MM-dd'T'HH");
  
  const startStr = hourBaseStr + ":00:00.000+08:00";
  const endStr = hourBaseStr + ":59:59.999+08:00";
  const interval = `${startStr}/${endStr}`;
  
  console.log(`📅 查詢區間: ${startStr} ~ ${endStr}`);

  let queue = getQueue_();
  let pageNumber = 1;
  let hasMorePages = true;
  let totalValidCalls = 0;

  // 🛑 【黑名單設定區】不想抓的總結狀態，請寫在這裡 (用雙引號包裝，逗號隔開)
  const EXCLUDE_WRAPUPS = ["去電未接"]; 

  while (hasMorePages) {
    console.log(`🔎 正在搜尋第 ${pageNumber} 頁...`);

    const payload = {
      "interval": interval,
      "order": "desc",
      "orderBy": "conversationStart",
      "paging": { "pageSize": 100, "pageNumber": pageNumber }, 
      "segmentFilters": [{ "type": "and", "predicates": [{ "dimension": "mediaType", "value": "voice" }] }]
    };

    try {
      const r = UrlFetchApp.fetch(`https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/analytics/conversations/details/query`, {
        'method': 'post', 'contentType': 'application/json',
        'headers': { 'Authorization': 'Bearer ' + token },
        'payload': JSON.stringify(payload)
      });
      const json = JSON.parse(r.getContentText());

      if (json.conversations && json.conversations.length > 0) {
        
        json.conversations.forEach((conv) => {
          Utilities.sleep(500); 

          const convId = conv.conversationId;
          const convDate = new Date(conv.conversationStart);
          const dateStr = Utilities.formatDate(convDate, GENESYS_API_CONFIG.TIME_ZONE, "yyyyMMdd");
          const timeStr = Utilities.formatDate(convDate, GENESYS_API_CONFIG.TIME_ZONE, "HHmm");
          
          let agentName = "未知專員";
          let wrapUpName = "未分類";
          let customerPhone = "未知號碼";

          if (conv.participants) {
            const internalPersons = conv.participants.filter(p => p.purpose === 'agent' || p.purpose === 'user');
            if (internalPersons.length > 0) {
              const internalPerson = internalPersons[internalPersons.length - 1]; 
              
              if (internalPerson.userId && userMap[internalPerson.userId]) agentName = userMap[internalPerson.userId];
              else if (internalPerson.participantName) agentName = internalPerson.participantName; 

              if (internalPerson.sessions) {
                for (let s of internalPerson.sessions) {
                  if (s.segments) {
                    for (let seg of s.segments) {
                      if (seg.wrapUpCode) wrapUpName = wrapUpMap[seg.wrapUpCode] || "未分類";
                    }
                  }
                }
              }
            }

            const externalPerson = conv.participants.find(p => p.purpose === 'customer' || p.purpose === 'external');
            if (externalPerson && externalPerson.sessions && externalPerson.sessions.length > 0) {
              let rawPhone = externalPerson.sessions[0].ani || externalPerson.sessions[0].dnis || "";
              if (rawPhone) {
                let pureDigits = rawPhone.replace(/[^0-9]/g, ""); 
                let match = pureDigits.match(/(09\d{8}|0[2-8]\d{7,8})/); 
                if (match) customerPhone = match[1];
                else {
                  let matchNoZero = pureDigits.match(/(9\d{8}|[2-8]\d{7,8})/);
                  if (matchNoZero) customerPhone = "0" + matchNoZero[1];
                  else customerPhone = pureDigits.length > 10 ? pureDigits.slice(-10) : pureDigits;
                }
              }
            }
          }

          // ========================================================
          // 🛡️ 絕對過濾防線：無人接聽 或 踩中黑名單 (例如去電未接)，直接剔除！
          if (agentName === "未知專員" || EXCLUDE_WRAPUPS.includes(wrapUpName)) {
            // 連掛號都不掛號，直接 return 處理下一通
            return; 
          }
          // ========================================================

          totalValidCalls++;
          wrapUpName = wrapUpName.replace(/[\\/:*?"<>|]/g, "_"); 
          const fileName = `${dateStr}_${timeStr}_${customerPhone}_${agentName}_${wrapUpName}.mp3`;

          if (queue[convId]) return;

          const jobId = sendBatchRequestWithRetry_(token, convId, "MP3");
          
          if (jobId) {
            queue[convId] = { jobId: jobId, fileName: fileName, status: "PENDING", timestamp: new Date().getTime() };
            console.log(`   🎫 掛號成功 -> ${fileName}`);
          }
        });

        if (json.conversations.length === 100) pageNumber++;
        else hasMorePages = false;

      } else {
        hasMorePages = false;
        if (pageNumber === 1) console.log(`   ⚪ 這一小時內無通話紀錄`);
      }
    } catch (e) {
      console.error(`❌ 查詢失敗: ${e.toString()}`);
      hasMorePages = false; 
    }
  }

  saveQueue_(queue);
  console.log(`🎉 步驟一完成！本時段過濾後共掛號 ${totalValidCalls} 通有效錄音。`);
}


// =================================================================
// 🚑 [手動救援工具] 指定單一小時補抓 (同步加入黑名單過濾)
// =================================================================
function rescueMissedHour() {
  const RESCUE_DATE = "2026-02-23"; 
  const RESCUE_HOUR = "16";         

  console.log(`🚑 [救援模式] 準備補抓 ${RESCUE_DATE} 的 ${RESCUE_HOUR}:00 ~ ${RESCUE_HOUR}:59...`);

  const token = getGenesysToken_();
  if (!token) return;

  const userMap = getUserIdNameMap_(token); 
  const wrapUpMap = getWrapUpIdNameMap_(token);

  const startStr = `${RESCUE_DATE}T${RESCUE_HOUR}:00:00.000+08:00`;
  const endStr = `${RESCUE_DATE}T${RESCUE_HOUR}:59:59.999+08:00`;
  const interval = `${startStr}/${endStr}`;
  
  let queue = getQueue_();
  let pageNumber = 1;
  let hasMorePages = true;
  let rescuedCount = 0;

  // 🛑 【黑名單設定區】救援模式也要過濾
  const EXCLUDE_WRAPUPS = ["去電未接"]; 

  while (hasMorePages) {
    const payload = {
      "interval": interval,
      "order": "desc",
      "orderBy": "conversationStart",
      "paging": { "pageSize": 100, "pageNumber": pageNumber }, 
      "segmentFilters": [{ "type": "and", "predicates": [{ "dimension": "mediaType", "value": "voice" }] }]
    };

    try {
      const r = UrlFetchApp.fetch(`https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/analytics/conversations/details/query`, {
        'method': 'post', 'contentType': 'application/json',
        'headers': { 'Authorization': 'Bearer ' + token },
        'payload': JSON.stringify(payload)
      });
      const json = JSON.parse(r.getContentText());

      if (json.conversations && json.conversations.length > 0) {
        json.conversations.forEach((conv) => {
          Utilities.sleep(500); 

          const convId = conv.conversationId;
          const convDate = new Date(conv.conversationStart);
          const dateStr = Utilities.formatDate(convDate, GENESYS_API_CONFIG.TIME_ZONE, "yyyyMMdd");
          const timeStr = Utilities.formatDate(convDate, GENESYS_API_CONFIG.TIME_ZONE, "HHmm");
          
          let agentName = "未知專員";
          let wrapUpName = "未分類";
          let customerPhone = "未知號碼";

          if (conv.participants) {
            const internalPersons = conv.participants.filter(p => p.purpose === 'agent' || p.purpose === 'user');
            if (internalPersons.length > 0) {
              const internalPerson = internalPersons[internalPersons.length - 1];
              if (internalPerson.userId && userMap[internalPerson.userId]) agentName = userMap[internalPerson.userId];
              else if (internalPerson.participantName) agentName = internalPerson.participantName;

              if (internalPerson.sessions) {
                for (let s of internalPerson.sessions) {
                  if (s.segments) {
                    for (let seg of s.segments) {
                      if (seg.wrapUpCode) wrapUpName = wrapUpMap[seg.wrapUpCode] || "未分類";
                    }
                  }
                }
              }
            }

            const externalPerson = conv.participants.find(p => p.purpose === 'customer' || p.purpose === 'external');
            if (externalPerson && externalPerson.sessions && externalPerson.sessions.length > 0) {
              let rawPhone = externalPerson.sessions[0].ani || externalPerson.sessions[0].dnis || "";
              if (rawPhone) {
                let pureDigits = rawPhone.replace(/[^0-9]/g, ""); 
                let match = pureDigits.match(/(09\d{8}|0[2-8]\d{7,8})/); 
                if (match) customerPhone = match[1];
                else {
                  let matchNoZero = pureDigits.match(/(9\d{8}|[2-8]\d{7,8})/);
                  if (matchNoZero) customerPhone = "0" + matchNoZero[1];
                  else customerPhone = pureDigits.length > 10 ? pureDigits.slice(-10) : pureDigits;
                }
              }
            }
          }

          // ========================================================
          // 🛡️ 絕對過濾防線 (救援模式版)
          if (agentName === "未知專員" || EXCLUDE_WRAPUPS.includes(wrapUpName)) {
            return; 
          }
          // ========================================================

          wrapUpName = wrapUpName.replace(/[\\/:*?"<>|]/g, "_"); 
          const fileName = `${dateStr}_${timeStr}_${customerPhone}_${agentName}_${wrapUpName}.mp3`;

          if (queue[convId]) return;

          const jobId = sendBatchRequestWithRetry_(token, convId, "MP3");
          if (jobId) {
            queue[convId] = { jobId: jobId, fileName: fileName, status: "PENDING", timestamp: new Date().getTime() };
            console.log(`   🎫 [補抓成功] -> ${fileName}`);
            rescuedCount++;
          }
        });

        if (json.conversations.length === 100) pageNumber++;
        else hasMorePages = false;

      } else {
        hasMorePages = false;
      }
    } catch (e) {
      console.error(`❌ 查詢失敗: ${e.toString()}`);
      hasMorePages = false; 
    }
  }

  saveQueue_(queue);
  console.log(`🎉 救援行動結束！共成功補登 ${rescuedCount} 通漏網之魚。`);
}
// =================================================================
// 🔵 步驟二：背景下載 (請設定觸發器：每 10 分鐘執行一次)
// =================================================================
function step2_processDownloadQueue() {
  let queue = getQueue_();
  const token = getGenesysToken_();
  if (!token) return;

  const folder = DriveApp.getFolderById(TARGET_FOLDER_ID);
  const keys = Object.keys(queue);
  
  if (keys.length === 0) {
    console.log("📭 目前無等待任務");
    return;
  }

  console.log(`🔄 檢查下載佇列... (剩餘 ${keys.length} 筆)`);
  let isUpdated = false;

  keys.forEach(convId => {
    const item = queue[convId];
    
    try {
      const checkUrl = `https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/recording/batchrequests/${item.jobId}`;
      const resp = UrlFetchApp.fetch(checkUrl, { 'headers': { 'Authorization': 'Bearer ' + token } });
      const jobData = JSON.parse(resp.getContentText());

      if (jobData.expectedResultCount === jobData.resultCount) {
        if (jobData.results && jobData.results[0].resultUrl) {
          console.log(`   ⬇️ 轉檔完成，下載: ${item.fileName}`);
          const blob = UrlFetchApp.fetch(jobData.results[0].resultUrl).getBlob().setName(item.fileName);
          folder.createFile(blob);
          console.log(`   ✅ 成功！`);
          delete queue[convId]; 
          isUpdated = true;
        } else {
          console.warn(`   ⚠️ 無連結，移除任務: ${item.fileName}`);
          delete queue[convId];
          isUpdated = true;
        }
      }
    } catch (e) {
      console.error(`   ❌ 狀態檢查失敗: ${e.toString()}`);
    }
  });

  if (isUpdated) saveQueue_(queue);
}

// -----------------------------------------------------------
// 🛠️ 核心工具函式 (Smart Retry 處理 202 與 404)
// -----------------------------------------------------------
function sendBatchRequestWithRetry_(token, conversationId, format) {
  let attempts = 0;
  const maxAttempts = 5; 
  
  while (attempts <= maxAttempts) {
    try {
      if (attempts > 0) Utilities.sleep(5000 * attempts);

      const metaUrl = `https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/conversations/${conversationId}/recordings`;
      const metaResp = UrlFetchApp.fetch(metaUrl, { 
        'headers': { 'Authorization': 'Bearer ' + token },
        'muteHttpExceptions': true 
      });
      
      const code = metaResp.getResponseCode();
      
      if (code === 404) {
        console.log(`   ⚪ [無錄音檔] 此通話未達錄音條件或已刪除，略過。`);
        return null;
      } else if (code === 202) {
        throw new Error(`[202] Genesys 檔案解凍準備中...`);
      } else if (code !== 200) {
        throw new Error(`API 狀態異常 (Code: ${code})`);
      }

      const metaText = metaResp.getContentText();
      const metaJson = JSON.parse(metaText);
      if (!metaJson || metaJson.length === 0) return null; 

      metaJson.sort((a, b) => (b.durationMs || 0) - (a.durationMs || 0));
      const recordingId = metaJson[0].id;

      const payload = { 
        "batchDownloadRequestList": [{ "conversationId": conversationId, "recordingId": recordingId }], 
        "outputFormat": format 
      };
      
      const req = UrlFetchApp.fetch(`https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/recording/batchrequests`, {
        'method': 'post', 'contentType': 'application/json',
        'headers': { 'Authorization': 'Bearer ' + token }, 'payload': JSON.stringify(payload),
        'muteHttpExceptions': true
      });

      const reqCode = req.getResponseCode();
      if (reqCode === 404) return null;
      if (reqCode !== 200) throw new Error(`Batch 請求失敗 (Code: ${reqCode})`);

      const resText = req.getContentText();
      if (!resText || resText.trim() === "") throw new Error("Batch 回傳空白");

      return JSON.parse(resText).id; 

    } catch (e) {
      attempts++;
      if (attempts > maxAttempts) {
        console.warn(`   ⚠️ 放棄掛號 (${conversationId}): ${e.message}`);
        return null;
      } else {
        console.warn(`   ⏳ [重試 ${attempts}/${maxAttempts}] ${e.message}`);
      }
    }
  }
}

// -----------------------------------------------------------
// 🗂️ 資料庫與對照表工具
// -----------------------------------------------------------
function getQueue_() {
  const props = PropertiesService.getScriptProperties();
  const q = props.getProperty('DOWNLOAD_QUEUE');
  return q ? JSON.parse(q) : {};
}
function saveQueue_(queue) {
  PropertiesService.getScriptProperties().setProperty('DOWNLOAD_QUEUE', JSON.stringify(queue));
}

function getGenesysToken_() {
  try {
    const r = UrlFetchApp.fetch(`https://login.${GENESYS_API_CONFIG.ENVIRONMENT}/oauth/token`, {
      'method': 'post',
      'headers': { 'Authorization': 'Basic ' + Utilities.base64Encode(GENESYS_API_CONFIG.CLIENT_ID + ':' + GENESYS_API_CONFIG.CLIENT_SECRET) },
      'payload': { 'grant_type': 'client_credentials' }
    });
    return JSON.parse(r.getContentText()).access_token;
  } catch (e) { return null; }
}

function getUserIdNameMap_(token) {
  const map = {}; let p = 1, more = true;
  while (more) {
    try {
      const r = UrlFetchApp.fetch(`https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/users?pageSize=100&pageNumber=${p}&state=active`, { 'headers': { 'Authorization': 'Bearer ' + token } });
      const j = JSON.parse(r.getContentText());
      if (j.entities && j.entities.length > 0) { j.entities.forEach(u => { map[u.id] = u.name; }); p++; if (j.entities.length < 100) more = false; } else more = false;
    } catch (e) { more = false; }
  }
  return map;
}

function getWrapUpIdNameMap_(token) {
  const map = {}; let p = 1, m = true;
  while (m) {
    try {
      const r = UrlFetchApp.fetch(`https://api.${GENESYS_API_CONFIG.ENVIRONMENT}/api/v2/routing/wrapupcodes?pageSize=100&pageNumber=${p}`, { 'headers': { 'Authorization': 'Bearer ' + token } });
      const j = JSON.parse(r.getContentText());
      if (j.entities && j.entities.length > 0) { j.entities.forEach(c => { map[c.id] = c.name; }); p++; if (j.entities.length < 100) m = false; } else m = false;
    } catch (e) { m = false; }
  }
  return map;
}
// =================================================================
// 📢 [監控系統] 每日系統成效與健康狀態推播 (Google Chat)
// 用途：每天早上結算昨日成效，並檢查是否有卡死的任務
// =================================================================
function sendDailyWebhookReport() {
  const WEBHOOK_URL = "https://chat.googleapis.com/v1/spaces/AAQA2IE1Dis/messages?key=AIzaSyDdI0hCZtE6vySjMm-WEfRq3CPzqKqqsHI&token=LnYkdOcsv4z1qA8SIC085ygW8lmcT9lsM_UMAm0owaw";
  const targetFolderId = '170wFxlJGBRdswezvMkckNvIoV7hJt6Yq'; // 你的音檔資料夾

  console.log("開始結算每日報表...");

  // --- 1. 計算昨日成功下載的檔案數 (從 Google Drive 搜尋) ---
  let downloadedCount = 0;
  try {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    
    // 轉換成 Drive 搜尋支援的日期格式 YYYY-MM-DD
    const dateQueryYesterday = Utilities.formatDate(yesterday, "Asia/Taipei", "yyyy-MM-dd");
    const dateQueryToday = Utilities.formatDate(today, "Asia/Taipei", "yyyy-MM-dd");
    
    const folder = DriveApp.getFolderById(targetFolderId);
    // 搜尋條件：建立時間在昨天到今天之間
    const files = folder.searchFiles(`createdDate >= '${dateQueryYesterday}' and createdDate < '${dateQueryToday}'`);
    
    while (files.hasNext()) {
      files.next();
      downloadedCount++;
    }
  } catch(e) {
    console.log("計算昨日檔案數失敗: " + e.toString());
  }

  // --- 2. 檢查目前系統排隊狀況與異常卡死 ---
  const queue = getQueue_();
  const keys = Object.keys(queue);
  const nowTime = new Date().getTime();
  
  let pendingCount = 0;
  let stuckCount = 0;
  let stuckDetails = [];

  keys.forEach(id => {
    pendingCount++;
    const item = queue[id];
    const waitHours = (nowTime - item.timestamp) / (1000 * 60 * 60); // 計算已經等了幾小時
    
    // 如果等超過 2 小時還沒下載下來，判定為異常卡死
    if (waitHours > 2) {
      stuckCount++;
      stuckDetails.push(`- ${item.fileName} (已卡 ${Math.floor(waitHours)} 小時)`);
    }
  });

  // --- 3. 組裝推播訊息 ---
  let msg = `📊 *Genesys 錄音下載系統 - 每日早報*\n`;
  msg += `🗓️ 報告時間：${Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy/MM/dd HH:mm")}\n`;
  msg += `--------------------------------------\n`;
  msg += `✅ 昨日成功下載儲存：*${downloadedCount}* 筆音檔\n`;
  msg += `⏳ 目前記憶體排隊中：*${pendingCount}* 筆\n`;
  msg += `--------------------------------------\n`;

  if (stuckCount > 0) {
    msg += `🚨 *【系統警告】發現 ${stuckCount} 筆任務嚴重卡死！*\n`;
    msg += `這可能是遇到 Google 伺服器當機或 Genesys 轉檔失敗。建議手動執行 \`forceClearQueue\` 清空記憶體，並使用 \`rescueMissedHour\` 補抓。\n\n`;
    msg += `*卡死名單 (顯示前5筆)：*\n` + stuckDetails.slice(0, 5).join('\n');
    if (stuckCount > 5) msg += `\n...等共 ${stuckCount} 筆`;
  } else {
    msg += `✨ *系統健康狀態：良好* (無卡死任務，完美運作中)\n`;
  }

  // --- 4. 發送至 Google Chat ---
  try {
    const payload = { "text": msg };
    UrlFetchApp.fetch(WEBHOOK_URL, {
      "method": "post",
      "contentType": "application/json",
      "payload": JSON.stringify(payload)
    });
    console.log("✅ 每日早報推播成功！");
  } catch (e) {
    console.error("❌ 推播失敗: " + e.toString());
  }
}
