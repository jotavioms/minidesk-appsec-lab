# Laboratório de AppSec com MiniDesk

[Resumo](#resumo) · [Planejamento](#planejamento) · [Execução](#execução) · [Conclusão](#conclusão) · [Rodar localmente](docs/aplicacao.md#execução-local)

## Resumo

O MiniDesk é um sistema interno de chamados de TI. Este laboratório simula a entrada de uma equipe de AppSec em uma empresa fictícia que já usa o sistema. A equipe ampliou os testes da API para cobrir [cinco cenários de segurança](docs/controles-appsec.md#cobertura-dos-testes-da-api) que ficaram de fora da versão original. Por exemplo, os testes já confirmavam que um administrador conseguia encerrar um chamado. Agora também verificam se o sistema impede um colaborador de fazer o mesmo.

Para que os desenvolvedores recebessem esse retorno antes de integrar mudanças, a equipe configurou o GitHub para executar os testes e analisar o código com o CodeQL a cada pull request (PR).

A primeira análise do código legado gerou três alertas. A equipe começou limitando as tentativas de login. **Mesmo com todos os testes aprovados, o GitHub [bloqueou a integração](docs/imagens/merge-bloqueado-csrf.png) por causa de um alerta de severidade alta sobre Cross-Site Request Forgery (CSRF).** A equipe reuniu as três correções no [mesmo PR](https://github.com/jotavioms/minidesk-appsec-lab/pull/3), reforçou a proteção contra CSRF e validou em testes a recusa de conexões HTTP e a proteção do cookie de sessão no modo de produção. Após a integração, o GitHub encerrou os três alertas como corrigidos.

| O que mudou | [MiniDesk 1.0.0](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0) | MiniDesk 2.0.0 |
| --- | --- | --- |
| Testes da API | 6 | [21](test/api/api.test.js) |
| Testes end-to-end (E2E) | 0 | [10](test/e2e/frontend.spec.js) |
| Alertas do CodeQL | [3 no legado](docs/imagens/alertas-codeql-main.png) | [3 corrigidos](docs/imagens/alertas-corrigidos-main.png) |
| Integração na `main` | Sem automação no repositório | [PR obrigatório](docs/controles-appsec.md#critérios-para-integrar-mudanças-à-main), testes e CodeQL |

Desenvolvi este laboratório individualmente assumindo os papéis de desenvolvimento e AppSec, com assistência do Codex nos modelos GPT-6.2/6.3 Astra. Os PRs, as execuções do GitHub Actions e o bloqueio do merge ocorreram no próprio repositório.

## Planejamento

O [plano do laboratório](docs/plano.md) organiza o trabalho em cinco fases. Após as primeiras conversas com AppSec, o time de desenvolvimento priorizou uma refatoração que já estava no backlog. As duas equipes trabalharam em paralelo para que os novos controles estivessem ativos na `main` antes da integração da refatoração.

```mermaid
flowchart TD
    accTitle: Do MiniDesk 1.0.0 ao MiniDesk 2.0.0
    accDescr: Desenvolvimento e AppSec trabalham em paralelo. Os desenvolvedores executam os testes localmente. No PR, o GitHub Actions repete os testes e executa o CodeQL. Após o merge da refatoração, AppSec amplia a cobertura de autorização e sessão. As duas equipes implementam os testes E2E.
    A("MiniDesk 1.0.0<br/>Aplicação legada") --> B("Avaliação de AppSec<br/>e recomendações")
    B --> C("Desenvolvimento<br/>Refatoração do MiniDesk")
    B --> D("AppSec<br/>Testes da API e CodeQL")
    C --> L("Atualização da branch<br/>e testes locais")
    D --> E("Proteção da main<br/>e correção dos alertas")
    L --> F("PR de refatoração<br/>Testes da API e CodeQL")
    E --> F
    F --> J("Após o merge<br/>Autorização, sessão e testes E2E")
    J --> M("MiniDesk 2.0.0")

    classDef base fill:#112b45,stroke:#355875,color:#dceeff,stroke-width:1.5px
    classDef dev fill:#1c2853,stroke:#7084cc,color:#e0e7ff,stroke-width:1.5px
    classDef sec fill:#0a3641,stroke:#308e97,color:#cef9f8,stroke-width:1.5px
    classDef done fill:#103b31,stroke:#41a380,color:#cefae7,stroke-width:1.5px
    class A,B,F base
    class C,L dev
    class D,E,J sec
    class M done
```

## Execução

### Fase 1 - Construção do MiniDesk

O time de desenvolvimento disponibilizou a [primeira versão funcional do MiniDesk](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0), acompanhada da [arquitetura e das regras de acesso](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/docs/aplicacao.md) e de seis testes automatizados.

Colaboradores abrem e consultam os próprios chamados e podem editá-los enquanto estiverem abertos. Administradores consultam a fila completa e encerram chamados. A aplicação roda localmente com contas fictícias e um banco SQLite.

O [guia de execução e testes](docs/aplicacao.md#execução-local) cobre a versão atual no Windows e no Linux. Os testes verificam login, sessão e operações de chamados pela API, com SQLite em memória.

### Fase 2 - Entrada de AppSec

O MiniDesk foi o primeiro projeto da equipe de AppSec. Com base na arquitetura documentada pelo time de desenvolvimento e na prática de [avaliação de ameaças do OWASP SAMM](https://owaspsamm.org/model/design/threat-assessment/), a equipe avaliou quais falhas poderiam afetar o atendimento e quais delas os testes existentes detectariam.

| Etapa | O que AppSec fez no MiniDesk | Referência ou técnica |
| --- | --- | --- |
| [Casos de uso](docs/mapeamento-appsec.md#casos-de-uso) | Identificou quem pode realizar cada operação e qual resultado esperar. | [Microsoft SDL 3.1](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design) |
| [Fluxo no código](docs/mapeamento-appsec.md#rastreamento-das-requisições-no-código) | Seguiu a consulta e o encerramento de chamados do frontend ao banco para localizar as regras de acesso. | Leitura dirigida do código |
| [Ativos e impactos](docs/mapeamento-appsec.md#ativos-e-impactos-no-atendimento) | Relacionou o que precisa ser protegido às consequências de uma falha para o atendimento. | [Microsoft SDL 3.1](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design) |
| [Fronteira de confiança](docs/mapeamento-appsec.md#fronteira-de-confiança) | Marcou no diagrama a fronteira entre o navegador, controlado pelo usuário, e a API, que aplica as regras de acesso. | [Microsoft SDL 3.2](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design) |
| [Hipóteses de ameaça](docs/mapeamento-appsec.md#hipóteses-de-ameaça) | Descreveu como as regras poderiam falhar e quem seria afetado. | [Microsoft SDL 3.3](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design) |
| [Cobertura dos testes](docs/mapeamento-appsec.md#análise-da-cobertura-dos-testes-existentes) | Executou os testes e comparou as asserções com as regras de segurança. | [OWASP SAMM](https://owaspsamm.org/model/verification/requirements-driven-testing/) |

As [recomendações de segurança para o MiniDesk](docs/recomendacoes-appsec.md) encerram a Fase 2 com prioridades sugeridas para os testes automatizados e propostas de mecanismos de auditoria e integração contínua.

### Fase 3 - Implementação dos controles

Em paralelo à refatoração, AppSec ampliou os testes da API e adotou o CodeQL para Static Application Security Testing (SAST). O GitHub Actions passou a executar os testes e o CodeQL nos PRs para a `main`.

Após o merge do [PR #1](https://github.com/jotavioms/minidesk-appsec-lab/pull/1), a primeira análise do CodeQL na `main` apontou [três alertas no código legado](docs/controles-appsec.md#triagem-inicial-do-codeql). Com essa análise como referência, entraram em vigor as [regras de proteção da branch](docs/controles-appsec.md#critérios-para-integrar-mudanças-à-main). Como a ativação no GitHub não aparece no histórico de commits, adotamos o [CHANGELOG](CHANGELOG.md) para registrar quando as regras passaram a valer.

No [PR #3](https://github.com/jotavioms/minidesk-appsec-lab/pull/3), AppSec implementou a [limitação das tentativas de login](docs/controles-appsec.md#limites-das-tentativas-de-login) e a proteção contra CSRF. Em modo de produção, a aplicação passou a recusar HTTP e a marcar o cookie de sessão como `Secure`. A equipe validou esse comportamento com um servidor HTTPS temporário nos testes. A Fase 3 terminou com 18 testes automatizados e a [correção dos três alertas](docs/controles-appsec.md#remediação-dos-alertas) confirmada na `main`.

### Fase 4 - Refatoração do MiniDesk

Para facilitar a manutenção por outras equipes, os desenvolvedores separaram a navegação, a renderização das telas e as chamadas HTTP no frontend. Na API, as rotas de autenticação e de chamados passaram a ter [módulos próprios](docs/aplicacao.md#organização-do-código).

Os 18 testes passaram na execução local com `npm test`. No [PR #5](https://github.com/jotavioms/minidesk-appsec-lab/pull/5), o GitHub Actions repetiu os testes e executou a análise estática com o CodeQL. Os três checks passaram e o GitHub liberou o merge sem novos alertas nas alterações do PR.

[![PR de refatoração com os três checks aprovados e o merge liberado](docs/imagens/checks-refatoracao.png)](docs/imagens/checks-refatoracao.png)

### Fase 5 - Consolidação

#### Revisão da cobertura de autorização

Após a integração da refatoração, AppSec revisou a cobertura das [regras de acesso](docs/aplicacao.md#operações-e-permissões) do MiniDesk. Os testes já verificavam se a listagem retornava apenas os chamados do colaborador autenticado. Faltava verificar se ele conseguia consultar ou editar um chamado de outro colaborador ao informar o ID diretamente na requisição.

A [API](src/tickets.js) já verificava a propriedade do chamado nas duas operações. No [PR #6](https://github.com/jotavioms/minidesk-appsec-lab/pull/6), AppSec acrescentou dois [testes de autorização](test/api/api.test.js) com contas distintas de colaboradores, elevando o total de 18 para 20.

- **Consulta.** O primeiro usuário consegue consultar o próprio chamado. Ao informar o mesmo ID, o segundo recebe `404` com a mensagem `Chamado não encontrado.`, sem os dados do chamado.
- **Edição.** O segundo usuário tenta alterar o título e a descrição do chamado ainda aberto e recebe a mesma resposta. O proprietário consulta o chamado novamente e confirma que todos os campos permaneceram intactos.

#### Integridade do cookie de sessão

Os testes entre colaboradores partiam de sessões válidas. Para retomar a [hipótese de manipulação do cookie](docs/mapeamento-appsec.md#hipóteses-de-ameaça), AppSec acrescentou um [teste da API](test/api/api.test.js) que consulta `GET /api/me` duas vezes, mantendo o mesmo identificador de sessão.

- **Cookie original.** A API retornou `200` e os mesmos dados da conta autenticada no login.
- **Assinatura alterada.** A API retornou `401` sem expor os dados da conta.

A reutilização de um cookie válido obtido por terceiros ficou fora dessa verificação.

#### Testes E2E no navegador

Os testes da API enviavam o token CSRF diretamente. No navegador, a equipe confirmou que o [cliente HTTP](public/services/http-client.js) recupera o token após recarregar a página e permite salvar uma edição.

No [PR #9](https://github.com/jotavioms/minidesk-appsec-lab/pull/9), Desenvolvimento e AppSec implementaram nove testes E2E com Playwright e Chromium. Os testes cobrem login, gestão de chamados e logout. Também verificam as ações disponíveis por papel, a exibição de HTML como texto e o isolamento dos chamados ao [trocar de conta](docs/recomendacoes-appsec.md#casos-remanescentes-a-investigar) no mesmo navegador.

Na validação da versão 2.0.0 com latência simulada, uma consulta iniciada antes do logout voltou a exibir o chamado depois que a API encerrou a sessão. O frontend passou a cancelar as requisições pendentes ao encerrar a sessão. O [teste de regressão](test/e2e/frontend.spec.js) verifica se a tela de login permanece visível quando a resposta atrasa.

## Conclusão

Ao planejar o laboratório, eu previa que AppSec revisaria a refatoração manualmente. Mas **como os desenvolvedores verificariam a próxima mudança se AppSec já estivesse em outro projeto?** Essa dúvida me levou a antecipar a automação para que o time já pudesse usá-la na refatoração.

### Valores entregues

- **Proteção da aplicação.** AppSec tratou os [três alertas do legado](docs/imagens/alertas-corrigidos-main.png) e deixou verificações automáticas para as próximas mudanças no login, na proteção contra CSRF e no transporte do cookie de sessão.
- **Conhecimento compartilhado.** As cinco [recomendações de cobertura](docs/recomendacoes-appsec.md#cobertura-dos-testes-automatizados) viraram exemplos que os desenvolvedores podem executar. Quando um colaborador tenta encerrar um chamado, o [teste](test/api/api.test.js) verifica a recusa e confirma que o chamado continua aberto.
- **Autonomia na entrega.** A refatoração alterou 14 arquivos do frontend e da API e reutilizou os 18 testes existentes. Naquela [execução do PR](docs/imagens/checks-refatoracao.png), os testes levaram 11 segundos e a análise estática, 58 segundos.

### Aprendizados

- **Implantação do CodeQL.** O primeiro PR passou sem novos alertas. Os três problemas apareceram na [análise da `main`](docs/controles-appsec.md#triagem-inicial-do-codeql). Em outra implantação, vale analisar o código legado antes de abrir o primeiro PR.
- **Modelagem de ameaças.** O [mapeamento](docs/mapeamento-appsec.md#hipóteses-de-ameaça) considerou o risco de associar a sessão à conta errada. O alerta de CSRF mostrou que, mesmo com a conta correta, faltava considerar uma solicitação enviada pelo navegador sem o conhecimento do titular.
- **Cobertura de autorização.** Os testes da listagem deixaram de fora a consulta e a edição por ID entre contas. A [revisão após a refatoração](#revisão-da-cobertura-de-autorização) mostrou a importância de conferir cada regra em todas as operações que a aplicam.

### Decisões e limitações

| Decisão | O que pesou na escolha | Trade-off |
| --- | --- | --- |
| Reunir as correções no [PR #3](docs/controles-appsec.md#remediação-dos-alertas) | O plano era abrir três PRs. O alerta de CSRF impediu a integração isolada do limite de login. | O PR ficou maior. Para facilitar a revisão, a equipe manteve um commit por correção. |
| [Bloquear o merge](docs/controles-appsec.md#bloqueio-e-liberação-do-merge) por severidade alta ou crítica | Permitir a triagem dos demais alertas sem interromper a entrega. | Um alerta médio pode chegar à `main`. No caso do cookie, a equipe decidiu corrigi-lo mesmo com o merge liberado. |
| Limitar o login por [janelas de um minuto](docs/controles-appsec.md#limites-das-tentativas-de-login) | A janela fixa simplifica o controle e permite a recuperação automática do acesso. | Após três falhas, até o titular precisa aguardar o fim da janela. Terceiros podem prolongar a indisponibilidade repetindo as falhas nas janelas seguintes. |
| Manter a [verificação de senha](docs/controles-appsec.md#tempo-de-resposta-do-login) apenas para contas existentes | As contas de demonstração são públicas. Calcular o hash para logins desconhecidos aumentaria o custo de processamento. | Mesmo com a mesma mensagem de erro, o tempo de resposta pode revelar se uma conta existe. O laboratório não mediu esse efeito. |
| Usar um [token CSRF por sessão](src/auth.js) | O frontend dispensa a troca de token a cada requisição. | Um token exposto permanece válido enquanto durar aquela sessão. |

### Próximos passos

**Pendências da avaliação inicial**

- **Auditoria dos chamados.** Implementar o [histórico de alterações](docs/recomendacoes-appsec.md#mecanismos-de-segurança) para identificar quem editou ou encerrou um chamado, quando e o que mudou.

**Possibilidades para uma nova etapa**

- **Gestão de alertas.** Definir quem acompanha os alertas que não bloqueiam o merge até sua resolução.
- **Software Composition Analysis (SCA).** Verificar se as atualizações introduzem dependências com vulnerabilidades conhecidas.
- **Dynamic Application Security Testing (DAST).** Avaliar que cobertura adicional a inspeção de cabeçalhos e cookies oferece com o MiniDesk em execução.
