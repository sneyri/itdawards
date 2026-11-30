import { lazy, Suspense } from 'react'
import type { ComponentType } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Location } from 'react-router-dom'
import { Layout } from './components/Layout'
import { PageLoadBoundary } from './components/PageLoadBoundary'
import { SecretGames } from './components/SecretGames'
import { NotFound } from './pages/NotFound'

import { category, home, myVotes, nominations, questions, signIn } from './lib/pageModules'

function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  return lazy(() => new Promise<{ default: ComponentType<P> }>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Page module request timed out')), 15_000)
    void load().then((page) => resolve({ default: page }), reject)
      .finally(() => window.clearTimeout(timeout))
  }))
}

const CategoryDetail = lazyPage(() => category().then(({ CategoryDetail }) => CategoryDetail))
const Home = lazyPage(() => home().then(({ Home }) => Home))
const MyVotes = lazyPage(() => myVotes().then(({ MyVotes }) => MyVotes))
const Nominations = lazyPage(() => nominations().then(({ Nominations }) => Nominations))
const Questions = lazyPage(() => questions().then(({ Questions }) => Questions))
const SignIn = lazyPage(() => signIn().then(({ SignIn }) => SignIn))

export default function App() {
  const location = useLocation()
  const background = location.pathname === '/sign-in'
    ? (location.state as { backgroundLocation?: Location } | null)?.backgroundLocation
    : undefined

  return (
    <>
      <Routes location={background ?? location}>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="nominations" element={<Nominations />} />
          <Route path="nominations/:categoryId" element={<CategoryDetail />} />
          <Route path="questions" element={<Questions />} />
          <Route path="about" element={<Navigate to="/questions" replace />} />
          <Route path="my-votes" element={<MyVotes />} />
          <Route path="sign-in" element={<SignIn />} />
          <Route path="auth/login" element={<SignIn />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      {background && <PageLoadBoundary><Suspense fallback={null}><SignIn modal /></Suspense></PageLoadBoundary>}
      <SecretGames />
    </>
  )
}
