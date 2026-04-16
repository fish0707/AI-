/**
 * Google Apps Script 後端程式碼 (Code.gs)
 * 請將此內容複製到您的 GAS 專案中的 Code.gs 檔案。
 */

// 【關鍵步驟】請將您的試算表 ID 貼在下方引號內
const SPREADSHEET_ID = "您的試算表ID"; 
const COMPETITORS_FOLDER_NAME = "Competitors"; // 雲端硬碟資料夾名稱

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('人員稽核數據儀表板')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getSS() {
  if (SPREADSHEET_ID && SPREADSHEET_ID !== "您的試算表ID") {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * 讀取 Competitors 資料夾中的所有競業情報
 */
function getCompetitorKnowledge() {
  try {
    const folders = DriveApp.getFoldersByName(COMPETITORS_FOLDER_NAME);
    if (!folders.hasNext()) return "";
    
    const folder = folders.next();
    const files = folder.getFiles();
    let knowledge = "";
    
    while (files.hasNext()) {
      const file = files.next();
      const mimeType = file.getMimeType();
      
      if (mimeType === MimeType.GOOGLE_DOCS) {
        knowledge += `\n--- 來源文件: ${file.getName()} ---\n${DocumentApp.openById(file.getId()).getBody().getText()}\n`;
      } else if (mimeType === MimeType.PLAIN_TEXT) {
        knowledge += `\n--- 來源文件: ${file.getName()} ---\n${file.getBlob().getDataAsString()}\n`;
      }
    }
    return knowledge;
  } catch (e) {
    console.error("讀取競業資料夾失敗: " + e.toString());
    return "";
  }
}

function getDashboardData() {
  try {
    const ss = getSS();
    
    // 1. 人員清單與指標 (對應：人員輔導總表)
    const personnelSheet = ss.getSheetByName("人員輔導總表"); 
    if (!personnelSheet) throw new Error("找不到 '人員輔導總表' 分頁");
    const personnelData = personnelSheet.getDataRange().getValues();
    personnelData.shift(); 
    
    // 2. 稽核詳細紀錄 (對應：【歷史紀錄追蹤】)
    const auditSheet = ss.getSheetByName("【歷史紀錄追蹤】");
    if (!auditSheet) throw new Error("找不到 '【歷史紀錄追蹤】' 分頁");
    const auditData = auditSheet.getDataRange().getValues();
    auditData.shift();
    
    const result = {};
    
    personnelData.forEach(row => {
      const name = row[0]; 
      if (!name) return;
      result[name] = {
        name: name,
        group: row[1] || "客服組",
        score: row[2] || 0,
        sop: row[3] || "0%",
        errors: row[4] || 0,
        interview: row[5] || "0%",
        trend: [80, 82, 85, 84, 86, row[2] || 80], 
        interviews: [],
        audits: []
      };
    });
    
    auditData.forEach(row => {
      const name = row[0];
      if (result[name]) {
        const issueText = row[4] || "無";
        // 偵測是否有亮點標籤
        const isHighlighted = issueText.includes("[✨ 精準運用競業資訊]");
        
        result[name].audits.push({
          date: row[1] instanceof Date ? Utilities.formatDate(row[1], "GMT+8", "yyyy/MM/dd") : row[1],
          type: row[2] || "一般",
          score: row[3] || 0,
          issue: issueText.replace("[✨ 精準運用競業資訊]", "").trim(),
          status: row[5] || "通過",
          highlight: isHighlighted
        });
      }
    });
    
    return { 
      status: 'success', 
      data: result,
      competitorKnowledge: getCompetitorKnowledge()
    };
    
  } catch (e) {
    return { status: 'error', message: "讀取失敗：" + e.toString() };
  }
}

/**
 * 測試連線與資料夾讀取
 */
function testConnection() {
  try {
    const ss = getSS();
    Logger.log("成功連線到試算表：" + ss.getName());
    const knowledge = getCompetitorKnowledge();
    Logger.log("競業情報讀取結果：" + (knowledge ? "成功" : "無資料或失敗"));
  } catch (e) {
    Logger.log("連線失敗：" + e.toString());
  }
}
