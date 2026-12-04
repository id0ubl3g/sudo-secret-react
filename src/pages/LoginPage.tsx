import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../lib/auth'
import { ApiError } from '../lib/api'
import { loadGoogleIdentity } from '../lib/google'
import { AlertIcon, BrandMark, CheckIcon, HistoryIcon, KeyIcon, UsersIcon } from '../components/icons'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

export default function LoginPage() {
  const { signIn } = useAuth()
  const buttonRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(CLIENT_ID ? null : 'VITE_GOOGLE_CLIENT_ID não configurado.')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<'access_requested' | 'approval_pending' | null>(null)

  useEffect(() => {
    if (!CLIENT_ID) {
      return
    }

    let active = true

    loadGoogleIdentity()
      .then((google) => {
        if (!active || !buttonRef.current) {
          return
        }

        google.accounts.id.initialize({
          client_id: CLIENT_ID,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
          callback: async ({ credential }) => {
            setBusy(true)
            setError(null)
            setPending(null)

            try {
              await signIn(credential)
            } catch (caught) {
              if (caught instanceof ApiError && (caught.code === 'access_requested' || caught.code === 'approval_pending')) {
                setPending(caught.code)
              } else {
                setError(caught instanceof Error ? caught.message : 'Falha na autenticação')
              }
            } finally {
              setBusy(false)
            }
          }
        })

        google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin',
          shape: 'pill',
          locale: 'pt-BR',
          width: 240
        })
      })
      .catch((caught: Error) => setError(caught.message))

    return () => {
      active = false
    }
  }, [signIn])

  return (
    <main className="login">
      <div className="login-shell">
      <aside className="login-banner">
        <div className="login-banner-brand">
          <BrandMark size={28} />
          <span>Sudo Secret</span>
        </div>
        <div className="login-banner-body">
          <h2>As credenciais da sua equipe, em um só lugar.</h2>
          <p>Compartilhe acessos com segurança, saiba quem usou cada senha e controle quem entra.</p>
          <ul className="login-features">
            <li><span className="feature-icon feature-blue"><KeyIcon size={18} /></span>Senhas criptografadas e reveladas só quando necessário</li>
            <li><span className="feature-icon feature-green"><UsersIcon size={18} /></span>Acesso liberado por um administrador</li>
            <li><span className="feature-icon feature-yellow"><HistoryIcon size={18} /></span>Histórico completo de cada alteração</li>
          </ul>
        </div>
        <div className="login-banner-colors" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
      </aside>

      <section className="login-panel">
        <div className="login-card">
          <BrandMark size={40} />
          {pending === 'access_requested' ? (
            <div className="login-heading">
              <span className="requested-icon"><CheckIcon size={22} /></span>
              <h1>Acesso solicitado</h1>
              <p className="text-secondary">Sua solicitação foi enviada aos administradores. Assim que for aprovada, é só entrar novamente.</p>
            </div>
          ) : pending === 'approval_pending' ? (
            <div className="login-heading">
              <span className="pending-icon"><HistoryIcon size={22} /></span>
              <h1>Aguardando aprovação</h1>
              <p className="text-secondary">Sua solicitação de acesso ainda não foi aprovada. Assim que um administrador liberar, é só entrar novamente.</p>
            </div>
          ) : (
            <div className="login-heading">
              <h1>Entrar no Sudo Secret</h1>
            </div>
          )}
          <div className={busy ? 'google-button is-busy' : 'google-button'} ref={buttonRef} aria-busy={busy} />
          {busy && (
            <p className="login-status text-secondary text-sm">
              <span className="spinner spinner-sm" /> Validando identidade…
            </p>
          )}
          {error && (
            <p className="inline-alert" role="alert">
              <AlertIcon size={16} />
              {error}
            </p>
          )}
        </div>
      </section>
      </div>
      <footer className="login-footer text-tertiary text-xs">Sudo Secret · Cofre corporativo de credenciais</footer>
    </main>
  )
}
