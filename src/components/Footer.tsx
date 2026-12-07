const YEAR = new Date().getFullYear()

export default function Footer({ className }: { className?: string }) {
  return (
    <footer className={className ? `footer ${className}` : 'footer'}>
      <span>© {YEAR} Sudo Secret</span>
    </footer>
  )
}
