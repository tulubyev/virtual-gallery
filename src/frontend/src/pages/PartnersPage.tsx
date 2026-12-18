import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, GalleryVerticalEnd, ImagePlus, Landmark, UsersRound } from 'lucide-react';

const options = [
  { icon: Landmark, title: 'Музеям и галереям', text: 'Представьте часть собрания или тематическую выставку посетителям, которые не могут приехать лично.' },
  { icon: GalleryVerticalEnd, title: 'Частным коллекционерам', text: 'Подготовьте цифровую экспозицию для знакомства с коллекцией и её историей.' },
  { icon: UsersRound, title: 'Художникам и кураторам', text: 'Соберите произведения в виртуальных залах и расскажите о них аудитории.' },
];
const steps = [
  { icon: ImagePlus, title: 'Отбор материалов', text: 'Вместе определяем произведения, изображения и сведения, которые вы готовы предоставить.' },
  { icon: BookOpen, title: 'Подготовка выставки', text: 'Помогаем с карточками, описаниями и размещением работ в виртуальных залах.' },
  { icon: GalleryVerticalEnd, title: 'Показ и сопровождение', text: 'Проверяем экспозицию и обсуждаем формат её представления посетителям.' },
];
const PartnersPage: React.FC = () => <div className="min-h-screen bg-stone-50 text-slate-900">
  <section className="bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Музеям · коллекционерам · художникам</p><h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight sm:text-5xl">Ваша коллекция в виртуальном пространстве</h1><p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200">Помогаем представить произведения искусства в виртуальной галерее: от подготовки материалов до организации экспозиции.</p><Link to="/galleries" className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-indigo-50">Посмотреть галерею <ArrowRight className="h-4 w-4" /></Link></div>
  </section>
  <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6"><h2 className="text-2xl font-semibold">Для кого</h2><div className="mt-5 grid gap-4 md:grid-cols-3">{options.map(({icon: Icon,title,text}) => <article key={title} className="rounded-2xl border border-stone-200 bg-white p-5"><Icon className="h-6 w-6 text-indigo-600" /><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p></article>)}</div></section>
  <section className="bg-white"><div className="mx-auto max-w-6xl px-4 py-10 sm:px-6"><h2 className="text-2xl font-semibold">Как подготовить экспозицию</h2><div className="mt-5 grid gap-4 md:grid-cols-3">{steps.map(({icon: Icon,title,text},i) => <article key={title} className="rounded-2xl bg-stone-50 p-5"><div className="flex items-center justify-between"><Icon className="h-6 w-6 text-indigo-600" /><span className="text-sm font-semibold text-slate-400">0{i+1}</span></div><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p></article>)}</div></div></section>
  <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6"><div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-6"><h2 className="text-xl font-semibold">Начнём с пилотной выставки</h2><p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700">Объём работ и стоимость определяются индивидуально: они зависят от количества произведений, готовности изображений и описаний и необходимого сопровождения. Формат и права на использование материалов согласовываются перед началом проекта.</p><a href="mailto:alt@virtgal.ru?subject=%D0%92%D0%B8%D1%80%D1%82%D1%83%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F%20%D0%B2%D1%8B%D1%81%D1%82%D0%B0%D0%B2%D0%BA%D0%B0" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-700 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-800">Обсудить выставку <ArrowRight className="h-4 w-4" /></a><p className="mt-3 text-sm text-slate-600">Напишите нам: <a className="font-medium text-indigo-700 underline" href="mailto:alt@virtgal.ru">alt@virtgal.ru</a></p></div></section>
</div>;
export default PartnersPage;
