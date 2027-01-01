# Análise e mudanças

A versão recebida foi lida por inteiro e executada antes de qualquer alteração. Os defeitos marcados com **executado** foram reproduzidos rodando o código antigo. Os demais foram encontrados na leitura.

## Resumo
| Ponto | Antes | Agora |
|---|---|---|
| Tamanho máximo | 100 MB em imagens, 25 MB em PDF e documentos | 1 GB em todos os formatos |
| Vídeo e áudio | Não aceitava | MP4, MOV, M4V, M4A e MP3 |
| Código do motor | 564 KB, com três bibliotecas | 48 KB, sem bibliotecas |
| Memória em PDF | Cerca de 7,5 vezes o tamanho do arquivo | Menos de 100 MB em um PDF de 1 GB |
| Para usar sem internet | Cerca de 1 MB baixado | 138 KB |
| Dependências de produção | 3 | 0 |
| Guias | 25, com 227 a 634 palavras | 27, com cerca de 15 mil palavras no total |
| Edições do site | Duas, com textos diferentes | Uma |

## Motor
| Encontrado | Prova | O que foi feito |
|---|---|---|
| Todo arquivo TIFF falhava, inclusive no site publicado: uma variável não existia | Executado | Leitor de TIFF novo, com várias páginas e BigTIFF |
| Fotos de 48 megapixels do iPhone e BMP com paleta eram recusados | Executado | Sem limite de pixels: a imagem não é aberta |
| Word mantinha o autor no texto e nos comentários, e o GPS nas fotos inseridas | Executado | Regras para cada parte do documento. Fotos internas passam pelo mesmo motor. |
| PDF mantinha três marcas de autoria | Executado | Leitor próprio que copia só o que o documento usa |
| PDF de 60 MB ocupava 472 MB de memória | Executado | Cópia por referência |
| Em HEIC, o EXIF guardado dentro do índice não era apagado | Leitura | Tratado e coberto por teste |
| O tipo vinha da extensão do nome | Leitura | Reconhecimento pelo conteúdo |
| Não havia conferência da cópia pronta | Leitura | Toda cópia é relida antes de ser liberada |
| A rota de envio ao servidor existia, mas nunca era usada | Leitura | Removida, junto com o ExifTool. Nenhum arquivo sai do aparelho. |

## Correção depois da primeira publicação
O formulário de contato não aparecia no site no ar. A causa atingia 39 das 40 páginas.

| Encontrado | Prova | O que foi feito |
|---|---|---|
| No LiteSpeed, as páginas internas saíam como arquivo fixo, sem passar pelo PHP. Faltavam o formulário, o aviso de privacidade, os dados para buscadores, os anúncios e o registro de visitas. A regra do `.htaccess` vinha da versão recebida e dependia de um detalhe que só existe no Apache. | Respostas do site no ar, página por página | Cada página virou uma pasta com `index.php`, como o painel, que já funcionava. O HTML saiu da pasta pública. |
| O simulador de servidor dos testes tratava a regra como o Apache e escondia o erro | Simulador corrigido: 39 falhas, iguais às do site | Os testes agora imitam LiteSpeed, Apache e um servidor sem `.htaccess` |
| O pacote gravava todos os arquivos com data de 1980. O navegador podia guardar uma página por anos, e o PHP podia continuar usando o código antigo depois de uma troca. | Cabeçalhos do site no ar | Data real em cada arquivo. O painel limpa as cópias do navegador na primeira abertura, e o aplicativo sempre confere a página no servidor. |
| A barra de privacidade cobria 12 links do rodapé, entre eles Contato e LGPD | Medição na tela | A página reserva o espaço da barra enquanto ela está aberta |

## Hora de Brasília e fuso do visitante
O relógio do servidor no ar estava certo, no mesmo segundo das referências externas. O problema era a forma de gravar e mostrar.

| Encontrado | O que foi feito |
|---|---|
| O painel mostrava tudo em UTC, três horas à frente | Hora de Brasília em todas as telas, no CSV e nos backups |
| O dia virava às 21h: o que acontecia à noite contava no dia seguinte, nos filtros, no gráfico e no backup diário | O dia vai de meia-noite a meia-noite em Brasília |
| Não havia como saber de que fuso a pessoa acessava | O navegador informa, e cada registro e mensagem guarda o fuso e mostra a hora local |
| Etapas da ferramenta eram gravadas com a hora em que chegavam, às vezes todas no mesmo instante | Cada etapa leva o instante em que aconteceu, com milissegundos |
| Salvar a tela de aparência congelava as datas de Carnaval, Dia das Mães, Dia dos Pais e Black Friday daquele ano | Só a data que você muda é gravada. As congeladas são limpas na atualização. |
| Na última noite do ano, o calendário usava o ano seguinte | O ano também é o de Brasília |
| As datas dos artigos iam para os buscadores sem fuso | Vão com `-03:00` |
| Uma mudança no banco só valia depois que alguém abrisse o painel | A primeira visita atualiza o banco, uma vez só |

## Servidor e painel
| Encontrado | O que foi feito |
|---|---|
| A senha de app do Gmail era gravada em texto aberto no histórico (executado) | Oculta no histórico, no espelho e na tela. A atualização limpa os registros antigos. |
| O formulário de contato repetia o texto do visitante em um e-mail para qualquer endereço, sem limite efetivo | Limites por endereço e no total. A confirmação não repete o texto. |
| A política de segurança das páginas bloquearia o AdSense | Política própria para páginas com anúncio |
| O endereço do visitante podia ser inventado | Só vale o informado por um proxy declarado no painel |
| O cookie de visita nunca era criado pela página | Criado antes do conteúdo |
| As tabelas eram conferidas a cada abertura do painel | Conferidas uma vez por versão |
| O filtro do relatório era fechado antes dos campos | Corrigido |
| O diagnóstico olhava a pasta errada, e a recuperação de conta apontava para um arquivo que não existia | Corrigidos |
| A senha mínima era 8 no instalador e 14 no painel | 12 nos dois |
| Temas escuros ficavam ilegíveis | Cores calculadas com contraste mínimo |
| O envio de e-mail tinha 310 linhas, com o mesmo bloco repetido doze vezes | 166 linhas, com os dois modos de cifra testados |

## Textos e privacidade
| Encontrado | O que foi feito |
|---|---|
| A política dizia que HEIC e TIFF iam para o servidor | Texto corrigido: nada é enviado |
| A política dizia que a escolha de cookies valia só para a aba | Vale por 180 dias e o texto diz isso |
| A política negava serviços do Google mesmo com eles ligados | O texto acompanha o que está ligado no painel |
| Guias curtos e parecidos entre si | Reescritos nos mesmos endereços, com uma busca principal para cada um |
| Páginas de conversão inexistentes | Quatro páginas da ferramenta, por tipo de arquivo |

## Tela
- Um botão principal, um estado por vez e avanço real da limpeza.
- O resultado mostra o que saiu e avisa o que não pôde ser revisado.
- Enfeites de datas comemorativas saíram do caminho: faixa curta no topo, cenário só no início, animações só nas páginas da ferramenta.
- Nove temas de cor aplicados por variáveis em um só arquivo.
- Menu, rodapé e painel com os mesmos nomes para as mesmas coisas.

## Mudanças que você vai notar
1. A rotina diária agora é `php /caminho/arquivos_seguros/rotina.php`. Troque no agendador.
2. Os códigos do Google e o SEO são configurados só no painel. Não existe mais arquivo de marketing na compilação.
3. Os 27 guias precisam ser aprovados de novo antes de exibir anúncios.
4. A página de contato pode aparecer nas buscas.
5. Em instalação nova, o enfeite "padrão" vem desligado: fora das datas o site fica limpo.
6. O pacote é um só. Os antigos `github` e `servidor` viraram pastas dentro dele.

## Arquivos que saíram
| Arquivo antigo | Motivo |
|---|---|
| `src/documents.js`, `src/images.js`, `src/pdf.js` | Substituídos por `src/engine/` |
| `scripts/marketing.mjs`, `scripts/check.mjs` | O painel faz esse trabalho |
| `public/temas.css`, `public/wd-logo.js`, `public/logo-wd.png` | Reunidos em `style.css` e em uma imagem de 2 KB |
| `php/Mailer.php`, `php/admin/rotina.php` | Viraram `ContactMailer.php` e `arquivos_seguros/rotina.php` |
| `docs/EXECUCAO.txt`, `INVENTARIO.md`, `ADSENSE.md`, `PUBLICACAO.md` | Conteúdo atualizado nos capítulos atuais |
