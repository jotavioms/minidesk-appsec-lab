# Aplicação de demonstração

## Arquitetura

```mermaid
flowchart LR
    browser["Navegador<br/>HTML, CSS e JS"] <-->|"HTTP local e cookie"| api["Express<br/>Arquivos estáticos, API e autorização"]
    api <-->|"ID da conta"| session["Sessões em memória"]
    api <-->|"Consultas e gravações"| sqlite["SQLite<br/>Contas e chamados"]
```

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
