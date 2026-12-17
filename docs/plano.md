# Plano do laboratório

| Etapa | Entrega |
| --- | --- |
| 1. Construção do MiniDesk | Aplicação funcional, [documentação do time de desenvolvimento](aplicacao.md) e [testes](../test/api/). |
| 2. Entrada de AppSec | [Mapeamento da aplicação](mapeamento-appsec.md) e [recomendações de segurança](recomendacoes-appsec.md) com prioridades justificadas. |
| 3. [Implementação dos controles](controles-appsec.md) | Ampliação da cobertura dos testes de segurança, integração dos testes e do CodeQL ao GitHub Actions, proteção da `main`, triagem e [remediação dos alertas](controles-appsec.md#remediação-dos-alertas). |
| 4. [Refatoração do MiniDesk](aplicacao.md#organização-do-código) | Reorganização do frontend e da API sem mudanças nas regras de negócio. Os desenvolvedores executam os testes localmente. No PR, o GitHub Actions repete os testes e executa o CodeQL. A equipe trata eventuais falhas no mesmo PR. |
| 5. Consolidação | Revisão da cobertura dos controles de segurança, inclusão de testes de [autorização](../README.md#revisão-da-cobertura-de-autorização), [integridade do cookie de sessão](../README.md#integridade-do-cookie-de-sessão) e [E2E](../README.md#testes-e2e-no-navegador), revisão da documentação e comparação da versão 2.0.0 com a [versão legada](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0). |

[Fluxograma no README](../README.md#planejamento)
