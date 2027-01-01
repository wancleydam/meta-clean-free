# Testes

## Resultado desta versão
Rodada de 31/12/2026, em Windows 11, sobre o pacote que vai para o servidor. Muitos testes percorrem dezenas de casos. A contagem e a saída completa estão em `documentacao/resultado-dos-testes.txt`.

| Conjunto | O que prova | Resultado |
|---|---|---|
| Motor | 105 arquivos com marcas em cada campo; leitores independentes; casos montados byte a byte | Aprovado |
| Arquivos corrompidos | 6.300 variações com bytes trocados, cortados, repetidos e acrescentados. A suíte repete cerca de 2.500 a cada rodada. | Nenhum travamento e nenhum erro inesperado |
| Tela | Seleção, arraste, teclado, uso sem internet, instalação, 40 páginas em cinco larguras, regras automáticas de acessibilidade | Aprovado |
| 1 GB no navegador | MP4, JPG e PDF baixados inteiros, com menos de 400 MB de memória extra | Aprovado |
| Entrega das páginas | As 40 páginas em três servidores imitados: LiteSpeed, Apache e um sem `.htaccess` | Aprovado |
| Correção do contato | O pacote anterior instalado, a falha reproduzida, os arquivos trocados por cima e a mensagem recebida no painel | Aprovado |
| Hora e fuso | Virada do dia e do ano, anos com horário de verão, visitas de Manaus e de Tóquio, navegador travado, aparelho com a hora errada e dez visitas durante a atualização | Aprovado |
| Servidor | Instalação, entrada, 15 telas em cinco larguras, registros, contato, backup, rotina, recuperação | Aprovado |
| Busca e Google | 40 endereços, dados estruturados, sitemap, consentimento e anúncios simulados | Aprovado |
| Aparência | Nove temas com contraste medido, nove datas comemorativas e o enfeite de fora de época | Aprovado |
| E-mail | Servidor local com TLS direto e STARTTLS, certificado estranho recusado | Aprovado |
| Atualização | Versão anterior instalada de verdade, usada, atualizada, backup antigo restaurado e volta à versão anterior | Aprovado |
| Outros navegadores | Edge 159 e Firefox 162 com os 105 arquivos: 103 cópias iguais às do Chrome e as duas recusas esperadas | Aprovado |
| Dependências | `npm audit` | Nenhuma falha conhecida |

## O que os 105 arquivos conferem
Cada arquivo de teste leva a mesma palavra secreta em todos os campos de metadados e outra palavra no conteúdo visível. Depois da limpeza:

- a palavra secreta não pode existir em nenhum byte da cópia, nem dentro de partes compactadas;
- a palavra visível precisa continuar no texto;
- os pixels são comparados um a um, inclusive orientação, transparência, quadros e perfil de cor;
- as trilhas de vídeo e áudio têm a mesma soma de verificação;
- cada página de PDF é desenhada antes e depois, e as imagens são comparadas;
- os documentos são reabertos por bibliotecas que não têm relação com o motor.

Os leitores são ExifTool 13.72, FFmpeg 9.1, Pillow, PyMuPDF, pypdf, python-docx, openpyxl, python-pptx e odfpy. Dois arquivos precisam ser recusados: o PDF assinado e o PDF com senha.

Documentos criados no LibreOffice também foram abertos nele antes e depois. As páginas saíram iguais.

## O que não foi testado
Estes pontos dependem do seu servidor, da sua conta ou de aparelhos que não estavam disponíveis:

- **Este pacote no servidor real.** O comportamento do LiteSpeed foi copiado das respostas de um site no ar, em `tests/router.php`. O mecanismo usado agora nas páginas é o mesmo do painel, que já funciona lá. Ainda assim, só a publicação confirma.
- **MySQL.** Os testes usaram MariaDB 11.8. O código usa só recursos comuns aos dois.
- **Safari e iPhone.** O código usa recursos presentes no Safari 16.4 em diante, mas ninguém abriu o site em um aparelho da Apple.
- **Gmail, AdSense e Analytics reais.** O envio foi testado com um servidor local, e os serviços do Google foram simulados.
- **O fluxo do GitHub.** O arquivo de validação foi escrito para o GitHub Actions e ainda não rodou lá.
- **Acessibilidade com pessoas.** As regras automáticas passaram. Elas cobrem só uma parte do que importa.

Depois de publicar, siga a lista **Conferir depois de publicar** do capítulo de instalação.

## Como repetir
É preciso Node 22 ou mais novo, PHP 8.1, FFmpeg, ExifTool, OpenSSL, Python 3.12 e um MySQL ou MariaDB **descartável**, com um banco e um usuário chamados `mcf_test`. O teste apaga todas as tabelas desse banco.

```sh
npm ci
python -m pip install -r tests/requirements.txt
npx playwright install chromium
export MCF_TEST_PASS=senha-do-banco-de-teste
npm test
```

| Variável | Uso |
|---|---|
| `MCF_TEST_PASS`, `MCF_TEST_PORT` | Senha e porta do banco de teste |
| `PHP_BIN`, `PYTHON`, `FFMPEG`, `FFPROBE`, `EXIFTOOL_PATH`, `OPENSSL_BIN` | Caminho dos programas, quando não estão no PATH |
| `BROWSER_CHANNEL=chrome` | Usa o Chrome instalado em vez do Chromium do Playwright |
| `MCF_TELAS` | Pasta onde gravar imagens das telas |

Um conjunto só: `node --test tests/motor.test.mjs`. Outro navegador: `node tests/navegadores.mjs firefox PASTA_DE_AMOSTRAS`.

## Quando uma versão pode sair
`npm run package` só cria o arquivo final se tudo abaixo passar. Uma falha interrompe o processo.

1. Nenhuma falha conhecida nas dependências.
2. Todos os testes aprovados.
3. Documentação gerada com todos os arquivos e funções explicados.
4. Pasta pública do repositório sem códigos do Google, senhas ou caminhos pessoais.
5. O próprio arquivo final reaberto e conferido por soma de verificação.
