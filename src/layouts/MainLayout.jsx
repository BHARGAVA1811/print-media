import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import Breadcrumb from './Breadcrumb';
import Footer from './Footer';
import ErrorBoundary from '../components/ErrorBoundary';
import PageLoader from '../components/PageLoader';
import './MainLayout.css';

export function MainLayout() {
  return (
    <div className="layout-main">
      <Sidebar />
      <div className="layout-main__shell">
        <Header />
        <div className="layout-main__breadcrumb-bar">
          <Breadcrumb />
        </div>
        <main className="layout-main__content">
          <ErrorBoundary>
            <Suspense fallback={<PageLoader label="Loading screen..." />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default MainLayout;
