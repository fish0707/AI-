import React, { useState, useCallback, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { analyzeConversation, transcribeAudio, generateTrendAnalysis } from './services/geminiService';
import { AVAILABLE_SCENARIOS } from './services/localRules/index';
import { BotMessageSquare, Loader, AlertTriangle, MessageCircle, Sparkles, Mic, Upload, FileAudio, Square, History, Download, Trash2, FileText, FileSpreadsheet, X, CheckCircle, Clock, AlertCircle, Video, CloudUpload, BarChart3, CheckSquare, Square as CheckboxSquare, RefreshCw, Server, Laptop, GraduationCap, ArrowRight, ShieldCheck, PieChart } from 'lucide-react';
import Simulator from './Simulator'; 
import Dashboard from './Dashboard';

type InputMode = 'text' | 'audio';
type HistoryItem = {
  id: string;
  type: InputMode;
  input: string; 
  result: string;
  timestamp: number;
  isUploaded?: boolean;
  cloudUrl?: string; 
};
type LoadingStage = 'transcribing' | 'fetching_plan' | 'analyzing' | 'summarizing';

type BatchItemStatus = 'idle' | 'processing' | 'completed' | 'error';

type BatchItem = {
  id: string;
  file: File;
  status: BatchItemStatus;
  result?: string;
  error?: string;
};

type AppMode = 'landing' | 'audit' | 'simulator' | 'dashboard';

const GAS_UPLOAD_URL = "https://script.google.com/macros/s/AKfycbyFryLNJ7oEQwOKQK2Jkpyva1ZajhTmAtlsUXW7E8BhSylvLqPheaAgYklu3CsgtCwJEg/exec";

const formatAnalysis = (text: string) => {
  const lines = text.split('\n');
  return lines.map((line, index) => {
    if (line.startsWith('【') && line.endsWith('】')) {
      return <h3 key={index} className="text-lg font-semibold text-sky-400 mt-6 mb-3 first:mt-0">{line.slice(1, -1)}</h3>;
    }
    if (line.trim() === '') return <div key={index} className="h-4"></div>;
    const content = line.trim();
    if (content.startsWith('-')) {
        const parts = content.substring(1).trim().split('：');
        if (parts.length > 1) {
            const label = parts[0];
            const value = parts.slice(1).join('：');
            let valueElement = <span>{value}</span>;
            if (value.startsWith('有')) valueElement = <><span className="font-bold text-green-400">有</span><span className="text-slate-400">{value.substring(1)}</span></>;
            else if (value.startsWith('無')) valueElement = <><span className="font-bold text-red-400">無</span><span className="text-slate-400">{value.substring(1)}</span></>;
            return <div key={index} className="text-slate-300 mb-2 pl-2"><p><span className="font-semibold text-slate-100">{label}：</span>{valueElement}</p></div>;
        }
    }
    return <p key={index} className="text-slate-300 mb-2">{line}</p>;
  });
};

const AnalysisDisplay = ({ result, isLoading, loadingStage, error }: { result: string | null, isLoading: boolean, loadingStage: LoadingStage, error: string | null }) => {
  if (isLoading) {
    const messages = {
      transcribing: { title: '正在處理中...', subtitle: 'AI 正在依序轉錄並分析您的音檔。' },
      fetching_plan: { title: '資料同步中...', subtitle: '正在讀取該員的歷史改善計畫與承諾...' },
      analyzing: { title: '稽核中...', subtitle: '已取得逐字稿，正在進行分析。' },
      summarizing: { title: '數據彙整中...', subtitle: '正在交叉比對多份報告，找出重複發生的職能缺失...' }
    };
    const currentMessage = messages[loadingStage] || messages.analyzing;
    return <div className="flex flex-col items-center justify-center h-full gap-4 text-sky-400"><Loader className="h-10 w-10 animate-spin" /><p className="text-lg font-medium">{currentMessage.title}</p><p className="text-sm text-slate-400">{currentMessage.subtitle}</p></div>;
  }
  if (error) return <div className="flex flex-col items-center justify-center h-full gap-4 text-red-400"><AlertTriangle className="h-10 w-10" /><p className="text-lg font-medium">發生錯誤</p><p className="text-sm text-slate-400 text-center">{error}</p></div>;
  if (result) return <div className="text-sm leading-relaxed whitespace-pre-wrap">{formatAnalysis(result)}</div>;
  return <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-500"><BotMessageSquare className="h-12 w-12" /><p className="text-lg font-medium">稽核報告將顯示於此</p><p className="text-sm text-center">請提供對話逐字稿或音檔以開始稽核。</p></div>;
};

const extractAuditContent = (text: string) => {
    const marker = "【客戶需求判斷】";
    const index = text.indexOf(marker);
    if (index !== -1) {
        return text.substring(index).trim();
    }
    const markerA = "【A.";
    const indexA = text.indexOf(markerA);
    if (indexA !== -1) {
        return text.substring(indexA).trim();
    }
    return "詳見完整報告";
};

const extractAnalysisData = (text: string) => {
    const scoreMatch = text.match(/\*\*最終總分：\s*(\d+)/);
    const score = scoreMatch ? scoreMatch[1] : "0";

    const isNonDecisionMaker = text.includes("[⚠️ 非主要決策者：放寬評分標準]");

    let mainBlocker = "未偵測到阻礙說明";
    let improvement = "請參閱完整報告";

    // 1. 先抓取 H 區塊 (核心阻礙) 的完整內容
    const hSectionMatch = text.match(/【H\..*?】([\s\S]*?)(?:【|$)/);
    
    if (hSectionMatch) {
        const hContent = hSectionMatch[1];
        
        // 2. 抓取第一點核心阻礙的描述 (通常是 1. 或 - )
        //    我們抓取直到下一個編號 (2.) 或區塊結束前的所有內容
        const blockerBlockMatch = hContent.match(/(?:1\.|-).*?[:：]?\s*([\s\S]*?)(?=(?:2\.|- |【|$))/);
        
        if (blockerBlockMatch && blockerBlockMatch[1]) {
            const fullBlockerText = blockerBlockMatch[1].trim();
            
            // 2.1 從這段文字中，分離出「阻礙描述」與「建議」
            //    通常建議會以 "建議："、"話術："、"修正：" 開頭，或者在換行後
            
            // 嘗試抓取 "判定依據" 或第一段作為 mainBlocker
            const evidenceMatch = fullBlockerText.match(/(?:判定依據|客戶說法|情境)[:：]?\s*([\s\S]*?)(?=(?:建議|話術|修正|但是|然而|$))/);
            if (evidenceMatch) {
                mainBlocker = evidenceMatch[1].trim().replace(/\*\*/g, '');
            } else {
                // 如果沒有明確標籤，就取第一行或前段
                mainBlocker = fullBlockerText.split('\n')[0].replace(/\*\*/g, '');
            }

            // 2.2 嘗試在同一區塊內抓取「針對此阻礙的建議」
            //    優先找引號內容
            const quoteRegex = /[「『]([^」』]+)[」』]/g;
            const quotes: string[] = [];
            let match;
            while ((match = quoteRegex.exec(fullBlockerText)) !== null) {
                if (match[1].length > 5) quotes.push(match[1]);
            }

            if (quotes.length > 0) {
                improvement = quotes.join("\n\n");
            } else {
                // 沒引號，找關鍵字後面的內容
                const suggestionMatch = fullBlockerText.match(/(?:建議|話術|修正|應對)[:：]?\s*([\s\S]*?)$/);
                if (suggestionMatch) {
                    improvement = suggestionMatch[1].trim().replace(/\*\*/g, '');
                }
            }
        }
    }

    // 3. 如果在 H 區塊沒找到具體建議，才去抓最後的總結建議 (Fallback)
    if (improvement === "請參閱完整報告") {
        const evalMatch = text.match(/【整體評估】([\s\S]*?)$/);
        const targetText = evalMatch ? evalMatch[1] : text;
        const improvementMatch = targetText.match(/(?:改善建議|改善方向|建議)[\s]*[:：]?\s*([\s\S]*?)$/i);
        
        if (improvementMatch && improvementMatch[1]) {
            const rawImprovement = improvementMatch[1].trim();
            const quoteRegex = /[「『]([^」』]+)[」』]/g;
            const quotes: string[] = [];
            let match;
            while ((match = quoteRegex.exec(rawImprovement)) !== null) {
                if (match[1].length > 5) quotes.push(match[1]);
            }
            if (quotes.length > 0) {
                improvement = quotes.join("\n\n");
            } else {
                improvement = rawImprovement.replace(/\*\*/g, '').replace(/^[\d\-\.\s]+/, '');
            }
        }
    }

    return { score, mainBlocker, improvement, isNonDecisionMaker };
};

const stringToBase64 = async (text: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const reader = new FileReader();
    return new Promise<string>((resolve) => {
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.readAsDataURL(blob);
    });
};

const SCENARIO_MAPPING: Record<string, string> = {
    '移機': '移機',
    '裝機': '裝機',
    '新申辦': '裝機',
    '維修': '維修',
    '報修': '維修',
    '續約': '續約',
    '帳單': '帳單',
    '費用': '帳單',
    '退費': '退費',
    '退租': '退費',
    '解約': '退費',
    '投訴': '投訴',
    '諮詢': '諮詢',
    'home services': 'home services',
    '清洗': 'home services',
    '冷氣': 'home services',
    '洗衣機': 'home services',
    '家電': 'home services'
};

const TYPE_KEYWORDS = Object.keys(SCENARIO_MAPPING);

export default function App() {
  const [appMode, setAppMode] = useState<AppMode>('landing');
  const [conversationText, setConversationText] = useState('');
  const [audioQueue, setAudioQueue] = useState<BatchItem[]>([]);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [isTrendAnalysis, setIsTrendAnalysis] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>('analyzing');
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<InputMode>('text');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<Set<string>>(new Set());
  
  // 新增：暫存競品知識庫的狀態
  const [competitorContext, setCompetitorContext] = useState<string>("");

  // 新增：話術提報 Modal 相關狀態
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewObjection, setReviewObjection] = useState('');
  const [reviewResponse, setReviewResponse] = useState('');
  const [reviewCategory, setReviewCategory] = useState('其他');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('auditHistory');
    if (stored) setHistory(JSON.parse(stored));
    
    // 啟動時即刻去後端抓取規則(含競品資料)
    fetchRules();
  }, []);

  useEffect(() => {
    localStorage.setItem('auditHistory', JSON.stringify(history));
  }, [history]);

  const fetchRules = async () => {
      try {
          const response = await fetch(GAS_UPLOAD_URL, {
              method: 'POST',
              body: JSON.stringify({ action: 'fetch_rules' })
          });
          const data = await response.json();
          if (data.status === 'success' && data.competitorKnowledge) {
              setCompetitorContext(data.competitorKnowledge);
              console.log("Competitor knowledge loaded.");
          }
      } catch (e) {
          console.error("Failed to fetch rules", e);
      }
  };

  // 新增：開啟提報視窗
  const openReviewModal = () => {
      if (!analysisResult) return;
      
      const { mainBlocker, improvement } = extractAnalysisData(analysisResult);
      
      setReviewObjection(mainBlocker !== "未偵測到阻礙說明" ? mainBlocker : "");
      setReviewResponse(improvement !== "請參閱完整報告" ? improvement : "");
      setReviewCategory('其他'); // 預設類別，使用者可改
      setIsReviewModalOpen(true);
  };

  // 新增：送出提報
  const handleSubmitObjection = async () => {
      if (!reviewObjection || !reviewResponse) {
          alert("請填寫完整的客戶問題與建議話術！");
          return;
      }

      setIsSubmittingReview(true);
      try {
          const response = await fetch(GAS_UPLOAD_URL, {
              method: 'POST',
              body: JSON.stringify({
                  action: 'submit_objection',
                  category: reviewCategory,
                  objection: reviewObjection,
                  response: reviewResponse,
                  source: '真實稽核' // 標記來源
              })
          });
          const data = await response.json();
          if (data.status === 'success') {
              alert("提報成功！已送至【反對話術】待審核區。");
              setIsReviewModalOpen(false);
          } else {
              alert("提報失敗，請稍後再試。");
          }
      } catch (e) {
          console.error("Submission failed", e);
          alert("連線錯誤，請檢查網路。");
      } finally {
          setIsSubmittingReview(false);
      }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
        const newItems: BatchItem[] = (Array.from(files) as File[]).map(f => ({ id: Math.random().toString(36).substring(7), file: f, status: 'idle' }));
        setAudioQueue(prev => [...prev, ...newItems]);
        e.target.value = '';
    }
  };

  const getAgentContext = async (agentName: string) => {
      try {
          const response = await fetch(GAS_UPLOAD_URL, { method: 'POST', body: JSON.stringify({ action: 'get_latest_plan', agentName }) });
          return await response.json();
      } catch (e) { return { improvementPlan: "", calibrationTips: "" }; }
  };

  const handleAnalyze = useCallback(async () => {
    setIsLoading(true); setError(null); setIsTrendAnalysis(false);

    let currentCompetitorContext = competitorContext;

    if (activeTab === 'text') {
        try {
            setLoadingStage('analyzing');
            let impliedScenario = '裝機'; 
            if (conversationText.includes('退')) impliedScenario = '退費';
            if (conversationText.includes('移')) impliedScenario = '移機';

            const analysis = await analyzeConversation(conversationText, undefined, undefined, undefined, impliedScenario, currentCompetitorContext);
            const res = `【逐字稿】\n${conversationText}\n\n${analysis}`;
            setAnalysisResult(res);
            const item: HistoryItem = { type: 'text', input: '手打逐字稿', id: Date.now().toString(), timestamp: Date.now(), result: res };
            setHistory(prev => [item, ...prev]);
            setSelectedHistoryId(item.id);
        } catch (e: any) { setError(e.message); } finally { setIsLoading(false); }
    } else {
        const snapshot = [...audioQueue];
        const totalFiles = snapshot.filter(item => item.status !== 'completed').length;
        let processedCount = 0;

        for (const item of snapshot) {
            if (item.status === 'completed') continue;
            processedCount++;
            
            // Add a small delay between files (except the first one) to stay within RPM limits
            if (processedCount > 1) {
                await new Promise(r => setTimeout(r, 2000));
            }
            
            setAudioQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'processing' } : q));
            
            try {
                // 增加進度提示
                const progressPrefix = totalFiles > 1 ? `(${processedCount}/${totalFiles}) ` : "";
                
                setLoadingStage('transcribing');
                // 這裡可以考慮加入更細緻的文字提示，但 AnalysisDisplay 結構需要對應
                
                const transcript = await transcribeAudio(item.file);
                
                const fileName = item.file.name.replace(/\.[^/.]+$/, "");
                const agentName = fileName.substring(0, 3).replace(/[【】0-9]/g, ''); 
                
                let detectedType = "其他";
                let effectiveScenario = '裝機';

                for (const kw of TYPE_KEYWORDS) {
                    if (fileName.includes(kw)) {
                        const mappedScenario = SCENARIO_MAPPING[kw];
                        detectedType = mappedScenario;
                        if (AVAILABLE_SCENARIOS.includes(mappedScenario)) {
                            effectiveScenario = mappedScenario;
                        }
                        break;
                    }
                }
                
                setLoadingStage('fetching_plan');
                const context = await getAgentContext(agentName);
                
                setLoadingStage('analyzing');
                const analysis = await analyzeConversation(transcript, agentName, context.improvementPlan, context.calibrationTips, effectiveScenario, currentCompetitorContext);
                const res = `【檔名：${item.file.name}】\n\n【逐字稿】\n${transcript}\n\n${analysis}`;
                
                const histItem: HistoryItem = { 
                  type: 'audio', 
                  input: item.file.name, 
                  id: item.id, 
                  timestamp: Date.now(), 
                  result: res 
                };

                try {
                    const { score, mainBlocker, improvement, isNonDecisionMaker } = extractAnalysisData(res);

                    const base64 = await stringToBase64(res);
                    // 加入超時控制
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30秒超時

                    const uploadRes = await fetch(GAS_UPLOAD_URL, {
                        method: 'POST',
                        body: JSON.stringify({
                            action: 'upload_report',
                            filename: `${fileName}.txt`,
                            base64: base64,
                            mimeType: 'text/plain',
                            agentName: agentName,
                            auditType: detectedType,
                            auditContent: extractAuditContent(res),
                            score: score,
                            mainBlocker: mainBlocker,
                            improvement: improvement,
                            isNonDecisionMaker: isNonDecisionMaker
                        }),
                        signal: controller.signal
                    });
                    clearTimeout(timeoutId);
                    const uploadData = await uploadRes.json();
                    if (uploadData.status === 'success') {
                        histItem.isUploaded = true;
                        histItem.cloudUrl = uploadData.url;
                    }
                } catch (err) { console.error("Upload failed", err); }

                setHistory(prev => [histItem, ...prev]);
                setAudioQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'completed', result: res } : q));
                setAnalysisResult(res);
                setSelectedHistoryId(item.id);
            } catch (e: any) {
                console.error("Analysis error:", e);
                setAudioQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'error', error: e.message } : q));
                // 如果只有一個檔案且失敗，顯示錯誤
                if (totalFiles === 1) setError(e.message);
            }
        }
        setIsLoading(false);
    }
  }, [activeTab, conversationText, audioQueue, competitorContext]);

  const handleTrendAnalysis = async () => {
      const selectedItems = history.filter(h => selectedHistoryIds.has(h.id));
      if (selectedItems.length < 2) return;
      
      setIsLoading(true); setLoadingStage('summarizing'); setError(null);
      try {
          const reportData = selectedItems.map(h => ({
              name: h.input,
              result: h.result
          }));
          
          const scores = selectedItems.map(h => {
              const match = h.result.match(/最終總分：(\d+)/);
              return match ? parseInt(match[1]) : null;
          }).filter(s => s !== null) as number[];
          
          const averageScore = scores.length > 0 
              ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
              : "無";

          const trend = await generateTrendAnalysis(reportData);
          
          const firstReportInput = selectedItems[0].input;
          const agentName = firstReportInput.substring(0, 3).replace(/[【】0-9]/g, '');

          let auditType = "其他";
          for (const kw of TYPE_KEYWORDS) {
              if (firstReportInput.includes(kw)) {
                  auditType = SCENARIO_MAPPING[kw];
                  break;
              }
          }

          const res = `【人員績效總結報告 - 平均得分：${averageScore} 分】\n(佐證數量：${selectedItems.length}份)\n\n${trend}\n\n=== SOURCE_REPORTS_METADATA ===\n${JSON.stringify(selectedItems.map((s, idx) => ({ index: idx + 1, name: s.input, url: s.cloudUrl || "" })))}\n=== END_METADATA ===`;
          
          setAnalysisResult(res);
          setIsTrendAnalysis(true);
          
          const base64 = await stringToBase64(res);
          await fetch(GAS_UPLOAD_URL, {
              method: 'POST',
              body: JSON.stringify({
                  action: 'upload_report',
                  type: 'trend_analysis',
                  filename: `Trend_${agentName}_${new Date().toLocaleDateString().replace(/\//g,'')}.txt`,
                  base64: base64,
                  mimeType: 'text/plain',
                  agentName: agentName,
                  auditType: auditType, 
                  auditContent: res,
                  averageScore: averageScore 
              })
          });

          const item: HistoryItem = { type: 'text', input: `趨勢分析 (${selectedItems.length}份)`, id: Date.now().toString(), timestamp: Date.now(), result: res };
          setHistory(prev => [item, ...prev]);
          setSelectedHistoryId(item.id);
          setIsSelectionMode(false);
          setSelectedHistoryIds(new Set());
      } catch (e: any) { setError(e.message); } finally { setIsLoading(false); }
  };

  const deleteHistory = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => prev.filter(h => h.id !== id));
    if (selectedHistoryId === id) {
        setAnalysisResult(null);
        setSelectedHistoryId(null);
    }
  };

  const toggleSelection = (id: string) => {
      const next = new Set(selectedHistoryIds);
      if (next.has(id)) next.delete(id); else next.add(id);
      setSelectedHistoryIds(next);
  };

  if (appMode === 'landing') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background Decor */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-20 pointer-events-none">
           <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/30 rounded-full blur-[100px]" />
           <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-sky-500/30 rounded-full blur-[100px]" />
        </div>

        <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 z-10">
          <div className="col-span-1 md:col-span-2 text-center mb-8">
             <div className="inline-flex items-center gap-2 bg-slate-900/50 border border-slate-700 rounded-full px-4 py-1.5 mb-6">
                 <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                 <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">System Online</span>
             </div>
             <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-500 mb-4">
               AI 客服智能中樞
             </h1>
             <p className="text-slate-400 text-lg">
               請選擇您的作業模式：進行通話品質稽核，或進入模擬戰場進行實戰演練。
             </p>
          </div>

          {/* Audit Mode Card */}
          <button 
            onClick={() => setAppMode('audit')}
            className="group relative bg-slate-900 border border-slate-800 hover:border-sky-500 rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-[0_0_30px_rgba(14,165,233,0.15)] flex flex-col h-64"
          >
             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-100 transition-opacity">
                <ArrowRight className="h-6 w-6 text-sky-500 -rotate-45 group-hover:rotate-0 transition-transform" />
             </div>
             <div className="w-12 h-12 bg-sky-900/30 rounded-xl flex items-center justify-center mb-6 text-sky-400 group-hover:scale-110 transition-transform">
                <BotMessageSquare className="h-7 w-7" />
             </div>
             <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-sky-400 transition-colors">品質稽核系統</h3>
             <p className="text-slate-500 text-sm leading-relaxed mb-auto">
               上傳錄音檔或逐字稿，AI 自動分析 SOP 執行率、違規事項與關鍵缺失，並生成改善建議報告。
             </p>
             <div className="text-xs font-bold text-slate-600 mt-4 uppercase tracking-wider flex items-center gap-2">
                <Server className="h-3 w-3" />
                Audit Core
             </div>
          </button>

          {/* Simulator Mode Card */}
          <button 
            onClick={() => setAppMode('simulator')}
            className="group relative bg-slate-900 border border-slate-800 hover:border-indigo-500 rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-[0_0_30px_rgba(99,102,241,0.15)] flex flex-col h-64"
          >
             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-100 transition-opacity">
                <ArrowRight className="h-6 w-6 text-indigo-500 -rotate-45 group-hover:rotate-0 transition-transform" />
             </div>
             <div className="w-12 h-12 bg-indigo-900/30 rounded-xl flex items-center justify-center mb-6 text-indigo-400 group-hover:scale-110 transition-transform">
                <GraduationCap className="h-7 w-7" />
             </div>
             <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-indigo-400 transition-colors">AI 智能對練場</h3>
             <p className="text-slate-500 text-sm leading-relaxed mb-auto">
               從真實失敗案例中提取情境，與 AI 扮演的「奧客」進行模擬對戰。即時獲得教練反饋與評分。
             </p>
             <div className="text-xs font-bold text-slate-600 mt-4 uppercase tracking-wider flex items-center gap-2">
                <Laptop className="h-3 w-3" />
                Training Module
             </div>
          </button>

          {/* Dashboard Mode Card */}
          <button 
            onClick={() => setAppMode('dashboard')}
            className="group relative bg-slate-900 border border-slate-800 hover:border-purple-500 rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-[0_0_30px_rgba(168,85,247,0.15)] flex flex-col h-64"
          >
             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-100 transition-opacity">
                <ArrowRight className="h-6 w-6 text-purple-500 -rotate-45 group-hover:rotate-0 transition-transform" />
             </div>
             <div className="w-12 h-12 bg-purple-900/30 rounded-xl flex items-center justify-center mb-6 text-purple-400 group-hover:scale-110 transition-transform">
                <BarChart3 className="h-7 w-7" />
             </div>
             <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-purple-400 transition-colors">數據分析儀表板</h3>
             <p className="text-slate-500 text-sm leading-relaxed mb-auto">
               視覺化人員稽核數據、SOP 執行趨勢與面談輔導紀錄。快速掌握團隊品質現況與改善進度。
             </p>
             <div className="text-xs font-bold text-slate-600 mt-4 uppercase tracking-wider flex items-center gap-2">
                <PieChart className="h-3 w-3" />
                Analytics Hub
             </div>
          </button>
        </div>
      </div>
    );
  }

  if (appMode === 'simulator') {
      return <Simulator onBack={() => setAppMode('landing')} />;
  }

  if (appMode === 'dashboard') {
      return <Dashboard onBack={() => setAppMode('landing')} />;
  }

  // 3. Audit Mode
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col md:flex-row overflow-hidden">
      <div className="w-full md:w-80 border-r border-slate-800 flex flex-col h-1/3 md:h-screen bg-slate-900/50 backdrop-blur-xl shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <button onClick={() => setAppMode('landing')} className="flex items-center gap-2 hover:text-white text-slate-400 transition-colors">
            <ArrowRight className="h-4 w-4 rotate-180" />
            <h2 className="font-bold">稽核紀錄</h2>
          </button>
          <div className="flex gap-2">
              <button 
                  onClick={() => setIsSelectionMode(!isSelectionMode)}
                  className={`p-1.5 rounded transition-colors ${isSelectionMode ? 'bg-sky-500 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
                  title="多選趨勢分析"
              >
                  <CheckSquare className="h-4 w-4" />
              </button>
              <button 
                onClick={() => { setHistory([]); setAnalysisResult(null); }}
                className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
                title="清除所有紀錄"
              >
                <Trash2 className="h-4 w-4" />
              </button>
          </div>
        </div>
        
        <div className="flex-grow overflow-y-auto p-2 space-y-2 custom-scrollbar">
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-500 text-sm">
              <Clock className="h-8 w-8 mb-2 opacity-20" />
              <p>暫無紀錄</p>
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                    if (isSelectionMode) toggleSelection(item.id);
                    else {
                        setAnalysisResult(item.result);
                        setSelectedHistoryId(item.id);
                    }
                }}
                className={`group relative p-3 rounded-lg cursor-pointer transition-all duration-200 border ${
                  selectedHistoryId === item.id 
                    ? 'bg-sky-500/10 border-sky-500/50 shadow-[0_0_15px_rgba(14,165,233,0.1)]' 
                    : selectedHistoryIds.has(item.id)
                    ? 'bg-sky-500/20 border-sky-500'
                    : 'bg-slate-800/40 border-transparent hover:border-slate-700 hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-1 p-1.5 rounded-md ${item.type === 'audio' ? 'bg-amber-500/20 text-amber-400' : 'bg-sky-500/20 text-sky-400'}`}>
                    {item.type === 'audio' ? <FileAudio className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                  </div>
                  <div className="flex-grow min-w-0">
                    <div className="flex justify-between items-start">
                      <p className="text-xs text-slate-500 font-mono mb-1">
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {item.isUploaded && <CheckCircle className="h-3 w-3 text-green-500" />}
                    </div>
                    <p className="text-sm font-medium truncate pr-6 text-slate-200">{item.input}</p>
                  </div>
                </div>
                {!isSelectionMode && (
                    <button
                        onClick={(e) => deleteHistory(item.id, e)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-all rounded"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                )}
                {isSelectionMode && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {selectedHistoryIds.has(item.id) ? 
                            <CheckCircle className="h-5 w-5 text-sky-500" /> : 
                            <div className="h-5 w-5 border-2 border-slate-700 rounded-full" />
                        }
                    </div>
                )}
              </div>
            ))
          )}
        </div>

        {isSelectionMode && selectedHistoryIds.size >= 2 && (
            <div className="p-4 border-t border-slate-800 bg-slate-900 animate-in slide-in-from-bottom duration-300">
                <button 
                    onClick={handleTrendAnalysis}
                    className="w-full bg-sky-600 hover:bg-sky-700 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-sky-900/20"
                >
                    <BarChart3 className="h-4 w-4" />
                    生成趨勢報告 ({selectedHistoryIds.size}份)
                </button>
            </div>
        )}
      </div>

      <div className="flex-grow flex flex-col h-full overflow-hidden">
        <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-sky-500 p-2 rounded-xl shadow-lg shadow-sky-500/20">
              <BotMessageSquare className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">AI 客服稽核專員</h1>
              <div className="flex items-center gap-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
                    <span className="text-[10px] text-indigo-400 font-medium tracking-wider uppercase">
                        智慧地端模式 (Local Rules Active)
                    </span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
             {competitorContext && (
                 <div className="hidden md:flex items-center gap-1.5 bg-sky-500/10 px-3 py-1 rounded-full border border-sky-500/20">
                     <ShieldCheck className="h-3 w-3 text-sky-400" />
                     <span className="text-xs text-sky-400 font-bold">競品情資庫已連線</span>
                 </div>
             )}
          </div>
        </header>

        <main className="flex-grow flex flex-col md:flex-row overflow-hidden p-4 gap-4">
          <div className="w-full md:w-[450px] flex flex-col gap-4">
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl flex flex-col h-full overflow-hidden shadow-xl">
              <div className="flex border-b border-slate-700/50">
                <button
                  onClick={() => setActiveTab('text')}
                  className={`flex-1 py-4 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${activeTab === 'text' ? 'text-sky-400 border-b-2 border-sky-400 bg-sky-400/5' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <MessageCircle className="h-4 w-4" />
                  文字逐字稿
                </button>
                <button
                  onClick={() => setActiveTab('audio')}
                  className={`flex-1 py-4 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${activeTab === 'audio' ? 'text-sky-400 border-b-2 border-sky-400 bg-sky-400/5' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <FileAudio className="h-4 w-4" />
                  錄音檔批次
                </button>
              </div>

              <div className="flex-grow p-4 overflow-hidden">
                {activeTab === 'text' ? (
                  <textarea
                    className="w-full h-full bg-transparent text-slate-200 placeholder:text-slate-600 focus:outline-none resize-none text-sm leading-relaxed"
                    placeholder="請貼上客服與對話逐字稿..."
                    value={conversationText}
                    onChange={(e) => setConversationText(e.target.value)}
                  />
                ) : (
                  <div className="h-full flex flex-col gap-4">
                    <label className="flex-shrink-0 border-2 border-dashed border-slate-700 hover:border-sky-500/50 hover:bg-sky-500/5 transition-all rounded-xl p-8 cursor-pointer group flex flex-col items-center justify-center gap-3">
                      <CloudUpload className="h-10 w-10 text-slate-600 group-hover:text-sky-500 transition-colors" />
                      <div className="text-center">
                        <p className="text-sm font-semibold text-slate-300">點擊或拖放音檔</p>
                        <p className="text-xs text-slate-500 mt-1">支援 MP3, WAV, M4A</p>
                      </div>
                      <input type="file" className="hidden" accept="audio/*" multiple onChange={handleFileChange} />
                    </label>
                    
                    <div className="flex-grow overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                      {audioQueue.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-slate-600 text-sm italic">
                          等待上傳音檔...
                        </div>
                      ) : (
                        audioQueue.map((item) => (
                          <div key={item.id} className="flex items-center gap-3 p-3 bg-slate-900/50 border border-slate-700/50 rounded-xl group animate-in slide-in-from-left duration-200">
                            <div className="p-2 bg-slate-800 rounded-lg">
                              <Mic className="h-4 w-4 text-slate-400" />
                            </div>
                            <div className="flex-grow min-w-0">
                              <p className="text-xs font-medium truncate text-slate-300">{item.file.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                {item.status === 'processing' && (
                                  <div className="flex items-center gap-1.5">
                                    <Loader className="h-2.5 w-2.5 animate-spin text-sky-400" />
                                    <span className="text-[10px] text-sky-400 font-bold uppercase tracking-tighter">AI 處理中</span>
                                  </div>
                                )}
                                {item.status === 'completed' && (
                                  <div className="flex items-center gap-1">
                                    <CheckCircle className="h-2.5 w-2.5 text-green-500" />
                                    <span className="text-[10px] text-green-500 font-bold uppercase tracking-tighter">分析完成</span>
                                  </div>
                                )}
                                {item.status === 'error' && (
                                  <div className="flex items-center gap-1" title={item.error}>
                                    <AlertCircle className="h-2.5 w-2.5 text-red-500" />
                                    <span className="text-[10px] text-red-500 font-bold uppercase tracking-tighter">處理失敗</span>
                                  </div>
                                )}
                                {item.status === 'idle' && (
                                  <span className="text-[10px] text-slate-600 font-bold uppercase tracking-tighter">待處理</span>
                                )}
                              </div>
                            </div>
                            <button 
                                onClick={() => setAudioQueue(q => q.filter(x => x.id !== item.id))}
                                className="p-1.5 opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-all"
                            >
                                <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 bg-slate-900/50 border-t border-slate-700/50 flex gap-3">
                <button
                  onClick={() => { setAudioQueue([]); setConversationText(''); }}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-700 text-slate-300 font-bold hover:bg-slate-800 transition-all text-sm flex items-center justify-center gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  清空
                </button>
                <button
                  onClick={handleAnalyze}
                  disabled={isLoading || (activeTab === 'text' ? !conversationText : audioQueue.length === 0)}
                  className={`flex-[2] py-3 px-6 rounded-xl text-white font-bold transition-all shadow-lg text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed
                    bg-sky-600 hover:bg-sky-500 shadow-sky-600/20
                  `}
                >
                  {isLoading ? <Loader className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  開始 AI 稽核
                </button>
              </div>
            </div>
          </div>

          <div className="flex-grow bg-slate-800/20 border border-slate-700/50 rounded-2xl flex flex-col overflow-hidden shadow-2xl relative">
            <div className="h-14 border-b border-slate-700/50 flex items-center justify-between px-6 bg-slate-800/40 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-sky-400" />
                <span className="text-sm font-bold text-slate-200">稽核分析報告</span>
              </div>
            </div>
            
            <div className="flex-grow overflow-y-auto p-8 custom-scrollbar bg-gradient-to-b from-slate-800/20 to-transparent">
              <div className="max-w-3xl mx-auto">
                <AnalysisDisplay result={analysisResult} isLoading={isLoading} loadingStage={loadingStage} error={error} />
                
                {/* 新增：提報話術按鈕 */}
                {analysisResult && !isLoading && !error && (
                    <div className="mt-8 pt-6 border-t border-slate-700/50 flex justify-end">
                        <button
                            onClick={openReviewModal}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors shadow-lg shadow-indigo-900/20"
                        >
                            <CloudUpload className="h-4 w-4" />
                            提報為標準話術
                        </button>
                    </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* 新增：話術提報 Modal */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl animate-in fade-in zoom-in duration-200">
                <div className="flex items-center justify-between p-6 border-b border-slate-800">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <CloudUpload className="h-5 w-5 text-indigo-400" />
                        提報新話術 (來自真實稽核)
                    </h3>
                    <button onClick={() => setIsReviewModalOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                        <X className="h-6 w-6" />
                    </button>
                </div>
                
                <div className="p-6 space-y-6">
                    <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-4 text-sm text-indigo-200">
                        <p className="flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                            請確認下方內容準確無誤。提報後將進入「待審核」狀態，經主管核准後才會正式納入 AI 知識庫。
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-300">話術類別</label>
                            <select 
                                value={reviewCategory}
                                onChange={(e) => setReviewCategory(e.target.value)}
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                            >
                                <option value="其他">其他</option>
                                <option value="價格抗性">價格抗性</option>
                                <option value="競品比較">競品比較</option>
                                <option value="合約問題">合約問題</option>
                                <option value="產品功能">產品功能</option>
                                <option value="服務流程">服務流程</option>
                                <option value="客訴處理">客訴處理</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-300">客戶問題 / 反對理由 (Objection)</label>
                        <textarea 
                            value={reviewObjection}
                            onChange={(e) => setReviewObjection(e.target.value)}
                            className="w-full h-24 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none"
                            placeholder="例如：我覺得你們的月租費太貴了，別家都比較便宜..."
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-300">建議回應話術 (Response)</label>
                        <textarea 
                            value={reviewResponse}
                            onChange={(e) => setReviewResponse(e.target.value)}
                            className="w-full h-32 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none"
                            placeholder="請輸入標準應對話術..."
                        />
                    </div>
                </div>

                <div className="p-6 border-t border-slate-800 flex justify-end gap-3">
                    <button 
                        onClick={() => setIsReviewModalOpen(false)}
                        className="px-4 py-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                    >
                        取消
                    </button>
                    <button 
                        onClick={handleSubmitObjection}
                        disabled={isSubmittingReview}
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg transition-colors shadow-lg shadow-indigo-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {isSubmittingReview ? <Loader className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                        確認提報
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}