import React, { useState, useEffect } from "react";
import { 
  ArrowRight, 
  RefreshCw, 
  MessageSquare, 
  Volume2, 
  VolumeX, 
  Trash2
} from "lucide-react";

export default function App() {
  // Chatbot State Managers
  const [chatMessages, setChatMessages] = useState<Array<{role: "user" | "model", content: string}>>([
    {
      role: "model",
      content: "Welcome to the Sentiment Companion Chatbot! Ask me any architecture question, or type feedback here to test. Enable/disable Speak Aloud with the toggles!"
    }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Speech helper to fulfill "chatbot that can talk" in premium style
  const speakMessage = (text: string) => {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const cleanString = text
        .replace(/[\*#_`\-]/g, " ")
        .replace(/\n+/g, " ")
        .trim();
      
      const utterance = new SpeechSynthesisUtterance(cleanString);
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(v => v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Natural"))) || 
                        voices.find(v => v.lang.startsWith("en")) || 
                        voices[0];
      if (preferred) {
        utterance.voice = preferred;
      }
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.error("Speech Synthesis failure:", e);
    }
  };

  const handleSendChatMessage = async (presetText?: string) => {
    const queryText = presetText || chatInput;
    if (!queryText.trim() || chatLoading) return;

    const newUserMessage = { role: "user" as const, content: queryText };
    const updatedMessages = [...chatMessages, newUserMessage];
    setChatMessages(updatedMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages }),
      });

      const resData = await response.json();
      if (response.ok && resData.success) {
        const replyMessage = { role: "model" as const, content: resData.reply };
        setChatMessages(prev => [...prev, replyMessage]);
        if (voiceEnabled) {
          speakMessage(resData.reply);
        }
      } else {
        setChatMessages(prev => [
          ...prev, 
          { role: "model", content: `Error: ${resData.error || "Unable to retrieve chatbot response."}` }
        ]);
      }
    } catch (err) {
      console.error(err);
      setChatMessages(prev => [
        ...prev, 
        { role: "model", content: "Chat backend disconnected. Ensure your server is active." }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Cleanup speech synthesis on unload
  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 font-sans tracking-normal selection:bg-neon-lime selection:text-slate-950 text-slate-100 flex flex-col justify-between">
      
      {/* Dynamic Header */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-neon-lime rounded-xl text-slate-950 shadow-lg shadow-neon-lime/10">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-display font-bold text-slate-100 tracking-tight">
                Sentiment Advisor Bot
              </h1>
              <p className="text-xs text-slate-400">Conversational GCP Pipeline Companion</p>
            </div>
          </div>

          {/* Voice status indicator */}
          <button
            type="button"
            onClick={() => {
              const nextVal = !voiceEnabled;
              setVoiceEnabled(nextVal);
              if (nextVal) {
                speakMessage("Voice active.");
              } else if (window.speechSynthesis) {
                window.speechSynthesis.cancel();
              }
            }}
            className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg border transition-all ${
              voiceEnabled 
                ? "bg-neon-lime/10 border-neon-lime/30 text-neon-lime font-bold shadow-md shadow-neon-lime/5" 
                : "bg-slate-950 border-slate-850 text-slate-500 hover:text-slate-400"
            }`}
            title="Toggle Speak Aloud"
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden sm:inline">{voiceEnabled ? "TALK ALOUD: ON" : "TALK ALOUD: OFF"}</span>
          </button>
        </div>
      </header>

      {/* Main Dedicated Workspace */}
      <main className="max-w-3xl w-full mx-auto px-4 py-8 flex-1 flex flex-col justify-center">
        
        {/* Chat Console container */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden flex flex-col justify-between min-h-[500px] space-y-6">
          
          {/* Header metadata */}
          <div className="border-b border-slate-850 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neon-lime opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-neon-lime"></span>
              </span>
              <span className="text-xs font-mono font-bold text-slate-300">SYSTEM AGENT: ONLINE</span>
            </div>
            
            <span className="text-[10px] font-mono text-slate-500">VERTEX AI • GEMINI-3.5-FLASH</span>
          </div>

          {/* Interactive chat logs stream */}
          <div className="flex-1 space-y-4 max-h-[380px] overflow-y-auto pr-1 flex flex-col text-sm scrollbar-thin scrollbar-thumb-slate-850">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col gap-1 max-w-[85%] ${
                  msg.role === "user" ? "self-end items-end" : "self-start items-start"
                }`}
              >
                {/* Speaker/Reader controls */}
                <div className="flex items-center gap-1 text-[10px] font-mono text-slate-500 px-1 font-bold">
                  <span>{msg.role === "user" ? "User Query" : "Adviser Response"}</span>
                  {msg.role === "model" && (
                    <button
                      type="button"
                      onClick={() => speakMessage(msg.content)}
                      className="p-1 hover:text-neon-lime text-slate-500 transition-colors"
                      title="Speak response aloud"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div
                  className={`p-3.5 rounded-2xl leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-neon-lime text-slate-950 font-mono font-semibold rounded-tr-none shadow-md"
                      : "bg-slate-950 border border-slate-850 text-slate-300 rounded-tl-none font-sans"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="self-start max-w-[80%] flex items-center gap-3 text-slate-400 font-mono text-xs bg-slate-950 border border-slate-850 p-3 rounded-2xl">
                <RefreshCw className="w-4 h-4 animate-spin text-neon-lime" />
                Retrieving response...
              </div>
            )}
          </div>

          {/* Send Area form */}
          <div className="flex gap-2.5 border-t border-slate-850 pt-4">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendChatMessage();
                }
              }}
              disabled={chatLoading}
              placeholder="Type your question about raw reviews, architecture, or sarcasm indices..."
              className="flex-1 bg-slate-950 border border-slate-850 rounded-xl px-4 py-3 text-sm font-mono text-slate-200 outline-none placeholder-slate-600 focus:border-neon-lime/40"
            />
            <button
              type="button"
              onClick={() => handleSendChatMessage()}
              disabled={chatLoading || !chatInput.trim()}
              className={`px-4 py-3 rounded-xl flex items-center justify-center transition-all ${
                chatLoading || !chatInput.trim()
                  ? "bg-slate-950 text-slate-600 cursor-not-allowed border border-slate-850"
                  : "bg-neon-lime text-slate-950 hover:bg-slate-950 hover:text-neon-lime border border-neon-lime shadow-lg shadow-neon-lime/5"
              }`}
            >
              <ArrowRight className="w-5 h-5 font-bold" />
            </button>
            <button
              type="button"
              onClick={() => {
                setChatMessages([
                  { role: "model", content: "Chat history cleared. Send some feedback or ask a question!" }
                ]);
                if (window.speechSynthesis) window.speechSynthesis.cancel();
              }}
              className="px-3.5 py-3 bg-slate-950 border border-slate-850 hover:border-red-500/40 text-slate-400 hover:text-red-400 rounded-xl transition-all"
              title="Clear Chat Logs"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>

      </main>

      {/* Minimal clean footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 mt-12 w-full">
        <div className="max-w-3xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-[10px] text-slate-500 font-mono">
            © 2026 Sentiment Analyser Portal • Connected to Gemini API
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
            <span>Enterprise Support:</span>
            <a href="mailto:support@googlecloud.com" className="text-neon-lime hover:underline font-bold">
              support@googlecloud.com
            </a>
          </div>
        </div>
      </footer>

    </div>
  );
}
