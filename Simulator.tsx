import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { analyzeConversation } from './services/geminiService';
import { 
    Mic, Send, RotateCcw, User, Bot, GraduationCap, Stethoscope, 
    AlertTriangle, ShieldCheck, ArrowLeft, Clock, Loader, Shuffle, Settings2, Flame, Menu, X, Eye, EyeOff, FileText, CloudUpload
} from 'lucide-react';

// 與 App.tsx 共用同樣的 GAS URL
const GAS_URL = "https://script.google.com/macros/s/AKfycbyFryLNJ7oEQwOKQK2Jkpyva1ZajhTmAtlsUXW7E8BhSylvLqPheaAgYklu3CsgtCwJEg/exec";

interface Scenario {
    source_agent: string;
    blocker: string;
    context: string;
    improvement_needed: string;
    category?: string;
}

interface Message {
    role: 'user' | 'ai';
    text: string;
    timestamp: number;
}

interface TrainingPackage {
    apiKey: string;
    rules: { systemInstruction: string };
    scenarios: Scenario[];
}

type Difficulty = 'easy' | 'medium' | 'hard';

// Helper: String to Base64 for upload
const stringToBase64 = async (text: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const reader = new FileReader();
    return new Promise<string>((resolve) => {
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.readAsDataURL(blob);
    });
};

// Helper: 提取關鍵數據
const extractAnalysisData = (text: string) => {
    const scoreMatch = text.match(/\*\*最終總分：\s*(-?\d+)/);
    const score = scoreMatch ? scoreMatch[1] : "0";

    let mainBlocker = "未偵測到阻礙說明";
    const hSectionMatch = text.match(/【H\..*?】([\s\S]*?)(?:【|$)/);
    
    if (hSectionMatch) {
        const hContent = hSectionMatch[1];
        const blockerMatch = hContent.match(/1\..*?[:：]?\s*([\s\S]*?)(?=2\.|【|$)/);
        if (blockerMatch && blockerMatch[1]) {
            mainBlocker = blockerMatch[1].trim().replace(/\*\*/g, ''); 
        }
    }

    let improvement = "請參閱完整報告";
    const evalMatch = text.match(/【整體評估】([\s\S]*?)$/);
    const targetText = evalMatch ? evalMatch[1] : text;
    const improvementMatch = targetText.match(/(?:改善建議|改善方向|建議)[\s]*[:：]?\s*([\s\S]*?)$/i);
    
    if (improvementMatch && improvementMatch[1]) {
        improvement = improvementMatch[1].trim().replace(/\*\*/g, '');
    }

    return { score, mainBlocker, improvement };
};

export default function Simulator({ onBack }: { onBack: () => void }) {
    // 1. 身分與初始化狀態
    const [agentName, setAgentName] = useState("");
    const [isNameSubmitted, setIsNameSubmitted] = useState(false);

    // 2. 系統狀態
    const [isLoading, setIsLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [loadingStep, setLoadingStep] = useState("正在連線至雲端戰情室...");
    const [trainingData, setTrainingData] = useState<TrainingPackage | null>(null);
    const [currentScenario, setCurrentScenario] = useState<Scenario | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<string>("全部類型");
    
    // 3. 遊戲狀態
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isListening, setIsListening] = useState(false);
    const [difficulty, setDifficulty] = useState<Difficulty>('medium');
    const [patience, setPatience] = useState(100);
    const [isThinking, setIsThinking] = useState(false);
    const [sessionStatus, setSessionStatus] = useState<'active' | 'success' | 'fail' | 'idle'>('idle');
    const [coachFeedback, setCoachFeedback] = useState<string | null>(null);
    const [timer, setTimer] = useState(0);

    // 4. 稽核報告狀態
    const [isAuditing, setIsAuditing] = useState(false);
    const [auditReport, setAuditReport] = useState<string | null>(null);
    const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');

    // 5. 話術提報狀態
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [reviewObjection, setReviewObjection] = useState("");
    const [reviewResponse, setReviewResponse] = useState("");
    const [reviewCategory, setReviewCategory] = useState("其他");
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);

    // Refs
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<any>(null);
    const timerRef = useRef<any>(null);
    const showMobileMenuState = useState(false);
    const [showMobileMenu, setShowMobileMenu] = showMobileMenuState;

    // --- Helpers ---
    const scrollToBottom = () => {
        if (messagesEndRef.current) messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    };

    const stopTimer = () => { if (timerRef.current) clearInterval(timerRef.current); };
    const startTimer = () => {
        stopTimer();
        setTimer(0);
        timerRef.current = setInterval(() => setTimer(prev => prev + 1), 1000);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        return `${mins}:${secs}`;
    };

    const speak = (text: string) => {
        if ('speechSynthesis' in window) {
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'zh-TW';
            u.rate = 1.1; 
            window.speechSynthesis.speak(u);
        }
    };

    const addMessage = (role: 'user' | 'ai', text: string) => {
        setMessages(prev => {
            const newMsgs = [...prev, { role, text, timestamp: Date.now() }];
            return newMsgs;
        });
    };

    // --- Core Logic: Audit & Upload ---
    const performAuditAndUpload = async (finalMessages: Message[], finalStatus: 'success' | 'fail') => {
        setIsAuditing(true);
        setUploadStatus('idle');
        
        try {
            // 1. 生成逐字稿
            const transcript = finalMessages.map(m => {
                const speaker = m.role === 'user' ? `專員(${agentName})` : '客戶(AI模擬)';
                return `${speaker}: ${m.text}`;
            }).join('\n');

            const fullTranscript = `【模擬對練紀錄】\n情境：${currentScenario?.context}\n隱藏阻礙：${currentScenario?.blocker}\n演練結果：${finalStatus === 'success' ? '成交' : '失敗'}\n\n${transcript}`;

            // 2. 呼叫 AI 稽核 (強制套用裝機規則)
            // 注意：這裡直接調用 analyzeConversation，並指定 scenario 為 '裝機'
            const report = await analyzeConversation(fullTranscript, agentName, undefined, undefined, '裝機');
            setAuditReport(report);

            // 3. 上傳至雲端
            setUploadStatus('uploading');
            const { score, mainBlocker, improvement } = extractAnalysisData(report);
            const base64 = await stringToBase64(fullTranscript + "\n\n" + report);
            const filename = `${agentName}_模擬演練_${new Date().toISOString().split('T')[0]}_${finalStatus}.txt`;

            await fetch(GAS_URL, {
                method: 'POST',
                body: JSON.stringify({
                    action: 'upload_report',
                    filename: filename,
                    base64: base64,
                    mimeType: 'text/plain',
                    agentName: agentName,
                    auditType: '裝機(模擬)', // 標記為模擬
                    auditContent: report,
                    score: score,
                    mainBlocker: mainBlocker,
                    improvement: improvement
                })
            });
            setUploadStatus('done');

        } catch (error) {
            console.error("Audit failed", error);
            setAuditReport("⚠️ 稽核報告生成失敗，請檢查網路連線。");
            setUploadStatus('error');
        } finally {
            setIsAuditing(false);
        }
    };

    // --- Review Submission Logic ---
    const openReviewModal = () => {
        if (!auditReport) return;
        const { mainBlocker, improvement } = extractAnalysisData(auditReport);
        // 優先使用 scenario 的 blocker，若無則用分析出來的
        setReviewObjection(currentScenario?.blocker || mainBlocker || "");
        // 預帶入改善建議，若太長可以讓使用者自己修
        setReviewResponse(improvement || "");
        setIsReviewModalOpen(true);
    };

    const handleSubmitObjection = async () => {
        if (!reviewObjection.trim() || !reviewResponse.trim()) {
            alert("請填寫完整的客戶問題與建議話術！");
            return;
        }
        setIsSubmittingReview(true);
        try {
            await fetch(GAS_URL, {
                method: 'POST',
                body: JSON.stringify({
                    action: 'submit_objection',
                    objection: reviewObjection,
                    response: reviewResponse,
                    category: reviewCategory,
                    source: `AI模擬 (${agentName})`
                })
            });
            alert("✅ 提報成功！已傳送至後台待審核區。");
            setIsReviewModalOpen(false);
        } catch (e) {
            console.error("Submit failed", e);
            alert("❌ 提報失敗，請檢查網路。");
        } finally {
            setIsSubmittingReview(false);
        }
    };

    // --- Game Logic ---
    const loadScenario = async (scenario: Scenario, apiKeyOverride?: string) => {
        setCurrentScenario(scenario);
        setMessages([]);
        setShowMobileMenu(false); 
        
        const initialPatience = difficulty === 'hard' ? 80 : 100;
        setPatience(initialPatience);
        
        setSessionStatus('active');
        setCoachFeedback(null);
        setAuditReport(null); // Clear previous report
        startTimer();
        
        setIsThinking(true);
        try {
            const apiKey = apiKeyOverride || trainingData?.apiKey;
            if (!apiKey) throw new Error("No API Key");

            const ai = new GoogleGenAI({ apiKey: apiKey });
            const prompt = `
            Context: A potential customer calling an ISP (Internet Service Provider) in Taiwan.
            Scenario Seed (Hidden from agent): ${scenario.context}
            Task: Generate ONE natural, short opening sentence the customer says when the agent picks up.
            Tone: Casual, inquiring, slightly uncertain. DO NOT mention the hidden blocker yet. Just a general inquiry.
            Language: Traditional Chinese (Taiwan).
            Example: "喂你好，我想請問一下你們現在有什麼網路方案？" or "喂，我看到你們傳單，想問一下裝機費。"
            `;
            
            const result = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: [{ role: 'user', parts: [{ text: prompt }] }]
            });
            
            const opening = result.text?.trim() || "喂你好，我想了解一下你們的寬頻方案。";
            addMessage('ai', opening);
            speak(opening);

        } catch (e) {
            console.error("Failed to generate opening:", e);
            const fallback = "喂你好...我想請問一下你們的網路方案，最近有優惠嗎？";
            addMessage('ai', fallback);
            speak(fallback);
        } finally {
            setIsThinking(false);
        }
    };

    const fetchTrainingPackage = async (isRefresh = false) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 秒超時

        try {
            if (!isRefresh) {
                setIsLoading(true);
                setLoadingStep("正在下載真實失敗案例庫...");
            } else {
                setIsRefreshing(true);
            }

            const response = await fetch(GAS_URL, {
                method: 'POST',
                body: JSON.stringify({ action: 'get_training_package' }),
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            const data = await response.json();
            
            if (data.status === 'success') {
                setTrainingData(data);
                if (data.scenarios.length > 0) {
                    const randomIndex = Math.floor(Math.random() * data.scenarios.length);
                    if (isNameSubmitted) {
                        loadScenario(data.scenarios[randomIndex], data.apiKey);
                    }
                } else {
                   if(!isRefresh) {
                       setLoadingStep("目前資料庫尚無失敗案例，請先執行音檔稽核。");
                       // 即使沒資料也要關閉載入狀態，讓使用者能看到介面
                       setTimeout(() => setIsLoading(false), 2000);
                   }
                }
            } else {
                if(!isRefresh) setLoadingStep("連線失敗：" + data.message);
                setTimeout(() => setIsLoading(false), 3000);
            }
        } catch (e: any) {
            clearTimeout(timeoutId);
            if (e.name === 'AbortError') {
                setLoadingStep("連線超時，雲端回應過慢，請稍後再試。");
            } else {
                setLoadingStep("無法連線至後端，請檢查網路。");
            }
            setTimeout(() => setIsLoading(false), 3000);
        } finally {
            if (isRefresh) setIsRefreshing(false);
            // 注意：非 refresh 模式下的 setIsLoading(false) 由上面的邏輯控制，確保錯誤訊息能被看見
        }
    };

    const sendMessage = async () => {
        if (!input.trim() || !currentScenario) return;
        if (!trainingData || !trainingData.apiKey) {
            alert("❌ 錯誤：找不到 API Key，無法啟動 AI。\n請檢查後端 GAS 設定。");
            return;
        }

        const userText = input;
        setInput('');
        
        // 1. Update State with User Message
        const newMessages = [...messages, { role: 'user' as const, text: userText, timestamp: Date.now() }];
        setMessages(newMessages);
        
        setIsThinking(true);

        try {
            const ai = new GoogleGenAI({ apiKey: trainingData.apiKey });
            let difficultyPrompt = "";
            let patienceDecay = 5;
            
            switch(difficulty) {
                case 'easy':
                    difficultyPrompt = `難度：【新手】。性格：耳根子軟。規則：只要專員問到相關問題，你就願意透露隱藏顧慮。`;
                    patienceDecay = 2;
                    break;
                case 'hard':
                    difficultyPrompt = `難度：【地獄】。性格：防衛、多疑。規則：專員必須精準命中痛點你才承認，否則敷衍。若沒挖掘直接報價，快速掛電話。`;
                    patienceDecay = 10;
                    break;
                default: 
                    difficultyPrompt = `難度：【標準】。性格：理性但謹慎。規則：需要專員展現專業的「需求挖掘」，你才會信任並說出真話。`;
                    patienceDecay = 5;
                    break;
            }

            const systemPrompt = `
                ${trainingData.rules.systemInstruction}
                # 任務：全流程銷售模擬
                你是一位**剛進線的新潛在客戶**。目前還沒決定購買，打來只是「問問看」。
                
                ## 隱藏設定 (請勿一開始透露！)
                **【隱藏阻礙】：${currentScenario.blocker}**
                **【背景脈絡】：${currentScenario.context}**
                
                ## 難度設定
                ${difficultyPrompt}
                
                ## 互動階段
                1. **探索期**：保持中立。若專員有做 Discovery，可慢慢透露阻礙。若直接推銷，請表現猶豫並扣分。
                2. **攻防期**：當專員提方案，請根據【隱藏阻礙】提出質疑 (例如：家人要看電視、不想綁約)。
                3. **締結期**：
                   - **成交 (DEAL)**：專員解決了隱藏阻礙且態度專業。
                   - **失敗 (HANGUP)**：耐心歸零，或專員無法解決問題，或態度不佳。
                
                ## 評分
                   - 目前耐心值：${patience}
                   - 有做 Discovery / 同理心：+10
                   - 無視需求 / 鬼打牆：-${patienceDecay}
            `;

            const history = newMessages.map(m => ({
                role: m.role === 'user' ? 'user' : 'model',
                parts: [{ text: m.text }]
            }));

            const simulationSchema = {
                type: Type.OBJECT,
                properties: {
                    reply: { type: Type.STRING },
                    patience_change: { type: Type.INTEGER },
                    internal_thought: { type: Type.STRING },
                    status: { type: Type.STRING, enum: ["CONTINUE", "HANGUP", "DEAL"] }
                },
                required: ["reply", "patience_change", "internal_thought", "status"]
            };

            const result = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: [
                    { role: 'user', parts: [{ text: systemPrompt }] }, 
                    ...history
                ],
                config: { 
                    responseMimeType: "application/json",
                    responseSchema: simulationSchema
                }
            });

            const responseText = result.text;
            if (!responseText) throw new Error("AI Empty Response");

            const data = JSON.parse(responseText);
            const newPatience = Math.max(0, Math.min(100, patience + data.patience_change));
            setPatience(newPatience);
            setCoachFeedback(data.internal_thought);

            // Update UI with AI Message
            const aiMsg = { role: 'ai' as const, text: data.reply, timestamp: Date.now() };
            const finalMessages = [...newMessages, aiMsg];
            setMessages(finalMessages);
            speak(data.reply);

            // Check End Game
            if (data.status === 'HANGUP' || newPatience === 0) {
                setSessionStatus('fail');
                stopTimer();
                performAuditAndUpload(finalMessages, 'fail');
            } else if (data.status === 'DEAL') {
                setSessionStatus('success');
                stopTimer();
                performAuditAndUpload(finalMessages, 'success');
            }

        } catch (e: any) {
            console.error("Simulation Error:", e);
            addMessage('ai', "(訊號不佳) 請再試一次...");
        } finally {
            setIsThinking(false);
        }
    };

    const toggleMic = () => {
        if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
            return;
        }
        if (!('webkitSpeechRecognition' in window)) {
            alert("請使用 Chrome 瀏覽器");
            return;
        }
        const recognition = new (window as any).webkitSpeechRecognition();
        recognition.lang = 'zh-TW';
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onresult = (event: any) => {
            const text = event.results[0][0].transcript;
            setInput(text);
        };
        recognitionRef.current = recognition;
        recognition.start();
    };

    const handleNextRandomScenario = (categoryOverride?: string) => {
        if (!trainingData?.scenarios?.length) return;
        
        const targetCategory = categoryOverride || selectedCategory;
        let filtered = trainingData.scenarios;
        if (targetCategory !== "全部類型") {
            filtered = trainingData.scenarios.filter(s => s.category === targetCategory);
        }
        
        if (filtered.length === 0) {
            alert(`目前沒有「${targetCategory}」的案例，請選擇其他類型。`);
            return;
        }

        const randomIndex = Math.floor(Math.random() * filtered.length);
        loadScenario(filtered[randomIndex]);
    };

    // Effects
    useEffect(() => {
        fetchTrainingPackage(); // Pre-fetch data
        return () => stopTimer();
    }, []);

    useEffect(() => {
        scrollToBottom();
    }, [messages, isThinking, sessionStatus, auditReport]);

    // --- Render: Name Entry Modal ---
    if (!isNameSubmitted) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-slate-900 text-slate-200 p-6 font-sans relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none">
                     <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/30 rounded-full blur-[100px]" />
                </div>
                
                <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl relative z-10 text-center space-y-6">
                    <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-indigo-500/20">
                        <User className="h-8 w-8 text-white" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-white mb-2">專員身分確認</h2>
                        <p className="text-slate-400 text-sm">請輸入您的姓名以建立考核檔案。系統將自動生成您的對練戰報並同步至雲端。</p>
                    </div>
                    <input 
                        type="text"
                        value={agentName}
                        onChange={(e) => setAgentName(e.target.value)}
                        placeholder="請輸入真實姓名 (例: 王大明)"
                        className="w-full bg-slate-950 border border-slate-700 text-center text-lg py-3 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none placeholder:text-slate-600 transition-all"
                        onKeyDown={(e) => e.key === 'Enter' && agentName.trim() && setIsNameSubmitted(true)}
                    />
                    <button 
                        onClick={() => {
                            if (!agentName.trim()) return;
                            setIsNameSubmitted(true);
                            if (trainingData) { // If data already loaded, start game
                                handleNextRandomScenario();
                            }
                        }}
                        disabled={!agentName.trim() || isLoading}
                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {isLoading ? <Loader className="h-5 w-5 animate-spin"/> : "確認並開始演練"}
                    </button>
                    <button onClick={onBack} className="text-sm text-slate-500 hover:text-white transition-colors">返回主選單</button>
                </div>
            </div>
        );
    }

    if (isLoading && !trainingData) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-slate-900 text-slate-200 gap-4 font-sans">
                <Loader className="h-10 w-10 animate-spin text-sky-500" />
                <p className="font-medium animate-pulse">{loadingStep}</p>
            </div>
        );
    }

    const isScenarioRevealed = sessionStatus === 'success' || sessionStatus === 'fail';

    return (
        <div className="flex h-screen bg-slate-900 text-slate-200 overflow-hidden font-sans relative">
            {showMobileMenu && (
                <div className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-sm transition-opacity" onClick={() => setShowMobileMenu(false)} />
            )}

            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-40 w-[85vw] max-w-[320px] md:w-96 bg-slate-950 border-r border-slate-800 flex flex-col shadow-2xl transition-transform duration-300 ease-out md:relative md:translate-x-0 ${showMobileMenu ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="p-5 border-b border-slate-800 bg-slate-950 flex justify-between items-start">
                    <div>
                        <button onClick={onBack} className="mb-3 text-xs text-slate-400 hover:text-sky-400 flex items-center gap-1 transition-colors font-bold">
                            <ArrowLeft className="h-3 w-3" /> 返回
                        </button>
                        <h1 className="font-bold text-lg text-white flex items-center gap-2">
                            <GraduationCap className="h-5 w-5 text-indigo-500" />
                            AI 智能教練
                        </h1>
                        <p className="text-[10px] text-slate-500 mt-1">學員：{agentName}</p>
                    </div>
                    <button className="md:hidden text-slate-400 p-1" onClick={() => setShowMobileMenu(false)}><X className="h-6 w-6" /></button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto space-y-6 custom-scrollbar">
                    {/* Settings */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">演練難度</label>
                            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg">
                                {(['easy', 'medium', 'hard'] as const).map(d => (
                                    <button key={d} onClick={() => setDifficulty(d)} className={`text-[10px] py-1.5 rounded-md font-bold transition-all ${difficulty === d ? d === 'hard' ? 'bg-red-500 text-white' : 'bg-sky-500 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
                                        {d === 'easy' ? '新手' : d === 'medium' ? '標準' : '地獄'}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">情境類型 (針對弱點練習)</label>
                            <select 
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-700 text-slate-300 text-xs py-2 px-2 rounded-lg outline-none focus:ring-1 focus:ring-sky-500"
                            >
                                <option value="全部類型">全部類型 (隨機)</option>
                                <option value="費用類型">費用類型 (價格/月租)</option>
                                <option value="設備在意類型">設備在意類型 (WiFi/訊號)</option>
                                <option value="合約類型">合約類型 (綁約/違約金)</option>
                                <option value="服務態度類型">服務態度類型 (情緒/禮貌)</option>
                                <option value="一般類型">一般類型</option>
                            </select>
                        </div>

                        <button onClick={() => handleNextRandomScenario()} disabled={isRefreshing} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 group disabled:opacity-50 shadow-lg shadow-indigo-900/20">
                            {isRefreshing ? <Loader className="h-3 w-3 animate-spin"/> : <Shuffle className="h-3 w-3 group-hover:rotate-180" />}
                            {isRefreshing ? "下載中..." : "開始演練 / 換一題"}
                        </button>
                    </div>

                    {/* Scenario Info (Blind Mode) */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                             <label className="text-xs font-bold text-slate-500 uppercase">{isScenarioRevealed ? "情境解密" : "盲測模式 (隱藏中)"}</label>
                             {isScenarioRevealed ? <Eye className="h-3 w-3 text-sky-400"/> : <EyeOff className="h-3 w-3 text-slate-500"/>}
                        </div>
                        <div className={`w-full bg-slate-900 border ${isScenarioRevealed ? 'border-sky-500/50' : 'border-slate-800'} rounded-xl overflow-hidden shadow-sm transition-colors duration-500`}>
                            <div className="p-3 bg-slate-800/50 border-b border-slate-800 relative">
                                {!isScenarioRevealed && (
                                    <div className="absolute inset-0 backdrop-blur-[2px] bg-slate-900/10 flex items-center justify-center z-10">
                                        <span className="text-[10px] font-bold text-slate-400 bg-slate-900 px-2 py-1 rounded border border-slate-700 shadow-sm">??? 需透過對話挖掘</span>
                                    </div>
                                )}
                                <div className={`flex items-center gap-2 ${!isScenarioRevealed ? 'opacity-20 blur-sm' : ''}`}>
                                    <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">未知專員</span>
                                    <div className="text-sm font-bold text-sky-400 truncate">{currentScenario?.blocker || "Loading..."}</div>
                                </div>
                            </div>
                            <div className="p-3 relative min-h-[60px]">
                                {!isScenarioRevealed && <div className="absolute inset-0 flex items-center justify-center"><p className="text-xs text-slate-500 italic">請嘗試詢問客戶需求...</p></div>}
                                <p className={`text-xs text-slate-400 leading-relaxed ${!isScenarioRevealed ? 'opacity-0' : ''}`}>{currentScenario?.context}</p>
                            </div>
                        </div>
                    </div>

                    {/* AI Coach Feedback */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-0 shadow-sm relative overflow-hidden">
                        <div className="bg-slate-800/50 px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                            <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-1"><Stethoscope className="h-3 w-3 text-indigo-400" /> 對話診斷</h3>
                        </div>
                        <div className="p-4 min-h-[80px] flex items-center justify-center">
                            {coachFeedback ? <p className="text-sm text-slate-300 leading-relaxed"><span className="font-bold text-indigo-400 block mb-1">OS：</span>{coachFeedback}</p> : <p className="text-xs text-slate-600 italic text-center">AI 教練正在監聽...</p>}
                        </div>
                    </div>

                    {/* Patience Meter */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                        <div className="flex justify-between items-end mb-2">
                            <h3 className="text-xs font-bold text-slate-500 uppercase">耐心值</h3>
                            <span className={`text-xs font-bold ${patience < 40 ? 'text-red-400' : 'text-green-400'}`}>{patience}%</span>
                        </div>
                        <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                            <div className={`h-full transition-all duration-500 ${patience < 40 ? 'bg-red-500' : patience < 70 ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${patience}%` }}></div>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Chat Area */}
            <main className="flex-1 flex flex-col bg-slate-900/50 relative h-full w-full min-w-0">
                <header className="bg-slate-950/80 backdrop-blur-md border-b border-slate-800 h-16 flex items-center justify-between px-4 md:px-6 z-10 sticky top-0 shrink-0">
                    <div className="flex items-center gap-3">
                        <button className="md:hidden text-slate-400 hover:text-white mr-1 p-1" onClick={() => setShowMobileMenu(true)}><Menu className="h-6 w-6" /></button>
                        <div className="relative">
                            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border-2 border-slate-700 shadow-sm"><User className="h-5 w-5 text-slate-400" /></div>
                            <span className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-slate-900 rounded-full ${sessionStatus === 'active' ? 'bg-green-500' : 'bg-slate-500'}`}></span>
                        </div>
                        <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-200 truncate">模擬客戶 (Bot)</div>
                            <div className="text-xs text-slate-500 flex items-center gap-1 truncate">{isThinking ? "對方正在輸入..." : sessionStatus === 'active' ? "通話連線中..." : "通話結束"}</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="bg-slate-900 px-3 py-1 rounded-full border border-slate-800 font-mono text-xs text-slate-400 flex items-center gap-1"><Clock className="h-3 w-3" />{formatTime(timer)}</div>
                    </div>
                </header>

                <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 pb-32 md:pb-40">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex gap-3 ${msg.role === 'ai' ? 'justify-start' : 'justify-end'} animate-in slide-in-from-bottom-2 duration-300`}>
                            {msg.role === 'ai' && <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0 text-slate-400 font-bold text-xs shadow-sm">客</div>}
                            <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm max-w-[85%] ${msg.role === 'ai' ? 'bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-none' : 'bg-sky-600 text-white rounded-tr-none shadow-lg shadow-sky-900/20'}`}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                    
                    {/* End Game Report Card */}
                    {(sessionStatus === 'fail' || sessionStatus === 'success') && (
                        <div className="flex justify-center my-6 w-full animate-in zoom-in duration-300">
                            <div className="w-full max-w-3xl bg-slate-900 rounded-xl shadow-2xl border border-slate-800 overflow-hidden">
                                {/* Result Header */}
                                <div className={`p-6 border-b border-slate-800 flex items-center justify-between ${sessionStatus === 'success' ? 'bg-green-900/20' : 'bg-red-900/20'}`}>
                                    <div className="flex items-center gap-4">
                                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${sessionStatus === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}`}>
                                            {sessionStatus === 'success' ? <ShieldCheck className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
                                        </div>
                                        <div>
                                            <h3 className={`font-bold text-xl ${sessionStatus === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                                                {sessionStatus === 'success' ? '演練通過 (PASS)' : '演練失敗 (FAIL)'}
                                            </h3>
                                            <p className="text-slate-400 text-sm">
                                                {sessionStatus === 'success' ? '成功挖掘需求並解決客戶疑慮！' : '客戶失去了耐心並掛斷了電話。'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right hidden sm:block">
                                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">隱藏阻礙 (Revealed)</p>
                                        <p className="text-sm text-sky-400 font-bold">{currentScenario?.blocker}</p>
                                    </div>
                                </div>

                                {/* Audit Report Content */}
                                <div className="p-0 min-h-[300px] bg-slate-950/50">
                                    {isAuditing ? (
                                        <div className="h-64 flex flex-col items-center justify-center gap-4 text-slate-500">
                                            <Loader className="h-8 w-8 animate-spin text-sky-500" />
                                            <div className="text-center">
                                                <p className="text-sm font-bold text-slate-300">AI 正在生成稽核戰報...</p>
                                                <p className="text-xs mt-1">正在逐字分析 SOP 落實度並評分</p>
                                            </div>
                                        </div>
                                    ) : auditReport ? (
                                        <div className="flex flex-col h-full">
                                            {/* Report Body */}
                                            <div className="p-6 text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-mono border-b border-slate-800 max-h-[500px] overflow-y-auto custom-scrollbar">
                                                {auditReport}
                                            </div>
                                            {/* Footer Actions */}
                                            <div className="p-4 bg-slate-900 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    {uploadStatus === 'uploading' && <span className="text-xs text-sky-400 flex items-center gap-1"><Loader className="h-3 w-3 animate-spin"/> 上傳雲端中...</span>}
                                                    {uploadStatus === 'done' && <span className="text-xs text-green-400 flex items-center gap-1"><CloudUpload className="h-3 w-3"/> 已同步至雲端</span>}
                                                    {uploadStatus === 'error' && <span className="text-xs text-red-400">上傳失敗</span>}
                                                </div>
                                                <div className="flex gap-2">
                                                    <button 
                                                        onClick={openReviewModal}
                                                        disabled={!auditReport}
                                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-lg transition-colors shadow-lg shadow-indigo-900/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        <FileText className="h-4 w-4" /> 提報話術
                                                    </button>
                                                    <button 
                                                        onClick={() => currentScenario && loadScenario(currentScenario)}
                                                        className="px-6 py-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold rounded-lg transition-colors shadow-lg shadow-sky-900/20 flex items-center gap-2"
                                                    >
                                                        <RotateCcw className="h-4 w-4" /> 再試一次
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                    )}
                    
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="absolute bottom-0 left-0 right-0 bg-slate-950 border-t border-slate-800 p-4 shadow-2xl z-20 safe-area-bottom">
                    <div className="max-w-4xl mx-auto flex items-end gap-2 md:gap-3">
                        <button onClick={toggleMic} className={`flex-shrink-0 w-10 h-10 md:w-12 md:h-12 rounded-full border flex items-center justify-center transition-all duration-300 ${isListening ? 'bg-red-500/20 text-red-500 animate-pulse border-red-500' : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white border-slate-800'}`}>
                            <Mic className="h-5 w-5" />
                        </button>

                        <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 md:px-4 md:py-3 focus-within:ring-2 focus-within:ring-sky-500 focus-within:border-sky-500 transition-all relative">
                            <textarea 
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
                                placeholder={sessionStatus === 'active' ? "請輸入話術..." : "通話已結束"}
                                rows={1}
                                disabled={sessionStatus !== 'active'}
                                className="w-full bg-transparent border-none outline-none text-slate-200 resize-none max-h-32 leading-relaxed placeholder:text-slate-600 text-sm md:text-base"
                            />
                            {isListening && <div className="absolute right-3 bottom-3 text-[10px] text-red-500 font-bold bg-slate-950 px-1.5 py-0.5 rounded border border-red-900/50">REC</div>}
                        </div>

                        <button onClick={sendMessage} disabled={!input.trim() || sessionStatus !== 'active'} className="flex-shrink-0 w-10 h-10 md:w-12 md:h-12 rounded-full bg-sky-600 text-white hover:bg-sky-500 shadow-lg shadow-sky-900/20 flex items-center justify-center transition-transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed">
                            <Send className="h-4 w-4 md:h-5 md:w-5 ml-0.5" />
                        </button>
                    </div>
                    <div className="text-center mt-2 hidden md:block">
                         <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                            <Bot className="h-3 w-3" /> AI 教練正在依據「品質稽核標準」分析您的回應...
                         </p>
                    </div>
                </div>

            </main>

            {/* Review Submission Modal */}
            {isReviewModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <FileText className="h-5 w-5 text-indigo-500" />
                                提報新話術 (待審核)
                            </h3>
                            <button onClick={() => setIsReviewModalOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase">話術類別</label>
                                <div className="flex gap-2 flex-wrap">
                                    {['價格', '競品', '合約', '收訊', '其他'].map(cat => (
                                        <button 
                                            key={cat}
                                            onClick={() => setReviewCategory(cat)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${reviewCategory === cat ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase">客戶問題 / 反對理由</label>
                                <input 
                                    value={reviewObjection}
                                    onChange={(e) => setReviewObjection(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder="例如：你們的價格比別家貴..."
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase">建議回應話術 (請修飾語氣)</label>
                                <textarea 
                                    value={reviewResponse}
                                    onChange={(e) => setReviewResponse(e.target.value)}
                                    rows={5}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none resize-none leading-relaxed"
                                    placeholder="請輸入您認為最好的回應方式..."
                                />
                            </div>
                        </div>
                        <div className="p-5 border-t border-slate-800 bg-slate-950 flex justify-end gap-3">
                            <button 
                                onClick={() => setIsReviewModalOpen(false)}
                                className="px-4 py-2 text-slate-400 hover:text-white text-sm font-bold transition-colors"
                            >
                                取消
                            </button>
                            <button 
                                onClick={handleSubmitObjection}
                                disabled={isSubmittingReview}
                                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-xl shadow-lg shadow-indigo-900/20 flex items-center gap-2 disabled:opacity-50"
                            >
                                {isSubmittingReview ? <Loader className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                確認提報
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}