import './globals.css'
export const metadata = {
  title: 'Tigre Financeiro',
  description: 'Organize despesas, parcelas e renda em um só lugar.',
  icons: { icon: '/favicon.svg', apple: '/tigre192.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Tigre', statusBarStyle: 'black' },
}
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0b0e' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
