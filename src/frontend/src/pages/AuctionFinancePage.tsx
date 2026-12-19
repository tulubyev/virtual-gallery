import React from 'react';
import { Link } from 'react-router-dom';

const AuctionFinancePage: React.FC = () => (
  <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
    <div className="mx-auto max-w-3xl">
      <Link to="/auction" className="text-sm font-medium text-indigo-700 hover:underline">← К аукционам</Link>
      <h1 className="mt-5 text-3xl font-semibold text-slate-900">Задаток и расчёты</h1>
      <div className="mt-5 space-y-4 rounded-2xl border border-amber-200 bg-white p-5 text-sm leading-relaxed text-slate-700 sm:p-7">
        <p>Порядок внесения, возврата и зачёта обеспечения будет указан в утверждённых правилах и извещении конкретного аукциона.</p>
        <p>Автоматический приём и возврат платежей пока не подключены. Условия оплаты и расчётов находятся в разработке.</p>
        <p><Link to="/legal/auction-rules" className="font-medium text-indigo-700 underline">Правила аукциона</Link> доступны в редакции проекта.</p>
      </div>
    </div>
  </div>
);
export default AuctionFinancePage;
