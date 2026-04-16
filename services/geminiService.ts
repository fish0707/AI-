
import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";
import { getLocalSystemInstruction } from './localRules/index';
import { LOCAL_TRANSCRIPTION_PROMPT } from './localRules/transcription';

export interface TrainingScene {
    title: string;
    narrative: string;
    visualPrompt: string;
}

// 移除 setRules 與 Cache 變數，因不再需要從雲端同步

function generateTrackingRule(agentName: string, plan: string, calibration?: string): string {
    let rule = `\n# 【個人必考題：客服人員 ${agentName} 之專屬稽核指令】\n`;
    if (plan) {
        rule += `## 1. 個人改善承諾 (必考項)\n該員在之前的輔導中，親自承諾會改善以下行動：\n> "${plan}"\n\n**稽核要求：**\n- 請在本次對話中，嚴格檢查該員是否落實上述承諾。\n- 若該員「再次違反」此承諾，請務必在報告的【D. 違規扣分項】中列出，並標註為 [⚠️ 重複缺失：改善未落實]，且固定扣除 10 分。\n- 若該員落實良好，請標註 [✅ 進步：承諾已落實]。\n`;
    }
    if (calibration) {
        rule += `\n## 2. AI 校準指令 (督導回饋)\n督導指出之前的 AI 稽核有誤，請參考以下校準教學進行更精確的判斷：\n${calibration}\n`;
    }
    return rule;
}

async function fileToGenerativePart(file: File) {
  const base64 = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return { inlineData: { data: base64, mimeType: file.type } };
}

async function retry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: any;
  const maxRetries = 5;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (e: any) {
      lastError = e;
      
      // Check if it's a rate limit error (429)
      const errorStr = JSON.stringify(e);
      const isRateLimit = errorStr.includes('429') || errorStr.includes('RESOURCE_EXHAUSTED') || e?.status === 429;
      
      if (isRateLimit) {
        // Exponential backoff with jitter for 429: 2s, 4s, 8s, 16s...
        const waitTime = Math.min(20000, 2000 * Math.pow(2, i)) + Math.random() * 1000;
        console.warn(`[Gemini] Rate limit hit (429). Retrying in ${Math.round(waitTime)}ms... (Attempt ${i + 1}/${maxRetries})`);
        await new Promise(r => setTimeout(r, waitTime));
      } else {
        // For other errors, shorter wait
        const waitTime = 1000 * Math.pow(2, i);
        await new Promise(r => setTimeout(r, waitTime));
      }
    }
  }
  throw lastError;
}

export async function transcribeAudio(audioFile: File): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const part = await fileToGenerativePart(audioFile);
    
    // 強制使用地端轉錄 Prompt
    const promptToUse = LOCAL_TRANSCRIPTION_PROMPT;

    const resp = await retry<GenerateContentResponse>(() => ai.models.generateContent({ 
        model: 'gemini-3-flash-preview', 
        contents: { parts: [{ text: promptToUse }, part]} 
    }));
    return resp.text || "";
}

export async function analyzeConversation(
    conversationText: string, 
    agentName?: string, 
    plan?: string, 
    calibration?: string,
    scenario: string = '一般',
    competitorKnowledge?: string // 新增：競品知識庫內容
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // 直接從地端工廠獲取規則
  let systemInstruction = getLocalSystemInstruction(scenario);
  console.log(`[System] Using Local Rules for scenario: ${scenario}`);

  // 1. 競品攻防資料注入 (RAG-Lite)
  // 只有在有資料時才注入，並明確區分一般 SOP 與競品情報
  if (competitorKnowledge) {
      systemInstruction += `\n\n# 【即時戰情：競品攻防資料庫 (Competitor Knowledge Base)】
以下是從雲端 Competitors 資料夾讀取的最新競業情報。

${competitorKnowledge}

## 核心稽核指令：
1. **區分問題類型**：
   - **一般性反對**：如「用不到那麼快」、「考慮看看」、「家人不同意」。請對照 SOP 中的【標準反對話術】進行評分。
   - **競業相關反對**：如客戶提到「中華電信」、「第四台」、「凱擘」或其特定優惠（如免費 WiFi）。請對照上方的【競品攻防資料庫】進行評分。

2. **亮點標註 (Highlighting)**：
   - 若專員在對話中，精準運用了【競品攻防資料庫】中的情報進行防禦（例如：正確反擊中華電信的 WiFi 成本邏輯），請務必在報告的【E. 反對話術防禦與逐字全記錄 (20%)】該項目的開頭加上標籤： \`[✨ 精準運用競業資訊]\`。
   - 範例：\`1. [02:15] [✨ 精準運用競業資訊] 專員回應: "中華電信雖然標榜免費 WiFi，但其實月租費已內含..."\`

3. **加分邏輯**：
   - 凡是帶有 \`[✨ 精準運用競業資訊]\` 標籤的表現，請在 C 區（溝通品質）或 H 區（加分項）給予額外肯定。`;
  }

  // 2. 人員追蹤注入
  if (agentName && (plan || calibration)) {
      systemInstruction = generateTrackingRule(agentName, plan || "", calibration) + "\n" + systemInstruction;
  }

  const resp = await retry<GenerateContentResponse>(() => ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: conversationText, config: { systemInstruction } }));
  return resp.text || "";
}

export async function generateTrendAnalysis(items: { name: string, result: string }[]): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    // 將檔名資訊加入輸入資料中
    const combinedInput = items.map((it, i) => `【來源檔名：${it.name}】\n${it.result}`).join("\n\n---\n\n");
    
    const prompt = `你現在是一位資深的質檢分析師。請分析以下多份稽核報告，找出該員本週最嚴重的 Top 5 缺失。
    
    ### 嚴格格式要求：
    1. 每一項缺失標題後必須明確標註「佐證來源檔名」，格式為： [佐證來源: 完整檔名]
    2. 絕對不要使用「報告1, 2」或「編號」來標註，必須使用我提供的「來源檔名」。
    3. 每一項必須包含：缺失名稱、發生率、問題詳細描述、以及具體的輔導與改善建議。
    4. 輸出必須使用 Markdown 格式，缺失項請用數字編號。

    輸出架構範例：
    【人員績效總結報告 (Trend Analysis)】
    
    ### 🚨 Top 5 嚴重合規/職能缺失
    1. **[缺失名稱]** (發生率: X%) [佐證來源: 全秀惠裝機20251229-成交]
       - 問題描述：...
       - 輔導建議：...

    \n待分析資料內容：\n${combinedInput}`;

    const resp = await retry<GenerateContentResponse>(() => ai.models.generateContent({ 
        model: 'gemini-3-flash-preview', 
        contents: prompt 
    }));
    return resp.text || "";
}

export async function generateTrainingScript(report: string): Promise<TrainingScene[]> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `你是一個資深的企業培訓講師。請根據這份稽核報告，設計一套 3 到 5 個場景的短影音教學腳本。
    每個場景包含：標題 (title)、講師旁白 (narrative，請用繁體中文，口語化且親切)、以及對應背景幻燈片的英文提示詞 (visualPrompt，用於 AI 繪圖)。
    
    稽核報告內容：
    ${report}`;

    const response = await retry<GenerateContentResponse>(() => ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        narrative: { type: Type.STRING },
                        visualPrompt: { type: Type.STRING }
                    },
                    required: ['title', 'narrative', 'visualPrompt']
                }
            }
        }
    }));

    try {
        const text = response.text || "[]";
        return JSON.parse(text.trim());
    } catch (e) {
        console.error("Failed to parse training script JSON:", e);
        return [];
    }
}

export async function generateVoiceover(text: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await retry<GenerateContentResponse>(() => ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
            },
        },
    }));
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
}

export async function generateSlideImage(prompt: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await retry<GenerateContentResponse>(() => ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [{ text: `Professional corporate presentation slide background, minimalist, subject: ${prompt}` }],
        },
        config: { imageConfig: { aspectRatio: "16:9" } },
    }));

    let base64 = "";
    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
        if (part.inlineData) {
            base64 = part.inlineData.data;
            break;
        }
    }
    return base64;
}
