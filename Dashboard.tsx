import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
    Users, BarChart3, TrendingUp, AlertCircle, CheckCircle2, 
    Calendar, Search, ChevronRight, FileText, MessageSquare,
    ArrowLeft, Download, Filter, User, PieChart, Activity
} from 'lucide-react';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, 
    ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// Mock Data
const PERSONNEL_DATA = [
    { id: '1', name: '王小明', group: '客服一組', score: 88.5, sop: 92, errors: 2, interviewRate: 100 },
    { id: '2', name: '李大華', group: '客服一組', score: 76.2, sop: 81, errors: 5, interviewRate: 50 },
    { id: '3', name: '張美麗', group: '客服一組', score: 94.1, sop: 98, errors: 0, interviewRate: 100 },
    { id: '4', name: '陳志豪', group: '客服二組', score: 82.4, sop: 88, errors: 3, interviewRate: 75 },
    { id: '5', name: '林思妤', group: '客服二組', score: 91.0, sop: 95, errors: 1, interviewRate: 100 },
];

const TREND_DATA = [
    { month: '10月', score: 82, avg: 80 },
    { month: '11月', score: 85, avg: 81 },
    { month: '12月', score: 84, avg: 82 },
    { month: '1月', score: 88, avg: 82 },
    { month: '2月', score: 90, avg: 83 },
    { month: '3月', score: 88.5, avg: 84 },
];

const AUDIT_RECORDS = [
    { id: 'a1', date: '2026/03/28', type: '裝機', score: 92, issue: '無明顯缺失', status: '通過' },
    { id: 'a2', date: '2026/03/24', type: '退費', score: 78, issue: '未主動說明違約金細節', status: '需輔導' },
    { id: 'a3', date: '2026/03/15', type: '維修', score: 95, issue: '無明顯缺失', status: '通過' },
    { id: 'a4', date: '2026/03/08', type: '諮詢', score: 89, issue: '語氣略顯急促', status: '通過' },
];

const INTERVIEW_RECORDS = [
    { id: 'i1', date: '2026/03/25', title: '針對「反對話術」運用不足之輔導', content: '同仁表示對於競品資費細節不夠熟悉，已提供對照表並要求下週進行口試。', type: '輔導' },
    { id: 'i2', date: '2026/03/10', title: '月度績效面談', content: '整體表現穩定，SOP執行到位。建議加強語氣的親和力，避免過於機械化。', type: '面談' },
];

export default function Dashboard({ onBack }: { onBack: () => void }) {
    const [selectedPersonId, setSelectedPersonId] = useState('1');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedMonth, setSelectedMonth] = useState('2026-03');

    const selectedPerson = useMemo(() => 
        PERSONNEL_DATA.find(p => p.id === selectedPersonId) || PERSONNEL_DATA[0]
    , [selectedPersonId]);

    const filteredPersonnel = PERSONNEL_DATA.filter(p => 
        p.name.includes(searchQuery) || p.group.includes(searchQuery)
    );

    const groups = Array.from(new Set(PERSONNEL_DATA.map(p => p.group)));

    return (
        <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
            {/* Sidebar */}
            <aside className="w-72 border-r border-slate-800 bg-slate-900/50 backdrop-blur-xl flex flex-col shrink-0">
                <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                    <button onClick={onBack} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors group">
                        <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                        <span className="font-bold text-sm">返回主選單</span>
                    </button>
                </div>

                <div className="p-4">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 group-focus-within:text-sky-400 transition-colors" />
                        <input 
                            type="text" 
                            placeholder="搜尋人員或組別..." 
                            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500 transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <nav className="flex-grow overflow-y-auto custom-scrollbar px-3 pb-6 space-y-6">
                    {groups.map(group => {
                        const members = filteredPersonnel.filter(p => p.group === group);
                        if (members.length === 0) return null;
                        return (
                            <div key={group} className="space-y-1">
                                <h3 className="px-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">{group}</h3>
                                {members.map(person => (
                                    <button
                                        key={person.id}
                                        onClick={() => setSelectedPersonId(person.id)}
                                        className={cn(
                                            "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group",
                                            selectedPersonId === person.id 
                                                ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-[0_0_15px_rgba(14,165,233,0.1)]" 
                                                : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent"
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors",
                                                selectedPersonId === person.id ? "bg-sky-500 text-white" : "bg-slate-800 text-slate-400 group-hover:bg-slate-700"
                                            )}>
                                                {person.name[0]}
                                            </div>
                                            <span className="font-medium">{person.name}</span>
                                        </div>
                                        <ChevronRight className={cn(
                                            "h-4 w-4 transition-transform",
                                            selectedPersonId === person.id ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2 group-hover:opacity-50 group-hover:translate-x-0"
                                        )} />
                                    </button>
                                ))}
                            </div>
                        );
                    })}
                </nav>

                <div className="p-4 border-t border-slate-800">
                    <div className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700/50">
                        <div className="flex items-center gap-2 mb-2">
                            <Activity className="h-3.5 w-3.5 text-sky-400" />
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">系統同步狀態</span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-relaxed">
                            最後更新：2026/04/02 11:30<br />
                            資料來源：Cloud Audit Engine
                        </p>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-grow flex flex-col overflow-hidden">
                {/* Header */}
                <header className="h-20 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-8 shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-sky-500/20">
                            <User className="h-6 w-6 text-white" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-white">{selectedPerson.name}</h2>
                            <p className="text-xs text-slate-500 font-medium">{selectedPerson.group} • 人員稽核數據儀表板</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2">
                            <Calendar className="h-4 w-4 text-slate-500 mr-2" />
                            <input 
                                type="month" 
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                                className="bg-transparent text-sm font-bold text-slate-200 border-none focus:ring-0 p-0" 
                            />
                        </div>
                        <button className="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-sky-900/20 flex items-center gap-2">
                            <Download className="h-4 w-4" />
                            匯出報告
                        </button>
                    </div>
                </header>

                <div className="flex-grow overflow-y-auto p-8 space-y-8 custom-scrollbar">
                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <StatCard 
                            title="平均稽核得分" 
                            value={selectedPerson.score.toString()} 
                            trend="+2.4%" 
                            trendType="up" 
                            icon={<BarChart3 className="h-5 w-5" />} 
                            color="sky" 
                        />
                        <StatCard 
                            title="SOP 執行率" 
                            value={`${selectedPerson.sop}%`} 
                            trend="持平" 
                            trendType="neutral" 
                            icon={<CheckCircle2 className="h-5 w-5" />} 
                            color="indigo" 
                        />
                        <StatCard 
                            title="重大缺失次數" 
                            value={selectedPerson.errors.toString()} 
                            trend="-12%" 
                            trendType="down" 
                            icon={<AlertCircle className="h-5 w-5" />} 
                            color="amber" 
                        />
                        <StatCard 
                            title="面談完成率" 
                            value={`${selectedPerson.interviewRate}%`} 
                            trend="本月新增" 
                            trendType="neutral" 
                            icon={<MessageSquare className="h-5 w-5" />} 
                            color="purple" 
                        />
                    </div>

                    {/* Charts & Interview Results */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Score Trend Chart */}
                        <div className="lg:col-span-2 bg-slate-900/50 border border-slate-800 rounded-3xl p-8 shadow-xl">
                            <div className="flex items-center justify-between mb-8">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-sky-500/10 rounded-lg">
                                        <TrendingUp className="h-5 w-5 text-sky-400" />
                                    </div>
                                    <h3 className="text-lg font-bold text-white">稽核得分趨勢</h3>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 bg-sky-500 rounded-full"></div>
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">個人得分</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 bg-slate-700 rounded-full"></div>
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">團隊平均</span>
                                    </div>
                                </div>
                            </div>
                            <div className="h-[300px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={TREND_DATA}>
                                        <defs>
                                            <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/>
                                                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                        <XAxis 
                                            dataKey="month" 
                                            axisLine={false} 
                                            tickLine={false} 
                                            tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                                            dy={10}
                                        />
                                        <YAxis 
                                            domain={[60, 100]} 
                                            axisLine={false} 
                                            tickLine={false} 
                                            tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                                        />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}
                                            itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                                            labelStyle={{ color: '#94a3b8', marginBottom: '4px', fontSize: '10px' }}
                                        />
                                        <Area 
                                            type="monotone" 
                                            dataKey="score" 
                                            stroke="#0ea5e9" 
                                            strokeWidth={3}
                                            fillOpacity={1} 
                                            fill="url(#colorScore)" 
                                            animationDuration={1500}
                                        />
                                        <Line 
                                            type="monotone" 
                                            dataKey="avg" 
                                            stroke="#334155" 
                                            strokeWidth={2} 
                                            strokeDasharray="5 5" 
                                            dot={false}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Interview Results */}
                        <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-8 shadow-xl flex flex-col">
                            <div className="flex items-center gap-3 mb-8">
                                <div className="p-2 bg-indigo-500/10 rounded-lg">
                                    <MessageSquare className="h-5 w-5 text-indigo-400" />
                                </div>
                                <h3 className="text-lg font-bold text-white">最新面談結果</h3>
                            </div>
                            <div className="space-y-6 flex-grow overflow-y-auto custom-scrollbar pr-2">
                                {INTERVIEW_RECORDS.map(record => (
                                    <div key={record.id} className="relative pl-6 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-indigo-500 before:rounded-full">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-[10px] font-mono text-slate-500">{record.date}</span>
                                            <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 text-[9px] font-bold rounded uppercase tracking-tighter">{record.type}</span>
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-200 mb-2">{record.title}</h4>
                                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">{record.content}</p>
                                    </div>
                                ))}
                            </div>
                            <button className="mt-8 w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all border border-slate-700/50">
                                查看所有面談紀錄
                            </button>
                        </div>
                    </div>

                    {/* Audit Data Table */}
                    <div className="bg-slate-900/50 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
                        <div className="px-8 py-6 border-b border-slate-800 flex items-center justify-between bg-slate-900/30">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-500/10 rounded-lg">
                                    <FileText className="h-5 w-5 text-purple-400" />
                                </div>
                                <h3 className="text-lg font-bold text-white">詳細稽核資料</h3>
                            </div>
                            <div className="flex gap-2">
                                <button className="p-2 text-slate-500 hover:text-white transition-colors">
                                    <Filter className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-800/30">
                                        <th className="px-8 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">稽核日期</th>
                                        <th className="px-8 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">案件類型</th>
                                        <th className="px-8 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">得分</th>
                                        <th className="px-8 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">關鍵缺失</th>
                                        <th className="px-8 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">狀態</th>
                                        <th className="px-8 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">操作</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {AUDIT_RECORDS.map(record => (
                                        <tr key={record.id} className="hover:bg-slate-800/20 transition-colors group">
                                            <td className="px-8 py-5 text-sm font-medium text-slate-300 font-mono">{record.date}</td>
                                            <td className="px-8 py-5">
                                                <span className="px-2.5 py-1 bg-sky-500/10 text-sky-400 text-[10px] font-bold rounded-lg uppercase tracking-tighter border border-sky-500/20">
                                                    {record.type}
                                                </span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <span className={cn(
                                                    "text-sm font-bold",
                                                    record.score >= 90 ? "text-green-400" : record.score >= 80 ? "text-sky-400" : "text-amber-400"
                                                )}>
                                                    {record.score}
                                                </span>
                                            </td>
                                            <td className="px-8 py-5 text-xs text-slate-500">{record.issue}</td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-2">
                                                    <div className={cn(
                                                        "w-1.5 h-1.5 rounded-full animate-pulse",
                                                        record.status === '通過' ? "bg-green-500" : "bg-amber-500"
                                                    )}></div>
                                                    <span className={cn(
                                                        "text-[10px] font-bold uppercase tracking-wider",
                                                        record.status === '通過' ? "text-green-500" : "text-amber-500"
                                                    )}>
                                                        {record.status}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-right">
                                                <button className="text-sky-400 hover:text-sky-300 text-[10px] font-bold uppercase tracking-widest transition-colors opacity-0 group-hover:opacity-100">
                                                    檢視報告
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

function StatCard({ title, value, trend, trendType, icon, color }: { 
    title: string, value: string, trend: string, trendType: 'up' | 'down' | 'neutral', icon: React.ReactNode, color: 'sky' | 'indigo' | 'amber' | 'purple' 
}) {
    const colors = {
        sky: "bg-sky-500/10 text-sky-400 border-sky-500/20",
        indigo: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
        amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
        purple: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    };

    return (
        <motion.div 
            whileHover={{ y: -5 }}
            className="bg-slate-900/50 border border-slate-800 p-6 rounded-3xl shadow-xl"
        >
            <div className="flex items-center justify-between mb-4">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", colors[color])}>
                    {icon}
                </div>
                <span className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-tighter",
                    trendType === 'up' ? "bg-green-500/10 text-green-500" : 
                    trendType === 'down' ? "bg-red-500/10 text-red-500" : 
                    "bg-slate-800 text-slate-500"
                )}>
                    {trend}
                </span>
            </div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">{title}</p>
            <h3 className="text-3xl font-bold text-white tracking-tight">{value}</h3>
        </motion.div>
    );
}
