import { Component } from 'react'
import type { ReactNode } from 'react'

export class PageLoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="container section">
        <div className="empty-state" role="alert">
          <h2>Не удалось открыть страницу</h2>
          <p>Проверьте подключение и попробуйте ещё раз.</p>
          <button type="button" className="button button--gold" onClick={() => window.location.reload()}>
            Повторить
          </button>
        </div>
      </div>
    )
  }
}
