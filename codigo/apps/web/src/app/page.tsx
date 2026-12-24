import { redirect } from 'next/navigation'

// A página comercial fica no site institucional. O app abre direto no acesso.
export default function Home() {
  redirect('/login')
}
