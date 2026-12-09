# Laboratório de AppSec com MiniDesk

Este projeto simula a entrada de AppSec em uma empresa que já possui um sistema interno em produção, visando mapear e evoluir as práticas de segurança da equipe, garantindo expansão e aplicação da cultura de segurança em equipes de desenvolvimento de software.

O case acompanhará o processo simplificado iniciando pelos mapeamentos e modelagens iniciais da aplicação básica sob a ótica de segurança, recomendações e implementações iniciais de segurança, ações posteriores aplicadas em um contexto de quebra de segurança, e remediação progressiva.

## Aplicação de demonstração - MiniDesk

O MiniDesk simula um sistema interno de chamados de TI. Colaboradores abrem e consultam os próprios chamados e podem editá-los enquanto estiverem abertos. Administradores consultam a fila completa e encerram chamados. A aplicação roda localmente com contas fictícias e um banco SQLite.

[Arquitetura e regras de acesso](docs/aplicacao.md)

## Reprodução local

O guia cobre a execução no Windows e no Linux. A suíte verifica login, sessão e operações de chamados pela API, com SQLite em memória.

[Guia de execução e testes](docs/aplicacao.md#execução-local)
