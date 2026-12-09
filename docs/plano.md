# Plano do laboratório

| Etapa | Objetivo | Evidência esperada |
| --- | --- | --- |
| 1. Especificação e arquitetura | Definir o problema, os atores, as regras de acesso e os limites da aplicação. | [Arquitetura e matriz de permissões](aplicacao.md). |
| 2. Implementação funcional | Entregar os fluxos de chamados com dados fictícios e execução local reproduzível. | [Instruções de execução local](../README.md#execução-local) e [suíte de testes funcionais](../test/). |
| 3. Cenários de avaliação | Delimitar os comportamentos de autorização a avaliar e as condições do laboratório local. | Cenários de avaliação vinculados às regras de acesso. |
| 4. Análise de segurança | Modelar ameaças com STRIDE e priorizar os riscos por impacto e probabilidade. | Relatório com evidências, prioridades justificadas e controles propostos. |
| 5. Mitigação e validação | Implementar os controles aprovados e verificar o comportamento antes e depois das correções. | Alterações de código e testes de regressão. |
| 6. Integração contínua | Executar os testes e as verificações de segurança selecionadas a cada mudança. | Pipeline no GitHub Actions e registros de execução com sucesso e falha. |
| 7. Portfólio e defesa técnica | Apresentar as decisões, os resultados e os limites do laboratório. | Case técnico e roteiro de apresentação de 5 a 10 minutos. |
