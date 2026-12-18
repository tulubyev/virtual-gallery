import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Palette, Sparkles, Bot, X } from 'lucide-react';
import AssistantDialog from './AssistantDialog';

const Footer: React.FC = () => {
  const [assistantOpen, setAssistantOpen] = useState(false);
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);
  return (
    <footer className="bg-gray-900 text-white py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
            <Palette className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-white">Virtual Gallery Services</span>
        </div>
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <nav aria-label="Навигация в подвале" className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {[
              { label: 'Галерея', to: '/galleries' },
              { label: 'Аукцион', to: '/auction' },
              { label: 'ArtWiki', to: '/artwiki', ai: true },
              { label: 'RAG', to: '/rag', ai: true },
              { label: 'О нас', to: '/about' },
            ].map(l => (
              <Link key={l.to} to={l.to} className="inline-flex items-center gap-1 text-gray-400 hover:text-white text-sm transition-colors">
                {l.label}
                {l.ai && <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-900 text-violet-300 leading-none"><Sparkles className="h-2.5 w-2.5" />AI</span>}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={() => setAssistantOpen(open => !open)} aria-expanded={assistantOpen} aria-controls="footer-art-assistant" className="inline-flex justify-self-center items-center gap-3 rounded-full border border-indigo-400/30 bg-indigo-400/10 px-4 py-2 text-sm font-medium text-indigo-100 transition hover:border-indigo-300/60 hover:bg-indigo-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white"><Bot className="h-4 w-4" /></span>
            Art Assistant
            {assistantOpen ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-violet-300" />}
          </button>
          <p className="text-sm text-gray-300 lg:justify-self-end lg:text-right">© 2026 <a href="https://in2sys.ru" className="font-medium text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">Virtual Art Gallery</a>.</p>
        </div>
        {assistantOpen && <AssistantDialog onClose={closeAssistant} />}
      </div>
    </footer>
  );
};

export default Footer;
