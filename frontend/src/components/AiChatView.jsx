import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Send, 
  Bot, 
  User, 
  Trash2, 
  CheckCircle2, 
  Lightbulb,
  ShieldCheck
} from 'lucide-react';

export default function AiChatView({ initialPrompt = null }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      category: 'Platform Onboarding',
      text: "Hello! I am **EcoPulse AI**, a database-backed sustainability assistant. I can retrieve configured records for emissions, suppliers, products, targets, and alerts. Seed records and emission factors are synthetic demo data, not verified company disclosures. What would you like to look up?",
      recommendations: [
        "Ask for a breakdown of your Scope 1, Scope 2, and Scope 3 footprint.",
        "Query which supplier represents the highest carbon exposure.",
        "Simulate switching air cargo corridors to ocean shipping."
      ],
      timestamp: 'Just now'
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const sendMessageRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSendMessage = (textToSend = null) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setLoading(true);

    fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: query })
    })
    .then(async res => {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Assistant request failed (${res.status})`);
      }
      if (typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error('The assistant returned an invalid response.');
      }
      return data;
    })
    .then(data => {
      const aiMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        category: data.category,
        text: data.answer,
        data_points: data.data_points,
        recommendations: data.recommendations,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, aiMsg]);
      setLoading(false);
    })
    .catch(err => {
      console.error("AI Assistant error:", err);
      const errorMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        category: 'Error',
        text: "I encountered an issue connecting to the supply chain intelligence engine. Please check backend status.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
      setLoading(false);
    });
  };

  useEffect(() => {
    sendMessageRef.current = handleSendMessage;
  });

  useEffect(() => {
    if (initialPrompt) sendMessageRef.current?.(initialPrompt);
  }, [initialPrompt]);

  const handleClearHistory = () => {
    setMessages([
      {
        id: 1,
        sender: 'ai',
        category: 'Platform Onboarding',
        text: "Chat cleared. Ask me any question regarding your supply chain emissions, suppliers, or reduction targets.",
        timestamp: 'Just now'
      }
    ]);
  };

  const samplePrompts = [
    "Which supplier has the highest emissions?",
    "What is our total carbon inventory and Scope breakdown?",
    "How can we reduce emissions for the EcoBook Pro laptop?",
    "Compare supplier ESG performance and certifications",
    "What happens if we switch from air freight to ocean shipping?",
    "What open anomalies require immediate action?",
    "Give me an action plan to reach our recorded 2030 reduction goals."
  ];

  return (
    <div className="space-y-4 pb-12 max-w-5xl mx-auto">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-extrabold text-white">EcoPulse AI Assistant</h1>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                Connected to Live DB
              </span>
            </div>
            <p className="text-xs text-slate-400">Ask natural language questions across all corporate ESG datasets</p>
          </div>
        </div>

        <button
          onClick={handleClearHistory}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs border border-slate-700 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Chat</span>
        </button>
      </div>

      {/* Suggested Quick Prompts */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1">
          <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
          <span>Quick Analysis Suggestions:</span>
        </span>
        <div className="flex flex-wrap gap-1.5">
          {samplePrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(prompt)}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-emerald-300 border border-slate-800 hover:border-emerald-500/40 transition text-left"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Messages Box */}
      <div className="h-[520px] rounded-2xl bg-slate-900/70 border border-slate-800 p-4 overflow-y-auto space-y-4 shadow-inner">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start space-x-3 ${isUser ? 'flex-row-reverse space-x-reverse' : ''}`}
            >
              {/* Avatar */}
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-white ${
                isUser ? 'bg-emerald-600' : 'bg-slate-800 border border-slate-700 text-emerald-400'
              }`}>
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              {/* Message Bubble */}
              <div className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed ${
                isUser 
                  ? 'bg-emerald-600 text-white shadow-md' 
                  : 'bg-slate-800/90 border border-slate-700 text-slate-200 shadow-md'
              }`}>
                {!isUser && msg.category && (
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-700/60">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      {msg.category}
                    </span>
                    <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
                  </div>
                )}

                {/* Formatted Text Content */}
                <div className="whitespace-pre-line space-y-2">
                  {msg.text.split('\n\n').map((para, pIdx) => {
                    // Simple bold replacement for markdown **text**
                    const formatted = para.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
                    return (
                      <p 
                        key={pIdx} 
                        dangerouslySetInnerHTML={{ __html: formatted }} 
                      />
                    );
                  })}
                </div>

                {/* Structured Strategic Recommendations */}
                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-700/70 space-y-1.5">
                    <span className="font-bold text-emerald-300 text-[11px] block flex items-center space-x-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Decarbonization Recommendations:</span>
                    </span>
                    <ul className="space-y-1 pl-1">
                      {msg.recommendations.map((rec, rIdx) => (
                        <li key={rIdx} className="flex items-start space-x-1.5 text-slate-300 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-emerald-400 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center space-x-2 text-xs text-slate-400">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" />
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.2s]" />
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.4s]" />
              <span className="text-[11px] font-medium text-slate-400 ml-1">Analyzing supply chain data...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form 
        onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
        className="flex items-center space-x-2"
      >
        <div className="relative flex-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about emissions, compare suppliers, request decarbonization strategies..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 shadow-md pr-12"
          />
        </div>
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="p-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
}
