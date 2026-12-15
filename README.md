# Laboratório de AppSec com MiniDesk

Este projeto simula a entrada de uma equipe de AppSec em uma empresa com um sistema interno em produção. O objetivo é conhecer as práticas de segurança existentes e incorporar esse trabalho à rotina de desenvolvimento.

O [plano do laboratório](docs/plano.md) organiza o case em cinco fases. Enquanto o time de desenvolvimento refatora o MiniDesk, AppSec transforma as regras de autorização em testes automatizados. Com os controles integrados à `main`, o PR de refatoração permitirá verificar se a integração contínua (CI) detecta regressões de segurança e bloqueia o merge.

```mermaid
flowchart TD
    accTitle: Do MiniDesk 1.0.0 à versão final
    accDescr: Após a avaliação inicial, desenvolvimento e AppSec trabalham em paralelo. O PR de refatoração passa pelos controles da main. Se uma verificação obrigatória falhar, a mudança volta para correção antes do merge.
    A("MiniDesk 1.0.0") --> B("Avaliação inicial de AppSec<br/>e recomendações")
    B --> C("Desenvolvimento<br/>Refatoração do MiniDesk")
    B --> D("AppSec<br/>Testes de autorização e SAST")
    C --> K("Execução dos testes existentes")
    D --> E("Controles integrados à main")
    K --> F("PR de refatoração")
    E --> F
    F --> G("Verificações no GitHub Actions")
    G --> H{"CI aprovada?"}
    H -->|Não| I("Análise e correção")
    I --> G
    H -->|Sim| J("Merge na main e release final")

    classDef base fill:#112b45,stroke:#355875,color:#dceeff,stroke-width:1.5px
    classDef dev fill:#1c2853,stroke:#7084cc,color:#e0e7ff,stroke-width:1.5px
    classDef sec fill:#0a3641,stroke:#308e97,color:#cef9f8,stroke-width:1.5px
    classDef fix fill:#412818,stroke:#c68143,color:#ffe3bd,stroke-width:1.5px
    classDef done fill:#103b31,stroke:#41a380,color:#cefae7,stroke-width:1.5px
    class A,B,F,G,H base
    class C,K dev
    class D,E sec
    class I fix
    class J done
```

## Fase 1 - Construção do MiniDesk

O time de desenvolvimento disponibilizou a primeira versão funcional do MiniDesk, acompanhada da documentação de arquitetura, das regras de acesso e dos testes automatizados.

### Aplicação de demonstração - MiniDesk

O MiniDesk simula um sistema interno de chamados de TI. Colaboradores abrem e consultam os próprios chamados e podem editá-los enquanto estiverem abertos. Administradores consultam a fila completa e encerram chamados. A aplicação roda localmente com contas fictícias e um banco SQLite.

[Arquitetura e regras de acesso](docs/aplicacao.md)

### Reprodução local

O guia cobre a execução no Windows e no Linux. Os testes automatizados verificam login, sessão e operações de chamados pela API, com SQLite em memória.

[Guia de execução e testes](docs/aplicacao.md#execução-local)
