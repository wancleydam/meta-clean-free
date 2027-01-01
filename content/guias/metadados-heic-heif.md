---
titulo: Metadados em HEIC: fotos do iPhone e privacidade
descricao: HEIC guarda GPS, data e aparelho como itens separados da imagem. Veja como limpar sem converter para JPG e sem perder qualidade.
tema: Fotos
ordem: 5
palavra: metadados heic
outras: remover localização heic; heic para jpg metadados; foto iphone heic exif
publicado: 2026-06-18
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: como-remover-gps-de-fotos, comparacao-formatos-imagem-metadados, metadados-em-videos-mp4-mov
---
Desde 2017, o iPhone salva fotos em HEIC. O arquivo ocupa perto da metade do espaço de um JPG com qualidade parecida. A estrutura dele é parente da do vídeo MP4, e isso muda a forma de limpar.

## Uma caixa com várias coisas dentro
Um JPG é uma imagem com anexos. Um HEIC é um pacote com itens numerados e um índice:

- a foto principal, dividida em blocos;
- a miniatura;
- o mapa de profundidade do modo retrato;
- o mapa de brilho do HDR;
- o bloco EXIF, com GPS, data e aparelho;
- o bloco XMP, com edições e regiões de rosto.

O índice diz em que posição do arquivo cada item começa. Apagar um pedaço no meio desloca todos os outros, e a foto deixa de abrir. É por isso que várias ferramentas pedem para converter antes.

## Como a limpeza é feita sem converter
O nosso motor retira do índice os itens de EXIF e XMP, apaga os bytes deles e preenche o espaço com zeros. Nada muda de lugar. A imagem não é tocada, e a cópia fica com o mesmo tamanho do original.

A rotação da foto, em HEIC, faz parte da descrição da imagem. Ela continua correta sem precisar do EXIF.

## O que fica na cópia
| Item | Situação |
|---|---|
| Foto, miniatura e transparência | Ficam |
| Perfil de cor | Fica |
| Mapa de profundidade | Fica: é uma imagem auxiliar, sem dados de local ou aparelho |
| HDR | A foto fica; o efeito pode não aparecer, pois parte dele depende do EXIF |
| GPS, data, aparelho, edições | Saem |

O mapa de profundidade permite refazer o desfoque do modo retrato. Se você não quer enviá-lo, exporte a foto como JPG e limpe o JPG.

## Vale a pena converter para JPG?
Converta quando quem recebe não consegue abrir HEIC, o que ainda ocorre em computadores e sites antigos. Mas não conte com a conversão para limpar: o iPhone e a maioria dos conversores copiam o EXIF para o JPG.

Para o iPhone passar a gravar em JPG, vá em Ajustes → Câmera → Formatos → **Mais Compatível**. Isso não desliga a localização, que tem [ajuste próprio](como-remover-gps-de-fotos).

## Live Photos
Uma Live Photo são dois arquivos: a foto em HEIC e um vídeo curto em MOV. Ao exportar os dois, cada um leva os seus metadados. Limpe a foto e o [vídeo](remover-metadados-de-videos).

## Perguntas frequentes
### AVIF funciona do mesmo jeito?
Sim. AVIF e HEIC usam o mesmo tipo de pacote e mudam só a compressão da imagem.

### Por que a cópia tem o mesmo tamanho?
Porque o espaço dos metadados virou zeros. Abra a cópia em um leitor de EXIF para confirmar que não há nada ali.

### O Android também usa HEIC?
Alguns aparelhos, sim, quando a opção de alta eficiência está ligada na câmera.
