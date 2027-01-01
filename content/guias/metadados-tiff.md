---
titulo: Metadados em TIFF: cuidados em fotografia e digitalização
descricao: TIFF acumula dados de scanner, câmera, Photoshop e mapas. Entenda o que há no arquivo e como limpar mantendo páginas, cor e resolução.
tema: Fotos
ordem: 8
palavra: metadados tiff
outras: remover metadados tif; tiff geolocalização; tiff digitalizado metadados
publicado: 2026-06-17
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: comparacao-formatos-imagem-metadados, metadados-jpg-jpeg, dados-ocultos-documentos-profissionais
---
TIFF é o formato de quem não quer perder nada: gráficas, arquivos públicos, laboratórios, fotógrafos. Essa fama vale também para os metadados. O próprio EXIF foi construído sobre a estrutura do TIFF.

## Um arquivo feito de etiquetas
Tudo em um TIFF é uma etiqueta numerada: largura, altura, compressão, resolução e também autor, computador, programa e data. Não há separação clara entre o que desenha a imagem e o que apenas a descreve.

| Origem | O que costuma gravar |
|---|---|
| Scanner | Marca, modelo, programa, data, às vezes o nome da estação de trabalho |
| Câmera ou conversor de RAW | EXIF completo, número de série, GPS |
| Photoshop | Camadas, histórico, texto do XMP |
| Sistemas de mapas (GeoTIFF) | Coordenadas da área e projeção usada |
| Fax e digitalização em lote | Várias páginas no mesmo arquivo |

## A abordagem correta: lista do que fica
Como existem milhares de etiquetas possíveis, procurar as ruins não funciona. O nosso motor monta uma página nova apenas com as etiquetas necessárias para desenhar a imagem, mais resolução e perfil de cor. O resto não é copiado, conhecido ou não.

Isso vale para cada página do arquivo e também para o BigTIFF, a variante para arquivos enormes.

## O que muda na cópia
- **Camadas do Photoshop:** não acompanham. A imagem final é preservada, e a tela avisa quando isso acontece.
- **Miniaturas e versões reduzidas:** saem.
- **Georreferência:** sai. A imagem deixa de se encaixar sozinha em um mapa.
- **Páginas, cor e compressão:** iguais. Fax G3 e G4, LZW, ZIP e JPEG moderno são copiados sem conversão.

## Digitalizações de documentos
Um processo digitalizado parece neutro, porque é "só imagem". Mas o arquivo pode dizer em que máquina e em que dia foi feito. E o texto continua legível: nomes, CPF e assinaturas são conteúdo, e só saem com redação.

Se a digitalização será publicada, avalie também gerar um PDF. Ele é mais leve, abre em qualquer aparelho e pode ser [limpo do mesmo jeito](remover-metadados-de-pdf).

## Quando não limpar
Imagens médicas, cartográficas e periciais dependem dos metadados para ter valor. Trabalhe sempre em uma cópia e combine com quem recebe o que precisa permanecer.

## Perguntas frequentes
### Qual a diferença entre TIF e TIFF?
Nenhuma. São duas formas de escrever a mesma extensão.

### Arquivos RAW de câmera são aceitos?
Não. Muitos RAW, como o DNG, usam a estrutura do TIFF, mas dependem dos metadados para serem revelados. Exporte para TIFF ou JPG e limpe a exportação.

### A cópia vale para impressão?
Sim. Resolução, modo CMYK e perfil de cor são mantidos.
