# Plano do laboratório

| Etapa | Entrega |
| --- | --- |
| 1. Construção do MiniDesk | Aplicação funcional, [documentação do time de desenvolvimento](aplicacao.md) e [testes](../test/). |
| 2. Entrada de AppSec | [Mapeamento da aplicação](mapeamento-appsec.md) e [recomendações de segurança](recomendacoes-appsec.md) com prioridades justificadas. |
| 3. [Implementação dos controles](controles-appsec.md) | Ampliação da cobertura dos testes de segurança, integração dos testes e do CodeQL ao GitHub Actions, proteção da `main`, triagem e [remediação dos alertas](controles-appsec.md#remediação-dos-alertas). |
| 4. Validação dos controles | PR de refatoração com os resultados das verificações, evidências de bloqueio do merge em caso de falha e nova execução após as correções. |
| 5. Consolidação | Release final e comparação com a [versão legada](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0) para a defesa técnica do case. |

[Fluxograma no README](../README.md)
