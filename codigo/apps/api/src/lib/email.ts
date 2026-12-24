import { Resend } from 'resend'
import { Sentry } from './sentry'

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null

const FROM = 'Brain Master <notificacoes@brainmaster.app>'
const APP_URL = process.env.APP_URL ?? 'https://brain-master-delta.vercel.app'

type EmailPayload = Parameters<Resend['emails']['send']>[0]

/**
 * Caixa de saída dos TESTES (NODE_ENV=test): os e-mails ficam em memória para
 * os testes lerem o link. Nunca é usada fora de teste.
 */
export const caixaDeSaidaTeste: Array<{ para: string; assunto: string; html: string }> = []

async function enviar(payload: EmailPayload) {
  if (process.env.NODE_ENV === 'test') {
    const para = Array.isArray(payload.to) ? payload.to.join(',') : String(payload.to)
    caixaDeSaidaTeste.push({ para, assunto: String(payload.subject), html: String(payload.html ?? '') })
    return
  }
  if (!resend) {
    // Sem provedor configurado: nada é enviado. Em desenvolvimento, avisa sem
    // registrar o conteúdo (links de convite/recuperação são credenciais).
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[email] RESEND_API_KEY ausente — e-mail "${String(payload.subject)}" NÃO enviado.`)
    }
    return
  }
  try {
    await resend.emails.send(payload)
  } catch (err) {
    Sentry.captureException(err)
  }
}

/** Escapa texto do usuário antes de pôr no HTML do e-mail. */
export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}

function moldura(titulo: string, corpo: string): string {
  return `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#18181b">
    <h2 style="margin:0 0 12px">${titulo}</h2>${corpo}
    <p style="color:#71717a;font-size:12px;margin-top:28px">Brain Master · Se você não esperava esta mensagem, ignore-a.</p></div>`
}

function botao(href: string, rotulo: string): string {
  return `<p style="margin:24px 0"><a href="${href}" style="background:#18181b;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600">${rotulo}</a></p>`
}

export async function emailRecuperacaoSenha(params: { para: string; nome: string; token: string; validadeMinutos: number }) {
  const link = `${APP_URL}/redefinir-senha?token=${encodeURIComponent(params.token)}`
  await enviar({
    from: FROM,
    to: params.para,
    subject: 'Redefinição de senha — Brain Master',
    html: moldura(
      'Redefinir sua senha',
      `<p>Olá, ${escaparHtml(params.nome)}.</p><p>Recebemos um pedido para redefinir a senha da sua conta.</p>${botao(link, 'Criar nova senha')}<p style="color:#52525b;font-size:14px">O link vale por ${params.validadeMinutos} minutos e só pode ser usado uma vez. Ao trocar a senha, todas as sessões abertas são encerradas.</p>`,
    ),
  })
}

export async function emailConvite(params: { para: string; empresa: string; perfil: string; convidadoPor: string; token: string; validadeDias: number }) {
  const link = `${APP_URL}/convite?token=${encodeURIComponent(params.token)}`
  await enviar({
    from: FROM,
    to: params.para,
    subject: `Convite para ${params.empresa} — Brain Master`,
    html: moldura(
      'Você foi convidado',
      `<p>${escaparHtml(params.convidadoPor)} convidou você para acessar <strong>${escaparHtml(params.empresa)}</strong> no Brain Master com o perfil <strong>${escaparHtml(params.perfil)}</strong>.</p>${botao(link, 'Aceitar convite')}<p style="color:#52525b;font-size:14px">O convite vale por ${params.validadeDias} dias.</p>`,
    ),
  })
}

export async function emailMedicaoRegistrada(params: {
  gestorEmail: string
  gestorNome: string
  funcionarioNome: string
  obraNome: string
  servicoNome: string
  quantidade: number
  unidade: string
  obraId: string
}) {
  await enviar({
    from: FROM,
    to: params.gestorEmail,
    subject: `Nova medição aguardando aprovação — ${params.obraNome}`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px">
        <h2 style="color:#1e293b;margin-bottom:4px">Nova medição para aprovar</h2>
        <p style="color:#64748b;margin-top:0">Obra: <strong>${params.obraNome}</strong></p>

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:20px 0">
          <p style="margin:0 0 8px;color:#334155"><strong>Funcionário:</strong> ${params.funcionarioNome}</p>
          <p style="margin:0 0 8px;color:#334155"><strong>Serviço:</strong> ${params.servicoNome}</p>
          <p style="margin:0;color:#334155"><strong>Quantidade:</strong> ${params.quantidade} ${params.unidade}</p>
        </div>

        <a href="${APP_URL}/obras/${params.obraId}/medicoes"
          style="display:inline-block;background:#4f46e5;color:white;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:600">
          Ver e aprovar medição
        </a>

        <p style="color:#94a3b8;font-size:12px;margin-top:24px">
          Brain Master — Gestão de obras
        </p>
      </div>
    `,
  })
}

export async function emailPagamentoRealizado(params: {
  gestorEmail: string
  gestorNome: string
  funcionarioNome: string
  obraNome: string
  valorTotal: number
  periodo: string
}) {
  const valor = params.valorTotal.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })

  await enviar({
    from: FROM,
    to: params.gestorEmail,
    subject: `Pagamento registrado — ${params.funcionarioNome}`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px">
        <h2 style="color:#1e293b;margin-bottom:4px">Pagamento registrado com sucesso</h2>
        <p style="color:#64748b;margin-top:0">Obra: <strong>${params.obraNome}</strong></p>

        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0">
          <p style="margin:0 0 8px;color:#334155"><strong>Funcionário:</strong> ${params.funcionarioNome}</p>
          <p style="margin:0 0 8px;color:#334155"><strong>Período:</strong> ${params.periodo}</p>
          <p style="margin:0;color:#15803d;font-size:20px;font-weight:700">${valor}</p>
        </div>

        <p style="color:#94a3b8;font-size:12px;margin-top:24px">
          Brain Master — Gestão de obras
        </p>
      </div>
    `,
  })
}
