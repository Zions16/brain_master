# Brain Master: app mobile (Android e iOS)

App Expo (SDK 58, React Native 0.88, React 19.3, Expo Router 58) com a mesma marca e as mesmas
regras do web. Migrado do SDK 54 em 2026-12-07 (ver "Migração para o SDK 58" no fim).

> **Versão de demonstração.** Os dados são fictícios e ficam só no aparelho. Não há login real,
> backend nem cobrança. A escolha de perfil é um recurso da demo, não autenticação.

## O que tem

- **Acesso:** entrada por perfil (Gestor, Engenheiro, Funcionário, Financeiro, Compras), login
  simulado por e-mail ou código de campo (`FUN-12345`, `ENG-12345`) e cadastro simulado.
- **Abas por perfil:**
  - Gestor: Início, Obras, Medições, Aprovações e Mais.
  - Engenheiro: Início, Obras, Medições e Mais.
  - Funcionário: Início, Medições, Pagamentos e Mais.
  - Financeiro: Início, Pagamentos, Medições e Mais.
  - Compras: Início, Obras e Mais.
- **Telas:**
  - Início de cada perfil.
  - Obras: lista, detalhe e cadastro.
  - Funcionários: lista, perfil e cadastro, com código de acesso.
  - Serviços: catálogo, histórico de preços e reajuste.
  - Medições: lista com filtros, detalhe com a cadeia de correções e o histórico, e nova medição.
  - Aprovações: fila, aprovação em lote e histórico.
  - Financeiro: painel e folha.
  - Pagamentos: registro com confirmação obrigatória.
  - Fechamento de período: assistente em 3 etapas, histórico e detalhe.
  - Relatórios, compartilháveis.
  - Assinatura: estados e planos, sem cobrança.
  - Usuários e acessos, notificações, perfil e configurações.
  - Materiais: prévia da Fase 2, somente leitura.
- **Regras visíveis no app:**
  - Uma correção cria uma medição nova e exige motivo. A original fica no histórico.
  - O engenheiro registra medições pendentes, que só entram no pagamento depois de aprovadas.
  - O preço reajustado não é retroativo.
  - Uma medição já fechada não pode ser corrigida.
  - Um pagamento realizado não pode ser desfeito.

## Rodar no celular com o Expo Go (mais rápido)

Pré-requisitos: Node 22.13+ na linha 22, 24.3+ ou 26+ (exigência do SDK 58; ímpares como 23 e 25 não
são suportados). Nesta máquina use o Node 22 de `/usr/local/opt/node@22/bin`. No celular, o app
**Expo Go para o SDK 58** (versão atual da Play Store / App Store).

```bash
cd ~/"Brain Master"/ObrasApp/codigo/apps/mobile
export PATH=/usr/local/opt/node@22/bin:$PATH
npm install                      # instalação própria (fora do workspace do monorepo)
npx expo start --clear --offline # mostra um QR code; --offline dispensa login na conta Expo
```

> Sem `--offline`, o Expo CLI tenta assinar o manifesto com a conta Expo. Sem login (ou rodando em
> segundo plano, sem terminal interativo) o Expo Go mostra "Something went wrong". No modo offline
> aparece o aviso "Unable to resolve manifest assets": é só o ícone do projeto na lista do Expo Go
> (o esquema do `app.json` do SDK 58 não é baixado offline). As fontes do app vêm no bundle.

- **iPhone:** abra a Câmera e aponte para o QR code. Ele abre no Expo Go.
- **Android:** abra o Expo Go e use "Scan QR code".
- O celular e o computador precisam estar na mesma rede Wi-Fi. Se não conectar, rode
  `npx expo start --tunnel`.
- Se o Expo pedir login e você não quiser entrar, use `npx expo start --offline`.

Para voltar aos dados iniciais, use **Mais › Restaurar dados da demo**. Para trocar de perfil, use
**Mais › Trocar de perfil**.

## Modo de dados (demo | api)

O modo é escolhido no **bundle** pela variável `EXPO_PUBLIC_DATA_MODE` (ADR-007):

| Valor | Fonte | Observação |
|---|---|---|
| ausente ou `demo` | `data/fonte.ts` — dados fictícios no aparelho | padrão; é o que roda no Expo Go hoje |
| `api` | `data/fonte.api.ts` — API (`@brain-master/api-client`) | exige `EXPO_PUBLIC_API_URL`; **nenhuma tela ligada ainda** (respondem `NAO_IMPLEMENTADO`) |

O `metro.config.js` troca `./fonte` por `./fonte.api` na resolução: no modo `api` a base fictícia não entra no
bundle. Valor inválido derruba o bundle com mensagem clara.

## Emulador ou simulador

```bash
npx expo start --android   # emulador Android aberto (Android Studio)
npx expo start --ios       # simulador iOS (precisa do Xcode instalado)
```

## Gerar o APK de Android (instalável, sem loja)

```bash
npm install -g eas-cli          # ou use npx eas-cli@latest
eas login                       # conta Expo
eas init --id bd39f964-d013-4f57-ae7e-4172b4220fef   # vincula ao projeto do EAS (já está no app.json)
eas build -p android --profile preview
```

No fim, o EAS mostra um link e um QR code para baixar o `.apk`. No Android, permita a instalação de
"fontes desconhecidas" e instale.

> O `slug` do `app.json` é `brain-master`. Se o projeto do EAS tiver outro slug, ajuste o `slug`
> para o mesmo valor antes do `eas build`.

## Preparar a versão iOS

| Objetivo | Comando | Requisito |
|---|---|---|
| Testar no simulador do Mac | `eas build -p ios --profile preview-simulator` | conta Expo |
| Instalar em iPhones de teste | `eas device:create` e depois `eas build -p ios --profile preview` | Apple Developer (US$ 99/ano) |
| TestFlight e App Store | `eas build -p ios --profile production` e depois `eas submit -p ios` | Apple Developer e app criado no App Store Connect |

O bundle identifier é `com.brainmaster.obras`, igual nas duas plataformas. O EAS gera e guarda os
certificados quando você confirma no primeiro build.

## Estrutura

```
app/                   rotas (Expo Router)
  (auth)/              login e cadastro
  (app)/(tabs)/        abas: inicio, obras, medicoes, aprovacoes, financeiro, pagamentos, materiais, mais
  (app)/...            telas empilhadas: obra/[id], medicao/[id], fechamento/, relatorios, ...
components/ui/         kit visual (Botao, Campos, Folha, Dados, Feedback, Tela)
components/domain/     selos de status, listas, ações (correção, motivo, pagamento), perfil
components/telas/      telas reaproveitadas por mais de uma rota (início de cada perfil)
data/                  repo + hooks React Query (ponto único de troca para a API)
lib/                   sessão demo, perfis e navegação, toast, api.ts e token-seguro.ts (Entrega 2)
constants/theme.ts     tokens visuais (mesmos do web)
```

Os dados e as regras vêm de `packages/demo` (`@brain-master/demo`), o mesmo pacote usado pelo web.

## Integração (Entrega 2)

1. Criar `data/api-repository.ts` com as mesmas assinaturas de `demoRepository`, usando `lib/api.ts`.
2. Trocar a linha `repo` em `data/index.ts`.
3. Implementar o login real: `POST /auth/login` e `/auth/token-login`, gravando o JWT com
   `gravarToken()` (Keychain/Keystore).
4. Definir `EXPO_PUBLIC_API_URL` no perfil de build do `eas.json`. Use só a URL pública da API e
   **nunca** chaves.
5. Assinatura: abrir o checkout do Stripe pela API em uma página segura (navegador), nunca coletar
   cartão no app.

## Verificação feita (2026-11-30)

- `tsc` sem erros e `expo-doctor` com 18/18 verificações aprovadas.
- `expo export` gerou os bundles de Android e iOS (Hermes).
- Testado no emulador Android (API 36) pelo Expo Go:
  - Os 5 perfis.
  - Aprovação individual e em lote.
  - Correção com motivo (cadeia preservada).
  - Fechamento quinzenal (FCH gerado) e pagamento com confirmação.
  - Medição do engenheiro criada como pendente.
  - Dados mantidos após fechar e reabrir o app.
- **Não verificado:** iOS em aparelho ou simulador (não há Xcode nesta máquina) e build no EAS
  (precisa do login da conta Expo).

## Migração para o SDK 58 (2026-12-07)

Caminho: 54 → 55 → 57 → 58. O 56 foi pulado, como a Expo recomenda, por causa de uma regressão de
memória do Hermes V1 que só foi corrigida no `expo@57.0.9`. Backup antes da migração:
`~/Brain Master/backups-mobile/mobile-sdk54-2026-12-07.tar.gz`.

| Pacote | SDK 54 | SDK 58 |
|---|---|---|
| expo | 54.0.38 | 58.1.1 |
| react / react-dom | 19.1.0 | 19.3.0 |
| react-native | 0.81.5 | 0.88.1 |
| expo-router | 6.0.24 | 58.0.34 |
| react-native-gesture-handler | 2.28 | 3.3.0 |
| react-native-screens | 4.16 | 4.30.1 |
| react-native-safe-area-context | 5.6 | 5.11.1 |
| typescript / @types/react | 5.9 / 19.1 | 6.0.3 / 19.3 |
| módulos expo-* | 14–31 | 58.0.x (numeração única do SDK) |

O que mudou no código (sem alterar telas, visual ou regras):
- `app.json`: saíram `newArchEnabled` e `android.edgeToEdgeEnabled`, que viraram obrigatórios no SDK 55.
  O `expo install` adicionou o plugin `expo-status-bar`.
- `tsconfig.json`: saiu `baseUrl`, que ficou obsoleto no TypeScript 6. Os `paths` continuam relativos ao
  arquivo.
- Ajustes de tipo exigidos pelo React Native 0.87+, que agora usa a Strict TypeScript API:
  - `components/ui/Campos.tsx`: `forwardRef<TextInputInstance>`.
  - `app/(app)/(tabs)/_layout.tsx`: a cor do ícone inativo agora vem de `cor.textoTerc`, o mesmo valor
    de antes.
  - `app/(app)/(tabs)/medicoes.tsx`: `onRefresh` passa a envolver o `refetch`.

Dependência indireta: o `expo-router` puxa o `react-native-drawer-layout`, que pede o
`react-native-reanimated` 4.8, e este exige o RN 0.87 ou superior. Por isso não dá para parar no SDK 57
com o npm: o `--fix` falha com ERESOLVE. No SDK 58 a árvore resolve sem conflito.

Verificação no SDK 58:
- `tsc` sem erros no app e no `packages/demo`.
- `expo-doctor` com 20 de 20 verificações aprovadas.
- `expo install --check` em dia.
- `expo export` gerou os bundles de Android e iOS (2030 módulos).
- O Metro offline serve o manifesto `exposdk:58.0.0` no IP da rede.

**Não verificado:** o app aberto em aparelho. O emulador Android desta máquina travou no boot (QEMU,
exit 134), e o teste depende do Samsung com o Expo Go 58.
