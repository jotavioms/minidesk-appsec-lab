# Aplicação de demonstração

## Arquitetura

```mermaid
flowchart LR
    browser["Navegador<br/>HTML, CSS e JS"] <-->|"HTTP local e cookie"| api["Express<br/>Arquivos estáticos, API e autorização"]
    api <-->|"ID da conta"| session["Sessões em memória"]
    api <-->|"Consultas e gravações"| sqlite["SQLite<br/>Contas e chamados"]
```

### Organização do código

**Frontend.** HTML, CSS e JavaScript em módulos ES nativos. `main.js` coordena eventos e navegação, `views.js` atualiza o DOM e os serviços de sessão e chamados compartilham um cliente HTTP.

**Backend.** Node.js com Express, sessões em memória e SQLite. `server.js` abre o banco e inicia o servidor HTTP. `create-app.js` monta o Express sem abrir porta, o que permite à suíte usar uma porta própria. As rotas ficam em `auth.js` e `tickets.js`. O esquema e a carga inicial ficam em `db.js`.

### Fluxo de requisição

1. O navegador carrega a interface e envia as ações para a API na mesma origem.
2. No login, o Express verifica a senha, guarda o ID da conta na sessão e envia um cookie que identifica a sessão. Reiniciar o servidor encerra as sessões.
3. Em uma requisição autenticada, a API carrega a conta no SQLite, aplica a regra de acesso e consulta ou grava o chamado.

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

### Testes

```sh
npm test
```
