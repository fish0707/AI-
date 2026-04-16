
// ============================================================================
// ⚙️ 規則組裝引擎 (Rule Assembler)
// 這個檔案現在變得很乾淨，它只負責從 services/rules/ 資料夾中
// 把您寫好的各個 MD 檔案 (模組) 抓進來組裝。
// ============================================================================

import { COMMON_IDENTITY } from './rules/00_identity';
import { COMMON_MANNERS } from './rules/02_manners';
import { COMMON_OUTPUT_FORMAT } from './rules/07_output';

import { INSTALL_SOP, REFUND_SOP, RELOCATE_SOP } from './rules/03_scenarios';
import { INSTALL_OBJECTIONS, REFUND_OBJECTIONS } from './rules/04_objections';
import { INSTALL_SCORING, REFUND_SCORING } from './rules/05_scoring';

export function getLocalSystemInstruction(scenario: string): string {
    // 1. 先載入通用規則 (Base Layer)
    // 這是所有場景都必須遵守的地基
    let instruction = [
        COMMON_IDENTITY,
        COMMON_MANNERS,
        COMMON_OUTPUT_FORMAT
    ].join("\n\n");

    // 2. 根據場景載入對應模組 (Scenario Layer)
    // 這裡就像堆積木，看是什麼場景，就拿什麼積木來疊
    let scenarioRules = "";
    
    switch (scenario) {
        case "裝機":
            scenarioRules = [
                INSTALL_SOP,       // 載入裝機流程
                INSTALL_OBJECTIONS,// 載入裝機話術
                INSTALL_SCORING    // 載入裝機評分
            ].join("\n\n");
            break;
            
        case "退費":
            scenarioRules = [
                REFUND_SOP,        // 載入退費流程
                REFUND_OBJECTIONS, // 載入退費話術
                REFUND_SCORING     // 載入退費評分
            ].join("\n\n");
            break;

        case "移機":
            scenarioRules = [
                RELOCATE_SOP,      // 載入移機流程
                // 移機目前沒有特定的反對話術，所以只載入 SOP
            ].join("\n\n");
            break;

        default:
            scenarioRules = "# 無特定場景設定，請依通用客服標準進行評分。";
    }

    // 3. 組合回傳
    return `${instruction}\n\n---\n\n${scenarioRules}`;
}

// 為了 UI 下拉選單使用，匯出可用的場景列表
export const AVAILABLE_SCENARIOS = ["裝機", "退費", "移機", "續約", "維修"];
