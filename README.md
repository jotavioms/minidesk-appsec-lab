# Laboratório de AppSec com MiniDesk

Este laboratório de AppSec documenta a aplicação do ciclo de desenvolvimento seguro de software (SSDLC) a um sistema de exemplo. O projeto conecta regras de negócio e modelagem de ameaças à priorização de riscos, à implementação de controles e à validação por testes e integração contínua.

[Plano do laboratório](docs/plano.md)

## Aplicação de demonstração

O MiniDesk simula um sistema interno de chamados de TI. Colaboradores abrem e consultam os próprios chamados e podem editá-los enquanto estiverem abertos. Administradores consultam a fila completa e encerram chamados. A aplicação roda localmente com contas fictícias e um banco SQLite.

[Arquitetura e regras de acesso](docs/aplicacao.md)

## Dependências do projeto

**Node.js 24 LTS**, a partir da versão 24.15.0 na série 24, com npm. O SQLite vem integrado.

[Instalação oficial para Windows e Linux](https://nodejs.org/en/download)

Verifique as versões.

```sh
node --version
npm --version
```

**Windows PowerShell:** use `npm.cmd` no lugar de `npm` em todo o passo a passo.

```powershell
node --version
npm.cmd --version
```

## Execução local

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

Confirme que a tela de login aparece no navegador.

[Abrir o MiniDesk](http://127.0.0.1:3000)

[Contas de demonstração](docs/aplicacao.md#contas-de-demonstração)

## Testes

A suíte verifica login, sessão e operações de chamados pela API, com SQLite em memória.

```sh
npm test
```
