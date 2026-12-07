// Tokens visuais do app. Mesma marca do web (codigo/apps/web/docs/design-system.md):
// zinc + laranja #f97316, DM Sans no corpo e Syne nos títulos.
// Contraste: texto escuro sobre o laranja (6,3:1). Branco sobre laranja reprova (2,8:1).

export const cor = {
  fundo: '#fafafa',
  superficie: '#ffffff',
  superficieAlt: '#f4f4f5',
  borda: '#e4e4e7',
  bordaForte: '#d4d4d8',

  tinta: '#09090b',
  texto: '#18181b',
  textoSec: '#52525b',
  textoTerc: '#71717a',
  textoInverso: '#fafafa',

  marca: '#f97316',
  marcaForte: '#ea580c',
  marcaTexto: '#c2410c',
  marcaSuave: '#ffedd5',
  marcaFundo: '#fff7ed',

  escuro: '#18181b',
  escuroProfundo: '#09090b',

  sucesso: '#047857',
  sucessoFundo: '#ecfdf5',
  alerta: '#92400e',
  alertaFundo: '#fffbeb',
  perigo: '#b91c1c',
  perigoFundo: '#fef2f2',
  info: '#075985',
  infoFundo: '#f0f9ff',
} as const

/** Paleta de gráficos validada (CVD) no web. */
export const corGrafico = ['#ea580c', '#2563eb', '#0d9488', '#c026d3', '#65a30d'] as const

export const fonte = {
  regular: 'DMSans_400Regular',
  media: 'DMSans_500Medium',
  semi: 'DMSans_600SemiBold',
  negrito: 'DMSans_700Bold',
  titulo: 'Syne_700Bold',
  tituloSemi: 'Syne_600SemiBold',
} as const

export const raio = { sm: 8, md: 12, lg: 16, xl: 20, pilula: 999 } as const

export const esp = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const

export const sombra = {
  cartao: {
    shadowColor: '#18181b',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  flutuante: {
    shadowColor: '#18181b',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const
