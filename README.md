# Local Lead Finder - LLF

<img width="1869" height="880" alt="image" src="https://github.com/user-attachments/assets/2c10f468-a0fa-41aa-a5da-3f5e03753227" />

Esta ferramenta foi criada para auxiliar no processo de busca por leads e vagas de emprego. Ela simplifica o mapeamento de empresas locais através da API do Google Places, realiza a extração automatizada de e-mails, redes sociais e contatos de WhatsApp diretamente dos websites das empresas e agiliza a exportação dos dados.

## Novas Funcionalidades (Evoluídas)

- **Extração de Canais de Contato Completos**: Varredura inteligente de sites buscando e-mails, **Instagram**, **Facebook**, **LinkedIn** e links diretos de **WhatsApp**.
- **Console do Scraper em Tempo Real**: Terminal integrado no frontend que exibe logs detalhados do progresso de varredura de cada lead.
- **Suporte a Variáveis de Ambiente (.env)**: Possibilidade de configurar a API Key do Google Places diretamente no servidor para evitar a inserção manual em toda busca.
- **Ordenação Dinâmica**: Ordenação imediata dos resultados na tabela clicando nos cabeçalhos de *Nome* e *Avaliação*.
- **Scraper Resiliente**: Bypass inteligente de erros de certificado SSL/HTTPS inválidos ou expirados (comuns em pequenos negócios locais) e controle de timeout de 8 segundos para evitar travamentos.

## Requisitos

- Node.js (versão 16 ou superior)
- Uma chave de API do Google Cloud com a API do Google Places (New) habilitada

## Instalação

1. Clone ou baixe os arquivos para o seu computador.
2. Abra o terminal na pasta do projeto.
3. Instale as dependências executando:
   ```bash
   npm install
   ```

## Configuração (Opcional - Chave de API no Servidor)

Se quiser deixar sua API Key do Google Places salva de forma definitiva, você pode configurar o arquivo de variáveis de ambiente:

1. Renomeie ou copie o arquivo `.env.example` para `.env`.
2. Abra o arquivo `.env` e insira sua chave:
   ```env
   GOOGLE_PLACES_API_KEY=SUA_CHAVE_AQUI
   ```

## Como Usar

1. Inicie o servidor local executando:
   ```bash
   npm start
   ```
2. Abra o seu navegador e acesse:
   ```
   http://localhost:3000
   ```
3. Se você configurou a chave no arquivo `.env`, o sistema mostrará um selo verde **"No Servidor"** no campo de chave de API. Caso contrário, cole sua chave no campo da interface.
4. Digite o termo de busca (ex: *empresas de tecnologia*) e a localidade (ex: *São Luís, Maranhão*).
5. Clique em **"Iniciar Busca"** para carregar os resultados e iniciar a varredura automática no console em tempo real.
6. Filtre, ordene clicando nas colunas da tabela e exporte os dados para planilhas CSV ou JSON usando os botões de exportação.
