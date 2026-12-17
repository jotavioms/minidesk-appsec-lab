# Aplicação de demonstração

## Arquitetura

```mermaid
flowchart TD
    accTitle: Arquitetura do MiniDesk
    accDescr: O Express recebe requisições do navegador. A autenticação consulta as sessões em memória e as contas no SQLite. As rotas de chamados aplicam as permissões da conta autenticada.
    browser["Navegador<br/>Interface e serviços HTTP"] <-->|"Mesma origem"| app["Express<br/>create-app.js"]
    app --> auth["Sessão e autenticação<br/>auth.js"]
    auth <-->|"ID da conta e token CSRF"| session["Sessões em memória"]
    auth -->|"Conta autenticada"| tickets["Gestão de chamados<br/>tickets.js"]
    auth <-->|"Contas"| sqlite["SQLite"]
    tickets <-->|"Chamados"| sqlite
```

### Organização do código

| Área | Onde procurar |
| --- | --- |
| Navegação e telas | [main.js](../public/main.js) coordena os eventos e passa a conta e o chamado para cada ação. [views.js](../public/views.js) atualiza o DOM. |
| Requisições | Os serviços de [sessão](../public/services/session-service.js) e [chamados](../public/services/ticket-service.js) definem as rotas e os métodos HTTP. O [cliente HTTP](../public/services/http-client.js) envia as requisições e mantém o token CSRF em memória. |
| Inicialização | [server.js](../src/server.js) abre o banco e inicia o servidor. [create-app.js](../src/create-app.js) monta o Express e define a ordem dos middlewares e das rotas. |
| Autenticação | [auth.js](../src/auth.js) limita as tentativas de login, gerencia a sessão e identifica a conta. [csrf.js](../src/csrf.js) valida a origem e o token da sessão. |
| Chamados | [tickets.js](../src/tickets.js) valida os dados, aplica as regras de acesso e executa as consultas parametrizadas. |
| Banco de dados | [db.js](../src/db.js) cria as tabelas e carrega as contas e os chamados de demonstração em uma única transação. |

### Fluxo de requisição

1. O navegador carrega a interface e envia as ações para a API na mesma origem.
2. No login, a API verifica as credenciais e guarda o ID da conta e o token CSRF na sessão. O navegador recebe o cookie de sessão e o cliente HTTP lê o token no cabeçalho `X-CSRF-Token`.
3. Ao recarregar a página, o frontend recupera a conta e o token por `GET /api/me`. Reiniciar o servidor encerra as sessões.
4. A API confere a origem das operações de escrita, inclusive no login. Para as escritas autenticadas, também exige o token CSRF. As rotas de chamados consultam a conta identificada pela sessão para aplicar as permissões abaixo.

## Operações e permissões

| Operação | Colaborador | Administrador |
| --- | --- | --- |
| Criar chamado | Em seu nome | Sem permissão |
| Listar e consultar | Somente os próprios | Todos |
| Editar título e descrição | Somente os próprios enquanto abertos | Sem permissão |
| Encerrar | Sem permissão | Qualquer chamado aberto |

## Contas de demonstração

| Usuário | Papel | Senha padrão |
| --- | --- | --- |
| `ana` | Colaborador | `MiniDesk@2026!` |
| `bruno` | Colaborador | `MiniDesk@2026!` |
| `admin` | Administrador | `MiniDesk@2026!` |

## Execução local

### Dependências

**Node.js 24 LTS**, a partir da versão 24.15.0 na série 24, com npm. O SQLite vem integrado.

[Instalação oficial para Windows e Linux](https://nodejs.org/en/download)

Verifique as versões.

```sh
node --version
npm --version
```

**Windows PowerShell.** Use `npm.cmd` no lugar de `npm` em todo o passo a passo.

```powershell
node --version
npm.cmd --version
```

### Inicialização

Na raiz do repositório, instale as dependências da aplicação.

```sh
npm ci
```

Inicialize o banco de dados.

```sh
npm run init-db
```

Inicie o servidor.

```sh
npm start
```

Confirme que a tela de login aparece no navegador e entre com uma conta de demonstração.

[Abrir o MiniDesk](http://127.0.0.1:3000)

[Contas de demonstração](#contas-de-demonstração)

O servidor local usa HTTP em `127.0.0.1` e a porta definida por `PORT` (padrão `3000`). Por padrão, a API aceita essa mesma origem. Se configurar `APP_ORIGIN`, use a origem exata do frontend, com protocolo e porta, sem caminho.

O comando `npm start` inicia apenas o servidor HTTP local. Com `NODE_ENV=production`, a aplicação recusa as requisições a esse servidor com `403`. Para validar o login por HTTPS e o atributo `Secure` do cookie sem configurar certificados na máquina do desenvolvedor, os [testes da API](../test/api/api.test.js) iniciam um servidor HTTPS temporário com certificado gerado em memória.

### Testes

Para os testes end-to-end (E2E), instale o Chromium com `npm exec -- playwright install chromium`.

- API e E2E com `npm test`
- Apenas API com `npm run test-api`
- Apenas E2E com `npm run test-e2e`

## Limites do ambiente de demonstração

- **Instância única.** As sessões e os [contadores de login](https://express-rate-limit.mintlify.app/reference/configuration#windowms) ficam na memória de cada processo. Reiniciar o servidor zera os contadores. Duas instâncias teriam contagens independentes.
- **Conexão direta.** O servidor local recebe a conexão do navegador. O laboratório não simula um [proxy reverso](https://expressjs.com/en/guide/behind-proxies.html) que encerra a conexão HTTPS e encaminha o IP do cliente.
- **Custo do login.** A verificação de senha usa [`scryptSync`](../src/db.js). Cada cálculo ocupa o [event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop) até terminar. Limitar a frequência das requisições reduz o número de cálculos, mas o custo de cada um permanece.
