---
titulo: Metadados em WebP: o que revisar antes de publicar
descricao: WebP aceita EXIF, XMP e perfil de cor, e sites convertem fotos sem limpar. Veja como conferir e remover sem recomprimir a imagem.
tema: Fotos
ordem: 7
palavra: metadados webp
outras: webp tem exif; remover exif webp; limpar imagem webp
publicado: 2026-06-16
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: metadados-png, comparacao-formatos-imagem-metadados, metadados-jpg-jpeg
---
WebP é o formato que mais aparece quando você salva uma imagem da internet. Ele comprime melhor que o JPG e aceita transparência e animação. Também aceita EXIF e XMP, e muita gente publica sem saber.

## Por que um WebP teria GPS
Quase nenhuma câmera grava em WebP. O caminho costuma ser outro: a foto nasce em JPG no celular, com localização, e um conversor a transforma em WebP para deixar o site mais rápido. Vários conversores copiam o EXIF junto, por padrão.

O resultado é um site leve, com o endereço do fotógrafo em cada imagem do portfólio.

## Como o arquivo é organizado
| Bloco | O que contém | Na cópia limpa |
|---|---|---|
| `VP8` ou `VP8L` | A imagem, com ou sem perda | Fica |
| `ALPH` | Transparência | Fica |
| `ANIM`, `ANMF` | Animação e quadros | Fica |
| `ICCP` | Perfil de cor | Fica |
| `EXIF` | Dados da câmera e GPS | Sai; a orientação é recriada |
| `XMP` | Autoria, edições, histórico | Sai |
| Outros nomes | Dados próprios de programas | Sai |

O cabeçalho também tem marcas que avisam "há EXIF" e "há XMP". Uma limpeza bem feita corrige essas marcas; do contrário, alguns programas acusam erro.

## Para quem cuida de um site
1. Limpe na origem, antes de converter. Uma foto sem GPS gera um WebP sem GPS.
2. Confira a configuração do conversor. Procure opções como *strip metadata* ou *manter metadados*.
3. Verifique o que o servidor entrega, não o que você enviou. Baixe a imagem publicada e leia os dados dela.
4. Pense nas imagens antigas. Trocar o arquivo pode exigir limpar o cache do site e da rede de distribuição.

Se você fotografa profissionalmente, decida o que fazer com autoria e direitos. Muitos preferem manter o crédito e tirar só o local e o número de série; nesse caso, use um editor de metadados em vez da limpeza completa.

## Conferindo
O Windows mostra poucos detalhes de WebP. O ExifTool mostra todos:

```
exiftool -a -G1 -s foto.webp
```

Em uma cópia limpa, restam apenas dados do formato, como dimensões, e o perfil de cor, se a imagem tiver um.

## Perguntas frequentes
### Salvei um WebP com nome .jpg. A ferramenta aceita?
Sim. O conteúdo é reconhecido pelos primeiros bytes. A cópia mantém o nome que o arquivo tinha.

### Converter WebP para JPG remove os metadados?
Depende do programa, e ainda recomprime a imagem. Para limpar, prefira a [remoção direta](remover-metadados-de-fotos).

### WebP animado perde quadros?
Não. Quadros, tempos e repetição são copiados sem mudança.
