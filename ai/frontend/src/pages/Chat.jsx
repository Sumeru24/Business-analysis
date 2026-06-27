import React, { useEffect, useRef, useState } from "react";
import { Bot, Send, User as UserIcon, Sparkles, Cpu, AlertCircle, RotateCcw, Copy, Check } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "../api.js";

const SUGGESTIONS = [
  "Show me the business overview",
  "How is month-over-month growth?",
  "Forecast revenue for the next 6 months",
  "What are my top products?",
  "Who are my VIP customers?",
  "Are there any anomalies?",
  "How do I compare to competitors?",
  "Show revenue by category",
];

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="opacity-0 group-hover:opacity-100 transition p-1 rounded hover:bg-[var(--nav-hover)]" title="Copy">
      {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} className="text-[var(--text-muted)]" />}
    </button>
  );
}

export default function Chat() {
  const [messages, setMessages] = useState([
    { role: "ai", text: "Hi! I am your AI business analyst, powered by a local Llama 3.2 model via Ollama. Ask me anything about your data." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy]   = useState(false);
  const [llm, setLlm]     = useState(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { api.llmStatus().then(setLlm).catch(() => setLlm({ available: false })); }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setMessages((m) => [...m, { role: "user", text: msg }]);
    setInput(""); setBusy(true);

    // Build conversation history for context
    const history = messages.slice(1).map((m) => ({
      role: m.role === "ai" ? "assistant" : "user",
      content: m.text,
    }));

    try {
      const r = await api.chat(msg, history);
      setMessages((m) => [...m, { role: "ai", text: r.answer }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "ai", text: `Error: ${e.message}` }]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const clearChat = () => {
    setMessages([
      { role: "ai", text: "Hi! I am your AI business analyst, powered by a local Llama 3.2 model via Ollama. Ask me anything about your data." },
    ]);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] lg:h-[calc(100vh-3rem)]">
      <header className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">AI Business Assistant</h1>
          <p className="text-[var(--text-muted)] text-sm">Powered by local Llama 3.2 via Ollama. Conversations are remembered within this session.</p>
        </div>
        <div className="flex items-center gap-2">
          {llm && (
            <div className={`badge inline-flex items-center gap-1.5 ${llm.available && llm.model_loaded ? "badge-up" : "badge-down"}`}>
              {llm.available && llm.model_loaded ? <Cpu size={12}/> : <AlertCircle size={12}/>}
              {llm.available
                ? (llm.model_loaded
                    ? `Ollama online · ${llm.model}`
                    : `Ollama online · model "${llm.model}" not pulled`)
                : `Ollama offline (${llm.host})`}
            </div>
          )}
          <button onClick={clearChat} className="btn-ghost btn text-xs px-2.5 py-1.5" title="New conversation">
            <RotateCcw size={14} /> New Chat
          </button>
        </div>
      </header>

      <div className="flex-1 card flex flex-col overflow-hidden">
        <div ref={scrollRef} className="flex-1 overflow-y-auto scroll-thin pr-2 space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 group ${m.role === "user" ? "justify-end" : ""}`}>
              {m.role === "ai" && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 flex items-center justify-center shrink-0 mt-1">
                  <Bot size={16}/>
                </div>
              )}
              <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed
                ${m.role === "user"
                  ? "bg-brand-500/20 border border-brand-500/30"
                  : "bg-[var(--input-bg)] border border-[var(--border-color)]"}`}>
                {m.role === "ai" ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0 prose-pre:bg-transparent prose-pre:p-0">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
                  </div>
                ) : (
                  <span className="whitespace-pre-wrap">{m.text}</span>
                )}
                {m.role === "ai" && <CopyButton text={m.text} />}
              </div>
              {m.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-[var(--input-bg)] flex items-center justify-center shrink-0 mt-1">
                  <UserIcon size={16}/>
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 flex items-center justify-center">
                <Bot size={16}/>
              </div>
              <div className="px-4 py-3 rounded-2xl text-sm bg-[var(--input-bg)] border border-[var(--border-color)]">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                  <span className="text-[var(--text-muted)] text-xs">Thinking...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {messages.length <= 1 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} className="badge cursor-pointer hover:scale-105 transition text-xs">
                <Sparkles size={10} className="inline mr-1"/>{s}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 flex gap-2">
          <input
            ref={inputRef}
            className="input"
            placeholder="Ask about revenue, growth, top products, forecasts..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
            disabled={busy}
          />
          <button className="btn" disabled={busy || !input.trim()} onClick={() => send()}>
            <Send size={16}/> Send
          </button>
        </div>
      </div>
    </div>
  );
}
