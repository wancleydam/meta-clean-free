# Motor de limpeza

Um motor só para todos os formatos, com 48 KB e sem biblioteca externa. Roda no navegador, em segundo plano, e aceita arquivos de até 1 GB. O arquivo não é enviado a nenhum servidor.

## Como funciona
1. **Reconhece** o formato pelo conteúdo, não pela extensão. Um WebP com nome `.jpg` é tratado como WebP.
2. **Lê só a estrutura**, em páginas de 256 KB. Pixels, som e imagem de vídeo não passam pela memória quando o formato permite saltá-los.
3. **Separa por lista de permissão.** Fica o que é necessário para mostrar o conteúdo. O resto sai, inclusive blocos que o motor não conhece.
4. **Monta a cópia por referência.** Ela é uma lista de trechos do original com pequenas correções. O navegador só lê o conteúdo de fato quando você baixa.
5. **Confere.** A cópia é relida pelo mesmo motor. Se ainda houver algo removível, ela é descartada e aparece um erro.

Nada é recomprimido. Fotos, vídeos e áudios saem com os mesmos pixels e o mesmo som.

## O que sai e o que fica
| Formato | Sai | Fica |
|---|---|---|
| JPG | EXIF, GPS, XMP, IPTC, comentários, miniatura, imagens extras, C2PA, sobras no fim | Imagem, perfil de cor, resolução de impressão e rotação |
| PNG | Textos, comandos de IA, EXIF, XMP, datas, C2PA, blocos desconhecidos | Imagem, transparência, animação e cor |
| WebP | EXIF, XMP, C2PA, blocos desconhecidos | Imagem, transparência, animação, cor e rotação |
| GIF e BMP | Comentários, dados de programas, sobras | Quadros, tempo e repetição |
| TIFF | EXIF, GPS, dados geográficos, IPTC, XMP, camadas do Photoshop | Todas as páginas, cor e compressão. Aceita BigTIFF. |
| HEIC, HEIF, AVIF | EXIF, XMP, nomes dos itens, C2PA | Imagem, imagens auxiliares e rotação |
| MP4, MOV, M4V, M4A | GPS, aparelho, datas, título, capa, telemetria de câmera e drone, código de tempo, C2PA | Vídeo, áudio, legendas, capítulos e rotação |
| MP3 | ID3, APE, Lyrics3, capa e sobras | Som |
| DOCX, XLSX, PPTX | Autor, empresa, etiquetas da organização, datas, revisões, modelo, impressora, miniatura, caminhos. Fotos e arquivos internos também são limpos. | Texto, fórmulas, slides, notas e comentários. O nome de cada pessoa vira "Autor 1", "Autor 2". |
| ODT, ODS, ODP | O mesmo que nos formatos do Office, e versões antigas guardadas no documento | O mesmo que nos formatos do Office |
| PDF | Autor, título das propriedades, programa, datas, XMP, versões antigas do documento, nome de quem comentou, metadados das fotos JPG e JPEG 2000 | Páginas, texto, links, marcadores, formulários e comentários |

## O que o motor recusa
Estes casos param com uma explicação, sem gerar cópia:

- documento ou PDF com senha;
- documento ou PDF com assinatura digital, porque a limpeza invalidaria a assinatura;
- documento com macros;
- DOC, XLS e PPT antigos: salve como DOCX, XLSX ou PPTX;
- RAW DNG: exporte para TIFF ou JPEG;
- arquivo cortado, corrompido ou maior que 1 GB;
- vídeo fragmentado com telemetria que não pode ser separada.

## O que não sai
- Texto, rosto, placa ou endereço visíveis na imagem ou na página.
- Texto coberto por uma tarja em PDF, linhas ocultas em planilha e notas do orador.
- Arquivos anexados a um PDF. A tela avisa quando existem.
- Caminhos de planilhas vinculadas e endereços de fontes de dados. A tela também avisa.
- Foto gravada no meio dos comandos de uma página de PDF, um recurso raro. Fotos inseridas do jeito comum são limpas, mesmo quando o gerador as escreve como texto.
- Marcas d'água invisíveis gravadas nos próprios pixels.
- O nome do codificador gravado dentro do próprio som ou vídeo, como LAME e x264, e o perfil de cor da imagem.

## Efeitos esperados
- Fotos em movimento perdem o vídeo curto e fotos HDR em JPG perdem o mapa de brilho extra, porque os dois ficam em blocos separados da imagem.
- Um PDF/A deixa de trazer a declaração do padrão, que é um metadado.
- A credencial de origem (C2PA) não acompanha a cópia.
- Em um arquivo que já estava limpo, a tela diz que nada foi encontrado.

## Desempenho medido
Arquivos de 1.023 MB criados na hora, no computador de desenvolvimento, em 31/12/2026. O pico inclui os cerca de 45 MB do próprio Node.

| Formato | Tempo | Pico de memória |
|---|---|---|
| MP4 | 0,01 s | 55 MB |
| PDF com 32 imagens | 0,02 s | 76 MB |
| MP3 e WebP | menos de 0,01 s | 57 MB |
| TIFF | 0,03 s | 64 MB |
| PNG | 1,3 s | 162 MB |
| GIF | 1,6 s | 185 MB |
| JPG | 2,6 s | 185 MB |
| Word com foto de 1 GB | 5,5 s | 211 MB |

JPG, PNG e GIF demoram mais porque o formato obriga a percorrer o arquivo inteiro. No navegador, com o computador livre, um JPG de 1 GB levou 4,1 s no Chrome e 4,7 s no Edge e no Firefox. Para medir no seu computador: `npm run benchmark`.

## Limites internos
Eles evitam que um arquivo malicioso trave o navegador.

| Item | Limite |
|---|---|
| Arquivo | 1 GB |
| XML de um documento, já aberto | 128 MB |
| Mídia compactada dentro de um documento | 256 MB. Mídia guardada sem compressão não tem esse limite. |
| Arquivo dentro de arquivo | 3 níveis |
| Tempo sem avanço | 60 segundos |

## Acrescentar um formato
1. Escreva a função em `src/engine/`, com a assinatura `(src, out, { found, notes })`.
2. Registre a assinatura do arquivo em `detect`, em `src/engine/index.js`.
3. Acrescente a extensão em `src/formats.js` e em `Audit::FORMATS`. Um teste compara as duas listas.
4. Crie amostras em `tests/fixtures.py` com a palavra de teste em cada campo, e uma conferência com um leitor independente.
5. Rode `npm test`.
