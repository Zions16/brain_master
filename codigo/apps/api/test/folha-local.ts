import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { readFileSync, readdirSync } from 'node:fs'

async function teste() {
  const secret = randomBytes(48).toString('hex')
  const nome = 'bm-rest-' + randomBytes(5).toString('hex')
  const host = 'http://127.0.0.1:55489'
  const env = { ...process.env, PGRST_JWT_SECRET: secret, PGPASSWORD: '' }
  const docker = (...args: string[]) =>
    execFileSync('docker', args, {
      encoding: 'utf8',
      env,
    }).trim()
  const db = 'supabase_db_brain-master-local'
  env.PGPASSWORD = docker('exec', db, 'printenv', 'POSTGRES_PASSWORD')
  const base = 'bm_teste_' + randomBytes(8).toString('hex')
  const raiz = '../../../supabase/'
  const scripts = readdirSync(raiz + 'migrations')
    .filter((x) => x.endsWith('.sql'))
    .sort()
  const auth = docker(
    'exec',
    db,
    'pg_dump',
    '-U',
    'postgres',
    '--schema-only',
    '--no-owner',
    '--no-privileges',
    '-n',
    'auth',
    'postgres'
  )
  const sql = [
    'create schema extensions; create extension pgcrypto schema extensions;',
    'grant usage on schema public to service_role, authenticated, anon;',
    'alter default privileges in schema public grant all on tables to service_role;',
    auth,
    'set search_path=public,extensions;',
    ...scripts.map((x) => readFileSync(raiz + 'migrations/' + x, 'utf8')),
    readFileSync(raiz + 'seeds/seed_teste.sql', 'utf8'),
  ].join('\n')
  docker('exec', db, 'createdb', '-U', 'postgres', '-T', 'template0', base)
  try {
    execFileSync('docker', ['exec', '-i', db, 'psql', '-Xq', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-d', base], {
      input: sql,
      stdio: ['pipe', 'ignore', 'pipe'],
    })
    console.log(scripts.length, 'migrations executadas')
    const empresa_id = 'a0000000-0000-4000-8000-000000000001'
    const id = 'a0000000-0000-4000-8000-000000000011'
    const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url')
    const token =
      encode({ alg: 'HS256', typ: 'JWT' }) +
      '.' +
      encode({
        role: 'service_role',
        exp: Math.floor(Date.now() / 1000) + (process.env.BM_EQUIPE_WEB === '1' ? 600 : 180),
      })
    process.env.SUPABASE_SERVICE_KEY = token + '.' + createHmac('sha256', secret).update(token).digest('base64url')
    process.env.SUPABASE_URL = host
    docker(
      'run',
      '-d',
      '--name',
      nome,
      '--network',
      'supabase_network_brain-master-local',
      '-p',
      '127.0.0.1:55489:3000',
      '-e',
      'PGPASSWORD',
      '-e',
      'PGRST_JWT_SECRET',
      '-e',
      'PGRST_DB_URI=postgres://authenticator@' + db + ':5432/' + base,
      'public.ecr.aws/supabase/postgrest:v14.10'
    )
    try {
      for (let n = 0; n < 30; n++) {
        if (
          await fetch(host + '/folha_lote')
            .then((r) => r.status === 401)
            .catch(() => false)
        )
          break
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
      assert.equal((await fetch(host + '/folha_lote')).status, 401)
      // A instância isolada não tem o gateway Kong que remove /rest/v1.
      const http = globalThis.fetch
      globalThis.fetch = (url, options) => {
        const target = String(url)
        if (!target.startsWith(host + '/rest/v1/')) throw new Error('Destino externo bloqueado')
        return http(target.replace('/rest/v1/', '/'), options)
      }
      process.env.NODE_ENV = 'test'
      process.env.FOLHA_CHAVE_V1 = randomBytes(32).toString('hex')
      const { buildApp } = await import('../src/app')
      const { criarSessao, revogarSessao } = await import('../src/lib/sessao')
      const app = await buildApp()
      await app.ready()
      const { sessaoId: sid } = await criarSessao({ tipo: 'usuario', id, empresaId: empresa_id })
      const headers = { authorization: 'Bearer ' + app.jwt.sign({ sid, sub: id, empresa_id, tipo: 'usuario' }) }
      if (process.env.BM_EQUIPE_WEB === '1') {
        const { chromium } = await import('@playwright/test')
        const navegador = await chromium.launch()
        try {
          await app.listen({ host: '127.0.0.1', port: 3469 })
          const pagina = await navegador.newPage({ viewport: { width: 412, height: 880 } })
          pagina.setDefaultTimeout(60000)
          const urlLocal = 'http://localhost:3468'
          await pagina
            .context()
            .addCookies([{ name: 'bm_access', value: headers.authorization.slice(7), url: urlLocal, httpOnly: true }])
          await pagina.route('**/*', (route) =>
            new URL(route.request().url()).origin === urlLocal ? route.continue() : route.abort()
          )
          pagina.on('response', (r) => {
            if (r.status() >= 400) console.log('HTTP', r.status(), new URL(r.url()).pathname)
          })
          pagina.on('pageerror', (e) => console.log('Falha no navegador', e.name, e.message.slice(0, 100)))
          pagina.on('request', (r) => {
            const caminho = new URL(r.url()).pathname
            if (caminho.startsWith('/api/')) console.log(r.method(), caminho)
          })
          if (process.env.BM_FOLHA_WEB === '1') {
            await pagina.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'))
            await pagina.goto(urlLocal + '/financeiro/pagamentos')
            const botao = (name: string) => pagina.getByRole('button', { name, exact: true }).click()
            await botao('Consultar prévia')
            await pagina.getByText('Nenhuma medição disponível para fechar.').waitFor()
            await botao('Mês anterior')
            await pagina.getByLabel('Periodicidade',{exact:true}).selectOption('semanal')
            await botao('Consultar prévia')
            await pagina.getByText('Bruto do lote · R$ 420,00').waitFor()
            await botao('Confirmar fechamento')
            await pagina.getByText(/Lote fechado ·/).waitFor()
            await pagina.reload()
            await pagina.getByText('R$ 420,00', { exact: true }).waitFor()
            assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
            await pagina.getByText('02/11/2026 a 08/11/2026', {exact:true}).waitFor()
            console.log('OK prévia vazia, lote de novembro e histórico persistente')
            const baseFolha = '/api/v1/relatorios/folha'
            const fechado = (await app.inject({ headers, url: baseFolha + '/lotes' })).json().data.lotes[0]
            const detalhe = (await app.inject({ headers, url: baseFolha + '/lotes/' + fechado.id })).json().data
            const pessoas = detalhe.previa.funcionarios
            await botao('Conferir lote')
            const cadastrar = async (titulo:string, numero:string, duplicada=false) => {
              await botao('Cadastrar '+titulo.toLowerCase())
              await pagina.getByLabel('Buscar instituição por nome, código ou ISPB').fill('00000000')
              await pagina.getByRole('combobox',{name:'Instituição',exact:true}).selectOption('00000000',{timeout:8000})
              await pagina.getByLabel('Agência').fill('0001')
              await pagina.getByLabel('Número da conta').fill(numero)
              await pagina.getByLabel('Dígito').fill('0')
              if(numero==='00004560'){
                await pagina.getByRole('combobox',{name:'Tipo de chave Pix'}).selectOption('E-mail')
                await pagina.getByLabel('Chave Pix',{exact:true}).fill('teste@example.org')
              }
              await botao('Salvar conta')
              if(duplicada){
                await pagina.getByText('Conta ou chave Pix já cadastrada.').waitFor()
                await botao('Cancelar cadastro')
              }
              const campo=pagina.getByRole('combobox',{name:titulo,exact:true})
              await campo.waitFor()
              assert.ok((await campo.locator('option:checked').innerText()).includes('final '+numero.slice(-2)))
              assert.ok(!(await campo.innerText()).includes(numero))
            }
            await cadastrar('Conta da empresa','00004560')
            await cadastrar('Conta da empresa','00004560',true)
            await cadastrar('Conta da empresa','00005560')
            for (const [i,p] of pessoas.entries()) await cadastrar('Conta de '+p.nome,'0000456'+(i+1))
            await pagina.getByLabel('Outros descontos (R$)').first().fill('0,10')
            await pagina.getByLabel('Adiantamento (R$)').first().fill('20,20')
            await botao('Conferir líquido')
            await pagina.getByText(/Informe o motivo das deduções/).waitFor()
            await pagina.getByLabel('Motivo das deduções').first().fill('Vale e refeição')
            await botao('Conferir líquido')
            await pagina.getByText('Líquido do lote · R$ 399,70').waitFor()
            await pagina.getByLabel('Adiantamento (R$)').first().fill('20,21')
            assert.equal(await pagina.getByText('Confirmar aprovação da folha').count(), 0)
            await botao('Conferir líquido')
            await pagina.getByText('Líquido do lote · R$ 399,69').waitFor()
            await botao('Confirmar aprovação da folha')
            await pagina.getByText(/Folha aprovada ·/).waitFor()
            await pagina.reload()
            await botao('Conferir lote')
            await pagina.getByText('Líquido do lote · R$ 399,69').waitFor()
            await pagina.getByText('Vale e refeição').waitFor()
            assert.equal(await pagina.getByText('Confirmar aprovação da folha').count(), 0)
            assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
            console.log('OK desconto, adiantamento, revisão invalidada e aprovação persistente')
            const baixar = async (name: string) => {
              const [arquivo] = await Promise.all([pagina.waitForEvent('download'), pagina.getByRole('button', { name }).first().click()])
              return readFileSync(await arquivo.path(), 'utf8')
            }
            const relatorio = await baixar('Baixar relatório')
            assert(relatorio.includes('Líquido R$ 399,69'))
            assert(!relatorio.includes('0000456'))
            const individual = await baixar('Baixar demonstrativo')
            assert(individual.includes(pessoas[0].nome))
            assert(!individual.includes(pessoas[1].nome))
            console.log('OK relatório e demonstrativo individual')
            await pagina.route('**/simulacao', async route => {
              await route.fetch()
              await route.abort()
            }, { times: 1 })
            await botao('Simular remessa')
            await pagina.getByText(/Não foi possível atualizar a simulação/).waitFor()
            await pagina.reload()
            await botao('Conferir lote')
            await pagina.getByText(/Retorno simulado · pendente/).first().waitFor()
            await pagina.getByRole('button',{name:'Simular aceite'}).first().click()
            await pagina.getByText(/Retorno simulado · aceito/).waitFor()
            await botao('Simular rejeição')
            await pagina.getByText(/Retorno simulado · rejeitado/).waitFor()
            await botao('Reabrir conferência')
            await botao('Confirmar reversão')
            await pagina.getByText(/Descreva a reversão/).waitFor()
            await pagina.getByLabel('Motivo da reversão').fill('Retificar desconto do vale')
            await botao('Confirmar reversão')
            await pagina.getByText(/Aprovação revertida em/).waitFor()
            await pagina.reload()
            await botao('Conferir lote')
            await pagina.getByText(/Retificar desconto do vale/).waitFor()
            await pagina.getByText('Conferir líquido').waitFor()
            console.log('OK reabertura com motivo após recarga')
            return
          }
          if (process.env.BM_PESSOAL_WEB === '1') {
            const sub = id.slice(0, -2) + '31'
            const sessao = await criarSessao({ tipo: 'funcionario', id: sub, empresaId: empresa_id })
            const value = app.jwt.sign({ sid: sessao.sessaoId, sub, empresa_id, tipo: 'funcionario' })
            await pagina.context().addCookies([{ name: 'bm_access', value, url: urlLocal, httpOnly: true }])
            await pagina.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'))
            await pagina.goto(urlLocal + '/minha-producao')
            await pagina.getByText('Nenhuma medição neste mês.').waitFor()
            await pagina.getByText('Mês anterior').click()
            await pagina.getByText('Produção aprovada · R$ 280,00').waitFor()
            await pagina.getByText('Aguardando aprovação · R$ 224,00').first().waitFor()
            await pagina.getByText('Alvenaria (TESTE) · 10 M2').waitFor()
            assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
            await pagina.getByText('Mês anterior').click()
            await pagina.getByText('Valor bruto · R$ 500,00').waitFor()
            await pagina.getByText('Realizado 01/11/2026').waitFor()
            console.log('OK produção pessoal, meses e pagamentos')
            return
          }
          if (process.env.BM_PAINEL_WEB === '1') {
            const sub = id.slice(0, -2) + '12'
            const sessao = await criarSessao({ tipo: 'usuario', id: sub, empresaId: empresa_id })
            const value = app.jwt.sign({ sid: sessao.sessaoId, sub, empresa_id, tipo: 'usuario' })
            await pagina.context().addCookies([{ name: 'bm_access', value, url: urlLocal, httpOnly: true }])
            await pagina.goto(urlLocal + '/engenheiro')
            await pagina.getByText('Obra Alfa Norte (TESTE)', { exact: true }).waitFor()
            assert.equal(await pagina.getByText(/Alfa Sul|Beta/).count(), 0)
            await pagina.getByText('Produção aprovada por semana').waitFor()
            assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
            await pagina.getByRole('link', { name: 'Registrar medição' }).click()
            await pagina.getByRole('combobox', { name: 'Funcionário' }).waitFor()
            assert.equal(await pagina.getByRole('combobox', { name: 'Obra' }).inputValue(), id.slice(0, -2) + '21')
            console.log('OK painel do engenheiro e nova medição na obra vinculada')
            return
          }
          if(process.env.BM_OBRAS_WEB==='1'){
            await pagina.goto(urlLocal+'/obras')
            const clicar=(name:string)=>pagina.getByRole('button',{name,exact:true}).click()
            await clicar('Cadastrar obra')
            await pagina.getByLabel('Nome da obra').fill('Residencial das Flores')
            await pagina.getByLabel('Cidade', {exact:true}).fill('Recife')
            await pagina.getByLabel('Início (AAAA-MM-DD)').fill('2026-03-01')
            await pagina.getByLabel('Término previsto (AAAA-MM-DD)').fill('2026-02-01')
            await clicar('Salvar obra')
            await pagina.getByText('O término não pode ser anterior ao início.').waitFor()
            await pagina.getByLabel('Término previsto (AAAA-MM-DD)').fill('2026-04-01')
            await clicar('Salvar obra')
            const obra=pagina.locator('article').filter({hasText:'Residencial das Flores'})
            await obra.getByText('Editar obra').click()
            await pagina.getByLabel('Cidade', {exact:true}).fill('Olinda')
            await clicar('Salvar obra')
            await pagina.getByText('Obra salva.').waitFor()
            await pagina.reload()
            await obra.getByText('Ver detalhes').click()
            await obra.getByText('Cidade · Olinda').waitFor()
            assert(await pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            await pagina.goto(urlLocal+'/financeiro')
            const norteWeb=pagina.locator('article').filter({hasText:'Alfa Norte'})
            await norteWeb.getByText('R$ 420,00',{exact:true}).waitFor()
            await norteWeb.getByText('R$ 675,00',{exact:true}).waitFor()
            assert.equal(await pagina.getByText(/Obra Beta/).count(),0)
            assert(await pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            await clicar('Novo lançamento')
            await pagina.getByLabel('Descrição',{exact:true}).fill('Escritório teste')
            await pagina.getByLabel('Valor (R$)',{exact:true}).fill('12,34')
            await clicar('Salvar lançamento')
            await pagina.getByText('Escritório teste · R$ 12,34').waitFor()
            await clicar('Registrar baixa')
            await clicar('Confirmar baixa')
            await pagina.getByText(/^Paga 20/).waitFor()
            await pagina.reload()
            await pagina.getByText(/^Paga 20/).waitFor()
            assert(await pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            await pagina.getByText('Saídas consolidadas · R$ 512,34',{exact:true}).waitFor()
            await pagina.getByText('Pagos · R$ 12,34',{exact:true}).waitFor()
            await pagina.getByText('Resultado antes dos impostos · R$ 242,66',{exact:true}).waitFor()
            assert(await pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            await pagina.getByText('Impostos — não lançados',{exact:true}).waitFor()
            await clicar('Novo lançamento')
            await pagina.getByRole('combobox',{name:'Categoria',exact:true}).selectOption('imposto')
            await pagina.getByLabel('Descrição',{exact:true}).fill('Tributo de teste')
            await pagina.getByLabel('Valor (R$)',{exact:true}).fill('10,00')
            await clicar('Salvar lançamento')
            await pagina.getByText('Resultado após impostos informados · R$ 232,66',{exact:true}).waitFor()
            await pagina.getByText('Saídas consolidadas · R$ 512,34',{exact:true}).waitFor()
            await pagina.getByLabel('Início do caixa').fill('2026-11-01')
            await pagina.getByLabel('Fim do caixa').fill('2026-11-01')
            await clicar('Aplicar período')
            await pagina.getByText('01/11/2026 a 01/11/2026',{exact:true}).waitFor()
            await clicar('Comparar com ano anterior')
            await pagina.getByText('01/11/2025 a 01/11/2025',{exact:true}).waitFor()
            await pagina.reload()
            await pagina.getByText('01/11/2025 a 01/11/2025',{exact:true}).waitFor()
            await pagina.getByText(/Folha · R\$ 500,00 · Saldo ·/).waitFor()
            assert(await pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            await pagina.getByLabel('Fim do caixa').fill('2026-11-30')
            await clicar('Aplicar período')
            await pagina.getByText('Receita medida · R$ 675,00',{exact:true}).waitFor()
            const painelPessoa=pagina.getByRole('combobox',{name:'Função da equipe'})
            await painelPessoa.selectOption('Pedreiro')
            await pagina.getByText('Contribuição · R$ 170,00',{exact:true}).waitFor()
            await pagina.getByText('Pago no período · R$ 500,00',{exact:true}).waitFor()
            const filtroObra=pagina.getByRole('combobox',{name:'Filtrar por obra'})
            await filtroObra.selectOption({label:'Obra Alfa Sul (TESTE)'})
            await pagina.getByText('Receita medida · R$ 0,00',{exact:true}).first().waitFor()
            await pagina.waitForURL(url => url.searchParams.get('obra') === id.slice(0,-2) + '22')
            await pagina.reload()
            await pagina.waitForFunction(() => document.querySelector<HTMLSelectElement>('[aria-label="Filtrar por obra"]')?.selectedOptions[0]?.text === 'Obra Alfa Sul (TESTE)')
            await pagina.getByText('Receita medida · R$ 675,00',{exact:true}).waitFor({state:'hidden'})
            await pagina.getByText('Nenhum contrato vigente ou encerrado no recorte.').waitFor()
            console.log('OK comparativo por datas na URL')
            console.log('OK lançamento, baixa persistente')
            console.log('OK criação, datas, edição e detalhe após recarga')
            return
          }
          await pagina.goto(urlLocal + '/aprovacoes')
          const decidirWeb = (name: string) => pagina.getByRole('button', { name, exact: true }).first().click()
          await decidirWeb('Aprovar')
          await decidirWeb('Confirmar aprovação')
          await pagina.getByText('Medição aprovada.', { exact: true }).waitFor()
          await decidirWeb('Rejeitar')
          await decidirWeb('Confirmar rejeição')
          await pagina.getByText(/Informe pelo menos 10 caracteres/).waitFor()
          await pagina.getByLabel('Motivo da rejeição').fill('Quantidade diferente do relatório')
          await decidirWeb('Confirmar rejeição')
          await pagina.getByText('Medição rejeitada.', { exact: true }).waitFor()
          await pagina.reload()
          await pagina.getByText('Nenhuma medição pendente.', { exact: true }).waitFor()
          console.log('OK aprovação, rejeição com motivo e fila persistente')
          if (process.env.BM_SO_APROVACOES === '1') return
          await pagina.goto(urlLocal + '/funcionarios')
          await pagina.getByRole('link', { name: 'Novo funcionário' }).click()
          await pagina.getByLabel('Nome completo').fill('Pessoa navegador')
          await pagina.getByLabel('Função', { exact: true }).fill('Pedreiro')
          await pagina.getByLabel('Valor base (R$)').fill('73,51')
          await pagina.getByRole('button', { name: 'Cadastrar funcionário' }).click()
          await pagina.getByRole('link', { name: 'Vincular a uma obra' }).click()
          await pagina.getByLabel('Função', { exact: true }).fill('Pintor')
          await pagina.getByRole('button', { name: 'Salvar alterações' }).click()
          await pagina.getByText('Cadastro atualizado.').waitFor()
          await pagina.getByRole('combobox', { name: 'Obra' }).selectOption({ index: 1 })
          await pagina.locator('input[type=date]').first().fill('2026-10-10')
          await pagina.getByRole('button', { name: 'Vincular obra' }).click()
          await pagina.getByRole('button', { name: 'Encerrar vínculo' }).click()
          await pagina.getByLabel('Último dia').fill('2026-12-10')
          await pagina.getByLabel('Motivo').fill('Etapa entregue')
          await pagina.getByRole('button', { name: 'Confirmar encerramento' }).click()
          await pagina.getByText('Etapa entregue').waitFor()
          await pagina.reload()
          await pagina.getByText('Etapa entregue').waitFor()
          assert.equal(await pagina.getByLabel('Função', { exact: true }).inputValue(), 'Pintor')
          assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
          await pagina.goto(urlLocal + '/servicos')
          await pagina.getByRole('button', { name: 'Novo serviço' }).click()
          await pagina.getByLabel('Nome do serviço').fill('Pintura de teste Web')
          await pagina.getByLabel('Pagamento (R$)').fill('15,0000000001')
          await pagina.getByLabel('Cobrança (R$)').fill('31,50')
          await pagina.getByRole('button', { name: 'Cadastrar serviço' }).click()
          const pintura = pagina.getByRole('article').filter({ hasText: 'Pintura de teste Web' })
          await pintura.getByText(/15,0000000001/).waitFor()
          await pintura.getByRole('button', { name: 'Reajustar e ver histórico' }).click()
          await pagina.getByLabel('Pagamento (R$)').fill('18,1234567891')
          await pagina.getByLabel('Motivo do reajuste').fill('Revisão de teste')
          await pagina.getByRole('button', { name: 'Salvar reajuste' }).click()
          await pagina.getByText(/Revisão de teste/).waitFor()
          await pagina.reload()
          await pintura.getByText(/18,1234567891.*31,50/).waitFor()
          await pintura.getByRole('button').click()
          await pagina.getByText(/15,0000000001/).waitFor()
          assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
          const obraCatalogo = await pagina.getByRole('combobox', { name: 'Obra' }).inputValue()
          await pagina.goto(urlLocal + '/obras/' + obraCatalogo + '/servicos')
          await pintura.getByText(/18,1234567891.*31,50/).waitFor()
          await pagina.getByRole('link', { name: 'Todas as obras' }).waitFor()
          await pagina.getByRole('link', { name: 'Todas as obras' }).click()
          const cartao = pagina
            .locator('article')
            .filter({ has: pagina.locator('a[href="/obras/' + obraCatalogo + '/servicos"]') })
          await cartao.getByText('Atualizar avanço').click()
          const campoAvanco = cartao.getByLabel('Novo avanço (%)')
          await campoAvanco.fill('101')
          await cartao.getByText('Salvar avanço').click()
          await cartao.getByRole('alert').waitFor()
          await campoAvanco.fill('33,25')
          await cartao.getByText('Salvar avanço').click()
          await cartao.getByText('Avanço atualizado.').waitFor()
          await pagina.reload()
          await cartao.getByText('33,25%', { exact: true }).waitFor()
          assert.equal(
            await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true
          )
          console.log('OK avanço físico persistente')
          await pagina.goto(urlLocal + '/medicoes/nova?obra=' + obraCatalogo)
          await pagina.getByRole('combobox', { name: 'Funcionário' }).selectOption({ index: 1 })
          await pagina.getByRole('combobox', { name: 'Serviço' }).selectOption({ label: 'Pintura de teste Web · M2' })
          await pagina.getByLabel('Data da produção').fill('2026-12-05')
          await pagina.getByLabel('Quantidade').fill('2,1234567')
          await pagina.getByText('Registrar medição', { exact: true }).click()
          await pagina.getByRole('alert').filter({ hasText: 'seis casas' }).waitFor()
          await pagina.getByLabel('Quantidade').fill('2,123456')
          await pagina.getByText('Registrar medição', { exact: true }).click()
          await pagina.getByText('Medição registrada.').waitFor()
          await pagina.goto(urlLocal + '/medicoes')
          await pagina.getByRole('combobox', { name: 'Obra' }).selectOption(obraCatalogo)
          await pagina.getByText('05/12/2026 · 2,123456 M2').waitFor()
          assert.equal(await pagina.evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
          console.log('OK medição persistente com seis casas')
          const medicaoWeb = (q: string) => pagina.getByRole('article').filter({ hasText: '05/12/2026 · ' + q + ' M2' })
          await medicaoWeb('2,123456').getByText('Histórico e correção').click()
          await pagina.getByLabel('Quantidade corrigida').fill('3,123456')
          await pagina.getByText('Enviar correção').click()
          await pagina.getByText(/Descreva o motivo/).waitFor()
          await pagina.getByLabel('Motivo da correção').fill('Conferência da pintura na obra')
          await pagina.getByText('Enviar correção').click()
          await medicaoWeb('3,123456').getByText('Correção enviada para aprovação.').waitFor()
          await pagina.reload()
          await medicaoWeb('2,123456').getByText('Histórico e correção').click()
          await pagina.getByText('Quantidade · 2,123456 → 3,123456').waitFor()
          assert.equal(await pagina.getByText('Enviar correção').count(), 0)
          await medicaoWeb('3,123456').getByText(/Aguardando aprovação/).waitFor()
          console.log('OK histórico e correção persistentes')
          console.log('OK catálogo, reajuste parcial e histórico persistente')
          console.log('OK navegador, BFF, API e banco descartável')
        } finally {
          await navegador.close()
          await app.close()
        }
        return
      }
      const funcionarioTeste = id.slice(0, -2) + '31'
      const sidPessoal = await criarSessao({ tipo: 'funcionario', id: funcionarioTeste, empresaId: empresa_id })
      const pessoal = { authorization: 'Bearer ' + app.jwt.sign({ sid: sidPessoal.sessaoId, sub: funcionarioTeste, empresa_id, tipo: 'funcionario' }) }
      const lerPessoal = (url: string) => app.inject({ url: '/api/v1/funcionarios/' + url, headers: pessoal })
      const urlPessoal = 'me/producao?mes=2026-11'
      assert.equal((await app.inject({ url: '/api/v1/funcionarios/' + urlPessoal, headers })).statusCode, 403)
      assert.equal((await lerPessoal('me/producao?mes=2026-13')).statusCode, 400)
      assert.equal((await lerPessoal(id.slice(0, -2) + '32/medicoes')).statusCode, 403)
      assert(!(await lerPessoal(funcionarioTeste + '/medicoes')).body.includes('valor_cobranca'))
      const pessoalMes = await lerPessoal(urlPessoal + '&funcionario_id=' + id.slice(0,-2) + '32')
      assert.equal(pessoalMes.statusCode, 200, pessoalMes.body)
      assert.equal(pessoalMes.json().data.aprovado, '280.00')
      assert.equal(pessoalMes.json().data.pendente, '224.00')
      assert.equal(pessoalMes.json().data.medicoes.length, 2)
      assert(!/cobranca|Alfa Sul|Beta/.test(pessoalMes.body))
      console.log('OK isolamento e totais da produção pessoal')
      const prefix = '/api/v1/relatorios/folha'
      const get = (path: string) => app.inject({ url: prefix + path, headers })
      const post = async (path: string, payload: object) => {
        const res = await app.inject({ url: prefix + path, headers, method: 'POST', payload })
        if (res.statusCode >= 400) throw new Error(path + ' ' + res.statusCode + ' ' + res.json().code)
        return res.json().data
      }
      assert.equal((await app.inject({ url: prefix + '/contas' })).statusCode, 401)
      const resposta = await app.inject({
        headers,
        method: 'POST',
        url: prefix + '/contas',
        payload: {
          funcionario_id: null,
          banco_ispb: '00000000',
          agencia: '0001',
          numero: '00001234',
          pix: {tipo:'E-mail',valor:'teste@example.org'},
          digito: '0',
          tipo: 'corrente',
        },
      })
      assert.equal(resposta.statusCode, 201)
      assert.equal(resposta.json().data.final_conta, '34')
      assert(!resposta.body.includes('00001234'))
      const armazenado = docker('exec',db,'psql','-U','postgres','-d',base,'-Atc','select row_to_json(c) from public.folha_conta c')
      assert(!armazenado.includes('00001234'))
      assert(armazenado.includes('v1.'))
      assert(!armazenado.includes('teste@example.org'))
      assert(!resposta.body.includes('teste@example.org'))
      assert.equal(resposta.json().data.pix_tipo,'E-mail')
      const lista = await get('/contas')
      assert.equal(lista.statusCode, 200)
      assert(lista.body.includes(resposta.json().data.id))
      if (process.env.BM_PERIODOS === '1') {
        const preparar = async (tipo: string, inicio: string) => get('/previa?preparar=1&tipo='+tipo+'&mes='+inicio.slice(0,7)+'&inicio='+inicio)
        assert.equal((await preparar('semanal','2026-11-03')).statusCode,400)
        assert.equal((await preparar('quinzenal','2026-11-02')).statusCode,400)
        assert.equal((await preparar('semanal','2026-02-30')).statusCode,400)
        const semana = (await preparar('semanal','2026-11-02')).json().data
        const quinzena = (await preparar('quinzenal','2026-11-01')).json().data
        assert.equal(semana.previa.total_bruto,'420.00')
        const concorrentes = await Promise.all([semana,quinzena].map(payload=>app.inject({method:'POST',url:prefix+'/lotes',headers,payload})))
        assert.deepEqual(concorrentes.map(x=>x.statusCode).sort(),[200,409])
        const vencedor = concorrentes[0]?.statusCode===200 ? semana : quinzena
        const repetido = await post('/lotes',vencedor)
        const lotes = (await get('/lotes?mes=2026-11')).json().data.lotes
        assert.equal(lotes.length,1)
        assert.equal(lotes[0].id,repetido.lote_id)
        assert.equal(lotes[0].fim,vencedor===semana?'2026-11-08':'2026-11-15')
        assert.equal((await get('/previa?mes=2026-11')).json().data.funcionarios.length,0)
        console.log('OK semana e quinzena concorrentes, repetição e mês sem duplicidade')
        await app.close()
        return
      }
      const { mes, ...previa } = (await get('/previa?mes=2026-11')).json().data
      assert(previa.funcionarios.length > 0)
      const body = { mes, previa, chave: randomUUID() }
      const url = '/api/v1/medicoes/pendentes/contagem'
      assert.equal((await app.inject({ url, headers })).json().data.aprovacoes, 2)
      const beta = id.replace(/^a/, 'b')
      const empresaBeta = empresa_id.replace(/^a/, 'b')
      const outra = await criarSessao({ tipo: 'usuario', id: beta, empresaId: empresaBeta })
      const headersBeta = {
        authorization:
          'Bearer ' + app.jwt.sign({ sid: outra.sessaoId, sub: beta, empresa_id: empresaBeta, tipo: 'usuario' }),
      }
      const obras = '/api/v1/obras'
      const consultarResumo=async(auth=headers)=>app.inject({url:obras+'/resumo',headers:auth})
      const resumoObras=(await consultarResumo()).json().data
      const obraNorte=resumoObras.find((o:{nome:string})=>o.nome.includes('Alfa Norte'))
      assert.equal(obraNorte.total_medicoes,2)
      assert.equal(obraNorte.total_funcionarios,2)
      assert.equal(obraNorte.total_pago,500)
      assert.equal(obraNorte.total_pendente,300)
      assert.equal(obraNorte.total_custo_producao,420)
      assert.equal(obraNorte.total_cobranca_producao,675)
      assert(!JSON.stringify(resumoObras).includes('Beta'))
      assert(!(await consultarResumo(headersBeta)).body.includes('Alfa'))
      const caixa=obras+'/caixa'
      const fluxo=(await app.inject({url:caixa,headers})).json().data
      assert.deepEqual(fluxo.folha,[{dia:'2026-11-01',centavos:'50000'}])
      assert.equal(fluxo.duplicados,0)
      assert.deepEqual(fluxo.contratos,[])
      const plano=docker('exec',db,'psql','-XqAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',base,'-c',`
        begin;
        insert into public.cliente(id,empresa_id,razao_social,criado_por,atualizado_por)
        values ('c0000000-0000-4000-8000-000000000001','${empresa_id}','Cliente teste','${id}','${id}');
        insert into public.contrato(id,empresa_id,obra_id,cliente_id,numero,status,criado_por,atualizado_por)
        values ('c0000000-0000-4000-8000-000000000002','${empresa_id}','${obraNorte.id}','c0000000-0000-4000-8000-000000000001','TESTE-1','vigente','${id}','${id}');
        insert into public.contrato_item(id,empresa_id,contrato_id,obra_id,descricao,unidade,quantidade_contratada,preco_unitario,criado_por,atualizado_por)
        values ('c0000000-0000-4000-8000-000000000003','${empresa_id}','c0000000-0000-4000-8000-000000000002','${obraNorte.id}','Teste','M2',10,15,'${id}','${id}');
        insert into public.boletim_medicao(id,empresa_id,contrato_id,numero,data_medicao,criado_por,atualizado_por)
        values ('c0000000-0000-4000-8000-000000000004','${empresa_id}','c0000000-0000-4000-8000-000000000002',1,'2026-11-02','${id}','${id}'),
        ('c0000000-0000-4000-8000-000000000005','${empresa_id}','c0000000-0000-4000-8000-000000000002',2,'2026-11-03','${id}','${id}');
        insert into public.boletim_item(empresa_id,boletim_id,contrato_id,contrato_item_id,qtd_periodo,preco_unitario,criado_por,atualizado_por)
        select '${empresa_id}',b.id,b.contrato_id,'c0000000-0000-4000-8000-000000000003',2,15,'${id}','${id}'
        from public.boletim_medicao b where b.contrato_id='c0000000-0000-4000-8000-000000000002';
        update public.boletim_medicao set status='aprovado',aprovado_por='${id}',aprovado_em=now() where id='c0000000-0000-4000-8000-000000000004';
        select jsonb_build_array(public.bm_previsto_realizado('${empresa_id}'),public.bm_previsto_realizado('${empresaBeta}'));
        rollback;`)
      const [[contratoTeste],contratosBeta]=JSON.parse(plano)
      assert.equal(contratoTeste.previsto,'15000')
      assert.deepEqual(contratoTeste.realizado,[{dia:'2026-11-02',centavos:'3000'}])
      assert.deepEqual(contratosBeta,[])
      const {compararContrato}=await import('@brain-master/api-client')
      const marco=compararContrato({id:'a',obra_id:obraNorte.id,numero:'Teste',data_inicio:null,previsto:'15000',realizado:[{dia:'2026-11-01',centavos:'8000'},{dia:'2026-12-01',centavos:'4000'}]},'2026-11-30')
      assert.equal(marco.saldo,BigInt(7000))
      assert.equal(fluxo.producao.length,2)
      assert.equal(fluxo.pessoas.length,3)
      assert(!JSON.stringify(fluxo).includes('Beta'))
      const {indicadores}=await import('@brain-master/api-client')
      const mesObra=indicadores(fluxo,'2026-11-01','2026-11-30',obraNorte.id)
      const {rentabilidade}=await import('@brain-master/api-client')
      const pedreiro=rentabilidade(fluxo,'2026-11-01','2026-11-30',obraNorte.id).find(p=>p.funcao==='Pedreiro')
      assert.equal(pedreiro?.contribuicao,BigInt(17000))
      assert.equal(pedreiro?.pago,BigInt(50000))
      assert.equal(pedreiro?.custo,BigInt(28000))
      assert.equal(pedreiro?.aberto,BigInt(28000))
      assert.equal(pedreiro?.retorno,'1,61×')
      assert.equal(Number(mesObra.receita),67500)
      assert.equal(Number(mesObra.resultado),25500)
      assert.equal(Number(mesObra.salarios),50000)
      assert.equal(Number(indicadores(fluxo,'2026-10-01','2026-10-31').pendente),30000)
      assert.deepEqual((await app.inject({url:caixa,headers:headersBeta})).json().data.folha,[{dia:'2026-11-01',centavos:'70000'}])
      const repeticao=docker('exec',db,'psql','-XqAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',base,'-c',`
        begin;
        insert into public.pagamento(obra_id,funcionario_id,periodo_inicio,periodo_fim,valor_total,status,data_pagamento,pago_por)
        select obra_id,funcionario_id,periodo_inicio,periodo_fim,valor_total,status,data_pagamento,pago_por from public.pagamento
        where obra_id='${obraNorte.id}' and status='realizado';
        select public.bm_caixa('${empresa_id}');
        rollback;`)
      assert.equal(JSON.parse(repeticao).duplicados,1)
      assert.deepEqual(JSON.parse(repeticao).folha,fluxo.folha)
      const lanc=obras+'/lancamentos'
      const dado={categoria:'material',descricao:'Teste aço',obra_id:obraNorte.id,centavos:1234,competencia:'2026-11-01',vencimento:'2026-11-15'}
      const incluir=(payload:object,auth=headers)=>app.inject({method:'POST',url:lanc,headers:auth,payload})
      assert.equal((await incluir(dado,headersBeta)).statusCode,400)
      assert.equal((await incluir({...dado,obra_id:null})).statusCode,400)
      assert.equal((await incluir({...dado,centavos:-10})).statusCode,400)
      for(const categoria of ['administrativa','operacional','outro','fatura'])assert.equal((await incluir({...dado,categoria,obra_id:categoria==='administrativa'?null:dado.obra_id})).statusCode,201)
      assert.equal((await incluir({...dado,categoria:'imposto',obra_id:null})).statusCode,201)
      assert.equal((await incluir({...dado,categoria:'imposto'})).statusCode,201)
      const contaTeste=(await incluir(dado)).json().data.id
      const baixa=(auth=headers,baixa='2026-11-16')=>app.inject({method:'PATCH',url:lanc+'/'+contaTeste,headers:auth,payload:{baixa}})
      assert.equal((await baixa(headersBeta)).statusCode,409)
      assert.equal((await baixa(headers,'2999-01-01')).statusCode,400)
      assert.deepEqual((await Promise.all([baixa(),baixa()])).map(x=>x.statusCode).sort(),[200,409])
      assert.deepEqual((await app.inject({url:lanc,headers:headersBeta})).json().data,[])
      console.log('OK contas, isolamento, baixa concorrente e datas')
      const volume=docker('exec',db,'psql','-XqAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',base,'-c',`
        begin;
        insert into public.pagamento(obra_id,funcionario_id,periodo_inicio,periodo_fim,valor_total)
          select p.obra_id,p.funcionario_id,date '2010-01-01'+i,date '2010-01-01'+i,0.01
          from public.pagamento p cross join generate_series(1,1001) i
          where p.obra_id='${obraNorte.id}' and p.status='pendente';
        select item->>'total_pendente' from jsonb_array_elements(public.bm_resumo_obras('${empresa_id}')) item where item->>'id'='${obraNorte.id}';
        rollback;`)
      assert.equal(volume,'310.01')
      console.log('OK resumo financeiro e isolamento por empresa')
      const nova = await app.inject({
        url: obras + '/',
        method: 'POST',
        headers,
        payload: {
          nome: 'Obra de teste',
          cidade: 'Recife',
          tipo: 'Residencial',
          periodicidade: 'mensal',
          avanco_fisico: 0,
        },
      })
      assert.equal(nova.statusCode, 201)
      const criada = nova.json().data
      assert.match(criada.codigo, /^OBR-\d+$/)
      const detalhe = obras + '/' + criada.id
      const editar = (payload: object) => app.inject({ url: detalhe, headers, method: 'PATCH', payload })
      assert.equal((await editar({ responsavel_id: beta })).statusCode, 400)
      assert.equal((await editar({ avanco_fisico: 101 })).statusCode, 400)
      assert.equal((await editar({ avanco_fisico: 33.25 })).statusCode, 200)
      const leitura = (await app.inject({ url: detalhe, headers })).json().data
      assert.equal(leitura.avanco_fisico, 33.25)
      assert.equal(leitura.periodicidade, 'mensal')
      assert.equal(leitura.cidade, 'Recife')
      assert.equal((await app.inject({ url: detalhe, headers: headersBeta })).statusCode, 404)
      assert(
        (await app.inject({ url: obras + '/', headers })).json().data.some((o: { id: string }) => o.id === criada.id)
      )
      assert.equal((await app.inject({ url, headers: headersBeta })).json().data.aprovacoes, 1)
      for (const sufixo of ['12', '14', '15', '31']) {
        const sub = id.slice(0, -2) + sufixo
        const tipo = sufixo === '31' ? 'funcionario' : 'usuario'
        const acesso = await criarSessao({ tipo, id: sub, empresaId: empresa_id })
        const credencial = { authorization: 'Bearer ' + app.jwt.sign({ sid: acesso.sessaoId, sub, empresa_id, tipo }) }
        const consultar = (url: string) => app.inject({ url, headers: credencial })
        assert.equal((await consultar(url)).statusCode, 403)
        const financeiro = sufixo === '14'
        assert.equal((await consultar(caixa)).statusCode,financeiro?200:403)
        assert.equal((await consultar(lanc)).statusCode,financeiro?200:403)
        assert.equal((await incluir(dado,credencial)).statusCode,financeiro?201:403)
        assert.equal((await consultar(obras+'/resumo')).statusCode,financeiro?200:403)
        for (const caminho of ['/contas', '/lotes', '/instituicoes', '/previa?mes=' + mes]) {
          assert.equal((await consultar(prefix + caminho)).statusCode, financeiro ? 200 : 403, caminho)
        }
        for (const caminho of ['/contas', '/lotes', '/lotes/' + id + '/conferir', '/lotes/' + id + '/aprovar']) {
          const tentativa = await app.inject({
            url: prefix + caminho,
            method: 'POST',
            headers: credencial,
            payload: {},
          })
          assert.equal(tentativa.statusCode, financeiro ? 400 : 403, caminho)
        }
        if (financeiro) {
          const cruzada = await app.inject({
            url: prefix + '/contas',
            method: 'POST',
            headers: credencial,
            payload: {
              funcionario_id: beta.slice(0, -2) + '31',
              banco_ispb: '00000000',
              agencia: '0001',
              numero: '00001234',
              digito: '0',
              tipo: 'corrente',
            },
          })
          assert.equal(cruzada.statusCode, 400)
        }
        if (sufixo === '12') {
          const vinculadas = (await consultar('/api/v1/obras/minhas')).json().data
          assert(vinculadas.length > 0)
          for (const obra of vinculadas) {
            assert(!('valor_contrato' in obra))
            assert(!('lucro_esperado' in obra))
          }
        }
      }
      const chaves = [body.chave, randomUUID(), randomUUID(), randomUUID()]
      const respostas = await Promise.all(
        chaves.map((chave) =>
          app.inject({
            method: 'POST',
            url: prefix + '/lotes',
            headers,
            payload: { ...body, chave },
          })
        )
      )
      const vencedores = respostas.filter((r) => r.statusCode >= 200 && r.statusCode < 300)
      assert.equal(vencedores.length, 1, JSON.stringify(respostas.map((r) => r.statusCode)))
      assert.equal(respostas.filter((r) => r.statusCode === 409 && r.json().code === 'REVISAR_FOLHA').length, 3)
      const vencedor = vencedores[0]
      assert(vencedor)
      const chaveVencedora = chaves[respostas.indexOf(vencedor)]
      assert(chaveVencedora)
      body.chave = chaveVencedora
      const lotes = await Promise.all(Array.from({ length: 4 }, () => post('/lotes', body)))
      assert.equal(lotes[0].lote_id, vencedor.json().data.lote_id)
      assert.equal(new Set(lotes.map((l) => l.lote_id)).size, 1)
      const lote = '/lotes/' + lotes[0].lote_id
      assert.equal((await get('/lotes?mes=' + mes)).json().data.lotes.length, 1)
      const itens = []
      for (const { funcionario_id } of previa.funcionarios) {
        const conta = await post('/contas', {
          funcionario_id,
          banco_ispb: '00000000',
          agencia: '0001',
          numero: '0000456' + itens.length,
          digito: '0',
          tipo: 'corrente',
        })
        itens.push({ funcionario_id, conta_id: conta.id, desconto: '0.01', motivo: 'Teste' })
      }
      const revisao = { origem: resposta.json().data.id, itens }
      const confirmacao = await post(lote + '/conferir', revisao)
      assert.equal(
        Math.round(Number(confirmacao.liquido) * 100),
        Math.round(Number(previa.total_bruto) * 100) - itens.length
      )
      await post(lote + '/aprovar', { ...revisao, confirmacao })
      assert.deepEqual((await get(lote + '/aprovacao')).json().data.resumo, confirmacao)
      assert.equal((await app.inject({ url: prefix + lote + '/aprovacao', headers: headersBeta })).statusCode, 404)
      const aprovado_em = (await get(lote)).json().data.aprovacao.criado_em
      const rotaSim = lote + '/simulacao'
      const simular = (retorno?:object,auth=headers)=>app.inject({method:'POST',headers:auth,url:prefix+rotaSim,payload:{aprovado_em,retorno}})
      assert.equal((await simular(undefined,headersBeta)).statusCode,409)
      const remessa = await post(rotaSim,{aprovado_em})
      assert.deepEqual(await post(rotaSim,{aprovado_em}),remessa)
      const primeiro={...remessa[0],estado:'aceito'}
      assert.equal((await simular({...primeiro,liquido:'0.00'})).statusCode,409)
      assert.equal((await simular({...primeiro,referencia:randomUUID()})).statusCode,409)
      const parcial = await post(rotaSim,{aprovado_em,retorno:primeiro})
      assert.equal(parcial[1].estado,'pendente')
      assert.deepEqual(await post(rotaSim,{aprovado_em,retorno:primeiro}),parcial)
      assert.equal((await simular({...primeiro,estado:'rejeitado'})).statusCode,409)
      const fimSim = await post(rotaSim,{aprovado_em,retorno:{...remessa[1],estado:'rejeitado'}})
      assert.deepEqual((await app.inject({url:caixa,headers})).json().data.folha,fluxo.folha)
      assert.deepEqual(fimSim.map((x:{estado:string})=>x.estado),['aceito','rejeitado'])
      assert.deepEqual((await get(lote)).json().data.simulacao,fimSim)
      const reverter = (auth = headers, motivo = 'Revisar valor do adiantamento') => app.inject({
        method: 'POST', url: prefix + lote + '/reverter', headers: auth, payload: { aprovado_em, motivo },
      })
      assert.equal((await reverter(headers, 'curto')).statusCode, 400)
      assert.equal((await reverter(headersBeta)).statusCode, 409)
      const reversoes = await Promise.all([reverter(), reverter()])
      assert.deepEqual(reversoes.map(r => r.statusCode).sort(), [200, 409])
      const reaberto = (await get(lote)).json().data
      assert.equal(reaberto.aprovacao, null)
      assert.equal((await simular()).statusCode,409)
      console.log('OK remessa, retorno parcial, rejeição, repetição e invalidação')
      assert.equal(reaberto.reversoes.length, 1)
      assert.equal(reaberto.reversoes[0].autor, id)
      const antiga = await app.inject({ url: prefix + lote + '/aprovar', method: 'POST', headers, payload: { ...revisao, confirmacao } })
      assert.equal(antiga.statusCode, 409)
      const revisada = await post(lote + '/conferir', revisao)
      await post(lote + '/aprovar', { ...revisao, confirmacao: revisada })
      assert.equal((await reverter()).statusCode, 409)
      assert.equal((await get(lote)).json().data.aprovacao.resumo.revisao, 1)
      console.log('OK reversão concorrente, auditoria e bloqueio de confirmação antiga')
      const pessoa = id.slice(0, -2) + '33'
      const norte = id.slice(0, -2) + '21'
      const equipe = '/api/v1/funcionarios'
      const caminho = equipe + '/' + pessoa
      const alocacoes = caminho + '/alocacoes'
      const engenheiro = id.slice(0, -2) + '12'
      const sessaoEng = await criarSessao({ tipo: 'usuario', id: engenheiro, empresaId: empresa_id })
      const eng = {
        authorization:
          'Bearer ' + app.jwt.sign({ sid: sessaoEng.sessaoId, sub: engenheiro, empresa_id, tipo: 'usuario' }),
      }
      const lerEng = (url: string) => app.inject({ url, headers: eng })
      const painel = obras + '/painel-engenheiro'
      assert.equal((await app.inject({ url: painel, headers })).statusCode, 403)
      const dadosCampo = await lerEng(painel)
      assert.equal(dadosCampo.statusCode, 200, dadosCampo.body)
      const resumoCampo = dadosCampo.json().data
      assert.deepEqual(resumoCampo.obras.map((o: { id: string }) => o.id), [norte])
      assert.equal(resumoCampo.pendentes, 1)
      assert.equal(resumoCampo.semanas.length, 6)
      assert(!/cobranca|valor_contrato|Alfa Sul|Beta/.test(dadosCampo.body))
      const vincular = (obra_id: string, inicio: string) =>
        app.inject({
          url: alocacoes,
          headers,
          method: 'POST',
          payload: { obra_id, inicio },
        })
      assert.equal((await lerEng(caminho)).statusCode, 403)
      assert.equal((await lerEng(alocacoes)).statusCode, 403)
      assert.equal((await vincular(norte.replace(/^a/, 'b'), '2026-12-01')).statusCode, 404)
      const simultaneos = await Promise.all([vincular(norte, '2026-12-01'), vincular(norte, '2026-12-01')])
      assert.deepEqual(simultaneos.map((r) => r.statusCode).sort(), [201, 409])
      const vinculo = simultaneos.find((r) => r.statusCode === 201)?.json().data
      assert.equal(vinculo.criado_por, id)
      assert.equal((await lerEng(caminho)).statusCode, 200)
      const equipeEng = await lerEng(equipe + '/?obra_id=' + norte)
      assert.equal(equipeEng.statusCode, 200, equipeEng.body)
      assert(equipeEng.json().data.some((f: { id: string }) => f.id === pessoa))
      assert.deepEqual((await lerEng(caminho + '/medicoes')).json().data, [])
      const medir = (data: string) =>
        app.inject({
          url: obras + '/' + norte + '/medicoes',
          headers,
          method: 'POST',
          payload: { funcionario_id: pessoa, servico_id: id.slice(0, -2) + '41', quantidade: 1, data },
        })
      assert.equal((await medir('2026-11-30')).statusCode, 409)
      const medida = await medir('2026-12-03')
      assert.equal(medida.statusCode, 201, medida.body)
      const registroEng = await app.inject({
        url: obras + '/' + norte + '/medicoes',
        headers: eng,
        method: 'POST',
        payload: { funcionario_id: pessoa, servico_id: id.slice(0, -2) + '41', quantidade: 1.123456, data: '2026-12-03' },
      })
      assert.equal(registroEng.statusCode, 201, registroEng.body)
      assert.equal(registroEng.json().data.status, 'pendente_aprovacao')
      assert.equal(registroEng.json().data.quantidade, 1.123456)
      assert(!('valor_cobranca_calculado' in registroEng.json().data))
      const alvo = obras + '/' + norte + '/medicoes/' + registroEng.json().data.id
      const decidir = (acao: string, auth = headers) => app.inject({
        url: alvo + '/' + acao, headers: auth, method: 'PATCH', payload: { motivo: 'Quantidade inconsistente' },
      })
      assert.equal((await decidir('aprovar', eng)).statusCode, 403)
      assert.equal((await decidir('rejeitar', headersBeta)).statusCode, 404)
      const decisoes = await Promise.all([decidir('aprovar'), decidir('rejeitar')])
      const aceita = decisoes.filter(r => r.statusCode === 200)
      assert.equal(aceita.length, 1, decisoes.map(r => r.body).join(' '))
      assert(decisoes.some(r => [400, 409].includes(r.statusCode)))
      const audit = await app.inject({ url: alvo + '/historico', headers })
      assert.equal(audit.statusCode, 200, audit.body)
      assert.equal(audit.json().data.length, 1)
      assert.equal(audit.json().data[0].valor_novo, aceita[0]?.json().data.status)
      const encerrar = (fim: string) =>
        app.inject({
          url: alocacoes + '/' + vinculo.id,
          headers,
          method: 'PATCH',
          payload: { fim, motivo: 'Fim da etapa' },
        })
      assert.equal((await encerrar('2026-12-02')).statusCode, 409)
      const encerrado = await encerrar('2026-12-03')
      assert.equal(encerrado.statusCode, 200, encerrado.body)
      assert.equal(encerrado.json().data.encerrado_por, id)
      assert.equal((await encerrar('2026-12-04')).statusCode, 409)
      assert.equal((await medir('2026-12-04')).statusCode, 409)
      assert.equal((await lerEng(caminho)).statusCode, 403)
      assert.equal((await vincular(norte, '2026-12-03')).statusCode, 409)
      assert.equal((await vincular(norte, '2026-12-04')).statusCode, 201)
      assert.equal((await app.inject({ url: alocacoes, headers })).json().data.length, 3)
      assert.equal((await app.inject({ url: alocacoes, headers: headersBeta })).statusCode, 404)
      const todas = await app.inject({ url: equipe + '/', headers })
      assert.equal(todas.statusCode, 200)
      assert.equal(todas.json().data.find((f: { id: string }) => f.id === pessoa).obra_ids.length, 2)
      const cadastro = (obra_id: string) =>
        app.inject({
          method: 'POST',
          url: equipe + '/',
          headers,
          payload: { nome: 'Pessoa de teste', tipo_pagamento: 'POR_PRODUCAO', obra_id },
        })
      assert.equal((await cadastro(norte.replace(/^a/, 'b'))).statusCode, 400)
      const novo = await cadastro(norte)
      assert.equal(novo.statusCode, 201)
      const ficha = equipe + '/' + novo.json().data.id
      const inicial = await app.inject({ url: ficha + '/alocacoes', headers })
      assert.equal(inicial.json().data[0].criado_por, id)
      const alterar = (payload: object) => app.inject({ url: ficha, method: 'PATCH', headers, payload })
      assert.equal((await alterar({ funcao: 'Pedreiro' })).statusCode, 200)
      assert.equal((await alterar({ obra_id: criada.id })).statusCode, 409)
      const salvo = await app.inject({ url: ficha, headers })
      assert.equal(salvo.json().data.funcao, 'Pedreiro')
      assert(!('codigo_acesso' in salvo.json().data))
      assert(!('codigo_acesso_hash' in salvo.json().data))
      assert(!('obra_id' in (await lerEng(caminho)).json().data))
      console.log('OK alocações, concorrência, visibilidade, medições e histórico')
      const servicos = obras + '/' + norte + '/servicos'
      const cadastroServico = await app.inject({
        method: 'POST',
        url: servicos,
        headers,
        payload: {
          nome: 'Pintura teste',
          unidade_medida: 'M2',
          valor_pagamento: '15.0000000001',
          valor_cobranca: '20.00',
        },
      })
      assert.equal(cadastroServico.statusCode, 201, cadastroServico.body)
      const servico = servicos + '/' + cadastroServico.json().data.id
      const precos = (credencial = headers) => app.inject({ url: servico + '/precos', headers: credencial })
      const ajustar = (payload: object) => app.inject({ method: 'PATCH', url: servico, headers, payload })
      assert.equal((await precos(eng)).statusCode, 403)
      assert.equal((await precos(headersBeta)).statusCode, 404)
      assert.equal((await ajustar({ valor_pagamento: '16' })).statusCode, 400)
      assert.equal((await ajustar({ valor_pagamento: '16.00000000001', motivo: 'Inválido' })).statusCode, 400)
      assert.equal((await ajustar({ nome: 'Pintura nova' })).statusCode, 200)
      assert.equal((await ajustar({ valor_pagamento: '16.1234567891', motivo: 'Reajuste anual' })).statusCode, 200)
      const catalogo = (credencial = headers) => app.inject({ url: servicos + '/catalogo', headers: credencial })
      const itensCatalogo = await catalogo()
      assert.equal(itensCatalogo.statusCode, 200)
      const pint = itensCatalogo.json().data.find((s: { id: string }) => s.id === cadastroServico.json().data.id)
      assert.equal(pint.valor_pagamento, '16.1234567891')
      assert.equal(pint.valor_cobranca, '20.0000000000')
      const campo = await catalogo(eng)
      assert.equal(campo.statusCode, 200)
      assert(!campo.body.includes('valor_cobranca'))
      assert.equal((await catalogo(headersBeta)).statusCode, 404)
      const hist = await precos()
      assert.equal(hist.statusCode, 200, hist.body)
      const linhas = hist.json().data
      assert.equal(linhas.length, 2)
      assert.equal(linhas[0].valor_pagamento, '16.1234567891')
      assert.equal(linhas[0].motivo, 'Reajuste anual')
      assert.equal(linhas[0].autor, id)
      assert.equal(linhas[1].valor_pagamento, '15.0000000001')
      assert.equal(linhas[1].autor, id)
      console.log('OK cadastro e histórico de preços, motivo, isolamento e precisão')
      const lancamentos = obras + '/' + norte + '/medicoes'
      const lancar = (quantidade: number) => app.inject({
        url: lancamentos, method: 'POST', headers,
        payload: { funcionario_id: pessoa, servico_id: pint.id, quantidade, data: '2026-12-06' },
      })
      assert.equal((await ajustar({ valor_pagamento: '1.005', valor_cobranca: '2.675', motivo: 'Precisão inicial' })).statusCode, 200)
      const original = await lancar(1)
      assert.equal(original.statusCode, 201, original.body)
      const primeira = original.json().data
      assert.equal(primeira.valor_calculado, 1.01)
      assert.equal(primeira.valor_cobranca_calculado, 2.68)
      // Os preços novos reproduzem os centavos anteriores para uma unidade.
      assert.equal((await ajustar({ valor_pagamento: '1.0099', valor_cobranca: '2.6799', motivo: 'Segundo preço' })).statusCode, 200)
      const corrigir = async (medicao: string, quantidade: number) => {
        const r = await app.inject({ url: lancamentos + '/' + medicao + '/corrigir', headers, method: 'PATCH',
          payload: { quantidade, motivo: 'Conferência após reajuste' } })
        assert.equal(r.statusCode, 200, r.body)
        return r.json().data
      }
      const segundaVersao = await corrigir(primeira.id, 100)
      assert.equal(segundaVersao.valor_calculado, 100.5)
      assert.equal(segundaVersao.valor_cobranca_calculado, 267.5)
      const terceiraVersao = await corrigir(segundaVersao.id, 200)
      assert.equal(terceiraVersao.valor_calculado, 201)
      assert.equal(terceiraVersao.valor_cobranca_calculado, 535)
      const recente = (await lancar(100)).json().data
      assert.equal(recente.valor_calculado, 100.99)
      assert.equal(recente.valor_cobranca_calculado, 267.99)
      assert.equal((await app.inject({ url: lancamentos + '/' + primeira.id, headers })).json().data.valor_calculado, 1.01)
      assert.equal((await ajustar({ valor_pagamento: '1.0049999999', valor_cobranca: '5000', motivo: 'Limite do centavo' })).statusCode, 200)
      assert.equal((await lancar(1)).json().data.valor_calculado, 1)
      assert.equal((await lancar(0.000001)).json().data.valor_cobranca_calculado, 0.01)
      assert.equal((await lancar(0.0000001)).statusCode, 400)
      console.log('OK preços congelados em três versões, arredondamento e reajuste')
      const rotaEng = '/api/v1/engenheiros'
      const gerar = rotaEng + '/' + engenheiro + '/regenerar-token'
      const remover = rotaEng + '/' + engenheiro + '/revogar-codigo'
      const gerenciar = (url: string, credencial = headers) => app.inject({ method: 'POST', url, headers: credencial })
      assert.equal((await gerenciar(gerar, eng)).statusCode, 403)
      assert.equal((await gerenciar(gerar, headersBeta)).statusCode, 404)
      assert.equal((await gerenciar(remover, headersBeta)).statusCode, 404)
      assert.equal((await gerenciar(rotaEng + '/invalido/regenerar-token')).statusCode, 400)
      assert.equal(
        (await app.inject({ url: rotaEng, method: 'POST', headers, payload: { nome: '   ' } })).statusCode,
        400
      )
      const gerado = await gerenciar(gerar)
      assert.equal(gerado.statusCode, 200)
      assert.equal(gerado.headers['cache-control'], 'no-store')
      assert.equal((await lerEng(caminho)).statusCode, 401)
      const codigo = gerado.json().data.codigo_acesso
      const relacao = await app.inject({ url: rotaEng, headers })
      assert.equal(relacao.statusCode, 200)
      assert(!relacao.body.includes(codigo) && !relacao.body.includes('codigo_acesso_hash'))
      const entrar = () => app.inject({ method: 'POST', url: '/api/v1/auth/token-login', payload: { token: codigo } })
      const login = await entrar()
      assert.equal(login.statusCode, 200)
      const perfilEng = () =>
        app.inject({
          url: '/api/v1/auth/eu',
          headers: {
            authorization: 'Bearer ' + login.json().data.access_token,
          },
        })
      assert.equal((await perfilEng()).statusCode, 200)
      assert.equal((await gerenciar(remover)).statusCode, 204)
      assert.equal((await perfilEng()).statusCode, 401)
      assert.equal((await entrar()).statusCode, 401)
      console.log('OK código de engenheiro, login, isolamento e revogação')
      await revogarSessao(sid, 'teste')
      assert.equal((await get('/contas')).statusCode, 401)
      const segunda = await buildApp()
      try {
        const { criarClienteApi, criarLeituraFolha } = await import('@brain-master/api-client')
        const novaSessao = await criarSessao({ tipo: 'usuario', id, empresaId: empresa_id })
        const renovar = () =>
          segunda.inject({
            url: '/api/v1/auth/sessao/renovar',
            method: 'POST',
            payload: { refresh_token: novaSessao.refreshToken },
          })
        const renovada = await renovar()
        assert.equal(renovada.statusCode, 200)
        const leitor = (authorization: string) =>
          criarLeituraFolha(
            criarClienteApi({
              baseUrl: 'http://127.0.0.1',
              fetch: async (destino) => {
                const alvo = new URL(String(destino))
                const r = await segunda.inject({ url: alvo.pathname + alvo.search, headers: { authorization } })
                return new Response(r.body, { status: r.statusCode, headers: { 'content-type': 'application/json' } })
              },
            })
          )
        const folha = leitor('Bearer ' + renovada.json().data.access_token)
        const historico = await folha.historico(1, mes)
        assert.equal(historico.lotes.length, 1)
        assert.equal(historico.lotes[0]?.id, vencedor.json().data.lote_id)
        assert.equal(historico.lotes[0]?.total_bruto, previa.total_bruto)
        assert.equal((await folha.historico(2, mes)).lotes.length, 0)
        assert.equal((await folha.contas()).length, itens.length + 1)
        assert((await folha.instituicoes()).some((b) => b.ispb === '00000000'))
        const outros = leitor(headersBeta.authorization)
        assert.equal((await outros.historico(1, mes)).lotes.length, 0)
        assert.equal((await outros.contas()).length, 0)
        assert.equal((await renovar()).statusCode, 401)
        await assert.rejects(folha.contas(), { statusCode: 401 })
        for (let i = 0; i < 11; i++) {
          const r = await (i % 2 ? segunda : app).inject({
            method: 'POST',
            url: '/api/v1/auth/cadastro',
            payload: {},
          })
          assert.equal(r.statusCode, i < 10 ? 400 : 429, r.body)
          if (i === 10) assert(Number(r.headers['retry-after']) > 0)
        }
      } finally {
        await segunda.close()
      }
      await app.close()
      console.log('OK sessão, máscara, lote simultâneo, histórico, líquido, aprovação e revogação')
    } finally {
      docker('stop', nome)
      docker('rm', nome)
    }
  } finally {
    docker('exec', db, 'dropdb', '-U', 'postgres', base)
  }
}
teste().catch((e) => {
  console.error(e.name, e.code, e.stderr?.toString().match(/ERROR: .*/)?.[0] ?? e.message.split('\n')[0].slice(0, 130))
  process.exitCode = 1
})
