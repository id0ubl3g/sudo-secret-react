type CredentialResponse = { credential: string }

type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string
        callback: (response: CredentialResponse) => void
        auto_select?: boolean
        cancel_on_tap_outside?: boolean
        use_fedcm_for_prompt?: boolean
      }) => void
      renderButton: (element: HTMLElement, options: Record<string, unknown>) => void
      disableAutoSelect: () => void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleIdentity
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client'
let scriptPromise: Promise<GoogleIdentity> | null = null

export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google)
  }

  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error('Google Identity Services indisponível')))
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Falha ao carregar o Google Identity Services'))
    }
    document.head.appendChild(script)
  })

  return scriptPromise
}

export function disableGoogleAutoSelect(): void {
  window.google?.accounts.id.disableAutoSelect()
}
