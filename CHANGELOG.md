# Histórico de mudanças do MiniDesk

## 2.0.0

### Segurança

- A partir do [mapeamento da aplicação](docs/mapeamento-appsec.md), AppSec identificou cinco lacunas na cobertura dos testes da API e registrou as [recomendações para o backlog](docs/recomendacoes-appsec.md).
- O [PR #1](https://github.com/jotavioms/minidesk-appsec-lab/pull/1) ampliou a cobertura de autenticação e autorização, levando o total de testes de seis para nove. O GitHub Actions passou a executar os testes e a análise estática com CodeQL nos PRs direcionados à `main`.
- Na [triagem inicial do CodeQL](docs/controles-appsec.md#triagem-inicial-do-codeql), AppSec identificou três alertas no código legado, dois de severidade alta e um de severidade média.
- O [PR #3](https://github.com/jotavioms/minidesk-appsec-lab/pull/3) limitou as tentativas de login por IP e por conta e adicionou proteção contra CSRF. Em modo de produção, a aplicação passou a recusar HTTP e a marcar o cookie de sessão como `Secure`. Os testes da API passaram de nove para 18. Após o merge, o GitHub [encerrou os três alertas](docs/controles-appsec.md#remediação-dos-alertas) como corrigidos.

### Proteção da branch no GitHub

- Após o merge do PR de AppSec e a [primeira análise do CodeQL na `main`](https://github.com/jotavioms/minidesk-appsec-lab/actions/runs/49611246100), entrou em vigor o conjunto de regras [Proteção da main](https://github.com/jotavioms/minidesk-appsec-lab/rules/29606187).
- As mudanças na `main` passaram a exigir PR com a branch atualizada, aprovação do check `Testes da API` e resultados do CodeQL. Novos alertas de segurança de severidade alta ou crítica impedem o merge.
- O GitHub passou a bloquear a exclusão da `main` e o `force push` nessa branch.

### Refatoração

- No [PR #5](https://github.com/jotavioms/minidesk-appsec-lab/pull/5), o frontend passou a usar módulos ES nativos para separar navegação, telas e serviços de sessão e chamados. Os serviços compartilham um cliente HTTP.
- A API separou a configuração do Express das rotas de autenticação e chamados. A criação das tabelas e a carga inicial de dados passaram a ter funções próprias, mantendo a mesma transação. A [organização do código](docs/aplicacao.md#organização-do-código) indica onde localizar cada responsabilidade.

### Revisão da cobertura de autorização e sessão

- No [PR #6](https://github.com/jotavioms/minidesk-appsec-lab/pull/6), AppSec incluiu [dois testes](README.md#revisão-da-cobertura-de-autorização) para verificar que um colaborador não consegue consultar nem editar chamados de outra conta pelo ID. Os testes da API passaram de 18 para 20.
- O 21º teste da API verifica se a alteração da assinatura do [cookie de sessão](README.md#integridade-do-cookie-de-sessão) impede o acesso aos dados da conta.
- Desenvolvimento e AppSec incluíram [nove testes E2E](README.md#testes-e2e-no-navegador) com Playwright. O comando `npm test` passou a executar os testes da API e E2E.
- O frontend passou a cancelar requisições pendentes para impedir que um chamado voltasse a aparecer após o logout. O [teste de regressão](test/e2e/frontend.spec.js) elevou o total de testes E2E para dez.

## [1.0.0 - Aplicação Legada](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0)

### Adicionado

- Primeira versão funcional do MiniDesk com autenticação por sessão e gestão de chamados para colaboradores e administradores.
- Seis testes automatizados da API e [documentação de arquitetura, permissões e execução local](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/docs/aplicacao.md).
