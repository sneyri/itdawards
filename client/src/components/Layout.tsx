import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Header } from './Header'
import { PageLoadBoundary } from './PageLoadBoundary'
import { ScrollToTop } from './ScrollToTop'
import { ceremonyMode } from '../data/event'

export function Layout() {
  const { pathname } = useLocation()

  const isCeremonyHome = ceremonyMode && pathname === '/'

  return (
    <div className={isCeremonyHome ? 'site site--ceremony-home' : 'site'} id="top">
      <ScrollToTop />
      <a className="skip-link" href="#main">
        Перейти к содержанию
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <PageLoadBoundary key={pathname}>
          <Suspense fallback={<div className="container section" role="status">Загружаем страницу…</div>}>
            <Outlet />
          </Suspense>
        </PageLoadBoundary>
      </main>
      <Footer />
    </div>
  )
}
