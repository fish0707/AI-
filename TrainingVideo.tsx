
import React, { useState, useRef, useEffect } from 'react';
import { TrainingScene, generateTrainingScript, generateVoiceover, generateSlideImage } from './services/geminiService';
import { X, Play, Pause, SkipBack, SkipForward, Edit3, Video, Loader, AlertCircle, Download } from 'lucide-react';

interface TrainingVideoProps {
    report: string;
    onClose: () => void;
}

interface RenderedScene extends TrainingScene {
    audioBase64?: string;
    imageBase64?: string;
    imageElement?: HTMLImageElement; // Pre-loaded image for canvas
    audioElement?: HTMLAudioElement; // Pre-loaded audio
    duration?: number; // Duration in seconds
}

export default function TrainingVideo({ report, onClose }: TrainingVideoProps) {
    const [step, setStep] = useState<'scripting' | 'editing' | 'rendering' | 'playing'>('scripting');
    const [scenes, setScenes] = useState<TrainingScene[]>([]);
    const [renderedScenes, setRenderedScenes] = useState<RenderedScene[]>([]);
    const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [isRecording, setIsRecording] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationRef = useRef<number | null>(null);
    const startTimeRef = useRef<number>(0); // When the current scene started playing
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);

    // Step 1: Auto-generate Script
    useEffect(() => {
        const init = async () => {
            try {
                const generatedScenes = await generateTrainingScript(report);
                setScenes(generatedScenes);
                setStep('editing');
            } catch (err) {
                setError("無法生成腳本，請稍後再試");
            }
        };
        init();
    }, [report]);

    // Helper: Load Image
    const loadImage = (src: string): Promise<HTMLImageElement> => {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    };

    // Helper: Load Audio Duration
    const loadAudio = (src: string): Promise<{ audio: HTMLAudioElement, duration: number }> => {
        return new Promise((resolve, reject) => {
            const audio = new Audio();
            audio.preload = 'auto';
            audio.onloadedmetadata = () => {
                if (audio.duration === Infinity || isNaN(audio.duration)) {
                     // Fallback logic if duration is not immediately available (rare with base64)
                     audio.currentTime = 1e101;
                     audio.ontimeupdate = () => {
                         audio.ontimeupdate = null;
                         audio.currentTime = 0;
                         resolve({ audio, duration: audio.duration });
                     }
                } else {
                    resolve({ audio, duration: audio.duration });
                }
            };
            audio.onerror = reject;
            audio.src = src;
        });
    };

    // Step 3: Render Assets (Pre-load everything)
    const startRendering = async () => {
        setStep('rendering');
        setProgress(0);
        const results: RenderedScene[] = [];
        const totalTasks = scenes.length * 2; 
        let completedTasks = 0;

        try {
            for (const scene of scenes) {
                // 1. Call API
                const [audioBase64, imageBase64] = await Promise.all([
                    generateVoiceover(scene.narrative),
                    generateSlideImage(scene.visualPrompt)
                ]);
                
                completedTasks += 1; // APIs done (50% of step)
                setProgress(Math.round((completedTasks / totalTasks) * 100 * 0.8)); // API takes 80% of progress bar

                // 2. Convert to Elements
                const imageSrc = `data:image/jpeg;base64,${imageBase64}`;
                const audioSrc = `data:audio/mp3;base64,${audioBase64}`; // Standardize blob type

                // Create Blob URL for audio to ensure better compatibility
                const byteCharacters = atob(audioBase64);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                const audioBlob = new Blob([byteArray], { type: 'audio/mp3' });
                const audioBlobUrl = URL.createObjectURL(audioBlob);

                const [imgObj, audioObj] = await Promise.all([
                    loadImage(imageSrc),
                    loadAudio(audioBlobUrl)
                ]);

                results.push({
                    ...scene,
                    imageBase64,
                    audioBase64,
                    imageElement: imgObj,
                    audioElement: audioObj.audio,
                    duration: audioObj.duration
                });

                completedTasks += 1;
                setProgress(Math.round((completedTasks / totalTasks) * 100));
            }
            setRenderedScenes(results);
            setStep('playing');
            // Don't auto-play immediately, let canvas mount
            setTimeout(() => setIsPlaying(true), 500);
        } catch (err) {
            console.error(err);
            setError("影片生成失敗，請檢查網路或額度");
            setStep('editing');
        }
    };

    // Draw to Canvas Loop
    const drawScene = () => {
        const canvas = canvasRef.current;
        if (!canvas || !renderedScenes[currentSceneIndex]) return;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const scene = renderedScenes[currentSceneIndex];
        const img = scene.imageElement;
        
        if (!img) return;

        // Calculate time elapsed in current scene
        const now = Date.now();
        if (startTimeRef.current === 0) startTimeRef.current = now;
        const elapsed = (now - startTimeRef.current) / 1000; // seconds
        
        // Clear
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // --- Ken Burns Effect (Pan & Zoom) ---
        // Scale 1.0 -> 1.15 over 10 seconds
        const duration = scene.duration || 5; 
        const progress = Math.min(elapsed / duration, 1);
        const scale = 1 + (progress * 0.15); 
        
        // Center crop logic
        const imgRatio = img.width / img.height;
        const canvasRatio = canvas.width / canvas.height;
        
        let renderW, renderH, offsetX, offsetY;

        if (imgRatio > canvasRatio) {
            renderH = canvas.height;
            renderW = img.width * (canvas.height / img.height);
            offsetX = (canvas.width - renderW) / 2;
            offsetY = 0;
        } else {
            renderW = canvas.width;
            renderH = img.height * (canvas.width / img.width);
            offsetX = 0;
            offsetY = (canvas.height - renderH) / 2;
        }

        // Apply transform
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(scale, scale);
        ctx.translate(-canvas.width / 2, -canvas.height / 2);
        ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
        ctx.restore();

        // --- Overlays ---
        
        // 1. Dark Gradient at bottom for text readability
        const gradient = ctx.createLinearGradient(0, canvas.height - 150, 0, canvas.height);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(1, 'rgba(0,0,0,0.8)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, canvas.height - 200, canvas.width, 200);

        // 2. Text Box (Subtitle)
        ctx.fillStyle = 'white';
        ctx.font = 'bold 24px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        
        // Simple text wrapping
        const text = scene.narrative;
        const maxWidth = canvas.width - 100;
        const words = text.split(''); // Chinese characters
        let line = '';
        const lines = [];
        
        // English word based split check
        const isEnglish = /^[a-zA-Z0-9\s.,!?]+$/.test(text);
        const splitChar = isEnglish ? ' ' : '';
        const splitArr = text.split(splitChar);

        for(let n = 0; n < splitArr.length; n++) {
            const testLine = line + splitArr[n] + splitChar;
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && n > 0) {
                lines.push(line);
                line = splitArr[n] + splitChar;
            } else {
                line = testLine;
            }
        }
        lines.push(line);

        // Draw lines
        lines.forEach((l, i) => {
             // Draw text 50px from bottom, going up
             const y = canvas.height - 50 - ((lines.length - 1 - i) * 30);
             
             // Text Shadow
             ctx.shadowColor = "black";
             ctx.shadowBlur = 4;
             ctx.lineWidth = 3;
             ctx.strokeText(l, canvas.width / 2, y);
             ctx.shadowBlur = 0;
             
             ctx.fillText(l, canvas.width / 2, y);
        });

        // 3. Title Tag (Top Left)
        const titleText = scene.title;
        ctx.font = 'bold 18px sans-serif';
        const titleWidth = ctx.measureText(titleText).width + 30;
        
        ctx.fillStyle = 'rgba(2, 132, 199, 0.9)'; // Sky-600
        ctx.beginPath();
        ctx.roundRect(20, 20, titleWidth, 36, 18);
        ctx.fill();
        
        ctx.fillStyle = 'white';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(titleText, 35, 39);

        if (isPlaying) {
            animationRef.current = requestAnimationFrame(drawScene);
        }
    };

    // Handle Playback Logic
    useEffect(() => {
        if (step !== 'playing' || !renderedScenes.length) return;

        const scene = renderedScenes[currentSceneIndex];
        const audio = scene.audioElement;

        if (isPlaying && audio) {
            audio.currentTime = 0;
            audio.play().catch(e => console.error("Audio play error", e));
            startTimeRef.current = Date.now();
            drawScene();

            audio.onended = () => {
                 handleNextScene();
            };
        } else {
            if (audio) audio.pause();
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        }

        return () => {
            if (audio) {
                audio.pause();
                audio.onended = null;
            }
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        };
    }, [isPlaying, currentSceneIndex, step]);


    const handleNextScene = () => {
        if (currentSceneIndex < renderedScenes.length - 1) {
            setCurrentSceneIndex(prev => prev + 1);
            startTimeRef.current = 0; // Reset timer for next scene
        } else {
            setIsPlaying(false); // End
            if (isRecording) stopRecording();
        }
    };

    const handlePrevScene = () => {
        if (currentSceneIndex > 0) {
            setCurrentSceneIndex(prev => prev - 1);
            startTimeRef.current = 0;
        }
    };
    
    // --- Recording Logic ---
    const startDownloadProcess = () => {
        if (!canvasRef.current || renderedScenes.length === 0) return;
        
        setIsRecording(true);
        setCurrentSceneIndex(0);
        startTimeRef.current = 0;
        recordedChunksRef.current = [];

        // 1. Setup Stream from Canvas
        const canvasStream = canvasRef.current.captureStream(30); // 30 FPS
        
        // 2. Setup Audio Stream Destination
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const dest = audioCtx.createMediaStreamDestination();
        
        // Connect all pre-loaded audio elements to this destination
        renderedScenes.forEach(scene => {
             if (scene.audioElement) {
                 const source = audioCtx.createMediaElementSource(scene.audioElement);
                 source.connect(dest);
             }
        });

        // 3. Combine Tracks
        const combinedStream = new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...dest.stream.getAudioTracks()
        ]);

        // 4. Recorder
        const options = { mimeType: 'video/webm;codecs=vp9' };
        
        try {
            mediaRecorderRef.current = new MediaRecorder(combinedStream, options);
        } catch (e) {
            // Fallback if vp9 not supported
            mediaRecorderRef.current = new MediaRecorder(combinedStream);
        }

        mediaRecorderRef.current.ondataavailable = (e) => {
            if (e.data.size > 0) {
                recordedChunksRef.current.push(e.data);
            }
        };

        mediaRecorderRef.current.onstop = () => {
            const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `training-video-${Date.now()}.webm`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            setIsRecording(false);
        };

        mediaRecorderRef.current.start();

        // 5. Start Playback (which triggers draw loop and audio)
        setIsPlaying(true);
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
    };


    // --- JSX ---

    const handleScriptChange = (index: number, field: keyof TrainingScene, value: string) => {
        const newScenes = [...scenes];
        newScenes[index] = { ...newScenes[index], [field]: value };
        setScenes(newScenes);
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-4xl h-[90vh] flex flex-col shadow-2xl overflow-hidden">
                
                {/* Header */}
                <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900">
                    <div className="flex items-center gap-2">
                        <Video className="text-sky-500 h-6 w-6" />
                        <h2 className="text-xl font-bold text-slate-100">AI 培訓影片生成器</h2>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
                        <X className="h-6 w-6" />
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-grow overflow-hidden relative bg-slate-950 flex flex-col">
                    
                    {step === 'scripting' && (
                        <div className="h-full flex flex-col items-center justify-center gap-4">
                            <Loader className="h-12 w-12 text-sky-500 animate-spin" />
                            <p className="text-slate-300 text-lg animate-pulse">正在分析稽核報告並撰寫腳本...</p>
                        </div>
                    )}

                    {step === 'editing' && (
                        <div className="h-full flex flex-col">
                            <div className="p-4 bg-slate-800/50 border-b border-slate-700">
                                <p className="text-sm text-sky-400 mb-1">步驟 1/2：腳本編輯</p>
                                <h3 className="text-lg font-semibold text-slate-200">請確認或修改講師旁白與畫面設定</h3>
                            </div>
                            <div className="flex-grow overflow-y-auto p-6 space-y-6">
                                {scenes.map((scene, idx) => (
                                    <div key={idx} className="bg-slate-900 border border-slate-700 rounded-lg p-4 space-y-4">
                                        <div className="flex justify-between items-center">
                                            <span className="bg-slate-800 text-slate-300 px-2 py-1 rounded text-xs font-mono">Scene {idx + 1}</span>
                                            <input 
                                                type="text" 
                                                value={scene.title}
                                                onChange={(e) => handleScriptChange(idx, 'title', e.target.value)}
                                                className="bg-transparent border-b border-transparent hover:border-slate-600 focus:border-sky-500 outline-none text-slate-200 font-semibold flex-grow ml-4 text-sm"
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs text-slate-500 mb-1 flex items-center gap-1"><Edit3 className="h-3 w-3"/> 講師旁白</label>
                                                <textarea 
                                                    value={scene.narrative}
                                                    onChange={(e) => handleScriptChange(idx, 'narrative', e.target.value)}
                                                    className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-sm text-slate-300 focus:ring-1 focus:ring-sky-500 outline-none resize-none h-32"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs text-slate-500 mb-1 flex items-center gap-1"><Edit3 className="h-3 w-3"/> 畫面提示詞 (English)</label>
                                                <textarea 
                                                    value={scene.visualPrompt}
                                                    onChange={(e) => handleScriptChange(idx, 'visualPrompt', e.target.value)}
                                                    className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-sm text-slate-300 focus:ring-1 focus:ring-sky-500 outline-none resize-none h-32 font-mono text-xs"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="p-4 border-t border-slate-800 flex justify-end bg-slate-900">
                                <button 
                                    onClick={startRendering}
                                    className="bg-sky-600 hover:bg-sky-700 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors"
                                >
                                    <Video className="h-5 w-5" />
                                    確認並生成影片 (Render)
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 'rendering' && (
                        <div className="h-full flex flex-col items-center justify-center gap-6">
                            <div className="relative h-24 w-24">
                                <svg className="h-full w-full transform -rotate-90">
                                    <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-800" />
                                    <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-sky-500 transition-all duration-300" strokeDasharray={251.2} strokeDashoffset={251.2 - (251.2 * progress) / 100} />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center text-xl font-bold text-slate-200">
                                    {progress}%
                                </div>
                            </div>
                            <div className="text-center">
                                <h3 className="text-xl font-bold text-slate-100 mb-2">正在製作影片素材...</h3>
                                <p className="text-slate-400 text-sm">AI 正在合成語音並繪製高畫質簡報</p>
                            </div>
                        </div>
                    )}

                    {/* Player Container */}
                    <div className={`flex-grow relative bg-black flex items-center justify-center overflow-hidden ${step !== 'playing' ? 'hidden' : ''}`}>
                        {/* Canvas for Rendering */}
                        <canvas 
                            ref={canvasRef} 
                            width={1280} 
                            height={720}
                            className="max-h-full max-w-full object-contain shadow-2xl"
                        />
                        
                        {/* Recording Overlay */}
                        {isRecording && (
                            <div className="absolute top-4 right-4 bg-red-600 text-white px-4 py-2 rounded-full flex items-center gap-2 animate-pulse z-10">
                                <div className="h-3 w-3 bg-white rounded-full" />
                                <span className="font-bold text-sm">正在錄製影片 (請勿關閉)...</span>
                            </div>
                        )}
                    </div>

                    {/* Controls */}
                    {step === 'playing' && (
                         <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center px-6 gap-4">
                            <button 
                                onClick={() => setIsPlaying(!isPlaying)} 
                                disabled={isRecording}
                                className="h-12 w-12 rounded-full bg-white text-slate-900 flex items-center justify-center hover:bg-slate-200 transition-colors disabled:opacity-50"
                            >
                                {isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="h-6 w-6 fill-current ml-1" />}
                            </button>
                            
                            <button onClick={handlePrevScene} disabled={currentSceneIndex === 0 || isRecording} className="p-2 text-slate-400 hover:text-white disabled:opacity-30">
                                <SkipBack className="h-6 w-6" />
                            </button>

                            <div className="flex-grow mx-4 h-1 bg-slate-700 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-sky-500 transition-all duration-300" 
                                    style={{ width: `${((currentSceneIndex + 1) / renderedScenes.length) * 100}%` }}
                                />
                            </div>

                            <button onClick={handleNextScene} disabled={currentSceneIndex === renderedScenes.length - 1 || isRecording} className="p-2 text-slate-400 hover:text-white disabled:opacity-30">
                                <SkipForward className="h-6 w-6" />
                            </button>
                            
                            <div className="h-8 w-px bg-slate-700 mx-2"></div>

                            <button 
                                onClick={startDownloadProcess}
                                disabled={isRecording}
                                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
                            >
                                {isRecording ? <Loader className="h-4 w-4 animate-spin"/> : <Download className="h-4 w-4" />}
                                {isRecording ? "錄製中..." : "下載影片"}
                            </button>
                        </div>
                    )}
                    
                    {error && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-50">
                            <div className="bg-slate-800 p-6 rounded-lg border border-red-500/50 shadow-xl text-center max-w-md mx-4">
                                <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                                <h3 className="text-lg font-bold text-white mb-2">發生錯誤</h3>
                                <p className="text-slate-300 mb-4">{error}</p>
                                <button 
                                    onClick={onClose}
                                    className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded transition-colors"
                                >
                                    關閉
                                </button>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}
