import React from 'react';
import { Navigate } from 'react-router-dom';

// Старый экран использовал неподключённые API и скрывал ошибки загрузки.
// Проверка карточек ведётся через актуальный кабинет карточек.
const CuratorReviewPage: React.FC = () => <Navigate to="/cards" replace />;

export default CuratorReviewPage;
