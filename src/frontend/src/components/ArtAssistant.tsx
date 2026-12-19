import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, User as UserIcon } from 'lucide-react';
import { fetchWithAuth } from '../services/api';

interface ChatMessage {
  text: string;
  isUser: boolean;
  time: string;
}

function nowTime() {
  return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

const ArtAssistant: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { text: 'Здравствуйте! Я ваш AI-ассистент по искусству. Могу ответить на вопросы об истории искусства, техниках и художниках. Чем могу помочь?', isUser: false, time: nowTime() },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/ai/health', { signal: controller.signal })
      .then(async r => { const data = await r.json(); setAiStatus(r.ok && data.status === 'connected' ? 'online' : 'offline'); })
      .catch(e => { if (e.name !== 'AbortError') setAiStatus('offline'); });
    return () => controller.abort();
  }, []);

  // Scroll chat container (not whole page) to bottom when new messages arrive
  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (text?: string) => {
    const msg = (text ?? chatInput).trim();
    if (!msg || isChatLoading) return;
    setChatInput('');
    setMessages(prev => [...prev, { text: msg, isUser: true, time: nowTime() }]);
    setIsChatLoading(true);
    try {
      const res = await fetchWithAuth('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg,
          history: messages.slice(1).slice(-20).map(item => ({
            role: item.isUser ? 'user' : 'assistant', content: item.text.slice(0, 4000),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error('Сервис помощника не ответил');
      const reply = data.reply || data.message || data.response;
      if (typeof reply !== 'string' || !reply.trim()) throw new Error('Пустой ответ');
      setMessages(prev => [...prev, { text: reply, isUser: false, time: nowTime() }]);
    } catch {
      setMessages(prev => [...prev, { text: 'Не удалось получить ответ от AI-сервиса. Попробуйте позже.', isUser: false, time: nowTime() }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
      <section className="bg-gray-50 p-4">
        <div className="max-w-3xl mx-auto">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-4 flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1">
                <div className="text-white font-semibold text-sm">Art Assistant</div>
                <div className="text-white/70 text-xs">Эксперт по истории искусства</div>
              </div>
              <span className="flex items-center gap-1.5 bg-white/20 text-white text-xs px-3 py-1 rounded-full font-medium">
                <span className={`w-1.5 h-1.5 rounded-full ${aiStatus === 'online' ? 'bg-green-400' : 'bg-amber-400'}`} />
                {aiStatus === 'online' ? 'Онлайн' : aiStatus === 'offline' ? 'Нет связи' : 'Проверка…'}
              </span>
            </div>

            {/* Messages */}
            <div ref={chatBoxRef} className="h-64 overflow-y-auto p-4 space-y-4 bg-gray-50/60">
              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-2.5 ${msg.isUser ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${msg.isUser ? 'bg-gray-200' : 'bg-indigo-100'}`}>
                    {msg.isUser
                      ? <UserIcon className="h-3.5 w-3.5 text-gray-600" />
                      : <Bot className="h-3.5 w-3.5 text-indigo-600" />
                    }
                  </div>
                  <div className={`p-3 max-w-[82%] rounded-2xl shadow-sm text-sm ${msg.isUser ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-gray-700 rounded-tl-none'}`}>
                    <p>{msg.text}</p>
                    <p className={`text-xs mt-1 ${msg.isUser ? 'text-white/60' : 'text-gray-400'}`}>{msg.time}</p>
                  </div>
                </div>
              ))}
              {isChatLoading && (
                <div className="flex gap-2.5">
                  <div className="w-7 h-7 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Bot className="h-3.5 w-3.5 text-indigo-600" />
                  </div>
                  <div className="bg-white rounded-2xl rounded-tl-none px-4 py-3 shadow-sm flex gap-1.5 items-center">
                    {[0, 150, 300].map(d => (
                      <span key={d} className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick questions */}
            <div className="px-4 pt-3 pb-2 bg-white border-t border-gray-100">
              <p className="text-xs text-gray-400 mb-2">Быстрые вопросы:</p>
              <div className="flex flex-wrap gap-2">
                {['Что такое импрессионизм?', 'Техники Ван Гога', 'Эпоха Возрождения'].map(q => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="text-xs bg-gray-100 hover:bg-indigo-50 hover:text-indigo-700 text-gray-600 px-3 py-1.5 rounded-full transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Input */}
            <div className="px-4 pb-4 pt-2 bg-white">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={4000}
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendMessage()}
                  placeholder="Спросите об искусстве..."
                  disabled={isChatLoading}
                  className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-transparent"
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={isChatLoading || !chatInput.trim()}
                  className="w-10 h-10 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl transition-colors flex-shrink-0"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>

          </div>
        </div>
      </section>

  );
};

export default ArtAssistant;
