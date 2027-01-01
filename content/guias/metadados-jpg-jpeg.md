---
titulo: Metadados em JPG: o que o arquivo guarda e como limpar
descricao: Um JPG pode levar EXIF, XMP, IPTC, comentários, miniatura e até outra foto no fim do arquivo. Entenda cada bloco e limpe sem recomprimir.
tema: Fotos
ordem: 4
palavra: metadados jpg
outras: remover metadados jpeg; limpar exif jpg sem perder qualidade; dados ocultos em jpg
publicado: 2026-06-14
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: o-que-e-exif, comparacao-formatos-imagem-metadados, como-remover-gps-de-fotos
---
JPG e JPEG são o mesmo formato, com duas extensões. Por dentro, o arquivo é uma fila de segmentos: alguns descrevem a imagem, outros carregam informações de programas e câmeras.

## Os segmentos de um JPG
| Segmento | Conteúdo | Na cópia limpa |
|---|---|---|
| APP0 (JFIF) | Resolução de impressão e miniatura | Fica a resolução, sai a miniatura |
| APP1 (EXIF) | Câmera, data, GPS, orientação | Sai; só a orientação é recriada |
| APP1 (XMP) | Edições, autoria, histórico | Sai |
| APP2 (ICC) | Perfil de cor | Fica |
| APP2 (MPF) | Lista de imagens extras | Sai |
| APP11 (C2PA) | Credencial de origem | Sai |
| APP13 (IPTC) | Legenda, crédito, cidade | Sai |
| APP14 (Adobe) | Como interpretar as cores | Fica |
| COM | Comentário livre | Sai |

## O que vem depois do fim
Um JPG termina em uma marca própria. Leitores ignoram o que vier depois dela, e fabricantes aproveitam o espaço. Ali podem estar o vídeo curto da "foto com movimento", uma segunda versão da imagem, o mapa de brilho do HDR ou dados do modo retrato.

Quem limpa só o EXIF deixa tudo isso no arquivo. Em uma foto com movimento, seriam alguns segundos de vídeo com som.

## Limpar não é o mesmo que salvar de novo
Muita gente "limpa" uma foto abrindo e salvando em um editor. Funciona em parte, com dois custos:

1. **Perda de qualidade.** Cada gravação em JPG recomprime a imagem.
2. **Resultado incerto.** Vários editores preservam o EXIF ou gravam o próprio nome.

O método correto é retirar os segmentos e copiar a imagem comprimida como está. O resultado tem os mesmos pixels, sem diferença alguma.

## Cor e impressão
Dois dados técnicos merecem ficar. O **perfil ICC** diz se as cores estão em sRGB, Display P3 ou outro espaço; sem ele, fotos de celular recente podem parecer desbotadas. A **resolução** em pontos por polegada define o tamanho sugerido na hora de imprimir ou inserir no Word.

Nenhum dos dois identifica você.

## Fotos muito grandes
Celulares atuais produzem JPG de 48 a 200 megapixels. Ferramentas que precisam abrir a imagem inteira na memória costumam falhar com elas. A [limpeza de fotos](remover-metadados-de-fotos) lê só a estrutura, por isso o limite é o tamanho do arquivo, 1 GB, e não o número de pixels.

## Perguntas frequentes
### Por que a cópia ficou só alguns KB menor?
Porque os metadados são pequenos. A diferença maior aparece em fotos com movimento ou com imagens extras no fim.

### O JPG não abre em outra ferramenta e abre aqui. Por quê?
Fotos sem a marca de fim, comuns em downloads interrompidos, são aceitas. A cópia sai com a marca, e a parte da imagem que faltava continua faltando.

### Arquivo .jpg que na verdade é WebP funciona?
Sim. O formato é reconhecido pelo conteúdo, não pela extensão.
