# Laboratório de AppSec com MiniDesk

Este projeto simula a entrada de uma equipe de AppSec em uma empresa com um sistema interno em produção. O objetivo é conhecer as práticas de segurança existentes e incorporar esse trabalho à rotina de desenvolvimento.

O [plano do laboratório](docs/plano.md) organiza o case em cinco fases. Após as primeiras conversas com AppSec, o time de desenvolvimento prioriza uma refatoração que já estava no backlog. Em paralelo, AppSec amplia os testes da API e integra a análise estática ao GitHub Actions. Com os controles ativos na `main`, os próprios desenvolvedores podem verificar se a reorganização do código preserva as regras de acesso.

A proteção da `main` foi configurada diretamente no GitHub e só entrou em vigor após o merge do PR de AppSec. Como essa ativação não aparece no histórico de commits, adotamos um [histórico de mudanças (CHANGELOG)](CHANGELOG.md) para registrar quando essas configurações passaram a valer e acompanhar a evolução do projeto.

```mermaid
flowchart TD
    accTitle: Do MiniDesk 1.0.0 à versão final
    accDescr: Desenvolvimento e AppSec trabalham em paralelo. Após incorporar as mudanças da main, os desenvolvedores executam os testes da API localmente. No PR, o GitHub Actions repete os testes e executa o CodeQL. A revisão final compara as duas versões do MiniDesk.
    A("MiniDesk 1.0.0") --> B("Avaliação inicial de AppSec<br/>e recomendações")
    B --> C("Desenvolvimento<br/>Refatoração do MiniDesk")
    B --> D("AppSec<br/>Testes da API e CodeQL")
    D --> E("Proteção da main<br/>Correção dos três alertas")
    C --> K("Atualização da branch<br/>com os controles da main")
    E --> K
    K --> L("Testes locais da API")
    L --> F("GitHub Actions no PR<br/>Testes da API e CodeQL")
    F --> H{"Checks aprovados?"}
    H -->|Não| I("Ajuste no mesmo PR")
    I --> F
    H -->|Sim| G("Merge na main")
    G --> J("Revisão e release final<br/>Comparação com a 1.0.0")

    classDef base fill:#112b45,stroke:#355875,color:#dceeff,stroke-width:1.5px
    classDef dev fill:#1c2853,stroke:#7084cc,color:#e0e7ff,stroke-width:1.5px
    classDef sec fill:#0a3641,stroke:#308e97,color:#cef9f8,stroke-width:1.5px
    classDef fix fill:#412818,stroke:#c68143,color:#ffe3bd,stroke-width:1.5px
    classDef done fill:#103b31,stroke:#41a380,color:#cefae7,stroke-width:1.5px
    class A,B,F,G,H base
    class C,K,L dev
    class D,E sec
    class I fix
    class J done
```

## Fase 1 - Construção do MiniDesk

O time de desenvolvimento disponibilizou a [primeira versão funcional do MiniDesk](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0), acompanhada da documentação de arquitetura, das regras de acesso e dos testes automatizados.

### Aplicação de demonstração - MiniDesk

O MiniDesk simula um sistema interno de chamados de TI. Colaboradores abrem e consultam os próprios chamados e podem editá-los enquanto estiverem abertos. Administradores consultam a fila completa e encerram chamados. A aplicação roda localmente com contas fictícias e um banco SQLite.

[Arquitetura e regras de acesso](docs/aplicacao.md)

### Reprodução local

O guia cobre a execução no Windows e no Linux. Os testes automatizados verificam login, sessão e operações de chamados pela API, com SQLite em memória.

[Guia de execução e testes](docs/aplicacao.md#execução-local)

## Fase 2 - Entrada de AppSec

Com o MiniDesk já em operação, a empresa formou sua primeira equipe de AppSec. O sistema de chamados foi escolhido como primeiro projeto para avaliar as práticas de segurança existentes e identificar oportunidades de melhoria no processo de desenvolvimento.

No planejamento desta fase, a prática de [avaliação de ameaças do OWASP SAMM](https://owaspsamm.org/model/design/threat-assessment/) orientou a escolha de uma modelagem leve, a partir da arquitetura já documentada pelo time de desenvolvimento.

| Etapa | O que AppSec fez no MiniDesk | Referência ou técnica utilizada |
| --- | --- | --- |
| [Casos de uso](docs/mapeamento-appsec.md#casos-de-uso) | Identificou quem pode realizar cada operação e qual resultado esperar. | [Microsoft SDL, prática 3.1: identificação de casos de uso e atores](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design). |
| [Rastreamento das requisições no código](docs/mapeamento-appsec.md#rastreamento-das-requisições-no-código) | Acompanhou a consulta e o encerramento de chamados do frontend até o banco para localizar as regras de acesso. | Rastreamento manual de requisições e leitura dirigida do código. |
| [Ativos e impactos no atendimento](docs/mapeamento-appsec.md#ativos-e-impactos-no-atendimento) | Relacionou cada função ao que precisa ser protegido e às consequências de uma falha para o atendimento. | [Microsoft SDL, prática 3.1: identificação de ativos e consequências para os usuários](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design). |
| [Fronteira de confiança](docs/mapeamento-appsec.md#fronteira-de-confiança) | Marcou no diagrama onde termina o controle do navegador e onde a API decide quais operações permitir. | [Microsoft SDL, prática 3.2: análise da arquitetura e das fronteiras de confiança](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design). |
| [Hipóteses de ameaça](docs/mapeamento-appsec.md#hipóteses-de-ameaça) | Descreveu como as regras poderiam falhar ou ser abusadas e quem seria afetado em cada cenário. | [Microsoft SDL, prática 3.3: identificação de ameaças](https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design). |
| [Análise da cobertura dos testes existentes](docs/mapeamento-appsec.md#análise-da-cobertura-dos-testes-existentes) | Avaliou a execução dos testes automatizados e comparou as asserções com as regras de segurança para identificar os cenários sem cobertura. | Revisão de testes orientada a requisitos, alinhada à prática de [Requirements-driven Testing do OWASP SAMM](https://owaspsamm.org/model/verification/requirements-driven-testing/). |

As [recomendações de segurança para o MiniDesk](docs/recomendacoes-appsec.md) encerram a Fase 2 com prioridades sugeridas para os testes automatizados e propostas de mecanismos de auditoria e integração contínua.

## Fase 3 - Implementação dos controles

Em paralelo à refatoração do MiniDesk, AppSec ampliou a cobertura dos testes da API e configurou o GitHub Actions para executar os testes e a análise estática (SAST) com CodeQL nos PRs direcionados à `main`.

Após o merge do [PR #1](https://github.com/jotavioms/minidesk-appsec-lab/pull/1), a primeira análise do CodeQL na `main` apontou [três alertas no código legado](docs/controles-appsec.md#triagem-inicial-do-codeql). Com essa análise como referência, entraram em vigor as [regras de proteção da branch](docs/controles-appsec.md#critérios-para-integrar-mudanças-à-main).

No [PR #3](https://github.com/jotavioms/minidesk-appsec-lab/pull/3), os testes passaram, mas o alerta de CSRF bloqueou o merge. A Fase 3 terminou com 18 testes automatizados e a [correção dos três alertas](docs/controles-appsec.md#remediação-dos-alertas) confirmada na `main`.

## Fase 4 - Refatoração do MiniDesk

Para facilitar a manutenção por outras equipes, a equipe de desenvolvimento separou a navegação, a renderização das telas e as chamadas HTTP no frontend. Na API, as rotas de autenticação e de chamados passaram a ter [módulos próprios](docs/aplicacao.md#organização-do-código).

Os 18 testes passaram na execução local com `npm test`. No [PR #5](https://github.com/jotavioms/minidesk-appsec-lab/pull/5), o GitHub Actions repetiu os testes e executou a análise estática com o CodeQL. Os três checks passaram e o GitHub liberou o merge sem novos alertas nas alterações do PR.

[![PR de refatoração com os três checks aprovados e o merge liberado](docs/imagens/checks-refatoracao.png)](docs/imagens/checks-refatoracao.png)

## Fase 5 - Consolidação

### Revisão da cobertura de autorização

Após a integração da refatoração, AppSec revisou a cobertura das [regras de acesso](docs/aplicacao.md#operações-e-permissões) do MiniDesk. Os testes já verificavam se a listagem retornava apenas os chamados do colaborador autenticado. Faltava verificar se ele conseguia consultar ou editar um chamado de outro colaborador ao informar o ID diretamente na requisição.

A [API](src/tickets.js) já verificava a propriedade do chamado nas duas operações. Os novos [testes de autorização](test/api.test.js) usam duas contas com o papel de `colaborador`.

- **Consulta.** O primeiro usuário consegue consultar o próprio chamado. Ao informar o mesmo ID, o segundo recebe `404` com a mensagem `Chamado não encontrado.`, sem os dados do chamado.
- **Edição.** O segundo usuário tenta alterar o título e a descrição do chamado ainda aberto e recebe a mesma resposta. O proprietário consulta o chamado novamente e confirma que todos os campos permaneceram intactos.
