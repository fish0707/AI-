
// ============================================================================
// ⚙️ 規則組裝工廠 (Rule Assembler)
// 💡 修改說明：
//    已移除續約規則。
//    新增 UNDEFINED_OUTPUT_FORMAT，強制未定義場景輸出 0 分。
// ============================================================================

// 1. 匯入通用規則
import { COMMON_IDENTITY } from './common/identity';
import { COMMON_MANNERS } from './common/manners';
import { NON_DECISION_MAKER_RULE } from './common/decisionMaker';
// 備用：若場景無專屬 Output，使用此通用格式
import { COMMON_OUTPUT_FORMAT as DEFAULT_OUTPUT_FORMAT } from './common/output';

// 2. 匯入【裝機】規則組
import { INSTALL_SOP } from './install/sop';
import { INSTALL_OBJECTIONS } from './install/objections';
import { INSTALL_SCORING } from './install/scoring';
import { COMMON_OUTPUT_FORMAT as INSTALL_OUTPUT_FORMAT } from './install/output';

// 3. 匯入【退費】規則組
import { REFUND_SOP } from './refund/sop';
import { REFUND_OBJECTIONS } from './refund/objections';
import { REFUND_SCORING } from './refund/scoring';
import { REFUND_OUTPUT_FORMAT } from './refund/output';

// 4. 匯入【移機】規則組
import { RELOCATE_SOP, RELOCATE_OBJECTIONS, RELOCATE_SCORING } from './relocate/sop';
import { RELOCATE_OUTPUT_FORMAT } from './relocate/output';

// 5. 匯入【家電清洗售後】規則組
import { HOMESERVICES_SOP, HOMESERVICES_OBJECTIONS, HOMESERVICES_SCORING, HOMESERVICES_OUTPUT_FORMAT, HOMESERVICES_SERVICE_STANDARDS } from './homeServices/rules';

// 6. 定義「無規則場景」的強制 0 分輸出格式
// 這能確保 AI 不會因為想當好人而亂給分，強制它只能填 0。
const UNDEFINED_SCENARIO_OUTPUT_FORMAT = `
# 評分輸出格式 (Output Requirement)
IMPORTANT: 此場景尚未建立規則庫 (No Knowledge Base Found)。
你必須嚴格遵守以下格式，所有分數欄位強制填寫 0。

【客戶需求判斷】
- 本次客戶主要需求為：[請填寫]
- 系統判定場景：[請填寫，例如：續約] (⚠️ 警告：此場景未定義規則)

【A. 基礎合規與禮儀 (0%)】
- 評分狀態：未啟用
> **A區得分：0 / 20**

【B. SOP 流程完整度 (0%)】
- 評分狀態：未啟用 (無 SOP)
> **B區得分：0 / 30**

【C. 溝通品質與軟實力 (0%)】
- 評分狀態：未啟用
> **C區得分：0 / 40**

【D. 違規扣分項】
- 無
> **D區扣分：0**

【E. 逐字全記錄】
(僅記錄對話，不進行任何 KB 比對)
1. [MM:SS] Q: "..."
   - 專員回應: "..."
   - KB比對: [未定義]
   - 相似度: 0%

【整體評估】
- **最終總分：0 / 100**
- 評語：本案件屬於【未定義場景】，系統中無對應之 SOP 與評分標準，故不予評分。
`;

/**
 * 根據場景名稱，組裝對應的 System Instruction
 * @param scenario - 場景名稱 (e.g., "裝機", "退費", "移機", "home services")
 */
export function getLocalSystemInstruction(scenario: string): string {
    
    // 變數初始化
    let selectedOutputFormat = DEFAULT_OUTPUT_FORMAT;
    let scenarioRules = "";
    
    // 根據場景切換模組
    // 注意：這裡必須精確對應 App.tsx 傳入的 type 字串
    switch (scenario) {
        case "裝機":
            selectedOutputFormat = INSTALL_OUTPUT_FORMAT;
            scenarioRules = [
                INSTALL_SOP,
                INSTALL_OBJECTIONS,
                INSTALL_SCORING
            ].join("\n\n");
            break;
            
        case "退費":
            selectedOutputFormat = REFUND_OUTPUT_FORMAT;
            scenarioRules = [
                REFUND_SOP,
                REFUND_OBJECTIONS,
                REFUND_SCORING
            ].join("\n\n");
            break;

        case "移機":
            selectedOutputFormat = RELOCATE_OUTPUT_FORMAT;
            scenarioRules = [
                RELOCATE_SOP,
                RELOCATE_OBJECTIONS,
                RELOCATE_SCORING
            ].join("\n\n");
            break;

        case "home services":
            selectedOutputFormat = HOMESERVICES_OUTPUT_FORMAT;
            scenarioRules = [
                HOMESERVICES_SOP,
                HOMESERVICES_SERVICE_STANDARDS,
                HOMESERVICES_OBJECTIONS,
                HOMESERVICES_SCORING
            ].join("\n\n");
            break;

        // 注意：這裡移除了 case "續約"，讓它掉入 default

        default:
            // 嚴格模式：使用專屬的 0 分模板
            selectedOutputFormat = UNDEFINED_SCENARIO_OUTPUT_FORMAT;
            scenarioRules = `# 警告：無特定場景設定 (目前場景: ${scenario})。
            
            1. 系統檢測到此案件屬於「${scenario}」場景。
            2. 但目前的知識庫 (Local Rules) **尚未定義** 該場景的 SOP 與評分標準。
            3. **絕對禁止** 使用通用知識評分。
            4. 請直接使用 Output Format 中的格式，輸出 0 分報告。`;
    }

    // A. 建立通用基礎 (Base Layer) + 選擇的 Output 格式
    let instruction = [
        COMMON_IDENTITY,
        COMMON_MANNERS,
        NON_DECISION_MAKER_RULE,
        selectedOutputFormat 
    ].join("\n\n");

    // B. 組合回傳 (通用 + 場景專用)
    return `${instruction}\n\n---\n\n${scenarioRules}`;
}

// 為了 UI 下拉選單與自動判斷使用，匯出可用的場景列表
export const AVAILABLE_SCENARIOS = ["裝機", "退費", "移機", "home services", "續約", "維修", "帳單", "投訴", "諮詢"];
