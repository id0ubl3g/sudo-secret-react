import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import Modal from '../components/Modal'
import { AlertIcon, CheckIcon, CloseIcon } from '../components/icons'

type ToastKind = 'success' | 'error'
type Toast = { id: number; kind: ToastKind; message: string }
type ConfirmOptions = { title: string; message: string; confirmLabel?: string; danger?: boolean }
type ConfirmState = ConfirmOptions & { resolve: (value: boolean) => void }

type FeedbackState = {
  notify: (message: string, kind?: ToastKind) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const FeedbackContext = createContext<FeedbackState | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current.slice(-2), { id, kind, message }])
    setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 4000)
  }, [dismiss])

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    setConfirmState({ ...options, resolve })
  }), [])

  function closeConfirm(result: boolean) {
    confirmState?.resolve(result)
    setConfirmState(null)
  }

  const value = useMemo(() => ({ notify, confirm }), [notify, confirm])

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            {toast.kind === 'success' ? <CheckIcon size={18} /> : <AlertIcon size={18} />}
            <span>{toast.message}</span>
            <button className="icon-btn icon-btn-sm" onClick={() => dismiss(toast.id)} aria-label="Fechar"><CloseIcon size={16} /></button>
          </div>
        ))}
      </div>
      {confirmState && (
        <Modal
          title={confirmState.title}
          size="sm"
          onClose={() => closeConfirm(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => closeConfirm(false)}>Cancelar</button>
              <button className={confirmState.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => closeConfirm(true)} autoFocus>
                {confirmState.confirmLabel ?? 'Confirmar'}
              </button>
            </>
          }
        >
          <p className="text-secondary">{confirmState.message}</p>
        </Modal>
      )}
    </FeedbackContext.Provider>
  )
}

export function useFeedback(): FeedbackState {
  const context = useContext(FeedbackContext)

  if (!context) {
    throw new Error('useFeedback must be used within FeedbackProvider')
  }

  return context
}
