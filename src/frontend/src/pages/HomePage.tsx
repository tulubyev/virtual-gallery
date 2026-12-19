import React, { useState, useEffect, useRef, useCallback } from 'react';
import { fetchWithAuth } from '../services/api';
import {
  ScanEye, FileText, Bot, Scan, Library, Glasses, Gavel,
  ChevronLeft, ChevronRight, MapPin, Cpu, Clock,
  File, Layers, Brain, Database, ShieldCheck, Coins, Globe,
  Search, Box, Headphones, Timer, Wallet,
} from 'lucide-react';

interface Slide {
  title: string;
  artist: string;
  image_url: string;
}

const FALLBACK_SLIDES: Slide[] = [
  {
    title: 'Леонардо Да Винчи',
    artist: 'Леонардо Да Винчи',
    image_url: 'https://0a011f8d633a-gifted-saul.s3.ru1.storage.beget.cloud/artworks/artwork-1770257627848-825297009.jpg',
  },
  {
    title: 'Тайная Вечеря',
    artist: 'Леонардо да Винчи',
    image_url: 'https://0a011f8d633a-gifted-saul.s3.ru1.storage.beget.cloud/artworks/artwork-1770261355426-573567682.jpg',
  },
  {
    title: 'Девушка',
    artist: 'Леонардо да Винчи',
    image_url: 'https://0a011f8d633a-gifted-saul.s3.ru1.storage.beget.cloud/artworks/artwork-1770296998182-69105174.jpg',
  },
];

const FEATURES = [
  {
    icon: ScanEye, color: 'bg-blue-100 text-blue-600',
    title: 'Анализ изображений',
    desc: 'Анализируйте произведения искусства с помощью AI для определения стиля, техники и исторического контекста.',
    meta1: { icon: Cpu, text: 'GPT-4 Vision' }, meta2: { icon: Clock, text: '~30 сек' },
  },
  {
    icon: FileText, color: 'bg-green-100 text-green-600',
    title: 'Обработка документов',
    desc: 'Загружайте PDF документы об истории искусства для AI-поиска и интеллектуального анализа.',
    meta1: { icon: File, text: 'PDF до 50MB' }, meta2: { icon: Layers, text: 'OCR + Chunking' },
  },
  {
    icon: Bot, color: 'bg-purple-100 text-purple-600',
    title: 'AI Ассистент',
    desc: 'Задавайте вопросы об искусстве и получайте точные ответы на основе базы знаний.',
    meta1: { icon: Brain, text: 'RAG + Claude' }, meta2: { icon: Database, text: 'ArtWiki' },
  },
  {
    icon: Scan, color: 'bg-amber-100 text-amber-600',
    title: 'Оцифровка',
    desc: 'Загрузите сканы картин для AI-анализа, создания карточки и защиты авторских прав.',
    meta1: { icon: ShieldCheck, text: 'Watermark' }, meta2: { icon: Coins, text: 'NFT Ready' },
  },
  {
    icon: Library, color: 'bg-rose-100 text-rose-600',
    title: 'ArtWiki',
    desc: 'RAG-обучение на документах, стилях, художниках и внешних источниках искусства.',
    meta1: { icon: Globe, text: 'WikiArt' }, meta2: { icon: Search, text: 'Сем. поиск' },
  },
  {
    icon: Glasses, color: 'bg-indigo-100 text-indigo-600',
    title: 'VR Галерея',
    desc: 'Погрузитесь в виртуальное пространство для просмотра шедевров в 3D-залах.',
    meta1: { icon: Box, text: 'Three.js' }, meta2: { icon: Headphones, text: 'WebXR' },
  },
  {
    icon: Gavel, color: 'bg-yellow-100 text-yellow-600',
    title: 'Аукционы',
    desc: 'Участвуйте в торгах за уникальные произведения искусства и NFT-сертификаты.',
    meta1: { icon: Timer, text: 'Live торги' }, meta2: { icon: Wallet, text: 'TAE токены' },
  },
];

const HomePage: React.FC = () => {
  const [slides, setSlides] = useState<Slide[]>(FALLBACK_SLIDES);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const slideshowTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const sliderRef = useRef<HTMLDivElement>(null);
  const [sliderAtStart, setSliderAtStart] = useState(true);
  const [sliderAtEnd, setSliderAtEnd] = useState(false);

  // Load real artworks from API, keep fallback while loading
  useEffect(() => {
    fetchWithAuth('/api/artworks?limit=20')
      .then(r => r.json())
      .then(data => {
        const arr: any[] = Array.isArray(data) ? data : (data.artworks ?? []);
        const list: Slide[] = arr
          .filter((a: any) => a.image_url || a.thumbnail_url)
          .sort(() => Math.random() - 0.5)
          .slice(0, 10)
          .map((a: any) => ({
            title: a.title || 'Произведение',
            artist: a.artist_name || a.artist || 'Автор',
            image_url: a.image_url || a.thumbnail_url,
          }));
        if (list.length >= 2) setSlides(list);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  // Slideshow timer
  const startTimer = useCallback((count: number) => {
    if (slideshowTimer.current) clearInterval(slideshowTimer.current);
    slideshowTimer.current = setInterval(() => {
      setCurrentSlide(i => (i + 1) % count);
    }, 5000);
  }, []);

  useEffect(() => {
    if (slides.length > 1) startTimer(slides.length);
    return () => { if (slideshowTimer.current) clearInterval(slideshowTimer.current); };
  }, [slides, startTimer]);

  const goToSlide = (i: number) => {
    setCurrentSlide(i);
    if (slides.length > 1) startTimer(slides.length);
  };

  // Slider scroll
  const scrollSlider = (dir: 'left' | 'right') => {
    sliderRef.current?.scrollBy({ left: dir === 'left' ? -344 : 344, behavior: 'smooth' });
  };
  const onSliderScroll = () => {
    if (!sliderRef.current) return;
    setSliderAtStart(sliderRef.current.scrollLeft <= 4);
    setSliderAtEnd(sliderRef.current.scrollLeft >= sliderRef.current.scrollWidth - sliderRef.current.clientWidth - 10);
  };

  const activeSlide = slides[currentSlide];

  return (
    <div>

      {/* ══════════════════════════════════════════════
          1. HERO SLIDESHOW
      ══════════════════════════════════════════════ */}
      <div
        className="relative bg-gray-900"
        style={{ height: 'clamp(220px, 48vw, 520px)' }}
      >
        {/* Background slides — CSS background-image (matches HTML original) */}
        {slides.map((slide, i) => (
          <div
            key={`${slide.image_url}-${i}`}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `url('${slide.image_url}')`,
              backgroundSize: 'contain',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              opacity: i === currentSlide ? 1 : 0,
              transition: 'opacity 1s ease-in-out',
              zIndex: 0,
            }}
          />
        ))}

        {/* Gradient overlay — same as HTML original */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to bottom, rgba(17,24,39,0.08), rgba(17,24,39,0.2))',
            zIndex: 1,
            pointerEvents: 'none',
          }}
        />

        {/* Slide dots (bottom-right) */}
        {slides.length > 1 && (
          <div
            className="absolute bottom-4 right-6 flex gap-2"
            style={{ zIndex: 3 }}
          >
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => goToSlide(i)}
                className={`rounded-full transition-all duration-300 ${
                  i === currentSlide
                    ? 'w-6 h-2.5 bg-white shadow'
                    : 'w-2.5 h-2.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════
          2. GALLERY INFO BAR
      ══════════════════════════════════════════════ */}
      <div className="bg-white border-b border-gray-100 py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center gap-4">
          {activeSlide && (
            <p className="flex max-w-[calc(100%-2rem)] min-w-0 items-center gap-2 text-indigo-700 text-sm font-medium bg-indigo-50 px-4 py-1.5 rounded-full border border-indigo-100">
              <MapPin className="h-3.5 w-3.5 text-indigo-400 flex-shrink-0" />
              <span className="min-w-0 truncate max-w-xs">{activeSlide.title} — {activeSlide.artist}</span>
            </p>
          )}
          {!loaded && (
            <div className="h-8 w-48 bg-gray-100 rounded-full animate-pulse" />
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          3. FEATURES SLIDER
      ══════════════════════════════════════════════ */}
      <section className="bg-white border-b border-gray-100 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative">
            {/* Left arrow */}
            <button
              onClick={() => scrollSlider('left')}
              disabled={sliderAtStart}
              className={`hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white shadow-md border border-gray-100 items-center justify-center transition-all ${sliderAtStart ? 'opacity-25 cursor-default' : 'hover:shadow-lg hover:scale-105'}`}
            >
              <ChevronLeft className="h-5 w-5 text-gray-700" />
            </button>

            {/* Right arrow */}
            <button
              onClick={() => scrollSlider('right')}
              disabled={sliderAtEnd}
              className={`hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white shadow-md border border-gray-100 items-center justify-center transition-all ${sliderAtEnd ? 'opacity-25 cursor-default' : 'hover:shadow-lg hover:scale-105'}`}
            >
              <ChevronRight className="h-5 w-5 text-gray-700" />
            </button>

            {/* Scrollable cards */}
            <div
              ref={sliderRef}
              onScroll={onSliderScroll}
              className="flex gap-5 overflow-x-auto pb-2 scroll-smooth"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
            >
              {FEATURES.map(f => (
                <div
                  key={f.title}
                  className="flex-none w-72 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200 p-5"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${f.color}`}>
                      <f.icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-gray-900 text-sm">{f.title}</h3>
                  </div>
                  <p className="text-gray-500 text-xs leading-relaxed mb-4">{f.desc}</p>
                  <div className="flex items-center justify-between text-xs text-gray-400 pt-3 border-t border-gray-50">
                    <span className="flex items-center gap-1">
                      <f.meta1.icon className="h-3 w-3" />
                      {f.meta1.text}
                    </span>
                    <span className="flex items-center gap-1">
                      <f.meta2.icon className="h-3 w-3" />
                      {f.meta2.text}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>


    </div>
  );
};

export default HomePage;
