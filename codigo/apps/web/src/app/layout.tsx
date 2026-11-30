import type { Metadata } from 'next'
import { DM_Sans, Syne } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/Providers'

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-sans' })
const syne = Syne({ subsets: ['latin'], variable: '--font-display', weight: ['600', '700'] })

export const metadata: Metadata = {
  title: { default: 'Brain Master', template: '%s · Brain Master' },
  description: 'Gestão de obras: medição de produção, pagamentos e equipes.',
  // Entrega 1 (demonstração com dados fictícios): fora dos buscadores. Rever na Entrega 2.
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${dmSans.variable} ${syne.variable}`}>
      <body className="font-sans bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
