import React from 'react';
import { Navigate } from 'react-router-dom';

// Старый экран вызывал несовместимые API и мог показывать фиктивную публикацию.
// Основной кабинет сотрудника — единственный поддерживаемый вход.
const StaffDashboardPage: React.FC = () => <Navigate to="/staff" replace />;

export default StaffDashboardPage;
