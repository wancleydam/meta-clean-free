# Plano de ação

As etapas 1 a 9 foram executadas nesta entrega. A etapa 10 depende do seu servidor e das suas contas.

## Escopo combinado
- Formatos atuais mais vídeo e áudio, todos até 1 GB.
- Versão 1.0.0 mantida em tudo.
- Códigos do Google só no pacote do servidor. O repositório pode ser público.
- Simplicidade primeiro: nenhuma peça entra sem necessidade.

## 1. Entender o que existe: concluída
1. Extrair os dois pacotes em pastas separadas e preservar os originais.
2. Ler cada arquivo e listar função, dependências e dados que passam por ele.
3. Montar um ambiente isolado com PHP, MariaDB, navegadores e leitores de metadados.
4. Rodar o código antigo com arquivos de teste e anotar o que falha.
5. Confirmar o escopo com o responsável.

**Aceite:** cada defeito listado foi reproduzido ou apontado no código.

## 2. Definir a arquitetura: concluída
1. Escolher leitura por páginas e cópia por referência, únicas que cabem em 1 GB no navegador.
2. Trocar bibliotecas por recursos nativos.
3. Reduzir duas edições a uma, que funciona com e sem PHP.
4. Separar o que é gerado uma vez do que muda no painel.
5. Definir a política de segurança por tipo de página.

**Aceite:** cada escolha tem motivo e alternativa descartada no capítulo de arquitetura.

## 3. Motor único: concluída
1. Leitor por páginas com antecipação quando a leitura é sequencial.
2. Montagem da cópia por trechos e releitura antes de liberar.
3. Imagens: JPG, PNG, WebP, GIF, BMP e TIFF.
4. Família HEIC, AVIF, MP4, MOV e M4A com a mesma leitura de caixas.
5. MP3 e suas etiquetas no início e no fim.
6. Office e OpenDocument: regras por parte e limpeza das mídias internas.
7. PDF: índice, objetos compactados, recuperação de índice quebrado e fotos internas.
8. Medir 1 GB por formato e reduzir memória.

**Aceite:** 103 cópias aprovadas por leitores independentes, duas recusas esperadas, 6.300 arquivos corrompidos sem travar.

## 4. Tela e visual: concluída
1. Definir cores, espaços e textos em variáveis únicas.
2. Desenhar os estados: espera, trabalho, pronto e erro.
3. Criar uma página da ferramenta por tipo de arquivo.
4. Ajustar celular, teclado, leitor de tela e pouca animação.
5. Reorganizar menu, rodapé, guias e painel.
6. Rever os nove temas e as nove datas comemorativas.

**Aceite:** 40 páginas em cinco larguras sem sobra lateral, regras de acessibilidade aprovadas, contraste medido em todos os temas.

## 5. Servidor e painel: concluída
1. Reescrever as entradas públicas e a entrega de páginas.
2. Corrigir senha no histórico, limites, cookie, proxy, recuperação e diagnóstico.
3. Simplificar o instalador para uma tela.
4. Criar a atualização automática de bancos antigos.
5. Unir a rotina diária do agendador e a do painel.
6. Entregar cada página por um `index.php` próprio, sem depender de regra do servidor.

**Aceite:** instalação nova, atualização e volta à versão anterior testadas do começo ao fim.

## 6. Busca, conteúdo e publicidade: concluída
1. Mapear buscas e dar uma página a cada busca principal.
2. Reescrever 25 guias nos mesmos endereços e criar dois, de vídeo e de áudio.
3. Rever títulos, descrições, dados estruturados, sitemap e robots.
4. Preparar AdSense em análise, consentimento e `ads.txt`.
5. Corrigir as políticas para dizerem o que o site faz.

**Aceite:** 40 títulos diferentes, dados estruturados válidos, nenhum pedido ao Google antes da escolha do visitante.

## 7. Testes: concluída
1. Gerar amostras com marcas em todos os campos.
2. Conferir com programas que não têm relação com o motor.
3. Corromper arquivos ao acaso.
4. Percorrer o site e o painel como uma pessoa faria.
5. Repetir em Edge e Firefox.
6. Medir 1 GB no navegador.

**Aceite:** todos os conjuntos aprovados. Limites do teste declarados no capítulo de testes.

## 8. Documentação e pacote: concluída
1. Reescrever os capítulos a partir do código atual.
2. Gerar o manual em um arquivo, com busca e referência de cada arquivo e função.
3. Montar o pacote com três pastas.
4. Recusar códigos do Google, senhas e caminhos pessoais na pasta pública.
5. Reabrir o pacote final e repetir os testes a partir dele.

## 9. Hora de Brasília e fuso do visitante: concluída
1. Levantar todos os pontos que gravam, comparam ou mostram data e hora.
2. Medir o relógio do servidor no ar contra referências externas.
3. Manter o banco em UTC, com um relógio só, e concentrar a conversão em um arquivo.
4. Mostrar a hora de Brasília em todas as telas, no CSV, no e-mail, nos nomes dos backups e nas datas para buscadores.
5. Fazer o dia virar à meia-noite de Brasília nos filtros, nos gráficos, na rotina diária e nos enfeites de datas comemorativas.
6. Receber do navegador o fuso de quem acessa, conferir contra a lista mundial e gravar em cada registro e mensagem.
7. Gravar o instante em que cada etapa aconteceu, e não o da chegada ao servidor.
8. Atualizar o banco sozinho na primeira visita, sem exigir que alguém abra o painel.
9. Dizer nas políticas que o fuso é registrado.

**Aceite:** um registro às 23:59:59,999 e outro à 00:00 de Brasília caem em dias diferentes; visitas de Manaus e de Tóquio aparecem com a hora local certa; erro menor que 0,3 segundo mesmo com o navegador travado; dez visitas simultâneas atualizam o banco uma única vez.

## 10. Publicação: com você
1. Fazer cópia das pastas e do banco atuais.
2. Trocar as pastas conforme **Atualizar uma instalação**.
3. Resolver a lista **Para fazer** do painel.
4. Trocar o comando do agendador e programar o horário em UTC.
5. Gerar uma nova senha de app do Gmail.
6. Ler e aprovar os 27 guias.
7. Testar em um iPhone e em um Android.
8. Enviar o sitemap e pedir a análise do AdSense.
9. Seguir o plano de 90 dias do capítulo de marketing.

## Depois
Ideias que ficaram fora de propósito, para não aumentar a complexidade sem necessidade:

- vários arquivos de uma vez, se as mensagens dos visitantes pedirem;
- versão em inglês, se o Search Console mostrar procura de fora;
- novos formatos, conforme as recusas registradas em **Atividade**.
