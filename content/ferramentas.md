<!-- Páginas da ferramenta por tipo de arquivo. Cada bloco entre === gera uma página. -->
===
caminho: remover-metadados-de-fotos
titulo: Remover metadados de fotos online e grátis
descricao: Tire GPS, modelo do celular, data e autoria de fotos JPG, PNG, HEIC, WebP e TIFF sem perder qualidade. A foto não sai do seu aparelho.
h1: Remover metadados de *fotos*
nome: Fotos
resumo: Apague localização, aparelho e data de JPG, HEIC, PNG, WebP, AVIF e TIFF.
intro: Apague localização, modelo do aparelho, data e autoria. Os pixels continuam iguais e a foto não é enviada a lugar nenhum.
relacionados: como-remover-gps-de-fotos, como-ver-metadados-de-uma-foto, metadados-heic-heif

## O que uma foto carrega além da imagem

Celulares e câmeras gravam um bloco chamado EXIF em cada foto. Ele ajuda a organizar a galeria, mas viaja junto quando você manda o arquivo original.

| Dado | O que aparece | Por que importa |
|---|---|---|
| Localização | Latitude, longitude e altitude | Aponta onde a foto foi tirada, com margem de poucos metros |
| Aparelho | Marca, modelo, lente e, às vezes, número de série | Liga fotos diferentes ao mesmo dono |
| Data e hora | Momento exato da captura | Revela rotina, viagem e ausência |
| Miniatura | Prévia pequena da foto original | Pode mostrar uma parte que você cortou |
| Textos internos | Legenda, autor, comentário, comando usado em imagem de IA | Expõe quem fez e como fez |

## O que muda em cada formato

- **JPG:** saem EXIF, XMP, IPTC, comentários e imagens extras. Ficam o perfil de cor, a resolução de impressão e a rotação correta.
- **HEIC, HEIF e AVIF:** os itens de EXIF e XMP são retirados do índice da foto e os bytes deles são apagados.
- **PNG e WebP:** saem textos, datas e EXIF. Transparência e animação continuam.
- **TIFF:** cada página é remontada só com o que serve para desenhar a imagem. Camadas do Photoshop não acompanham a cópia.
- **GIF e BMP:** saem comentários, dados de programas e sobras no fim do arquivo.

## Perguntas sobre fotos

### As redes sociais já não tiram o GPS?

Muitas tiram da versão pública, mas recebem a foto original completa. Em aplicativos de mensagem depende do modo de envio: como foto, o arquivo costuma ser refeito; como documento, os metadados vão junto.

### A foto pode sair virada?

Não. A orientação é o único campo recriado, sozinho, em um bloco novo. Nenhum outro dado volta com ele.

### Há limite de megapixels?

Não. O limite é de 1 GB por arquivo. Fotos de 48, 108 ou 200 megapixels são aceitas porque o motor não precisa abrir a imagem na memória.

### O que acontece com fotos HDR?

Em JPG com ganho HDR, a cópia leva a foto principal. O mapa extra de brilho e a descrição dele ficam de fora, então a imagem aparece como uma foto comum.
===
caminho: remover-metadados-de-videos
titulo: Remover metadados de vídeo MP4 e MOV
descricao: Apague GPS, data, modelo do celular e telemetria de vídeos MP4 e MOV, e etiquetas de M4A e MP3, sem converter nem perder qualidade. Até 1 GB.
h1: Remover metadados de *vídeos* e áudios
nome: Vídeos e áudios
resumo: Tire GPS, data e telemetria de MP4 e MOV e etiquetas de M4A e MP3, sem converter.
intro: Tire localização, data, aparelho e telemetria de MP4, MOV e M4V, e as etiquetas de M4A e MP3. Nada é convertido e nada sai do seu aparelho.
relacionados: metadados-em-videos-mp4-mov, metadados-em-audio-mp3-m4a, privacidade-fotos-redes-sociais

## O que um vídeo guarda

Um vídeo de celular tem um cabeçalho com informações da gravação. Câmeras de ação e drones vão além e gravam uma trilha inteira de sensores ao lado da imagem.

| Dado | Onde fica | O que o motor faz |
|---|---|---|
| Localização da gravação | Cabeçalho do vídeo | Apaga |
| Data e hora | Vídeo e cada trilha | Zera |
| Marca, modelo e sistema | Cabeçalho do vídeo | Apaga |
| Trajeto de GPS e sensores | Trilha de telemetria (GoPro, DJI e similares) | Retira a trilha e apaga os dados dela |
| Título, artista, capa e letra | Etiquetas de M4A e MP3 | Apaga |
| Programa de edição | Nomes das trilhas e do codificador | Apaga |

## Por que é tão rápido, mesmo com 1 GB

O motor lê só o cabeçalho e o índice do arquivo, que costumam ter poucos megabytes. A imagem e o som são copiados como estão, sem passar pela memória. Por isso um vídeo de 1 GB fica pronto em instantes e a qualidade é exatamente a mesma.

A cópia pode ter o mesmo tamanho do original. Em vídeo, o espaço dos metadados é preenchido com zeros para não deslocar imagem e som.

## Perguntas sobre vídeos

### Legendas e capítulos continuam?

As trilhas de legenda e de capítulos em texto continuam. A exceção são legendas de drone que trazem coordenadas: elas são tratadas como telemetria. Capítulos gravados como etiqueta, comuns em audiolivros, saem com as outras etiquetas.

### E as músicas em MP3?

A cópia perde título, artista, álbum, capa e comentários. O áudio não muda. Guarde o original se você usa essas etiquetas para organizar a biblioteca.

### O que o motor não alcança em vídeo?

Dados gravados dentro da própria imagem comprimida, como o texto de configuração que alguns codificadores deixam no primeiro quadro, e tudo o que aparece na tela ou é dito no áudio.
===
caminho: remover-metadados-de-pdf
titulo: Remover metadados de PDF online e grátis
descricao: Apague autor, título, programa e datas de um PDF sem mudar páginas, links ou formulários. O arquivo não é enviado: tudo acontece no navegador.
h1: Remover metadados de *PDF*
nome: PDF
resumo: Apague autor, título, programa, datas e o EXIF das fotos que estão nas páginas.
intro: Apague autor, título, programa, datas e versões antigas. Páginas, links e formulários continuam iguais, e o PDF não sai do seu aparelho.
relacionados: como-remover-autor-de-pdf, metadados-em-pdf, como-verificar-arquivo-limpo

## O que sai do PDF

- **Propriedades:** autor, título, assunto, palavras-chave, programa que criou e programa que converteu.
- **Datas:** criação, modificação e a data de cada página ou anexo.
- **XMP:** a segunda cópia das propriedades, que muitos editores esquecem de atualizar.
- **Fotos das páginas:** GPS, aparelho e autor gravados nas imagens JPG inseridas no documento.
- **Comentários:** o nome de quem anotou. O texto do comentário continua.
- **Revisões antigas:** objetos que ficaram no arquivo depois de uma edição, mas já não aparecem em nenhuma página.

## O que continua igual

Texto, fontes, imagens, links, sumário, camadas, marcação de acessibilidade e campos de formulário. O motor copia essas partes sem recomprimir e sem renumerar o documento.

| Situação | O que acontece |
|---|---|
| PDF com senha | É recusado. Salve uma cópia sem senha e tente de novo |
| PDF com assinatura digital | É recusado, porque qualquer mudança invalida a assinatura |
| PDF com anexos | É limpo, com um aviso: os anexos seguem sem revisão |
| PDF/A | É limpo, mas deixa de ser reconhecido como PDF/A, pois essa marca fica nos metadados |

## Perguntas sobre PDF

### Imprimir em PDF não resolve?

Nem sempre. A impressão troca algumas propriedades por outras, como o nome do seu usuário no computador, e ainda elimina links, sumário e campos de formulário.

### Texto coberto por tarja preta é removido?

Não. Uma tarja desenhada por cima não apaga o que está embaixo. Use uma ferramenta de redação, confira se o texto sumiu e só depois limpe os metadados.

### PDFs grandes, de processo ou digitalização, funcionam?

Sim, até 1 GB. As páginas digitalizadas são copiadas por referência, então o tempo depende da quantidade de objetos, não do peso das imagens.
===
caminho: remover-metadados-de-word-e-excel
titulo: Remover metadados de Word, Excel e PowerPoint
descricao: Tire autor, empresa, histórico e dados das fotos internas de DOCX, XLSX, PPTX e OpenDocument. Grátis e sem enviar o documento.
h1: Remover metadados de *documentos*
nome: Word, Excel e PowerPoint
resumo: Tire autor, empresa e histórico de DOCX, XLSX, PPTX, ODT, ODS e ODP.
intro: Limpe DOCX, XLSX, PPTX, ODT, ODS e ODP: autoria, empresa, histórico e até o GPS das fotos inseridas. O documento não sai do seu aparelho.
relacionados: metadados-word-docx, metadados-excel-xlsx, metadados-powerpoint-pptx

## O que documentos do Office guardam

Um DOCX, XLSX ou PPTX é um pacote com dezenas de arquivos dentro. O conteúdo fica em um deles; os outros guardam informações sobre quem fez, onde e com o quê.

| Dado | Exemplo | O que o motor faz |
|---|---|---|
| Propriedades | Autor, empresa, tempo de edição | Remove o bloco inteiro |
| Comentários e revisões | "Maria Souza, 14h32" | Troca o nome por "Autor 1" e tira a data. O texto fica |
| Fotos inseridas | GPS e modelo do celular | Limpa cada imagem do pacote |
| Caminhos | `C:\Users\maria\Contratos\` | Remove o caminho da pasta e do modelo |
| Campos do SharePoint | Nomes e e-mails de colegas | Remove |
| Impressora | Nome do equipamento na rede | Apaga |

## O que precisa da sua revisão

O motor não decide o que é conteúdo. Abas ocultas, linhas escondidas, notas do apresentador, texto com fonte branca e vínculos para outros arquivos continuam na cópia. Quando há vínculos ou itens incorporados que não podem ser abertos, a tela avisa.

## Perguntas sobre documentos

### Por que os comentários ficam com "Autor 1"?

Para a conversa continuar legível sem expor quem escreveu. Cada pessoa recebe um número próprio, na ordem em que aparece.

### Aceita DOC, XLS e PPT antigos?

Não. Abra no Word, Excel, PowerPoint ou LibreOffice, salve como DOCX, XLSX ou PPTX e limpe a cópia nova.

### E documentos com macros ou assinatura?

São recusados. Limpar um documento assinado invalida a assinatura, e um arquivo com macros precisa ser salvo antes em um formato sem macros.
