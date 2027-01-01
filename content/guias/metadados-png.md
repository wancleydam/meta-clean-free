---
titulo: Metadados em PNG: textos, datas e comandos de IA
descricao: PNG guarda textos internos, EXIF, datas e até o comando usado em geradores de imagem por IA. Veja como conferir e limpar sem perder transparência.
tema: Fotos
ordem: 6
palavra: metadados png
outras: remover prompt de imagem png; metadados imagem ia; png tem exif
publicado: 2026-06-15
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: comparacao-formatos-imagem-metadados, metadados-webp, como-ver-metadados-de-uma-foto
---
O PNG nasceu para gráficos, não para câmeras. Durante anos ele nem tinha um lugar oficial para EXIF. Isso criou a ideia de que PNG "não tem metadados", o que não é verdade.

## O que um PNG pode guardar
O arquivo é dividido em blocos de quatro letras. Os que descrevem a imagem são poucos; os demais são livres.

| Bloco | Conteúdo comum | Na cópia limpa |
|---|---|---|
| `tEXt`, `zTXt`, `iTXt` | Autor, programa, descrição, XMP, comando de IA | Sai |
| `tIME` | Data da última mudança | Sai |
| `eXIf` | EXIF completo, com GPS se houver | Sai; a orientação é recriada |
| `caBX` | Credencial de origem C2PA | Sai |
| `iCCP`, `gAMA`, `cICP` | Cor | Fica |
| `pHYs` | Resolução de impressão | Fica |
| `acTL`, `fcTL`, `fdAT` | Animação | Fica |

## O comando escondido em imagens de IA
Programas como os baseados em Stable Diffusion gravam no PNG tudo o que foi usado para gerar a imagem: texto do comando, texto negativo, modelo, semente e, em alguns casos, o fluxo de trabalho completo.

Para quem compartilha o método, é ótimo. Para quem vende a arte, atende um cliente sob sigilo ou escreveu algo pessoal no comando, é um vazamento. Basta abrir o arquivo em um leitor de texto para encontrar o trecho.

Para conferir com o ExifTool:

```
exiftool -a -G1 -s imagem.png
```

Procure campos chamados `Parameters`, `Prompt` ou `Workflow`.

## Capturas de tela
Capturas costumam ser PNG e trazem poucos metadados: data, programa e, em alguns sistemas, o tipo de tela. O risco nelas é o conteúdo. Confira abas abertas, favoritos, notificações e o nome da conta antes de enviar.

## Transparência e animação continuam
A limpeza copia os blocos de imagem sem recomprimir. Fundo transparente, cores de 16 bits e PNG animado ficam idênticos. Não use a conversão para JPG como forma de limpar: ela apaga a transparência e perde qualidade.

## Quando o PNG é recusado
Alguns arquivos gerados para aplicativos da Apple usam uma variação que só o próprio sistema entende. Um cabeçalho danificado também impede a leitura. Nos dois casos, abra a imagem em um editor e exporte de novo como PNG.

## Perguntas frequentes
### Limpar o PNG diminui o arquivo?
Só o peso dos textos, em geral alguns KB. Em imagens de IA com fluxo de trabalho incluído, a diferença pode passar de 100 KB.

### Remover o comando esconde que a imagem é de IA?
Não garante. Alguns geradores aplicam marcas-d'água nos pixels, e plataformas têm métodos próprios de detecção. Se a origem precisa ser informada, informe.
