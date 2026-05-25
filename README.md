# Local Lead Finder - LLF

<img width="1869" height="880" alt="image" src="https://github.com/user-attachments/assets/2c10f468-a0fa-41aa-a5da-3f5e03753227" />

Esta ferramenta foi criada para auxiliar no processo de busca por vagas de emprego. Ela simplifica o mapeamento de empresas locais através da API do Google Places e realiza a extração automatizada de e-mails de contato a partir dos websites das empresas para facilitar o envio de currículos.

## Requisitos

- Node.js (versao 16 ou superior)
- Uma chave de API do Google Cloud com a API do Google Places (New) habilitada

## Instalacao

1. Clone ou baixe os arquivos para o seu computador.
2. Abra o terminal na pasta do projeto.
3. Instale as dependencias executando:
   ```bash
   npm install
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
3. Insira sua Chave de API do Google Maps, o termo que deseja buscar (ex: empresas de tecnologia) e a localidade (ex: Sao Luis, Maranhao).
4. Clique em "Iniciar Busca" para carregar os resultados e iniciar a varredura automática de e-mails.
5. Filtre as empresas na tabela e exporte os dados para planilhas CSV ou JSON clicando nos botoes de exportacao.
