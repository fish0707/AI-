// ==========================================
// 最終專業版：支援手動/自動雙軌稽核 + 專業郵件模板 + 熱資料夾自動掃描 + 智能對練場 API + 話術提報與動態載入
// ==========================================

var SPREADSHEET_ID = '1PxSRYkJQyt2fU44xRbe3CQdzOa5CBBO8eGAOUo1Jk2o';
var MASTER_SHEET_NAME = '人員輔導總表'; 
var ID_MAPPING_SHEET_NAME = 'ID對應表';
var TARGET_SHEET_NAME = '工作表1';
var STRATEGY_SHEET_NAME = '未締結與關鍵分析表'; 
var OBJECTION_SHEET_NAME = '反對話術'; // 新增：反對話術表名稱
var PERFORMANCE_SHEET_NAME = '月度業績聚合'; // 新增：月度業績聚合表名稱

var DRIVE_FOLDER_ID = '1nntrgHcvkVmhGMX1QAko0rR7YZu4Fbxs'; 
var RULES_FOLDER_ID = '1LEVvtii_8w589QeiFilhpyRNuD71hosw';

var PENDING_FOLDER_ID = '170wFxlJGBRdswezvMkckNvIoV7hJt6Yq'; 
var PROCESSED_FOLDER_ID = '14w7dm2Ak7BFSOFq8PtJnE_MstZE_3zlN'; 
var SUPERVISOR_WEBHOOK = 'https://chat.googleapis.com/v1/spaces/AAQA2IE1Dis/messages?key=AIzaSyDdI0hCZtE6vySjMm-WEfRq3CPzqKqqsHI&token=ap_2L9BwH7R5IlHxPWmdwjUgxBYZ2c-gTEp5J2G0zxA';

function doGet(e) { return ContentService.createTextOutput("Service Running"); }

// ... (existing code) ...

function checkOverdueCommitments() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var mappingSheet = ss.getSheetByName(ID_MAPPING_SHEET_NAME);
  if (!mappingSheet) return;

  var agents = mappingSheet.getDataRange().getValues();
  // Skip header, start from row 1
  for (var i = 1; i < agents.length; i++) {
    var agentName = agents[i][0];
    var agentSpreadsheetId = agents[i][1];
    
    if (!agentSpreadsheetId) continue;

    try {
      var agentSS = SpreadsheetApp.openById(agentSpreadsheetId);
      var targetSheet = agentSS.getSheetByName(TARGET_SHEET_NAME);
      
      if (!targetSheet || targetSheet.getLastRow() < 2) continue;

      var data = targetSheet.getDataRange().getValues();
      var headers = data[0];
      
      // Find column indices
      var dateCol = headers.indexOf("日期");
      var commitmentCol = headers.indexOf("承諾的正確行動 (How to fix)");
      var notifiedCol = headers.indexOf("主管通知狀態"); // New column for tracking

      // If "主管通知狀態" column doesn't exist, create it
      if (notifiedCol === -1) {
        targetSheet.getRange(1, headers.length + 1).setValue("主管通知狀態");
        notifiedCol = headers.length;
      }

      var today = new Date();
      var overdueCount = 0;
      var overdueDetails = [];

      for (var j = 1; j < data.length; j++) {
        var row = data[j];
        var dateStr = row[dateCol];
        var commitment = row[commitmentCol];
        var notifiedStatus = row[notifiedCol];

        // Check if commitment is empty
        if (!commitment || commitment.toString().trim() === "") {
          var recordDate = new Date(dateStr);
          var timeDiff = today.getTime() - recordDate.getTime();
          var dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

          // Check if overdue > 3 days and not yet notified
          if (dayDiff > 3 && notifiedStatus !== "已通知") {
            overdueCount++;
            overdueDetails.push(`- ${dateStr} (缺失摘要: ${row[1]})`);
            
            // Mark as notified to avoid spamming
            targetSheet.getRange(j + 1, notifiedCol + 1).setValue("已通知");
          }
        }
      }

      if (overdueCount > 0) {
        sendSupervisorNotification(agentName, overdueCount, overdueDetails, agentSS.getUrl());
      }

    } catch (e) {
      Logger.log("檢查專員 " + agentName + " 失敗: " + e.toString());
    }
  }
}

function sendSupervisorNotification(agentName, count, details, sheetUrl) {
  var message = {
    "cards": [
      {
        "header": {
          "title": "⚠️ 改善承諾逾期通知",
          "subtitle": "專員: " + agentName,
          "imageUrl": "https://www.gstatic.com/images/icons/material/system/2x/assignment_late_black_48dp.png",
          "imageStyle": "IMAGE"
        },
        "sections": [
          {
            "widgets": [
              {
                "textParagraph": {
                  "text": `<b>${agentName}</b> 有 <b>${count}</b> 筆缺失紀錄已超過 3 天未填寫改善承諾，請協助督導。`
                }
              },
              {
                "textParagraph": {
                  "text": "<b>逾期項目：</b><br>" + details.join("<br>")
                }
              },
              {
                "buttons": [
                  {
                    "textButton": {
                      "text": "查看專員紀錄表",
                      "onClick": {
                        "openLink": {
                          "url": sheetUrl
                        }
                      }
                    }
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  };

    var options = {
      'method' : 'post',
      'contentType': 'application/json',
      'payload' : JSON.stringify(message)
    };

    try {
      UrlFetchApp.fetch(SUPERVISOR_WEBHOOK, options);
      Logger.log("已發送逾期通知給主管: " + agentName);
    } catch (e) {
      Logger.log("發送主管通知失敗: " + e.toString());
    }
}

// --- 新增：月度業績聚合統計 (裝機 + 退費 雙軌統計) ---
function updateMonthlyPerformance(data) {
    try {
        var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
        var sheet = ss.getSheetByName(PERFORMANCE_SHEET_NAME);
        
        // 定義欄位標題 (對應 A-O 欄)
        var headers = [
            "統計年月", "專員姓名", 
            "「裝機考慮中」的數量", "「裝機成交」的數量", "「裝機未成交」的數量", "轉化率", "裝機平均稽核分數",
            "「退費申請」的數量", "「防退成功」的數量", "防退率", "退費平均稽核分數",
            "「非主要決策者」的數量", "總稽核件數", "總平均稽核分數", "最後更新時間"
        ];

        if (!sheet) {
            sheet = ss.insertSheet(PERFORMANCE_SHEET_NAME);
            sheet.appendRow(headers);
            sheet.getRange(1, 1, 1, headers.length).setBackground("#fef3c7").setFontWeight("bold");
            sheet.getRange("A:A").setNumberFormat("@");
        }

        var filename = data.filename || "";
        var baseName = filename.replace(/\.[^/.]+$/, "");
        var parts = baseName.split("_");
        
        if (parts.length < 3) {
            logToSystem("月度業績聚合跳過：檔名格式不符 (" + filename + ")");
            return;
        }

        // 解析並清理資料
        var agentName = parts[0].replace(/[【】]/g, "").trim();
        var datePart = parts[1].trim(); 
        var auditType = parts[2].trim(); 
        
        if (!datePart || datePart.length < 6) {
            logToSystem("月度業績聚合跳過：日期格式不符 (" + datePart + ")");
            return;
        }
        var yearMonth = datePart.substring(0, 4) + "-" + datePart.substring(4, 6);
        var score = parseFloat(data.score) || 0;

        // 判定案件類型 (防呆關鍵字)
        var isConsidering = auditType.indexOf("考慮中") > -1;
        var isConverted = auditType.indexOf("成交") > -1 && auditType.indexOf("未成交") === -1;
        var isLost = auditType.indexOf("未成交") > -1;
        
        var isRefundRequest = auditType.indexOf("退費") > -1;
        var isRefundPrevented = auditType.indexOf("防退") > -1;

        var dataRange = sheet.getDataRange();
        var values = dataRange.getValues();
        var rowIndex = -1;

        // 尋找符合 yearMonth 與 agentName 的列
        for (var i = 1; i < values.length; i++) {
            var sheetYearMonth = (values[i][0] instanceof Date) ? 
                Utilities.formatDate(values[i][0], Session.getScriptTimeZone(), "yyyy-MM") : String(values[i][0]).trim();
            var sheetAgentName = String(values[i][1]).trim();
            
            if (sheetYearMonth === yearMonth && sheetAgentName === agentName) {
                rowIndex = i + 1;
                break;
            }
        }

        if (rowIndex !== -1) {
            // --- 更新現有列 ---
            var rowData = values[rowIndex - 1];
            
            // 裝機數據 (C-G)
            var cConsidering = parseInt(rowData[2]) || 0;
            var cConverted = parseInt(rowData[3]) || 0;
            var cLost = parseInt(rowData[4]) || 0;
            var avgInstallScore = parseFloat(rowData[6]) || 0;

            // 退費數據 (H-K)
            var cRefundReq = parseInt(rowData[7]) || 0;
            var cRefundPrev = parseInt(rowData[8]) || 0;
            var avgRefundScore = parseFloat(rowData[10]) || 0;

            // 非主要決策者數據 (L)
            var cNonDecisionMaker = parseInt(rowData[11]) || 0;
            
            // 總體數據 (M-N)
            var totalCount = parseInt(rowData[12]) || 0;
            var totalAvgScore = parseFloat(rowData[13]) || 0;

            // 1. 更新總平均 (不論類型)
            totalAvgScore = (totalAvgScore * totalCount + score) / (totalCount + 1);
            totalCount++;
            sheet.getRange(rowIndex, 13).setValue(totalCount);
            sheet.getRange(rowIndex, 14).setValue(totalAvgScore);

            // 2. 處理裝機邏輯 (包含所有裝機類型的分數平均)
            if (isConsidering || isConverted || isLost) {
                var totalInstallCount = cConsidering + cConverted + cLost;
                avgInstallScore = (avgInstallScore * totalInstallCount + score) / (totalInstallCount + 1);
                
                if (isConsidering) cConsidering++;
                else if (isConverted) cConverted++;
                else if (isLost) cLost++;
                
                sheet.getRange(rowIndex, 3).setValue(cConsidering);
                sheet.getRange(rowIndex, 4).setValue(cConverted);
                sheet.getRange(rowIndex, 5).setValue(cLost);
                sheet.getRange(rowIndex, 7).setValue(avgInstallScore);
            }

            // 3. 處理退費邏輯 (包含所有退費類型的分數平均)
            if (isRefundRequest || isRefundPrevented) {
                var totalRefundCount = cRefundReq + cRefundPrev;
                // 特殊處理：如果防退成功且沒算過申請，基數要加1
                if (isRefundPrevented && !isRefundRequest && totalRefundCount === 0) totalRefundCount = 0; 
                
                avgRefundScore = (avgRefundScore * totalRefundCount + score) / (totalRefundCount + 1);
                
                if (isRefundRequest) cRefundReq++;
                if (isRefundPrevented) cRefundPrev++;
                
                sheet.getRange(rowIndex, 8).setValue(cRefundReq);
                sheet.getRange(rowIndex, 9).setValue(cRefundPrev);
                sheet.getRange(rowIndex, 11).setValue(avgRefundScore);
            }

            // 4. 處理非主要決策者計數
            if (data.isNonDecisionMaker) {
                cNonDecisionMaker++;
                sheet.getRange(rowIndex, 12).setValue(cNonDecisionMaker);
            }

            // 5. 重新計算轉化率與防退率
            if (cConsidering > 0) {
                sheet.getRange(rowIndex, 6).setValue(cConverted / cConsidering).setNumberFormat("0.00%");
            }
            if (cRefundReq > 0) {
                sheet.getRange(rowIndex, 10).setValue(cRefundPrev / cRefundReq).setNumberFormat("0.00%");
            }
            
            sheet.getRange(rowIndex, 15).setValue(new Date()); // 最後更新時間移至 O 欄

        } else {
            // --- 新增第一筆紀錄 ---
            var instCons = isConsidering ? 1 : 0;
            var instConv = isConverted ? 1 : 0;
            var instLost = isLost ? 1 : 0;
            var isInstall = (isConsidering || isConverted || isLost);
            var instAvg = isInstall ? score : 0;

            var refReq = isRefundRequest ? 1 : 0;
            var refPrev = isRefundPrevented ? 1 : 0;
            var isRefund = (isRefundRequest || isRefundPrevented);
            var refAvg = isRefund ? score : 0;
            
            var nonDecisionMakerCount = data.isNonDecisionMaker ? 1 : 0;

            // 如果是防退成功，自動也算一筆申請 (確保防退率計算有基數)
            if (isRefundPrevented && !isRefundRequest) {
                refReq = 1;
            }

            var convRate = instCons > 0 ? (instConv / instCons) : null;
            var prevRate = refReq > 0 ? (refPrev / refReq) : null;

            sheet.appendRow([
                yearMonth, agentName, 
                instCons, instConv, instLost, convRate, instAvg,
                refReq, refPrev, prevRate, refAvg,
                nonDecisionMakerCount, 1, score, // 總稽核件數=1, 總平均=當前分數
                new Date()
            ]);
            
            var lastRow = sheet.getLastRow();
            if (convRate !== null) sheet.getRange(lastRow, 6).setNumberFormat("0.00%");
            if (prevRate !== null) sheet.getRange(lastRow, 10).setNumberFormat("0.00%");
            sheet.getRange(lastRow, 1).setNumberFormat("@");
        }
        logToSystem("月度業績聚合更新成功: " + agentName + " (" + yearMonth + ")");
    } catch (e) {
        logToSystem("月度業績聚合更新失敗: " + e.toString());
    }
}
function logToSystem(message) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName("系統日誌");
    if (!sheet) {
      sheet = ss.insertSheet("系統日誌");
      sheet.appendRow(["時間", "訊息"]);
    }
    sheet.appendRow([Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd HH:mm:ss"), message]);
  } catch (e) {
    Logger.log("日誌寫入失敗: " + e.toString());
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    var requestData = JSON.parse(e.postData.contents);
    var action = requestData.action;

    if (action === 'fetch_rules') return ContentService.createTextOutput(JSON.stringify({ status: 'success', ...fetchCloudRules() })).setMimeType(ContentService.MimeType.JSON);
    if (action === 'get_latest_plan') return ContentService.createTextOutput(JSON.stringify({ status: 'success', ...getLatestAgentPlan(requestData.agentName) })).setMimeType(ContentService.MimeType.JSON);
    
    // --- 新增：取得對練包 (API Key + 失敗案例 + 規則) ---
    if (action === 'get_training_package') {
        return ContentService.createTextOutput(JSON.stringify({ 
            status: 'success', 
            ...getTrainingPackage() 
        })).setMimeType(ContentService.MimeType.JSON);
    }

    // --- 新增：提報反對話術 ---
    if (action === 'submit_objection') {
        writeObjectionToSheet(requestData);
        return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
    }

    var targetFolderId = DRIVE_FOLDER_ID; 
    if (requestData.agentName) {
      var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
      var agentInfo = getAgentInfo(ss, requestData.agentName);
      if (agentInfo && agentInfo.folderId) {
        targetFolderId = agentInfo.folderId; 
      }
    }
    
    var folder = DriveApp.getFolderById(targetFolderId);
    var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(requestData.base64, Utilities.Charset.UTF_8), requestData.mimeType, requestData.filename));

    var url = file.getUrl();
    if (requestData.type === 'trend_analysis') {
        writeTrendAnalysis(requestData, url); 
    } else {
        writeToSheet(requestData, url);
        writeToStrategySheet(requestData, url);
        updateMonthlyPerformance(requestData); // 新增：月度業績聚合
        
        // --- 自動觸發判斷與推送 (針對前端上傳) ---
        // 使用 !== undefined 確保 0 或 負數也能通過
        if (requestData.score !== undefined && requestData.mainBlocker) {
             var scoreInt = parseInt(requestData.score);
             var blockerStr = requestData.mainBlocker;
             var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
             
             var fullReport = "";
             try {
                 fullReport = Utilities.newBlob(Utilities.base64Decode(requestData.base64)).getDataAsString();
             } catch(e) {
                 logToSystem("解碼逐字稿失敗: " + e.toString());
             }
             
             logToSystem("收到上傳: " + requestData.agentName + ", 分數: " + scoreInt + ", 阻礙: " + blockerStr);

             var triggerResult = checkTriggerCondition(ss, requestData.agentName, scoreInt, blockerStr, null, fullReport);
             if (triggerResult.triggered) {
                 logToSystem("觸發條件成立: " + triggerResult.reason);
                 pushAuditToChatCore(requestData.agentName, url, null, blockerStr, triggerResult.reason);
             } else {
                 logToSystem("未觸發推送條件");
             }
        } else {
             logToSystem("上傳資料缺少 score 或 mainBlocker，無法判斷推送");
        }
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'success', url: url })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) { 
      logToSystem("doPost 發生錯誤: " + err.toString());
      return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() })); 
  } finally { lock.releaseLock(); }
}

// --- 新增功能區 ---

function getTrainingPackage() {
    // 1. 取得 API Key (從 Script Properties)
    var apiKey = PropertiesService.getScriptProperties().getProperty('API_KEY');
    
    // 2. 取得 SOP 規則 (包含已核准話術)
    var rules = fetchCloudRules();
    
    // 3. 從策略表取得真實失敗案例 (放寬條件)
    var scenarios = getFailedScenarios();

    return {
        apiKey: apiKey || "", 
        rules: rules,
        scenarios: scenarios
    };
}

function getFailedScenarios() {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(STRATEGY_SHEET_NAME);
    if (!sheet) return [];
    
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];

    // 限制讀取最後 200 筆，避免資料量過大導致 Google Script 執行超時
    var startRow = Math.max(2, lastRow - 199);
    var numRows = lastRow - startRow + 1;
    var data = sheet.getRange(startRow, 1, numRows, 8).getValues();
    
    var failedCases = [];
    for (var i = 0; i < data.length; i++) {
        var row = data[i];
        var blocker = row[4] ? row[4].toString() : "";
        var deductions = row[5] ? row[5].toString() : "";
        
        if (blocker && blocker.indexOf("未偵測到") === -1 && blocker.length > 2) {
            // 判定大類
            var category = "一般類型";
            var combinedText = blocker + " " + deductions;
            if (combinedText.match(/費|錢|價格|月租|貴|便宜/)) category = "費用類型";
            else if (combinedText.match(/設備|機器|WiFi|訊號|速度|裝機|網路/)) category = "設備在意類型";
            else if (combinedText.match(/合約|綁約|違約金|續約/)) category = "合約類型";
            else if (combinedText.match(/態度|情緒|語氣|禮貌/)) category = "服務態度類型";

            failedCases.push({
                source_agent: row[1],
                blocker: blocker,
                category: category,
                context: "這是一個真實的失敗案例。客戶因為【" + blocker + "】而拒絕成交。請模擬這位客戶，堅持這個反對理由。",
                improvement_needed: row[6] // 改善方向在第 6 欄 (Index 6)
            });
        }
    }
    // 隨機打亂並回傳最多 50 筆，確保前端載入速度
    return shuffleArray(failedCases).slice(0, 50);
}

function shuffleArray(array) {
    for (var i = array.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var temp = array[i];
        array[i] = array[j];
        array[j] = temp;
    }
    return array;
}

// --- 新增：寫入反對話術 ---
function writeObjectionToSheet(data) {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(OBJECTION_SHEET_NAME);
    
    // 如果 Sheet 不存在，自動建立並加上標題
    if (!sheet) {
        sheet = ss.insertSheet(OBJECTION_SHEET_NAME);
        sheet.appendRow(["狀態", "類別", "客戶問題", "建議話術", "來源", "建立時間"]);
        sheet.getRange(1, 1, 1, 6).setBackground("#fef9c3").setFontWeight("bold"); // 黃色標題
        
        // 設定資料驗證 (下拉選單)
        var rule = SpreadsheetApp.newDataValidation()
          .requireValueInList(['待審核', '核准', '拒絕', '暫緩'], true)
          .setAllowInvalid(false)
          .build();
        sheet.getRange("A2:A").setDataValidation(rule);
    }
    
    // 寫入資料，狀態預設為 "待審核"
    sheet.appendRow([
        "待審核",
        data.category || "未分類",
        data.objection,
        data.response,
        data.source || "AI模擬",
        Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd HH:mm:ss")
    ]);
}

// --- 核心規則讀取區 (包含 Competitors + Approved Objections) ---

function fetchCloudRules() {
  var rulesFolder = DriveApp.getFolderById(RULES_FOLDER_ID);
  
  // 1. 讀取一般規則 (.md)
  var files = rulesFolder.getFiles();
  var rules = []; 
  var prompt = "";
  while (files.hasNext()) {
    var f = files.next(); 
    var n = f.getName(); 
    // 簡單過濾，確保只讀文字或 MD
    if (f.getMimeType() === MimeType.PLAIN_TEXT || n.indexOf('.md') !== -1) {
       var c = f.getBlob().getDataAsString();
       if (n.indexOf('transcription') !== -1) prompt = c; else rules.push({ name: n, content: c });
    }
  }
  rules.sort((a,b) => a.name.localeCompare(b.name));
  
  // 2. 讀取競品攻防資料 (Competitors Folder)
  var competitorKnowledge = "";
  try {
    var compFolders = rulesFolder.getFoldersByName("Competitors");
    if (compFolders.hasNext()) {
      var compFolder = compFolders.next();
      var compFiles = compFolder.getFiles();
      while (compFiles.hasNext()) {
        var cf = compFiles.next();
        var mime = cf.getMimeType();
        var textContent = "";
        
        // 支援 Google Doc 與 純文字
        if (mime === MimeType.GOOGLE_DOCS) {
          textContent = DocumentApp.openById(cf.getId()).getBody().getText();
        } else if (mime === MimeType.PLAIN_TEXT) {
          textContent = cf.getBlob().getDataAsString();
        }
        
        if (textContent) {
           competitorKnowledge += "\n\n=== 競品攻防手冊: " + cf.getName() + " ===\n" + textContent;
        }
      }
    }
  } catch (e) {
    competitorKnowledge = "讀取競品資料夾失敗: " + e.toString();
  }

  // 3. (NEW) 讀取「已核准」的反對話術
  var approvedObjections = "";
  try {
      var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
      var sheet = ss.getSheetByName(OBJECTION_SHEET_NAME);
      if (sheet) {
          var data = sheet.getDataRange().getValues();
          var approvedList = [];
          // Skip header (row 0), iterate
          for (var i = 1; i < data.length; i++) {
              // A:Status, B:Category, C:Question, D:Response
              // Check if Status (col 0) is "核准"
              if (data[i][0] && data[i][0].toString().trim() === "核准") {
                  var cat = data[i][1] || "通用";
                  var q = data[i][2] || "";
                  var a = data[i][3] || "";
                  if (q && a) {
                      approvedList.push(`- [${cat}] 客戶說：「${q}」\n  -> 建議回應：「${a}」`);
                  }
              }
          }
          if (approvedList.length > 0) {
              approvedObjections = "\n\n# 【最新核准話術庫 (Live Updates)】\n以下是公司最新核准的標準話術，請優先採用：\n" + approvedList.join("\n");
          }
      }
  } catch (e) {
      Logger.log("讀取反對話術失敗: " + e.toString());
  }

  // Combine everything
  var finalSystemInstruction = rules.map(r => r.content).join("\n\n---\n\n") + approvedObjections;

  return { 
      systemInstruction: finalSystemInstruction, 
      transcriptionPrompt: prompt,
      competitorKnowledge: competitorKnowledge 
  };
}

function getLatestAgentPlan(agentName) {
    var result = { improvementPlan: "", calibrationTips: "" };
    if (!agentName) return result;
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var agentInfo = getAgentInfo(ss, agentName);
    if (!agentInfo || !agentInfo.id) return result;
    try {
        var sheet = SpreadsheetApp.openById(agentInfo.id).getSheetByName(TARGET_SHEET_NAME);
        if (!sheet || sheet.getLastRow() < 2) return result;
        var lastRow = sheet.getLastRow();
        
        // 讀取最後一行的 D, E, F, G 欄
        // D: 我承諾的正確話術或行動 (How to fix)
        // E: [督導複判] AI 判斷是否正確
        // F: [AI 校準教學] 給 AI 的邏輯指令
        // G: [觸發關鍵字]
        var vals = sheet.getRange(lastRow, 4, 1, 4).getValues()[0]; 
        
        // 判斷是否為「AI 誤判申訴」 (E 欄)
        if (vals[1] && vals[1].toString().indexOf("AI 誤判") !== -1) {
            result.calibrationTips = vals[2] + (vals[3] ? " (關鍵字: " + vals[3] + ")" : "");
        } else {
            // 一般改善承諾，讀取 D 欄 (Index 0)
            result.improvementPlan = vals[0] ? vals[0].toString() : "";
        }
    } catch (e) {
        Logger.log("讀取改善計畫失敗: " + e.toString());
    }
    return result;
}

function writeToSheet(data, fileUrl) {
    try {
      var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
      var sheet = ss.getSheetByName(MASTER_SHEET_NAME) || ss.insertSheet(MASTER_SHEET_NAME);
      
      // 防呆：限制內容長度，避免超過 Google Sheet 單一儲存格限制 (50000字)
      var content = data.auditContent || "";
      if (content.length > 49000) {
          content = content.substring(0, 49000) + "\n...(內容過長已截斷)";
      }

      sheet.appendRow([
        Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd"), 
        data.agentName, 
        content, 
        fileUrl, 
        data.auditType || "其他", 
        "尚未進行"
      ]);
      Logger.log("已寫入人員輔導總表: " + data.agentName);
    } catch (e) {
      Logger.log("寫入人員輔導總表失敗: " + e.toString());
      // 不拋出錯誤，讓後續流程(寫入策略表)繼續執行，以便除錯
    }
}

function writeToStrategySheet(data, fileUrl) {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(STRATEGY_SHEET_NAME);
    if (!sheet) {
        sheet = ss.insertSheet(STRATEGY_SHEET_NAME);
        sheet.appendRow(["日期", "專員", "檔名", "總分", "核心阻礙 (H區)", "違規扣分項", "改善方向", "報告連結"]);
        sheet.getRange(1, 1, 1, 8).setBackground("#e0f2fe").setFontWeight("bold");
    }
    
    var score = data.score || "N/A";
    var blocker = data.mainBlocker || "未偵測到";
    var deductions = data.deductions || "無";
    var improvement = data.improvement || "未偵測到";
    var filename = data.filename || "Unknown";

    sheet.appendRow([
      Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd"), 
      data.agentName, 
      filename.replace(".txt", ""), 
      score,
      blocker,
      deductions,
      improvement,
      fileUrl
    ]);
}

function writeTrendAnalysis(data, fileUrl) {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(MASTER_SHEET_NAME) || ss.insertSheet(MASTER_SHEET_NAME);
    sheet.appendRow([
      Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd"), 
      data.agentName, 
      data.auditContent, 
      fileUrl, 
      "總結", 
      "已生成",
      data.averageScore || "" 
    ]);
    syncToHistoryTracking(data);
}

function syncToHistoryTracking(data) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName("歷史追蹤表") || ss.insertSheet("歷史追蹤表");
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["質檢類型", "質檢人員", "第一次質檢", "第二次質檢", "第三次質檢", "實際數據", "KPI指標"]);
    sheet.getRange(1, 1, 1, 7).setBackground("#f3f3f3").setFontWeight("bold");
  }
  var values = sheet.getDataRange().getValues();
  var rowIndex = -1;
  for (var i = 1; i < values.length; i++) {
    if (values[i][1] && values[i][1].toString().trim() === data.agentName.trim()) { rowIndex = i + 1; break; }
  }
  var todayStr = Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd");
  if (rowIndex !== -1) {
    sheet.getRange(rowIndex, 1).setValue(data.auditType || "其他");
    if (!values[rowIndex-1][2]) { sheet.getRange(rowIndex, 3).setValue(todayStr); } 
    else if (!values[rowIndex-1][3]) { sheet.getRange(rowIndex, 4).setValue(todayStr); } 
    else if (!values[rowIndex-1][4]) { sheet.getRange(rowIndex, 5).setValue(todayStr); }
    sheet.getRange(rowIndex, 6).setValue(data.averageScore);
  } else {
    sheet.appendRow([data.auditType || "其他", data.agentName, todayStr, "", "", data.averageScore, "個人締結率>85%"]);
  }
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🔍 輔導與稽核工具')
    .addItem('▶️ 開始執行雲端音檔質檢', 'autoScanAndAuditMenu')
    .addItem('一鍵推送缺失項目給專員 (Email)', 'pushAuditDataMenu')
    .addItem('推送缺失通知 (Google Chat)', 'pushAuditToChatMenu')
    .addToUi();
}

function autoScanAndAuditMenu() {
  var ui = SpreadsheetApp.getUi();
  ui.alert('提示', '即將開始執行雲端音檔質檢。\n\n系統將會自動掃描「待處理資料夾」，並依序進行轉錄與分析。\n處理完成的音檔會自動移至「已處理資料夾」。\n\n請點擊「確定」開始執行，執行期間請勿關閉視窗。', ui.ButtonSet.OK);
  
  try {
    autoScanAndAudit();
    ui.alert('完成', '本次質檢任務已執行完畢！\n請查看「人員輔導總表」與「未締結與關鍵分析表」確認結果。', ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('錯誤', '執行過程中發生錯誤：\n' + e.toString(), ui.ButtonSet.OK);
  }
}

function pushAuditToChatMenu() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSheet();
  const range = sheet.getActiveRange();
  const row = range.getRow();
  if (row < 2) return;
  
  const agentName = sheet.getRange(row, 2).getValue();
  const fileUrl = sheet.getRange(row, 4).getValue(); 
  
  if (!agentName || !fileUrl || fileUrl.indexOf("http") === -1) { 
    ui.alert('提示', '請選擇包含有效人員姓名與報告連結的列。', ui.ButtonSet.OK); 
    return; 
  }
  
  pushAuditToChatCore(agentName, fileUrl, row);
}

function checkTriggerCondition(ss, agentName, score, mainBlocker, currentDeductions, fullReport) {
    var reason = [];
    var triggered = false;

    // 如果分數很高且沒有明顯阻礙，直接跳過
    if (score >= 90 && (mainBlocker.indexOf("無明顯") !== -1 || mainBlocker.indexOf("良好") !== -1 || mainBlocker.indexOf("優異") !== -1 || mainBlocker.indexOf("親切") !== -1)) {
        return { triggered: false, reason: "" };
    }

    // 1. 分數門檻 < 70 (優先判定)
    if (score < 70) {
        triggered = true;
        reason.push("分數過低 (" + score + "分)");
    }

    // 2. 關鍵缺失 (Critical Keywords) - 包含用戶要求的關鍵字
    // 這裡會檢查逐字稿 (fullReport) 或核心阻礙
    var criticalKeywords = [, "消基會", "投訴", "不滿", "個資", "很爛", "隨便你", "掛斷", "情緒", "三字經", "罵人"];
    var searchSource = (fullReport || "") + (mainBlocker || "") + (currentDeductions || "");
    
    for (var i = 0; i < criticalKeywords.length; i++) {
        if (searchSource.indexOf(criticalKeywords[i]) !== -1) {
            // 排除掉「良好」、「親切」等正面詞彙的誤導
            if (mainBlocker.indexOf("良好") === -1 && mainBlocker.indexOf("優異") === -1 && mainBlocker.indexOf("親切") === -1) {
                triggered = true;
                reason.push("關鍵缺失 (" + criticalKeywords[i] + ")");
                break;
            }
        }
    }

    // 3. 重複缺失 (Recidivism) - 僅在尚未觸發且分數低於 90 時檢查
    if (!triggered && score < 90) {
        var agentInfo = getAgentInfo(ss, agentName);
        if (agentInfo && agentInfo.id) {
            try {
                var agentSS = SpreadsheetApp.openById(agentInfo.id);
                var targetSheet = agentSS.getSheetByName(TARGET_SHEET_NAME);
                if (targetSheet) {
                    var lastRowAgent = targetSheet.getLastRow();
                    if (lastRowAgent > 1) {
                        var startRowAgent = Math.max(2, lastRowAgent - 99);
                        var numRowsAgent = lastRowAgent - startRowAgent + 1;
                        var personalData = targetSheet.getRange(startRowAgent, 1, numRowsAgent, 10).getValues();
                        
                        var colC = 2; 
                        var colD = 3;
                        
                        // 提取當前問題的關鍵字 (已優化過濾模板文字)
                        var keywords = extractKeywords(mainBlocker + " " + (currentDeductions || ""));
                        
                        for (var i = 0; i < personalData.length; i++) {
                            var pastC = personalData[i][colC] ? personalData[i][colC].toString() : "";
                            var pastD = personalData[i][colD] ? personalData[i][colD].toString() : "";
                            
                            if (pastC || pastD) {
                                for (var k = 0; k < keywords.length; k++) {
                                    if ((pastC && pastC.indexOf(keywords[k]) !== -1) || (pastD && pastD.indexOf(keywords[k]) !== -1)) {
                                        triggered = true;
                                        reason.push("重複缺失 (個人承諾重複)");
                                        break;
                                    }
                                }
                            }
                            if (triggered) break;
                        }
                    }
                }
            } catch (e) {
                Logger.log("檢查個人表重複缺失失敗: " + e.toString());
            }
        }

        // 備援：檢查策略表中的違規扣分項
        if (!triggered) {
            var strategySheet = ss.getSheetByName(STRATEGY_SHEET_NAME);
            if (strategySheet) {
                var lastRowStrategy = strategySheet.getLastRow();
                if (lastRowStrategy > 1) {
                    var startRowStrategy = Math.max(2, lastRowStrategy - 199);
                    var numRowsStrategy = lastRowStrategy - startRowStrategy + 1;
                    var data = strategySheet.getRange(startRowStrategy, 1, numRowsStrategy, 8).getValues();
                    
                    for (var i = data.length - 1; i >= 0; i--) {
                        if (data[i][1] && data[i][1].toString().trim() === agentName) {
                            var pastBlocker = data[i][4] ? data[i][4].toString() : "";
                            var pastDeductions = data[i][5] ? data[i][5].toString() : "";
                            var pastScore = parseInt(data[i][3]);
                            
                            if (pastScore < 90) {
                                var keywords = extractKeywords(mainBlocker + " " + (currentDeductions || ""));
                                for (var k = 0; k < keywords.length; k++) {
                                    if (pastBlocker.indexOf(keywords[k]) !== -1 || pastDeductions.indexOf(keywords[k]) !== -1) {
                                        triggered = true;
                                        reason.push("重複缺失 (歷史紀錄重複)");
                                        break;
                                    }
                                }
                            }
                        }
                        if (triggered) break;
                    }
                }
            }
        }
    }

    return { triggered: triggered, reason: reason.join(", ") };
}

function extractKeywords(text) {
    if (!text) return [];
    // 移除模板標題與常見無意義詞彙，避免誤判
    var templateWords = /核心阻礙|The Main Blocker|判定依據|佐證來源|改善建議|整體評估|建議|話術|修正|但是|然而|因此|所以|因為/g;
    var cleanText = text.replace(templateWords, " ");
    
    var cleanText = cleanText.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, " ");
    var words = cleanText.split(/\s+/);
    var keywords = [];
    for (var i = 0; i < words.length; i++) {
        if (words[i].length >= 2) {
            keywords.push(words[i].substring(0, 4)); // 取前 4 個字作為特徵
        }
    }
    // 去重
    return keywords.filter(function(item, pos) { return keywords.indexOf(item) == pos; });
}

function pushAuditToChatCore(agentName, fileUrl, masterRow, issueSummaryOverride, triggerReason) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { /* 背景執行無 UI */ }
  
  const agentInfo = getAgentInfo(ss, agentName);
  if (!agentInfo) { 
    logToSystem("找不到專員資料: " + agentName);
    if (ui && masterRow) ui.alert('錯誤', '找不到專員資料 (ID對應表無此人)。', ui.ButtonSet.OK); 
    else Logger.log("找不到專員資料: " + agentName);
    return;
  }
  
  if (!agentInfo.chatWebhook) {
    logToSystem("專員 " + agentName + " 未設定 Chat Webhook");
    if (ui && masterRow) ui.alert('錯誤', '該專員未設定 Google Chat Webhook (E欄)。', ui.ButtonSet.OK);
    else Logger.log("專員未設定 Webhook: " + agentName);
    return;
  }

  try {
    let issueSummary = issueSummaryOverride;

    // 如果沒有傳入摘要 (手動觸發時)，才去讀檔案
    if (!issueSummary) {
        const fileIdMatch = fileUrl.match(/[-\w]{25,}/);
        if (!fileIdMatch) throw new Error("無效的文件連結");
        const fullText = DriveApp.getFileById(fileIdMatch[0]).getBlob().getDataAsString();
        
        issueSummary = "詳見完整報告";
        const hSectionMatch = fullText.match(/【H\..*?】([\s\S]*?)(?:【|$)/);
        if (hSectionMatch) {
            const hContent = hSectionMatch[1];
            const blockerMatch = hContent.match(/(?:1\.|-).*?[:：]?\s*([\s\S]*?)(?=(?:2\.|- |【|$))/);
            if (blockerMatch) {
                issueSummary = blockerMatch[1].trim().replace(/\*\*/g, '').substring(0, 150) + "...";
            }
        }
    }

    const targetSS = SpreadsheetApp.openById(agentInfo.id);
    let targetSheet = targetSS.getSheetByName(TARGET_SHEET_NAME);
    if (!targetSheet) targetSheet = targetSS.insertSheet(TARGET_SHEET_NAME);
    
    if (targetSheet.getLastRow() === 0) {
        targetSheet.appendRow(["缺失項目 (來自稽核報告)", "錯誤行為之逐字稿佐證", "我理解的錯誤認知/行為", "我承諾的正確話術或行動 (How to fix)", "[督導複判] AI 判斷是否正確", "[AI 校準教學] 給 AI 的邏輯指令", "[觸發關鍵字]", "主管通知狀態", "日期", "報告連結"]);
        targetSheet.getRange(1, 1, 1, 10).setBackground("#f3f3f3").setFontWeight("bold");
    }
    
    const today = Utilities.formatDate(new Date(), "GMT+8", "yyyy/MM/dd");
    // 依照截圖順序寫入資料
    // A: 缺失項目, B: 逐字稿佐證, C: 理解, D: 承諾, E: 複判, F: 校準, G: 關鍵字, H: 狀態, I: 日期, J: 連結
    targetSheet.appendRow([issueSummary, "見報告內容", "", "", "", "", triggerReason || "手動推送", "已通知", today, fileUrl]);
    
    const cardMessage = {
      "cards": [
        {
          "header": {
            "title": "⚠️ 稽核缺失改善通知",
            "subtitle": triggerReason ? "觸發原因: " + triggerReason : "AI 客服智能中樞",
            "imageUrl": "https://www.gstatic.com/images/icons/material/system/2x/warning_amber_black_48dp.png",
            "imageStyle": "IMAGE"
          },
          "sections": [
            {
              "widgets": [
                {
                  "textParagraph": {
                    "text": "<b>Hi " + agentName + ",</b><br>本週稽核發現以下缺失，請盡速填寫改善承諾。"
                  }
                },
                {
                  "keyValue": {
                    "topLabel": "缺失摘要",
                    "content": issueSummary,
                    "contentMultiline": true
                  }
                },
                {
                  "buttons": [
                    {
                      "textButton": {
                        "text": "前往填寫改善承諾",
                        "onClick": {
                          "openLink": {
                            "url": targetSS.getUrl()
                          }
                        }
                      }
                    },
                    {
                      "textButton": {
                        "text": "查看完整報告",
                        "onClick": {
                          "openLink": {
                            "url": fileUrl
                          }
                        }
                      }
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    };
    
    const options = {
      'method' : 'post',
      'contentType': 'application/json',
      'payload' : JSON.stringify(cardMessage)
    };
    
    UrlFetchApp.fetch(agentInfo.chatWebhook, options);
    
    // --- 新增：同時發送給主管群組 ---
    try {
        const supervisorMessage = {
            "cards": [
                {
                    "header": {
                        "title": "📢 稽核缺失同步通知 (主管)",
                        "subtitle": "專員: " + agentName,
                        "imageUrl": "https://www.gstatic.com/images/icons/material/system/2x/report_problem_black_48dp.png",
                        "imageStyle": "IMAGE"
                    },
                    "sections": [
                        {
                            "widgets": [
                                {
                                    "textParagraph": {
                                        "text": "<b>專員 " + agentName + "</b> 已觸發缺失通知，請留意後續改善狀況。"
                                    }
                                },
                                {
                                    "keyValue": {
                                        "topLabel": "觸發原因",
                                        "content": triggerReason || "手動推送"
                                    }
                                },
                                {
                                    "keyValue": {
                                        "topLabel": "缺失摘要",
                                        "content": issueSummary,
                                        "contentMultiline": true
                                    }
                                },
                                {
                                    "buttons": [
                                        {
                                            "textButton": {
                                                "text": "查看完整報告",
                                                "onClick": {
                                                    "openLink": {
                                                        "url": fileUrl
                                                    }
                                                }
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        };
        const supervisorOptions = {
            'method' : 'post',
            'contentType': 'application/json',
            'payload' : JSON.stringify(supervisorMessage)
        };
        UrlFetchApp.fetch(SUPERVISOR_WEBHOOK, supervisorOptions);
        logToSystem("主管同步通知發送成功: " + agentName);
    } catch (err) {
        logToSystem("主管同步通知發送失敗: " + err.toString());
    }
    
    logToSystem("推送成功: " + agentName);
    if (masterRow) {
        ss.getSheetByName(MASTER_SHEET_NAME).getRange(masterRow, 6).setValue("已通知 (Chat)").setFontColor("#0ea5e9").setFontWeight("bold");
        if (ui) ui.alert('通知發送成功', "已透過 Google Chat 通知 " + agentName + "，並寫入個人試算表。", ui.ButtonSet.OK);
    }

  } catch (e) {
    logToSystem("推送失敗 (例外錯誤): " + e.toString());
    if (ui && masterRow) ui.alert('錯誤', "發送失敗: " + e.toString(), ui.ButtonSet.OK);
  }
}

function getAgentInfo(ss, name) {
  const sheet = ss.getSheetByName(ID_MAPPING_SHEET_NAME);
  if (!sheet) return null;
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) { 
    if (data[i][0].toString().trim() === name.trim()) {
      return { 
          id: data[i][1], 
          email: data[i][2], 
          folderId: data[i][3] ? data[i][3].toString().trim() : null,
          chatWebhook: data[i][4] ? data[i][4].toString().trim() : null // 新增：讀取 E 欄 Webhook
      }; 
    } 
  }
  return null;
}

function sendNotificationEmail(email, name, url, count) {
  try {
    const subject = `[待辦] 客服質檢缺失改善通知 - ${name}`;
    const html = `
      <div style="font-family: 'Microsoft JhengHei', sans-serif; color: #333; line-height: 1.6; max-width: 600px;">
        <h3 style="color: #1e40af;">Hi ${name},</h3>
        <p>本次稽核週期已完成，在您的表現中我們整理了 <b>${count}</b> 項缺失需要您關注與改善。</p>
        <p>請前往您的專屬試算表填寫「理解原因」與「改善行動」：</p>
        <div style="margin: 25px 0;">
          <a href="${url}" style="background-color: #2563eb; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">點此開啟改善表</a>
        </div>
        <br>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin-top: 20px;">
        <p style="color: #64748b; font-size: 13px; font-style: italic;">※ 此為系統自動發送，請於三日內完成改善填寫並告知主管。</p>
      </div>
    `;
    MailApp.sendEmail({ to: email, subject, htmlBody: html });
  } catch (e) {
    Logger.log("Email sending failed: " + e.toString());
  }
}

function callGeminiApi(apiKey, model, instruction, fileBlob, textInput) {
  var url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + apiKey;
  
  var parts = [];
  if (fileBlob) {
    parts.push({ inlineData: { mimeType: fileBlob.getContentType(), data: Utilities.base64Encode(fileBlob.getBytes()) } });
  }
  if (textInput) {
    parts.push({ text: textInput });
  } else {
    parts.push({ text: instruction });
  }

  var payload = {
    contents: [{ parts: parts }],
    systemInstruction: fileBlob ? null : { parts: [{ text: instruction }] }
  };

  var options = {
    method: "POST",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var maxRetries = 3;
  var retryCount = 0;
  
  while (retryCount <= maxRetries) {
    var response = UrlFetchApp.fetch(url, options);
    var responseCode = response.getResponseCode();
    var responseText = response.getContentText();
    var json = JSON.parse(responseText);

    if (json.candidates && json.candidates[0].content.parts[0].text) {
      return json.candidates[0].content.parts[0].text;
    } 
    
    if (responseCode === 429 || (json.error && json.error.code === 429)) {
      if (retryCount < maxRetries) {
        var waitTime = Math.pow(2, retryCount) * 10000;
        Logger.log("觸發配額限制 (429)，將在 " + (waitTime/1000) + " 秒後進行第 " + (retryCount+1) + " 次重試...");
        Utilities.sleep(waitTime);
        retryCount++;
        continue;
      }
    }
    throw new Error("API 執行失敗 (Code: " + responseCode + "): " + responseText);
  }
}

function autoScanAndAudit() {
  Logger.log("🚀 [開始] 準備執行自動稽核流程...");

  // 1. 檢查資料夾 ID
  Logger.log("📂 待處理資料夾 ID: " + PENDING_FOLDER_ID);
  Logger.log("📂 已處理資料夾 ID: " + PROCESSED_FOLDER_ID);

  var pendingFolder = DriveApp.getFolderById(PENDING_FOLDER_ID);
  var processedFolder = DriveApp.getFolderById(PROCESSED_FOLDER_ID);
  
  // 2. 檢查檔案數量
  var files = pendingFolder.getFiles();
  var fileCount = 0;
  while (files.hasNext()) {
    fileCount++;
    files.next();
  }
  Logger.log("📊 待處理資料夾內共有 " + fileCount + " 個檔案。");

  // 如果沒檔案，直接結束
  if (fileCount === 0) {
    Logger.log("⚠️ 資料夾是空的！請確認檔案是否已上傳到 " + pendingFolder.getName());
    return;
  }

  // 3. 檢查 API Key
  var apiKey = PropertiesService.getScriptProperties().getProperty('API_KEY');
  if (!apiKey) {
    Logger.log("❌ 錯誤：找不到 API_KEY！請檢查專案屬性設定。");
    return;
  } else {
    Logger.log("✅ API_KEY 已設定 (長度: " + apiKey.length + ")");
  }

  // 重置迭代器 (因為剛剛算數量用掉了)
  files = pendingFolder.getFiles();

  // 1. 取得規則 (含競品資料 + 已核准話術)
  var rulesData = fetchCloudRules();
  var systemInstruction = rulesData.systemInstruction;
  var transcriptionPrompt = rulesData.transcriptionPrompt;
  var competitorKnowledge = rulesData.competitorKnowledge;
  
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  // 4. 開始處理檔案
  var MAX_FILES_PER_BATCH = 1; // 🔴 極致保守模式：每次只處理 1 個檔案
  var processedCount = 0;
  Logger.log("🚀 [版本確認] 當前使用模型: gemini-2.0-flash (最新穩定版)");

  while (files.hasNext()) {
    var file = files.next();
    var fileName = file.getName();
    var mimeType = file.getMimeType();
    
    Logger.log("--------------------------------------------------");
    Logger.log("📄 發現檔案: " + fileName + " (" + mimeType + ")");

    // 檢查格式
    if (mimeType.indexOf('audio') === -1 && mimeType.indexOf('video') === -1 && fileName.indexOf('.m4a') === -1 && fileName.indexOf('.mp3') === -1) {
      Logger.log("⏭️ 跳過：非音訊檔案");
      continue;
    }

    try {
      Logger.log("▶️ 開始處理: " + fileName);
      
      // 1. 解析專員姓名 (支援 Genesys 格式與舊格式)
      var agentName = "";
      if (fileName.match(/^\d{8}_/)) {
        // Genesys 格式: 20250223_1600_09xx_王小明_...
        var parts = fileName.split('_');
        if (parts.length >= 4) agentName = parts[3].replace(/\.[^/.]+$/, "");
      } else {
        // 舊格式: 王小明_...
        agentName = fileName.substring(0, 3).replace(/[【】0-9]/g, '');
      }
      if (!agentName) agentName = "未知專員";
      Logger.log("👤 解析專員姓名: " + agentName);

      var context = getLatestAgentPlan(agentName);
      
      // 2. 轉錄
      // 🔴 改用 gemini-2.0-flash (最新穩定版)，配合極致保守策略
      var blob = file.getBlob();
      var currentMime = blob.getContentType();
      
      // 修正 MIME Type: 如果是 application/ogg，強制轉為 audio/ogg 或 audio/mp3
      if (currentMime === 'application/ogg') {
        if (fileName.toLowerCase().endsWith('.mp3')) {
          blob = blob.setContentType('audio/mp3');
          Logger.log("🔧 修正 MIME Type: application/ogg -> audio/mp3");
        } else {
          blob = blob.setContentType('audio/ogg');
          Logger.log("🔧 修正 MIME Type: application/ogg -> audio/ogg");
        }
      }

      var transcript = callGeminiApi(apiKey, 'gemini-2.0-flash', transcriptionPrompt || "轉錄逐字稿。", blob);
      
      Logger.log("💤 轉錄完成，休息 60 秒讓配額完全冷卻 (針對 2.0 模型優化)...");
      Utilities.sleep(60000); // 🔴 加長緩衝時間到 60 秒
      
      // 3. 判斷場景並插入競品資料
      var auditType = "其他";
      var typeKeywords = ['移機', '裝機', '維修', '續約', '帳單', '退費', '投訴', '諮詢'];
      for (var i = 0; i < typeKeywords.length; i++) {
        if (fileName.indexOf(typeKeywords[i]) !== -1) { auditType = typeKeywords[i]; break; }
      }

      var finalInstruction = (context.improvementPlan ? "\n# 追蹤項目：\n" + context.improvementPlan : "") + "\n" + systemInstruction;
      
      // 若為裝機，插入競品資料
      if (auditType === '裝機' && competitorKnowledge) {
          finalInstruction += `\n\n# 【即時戰情：競品攻防資料庫】\n以下是公司內部最新的競品攻防資料，若客戶提到相關業者，專員必須依照此資料庫進行防禦：\n${competitorKnowledge}`;
      }

      var analysis = callGeminiApi(apiKey, 'gemini-2.0-flash', finalInstruction, null, transcript);
      var res = `【檔名：${fileName}】\n\n【逐字稿】\n${transcript}\n\n${analysis}`;
      
      var targetFolderId = DRIVE_FOLDER_ID;
      var agentInfo = getAgentInfo(ss, agentName);
      if (agentInfo && agentInfo.folderId) { targetFolderId = agentInfo.folderId; }
      var reportFile = DriveApp.getFolderById(targetFolderId).createFile(fileName + "_報告.txt", res, "text/plain");
      var reportUrl = reportFile.getUrl();
      
      var data = { agentName: agentName, auditContent: analysis, auditType: auditType };
      writeToSheet(data, reportUrl);

      var scoreMatch = analysis.match(/\*\*最終總分：\s*(\d+)/);
      var blockerMatch = analysis.match(/1\.\s*\*\*核心阻礙.*?\*\*：([\s\S]*?)(?=2\.\s*\*\*專員|2\.|【|$)/);
      // 新增：提取違規扣分項
      var deductionMatch = analysis.match(/【(?:違規)?扣分項(?:目)?】([\s\S]*?)(?=【|$)/);
      var deductions = deductionMatch ? deductionMatch[1].trim() : "";
      
      var evalMatch = analysis.match(/【整體評估】([\s\S]*?)$/);
      var targetText = evalMatch ? evalMatch[1] : analysis;
      var impMatch = targetText.match(/(?:改善建議|改善方向|建議)[\s]*[:：]?\s*([\s\S]*?)$/i);
      
      var strategyData = {
          score: scoreMatch ? scoreMatch[1] : "0",
          mainBlocker: blockerMatch ? blockerMatch[1].replace(/\*\*/g, '').trim() : "",
          deductions: deductions,
          improvement: impMatch ? impMatch[1].replace(/\*\*/g, '').trim() : "",
          filename: fileName,
          agentName: agentName
      };
      writeToStrategySheet(strategyData, reportUrl);
      updateMonthlyPerformance(strategyData); // 新增：月度業績聚合
      
      // --- 自動觸發判斷與推送 ---
      logToSystem("收到上傳: " + agentName + ", 分數: " + strategyData.score + ", 阻礙: " + strategyData.mainBlocker);
      var triggerResult = checkTriggerCondition(ss, agentName, parseInt(strategyData.score), strategyData.mainBlocker, strategyData.deductions, res);
      if (triggerResult.triggered) {
          logToSystem("觸發條件成立: " + triggerResult.reason);
          Logger.log("觸發自動推送: " + agentName + " (原因: " + triggerResult.reason + ")");
          pushAuditToChatCore(agentName, reportUrl, null, strategyData.mainBlocker, triggerResult.reason);
      } else {
          logToSystem("未觸發推送條件");
      }
      
      // 5. 移動檔案 (關鍵步驟)
      Logger.log("🚚 正在移動檔案到已處理資料夾...");
      file.moveTo(processedFolder);
      Logger.log("✅ 移動成功！");
      
      processedCount++;
      if (processedCount >= MAX_FILES_PER_BATCH) {
        Logger.log("⏳ 已達單次處理上限 (" + MAX_FILES_PER_BATCH + ")，暫停執行，讓 API 休息一下。");
        break;
      }

      Logger.log("💤 休息 60 秒，避免觸發配額限制...");
      Utilities.sleep(60000); // 休息 60 秒

    } catch (e) {
      Logger.log("❌ 處理失敗: " + e.toString());
    }
  }
  Logger.log("🏁 [結束] 自動稽核流程執行完畢。");
}