---
titulo: JPG, PNG, WebP, HEIC e TIFF: metadados comparados
descricao: Tabela comparativa do que cada formato de imagem guarda, o que se perde ao converter e qual escolher para publicar com privacidade.
tema: Fotos
ordem: 9
palavra: comparar formatos de imagem metadados
outras: qual formato não tem metadados; jpg ou png privacidade; converter imagem remove metadados
publicado: 2026-06-15
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: metadados-jpg-jpeg, metadados-png, metadados-heic-heif
---
Nenhum formato de imagem popular é livre de metadados. O que muda é a quantidade, o lugar e o que acontece quando você converte.

## O que cada um guarda
| Formato | EXIF e GPS | XMP | Outros dados | Origem típica |
|---|---|---|---|---|
| JPG | Quase sempre, em fotos | Comum | IPTC, miniatura, imagens extras no fim | Câmeras e celulares |
| HEIC | Sempre, no iPhone | Comum | Profundidade, HDR | iPhone, alguns Android |
| AVIF | Possível | Possível | HDR | Conversões para sites |
| PNG | Raro | Às vezes | Textos livres, comando de IA | Capturas, gráficos |
| WebP | Quando herdado do JPG | Às vezes | Poucos | Sites |
| TIFF | Comum | Comum | Camadas, mapas, scanner | Gráficas e digitalização |
| GIF | Não | Raro | Comentários | Animações |
| BMP | Não | Não | Quase nada | Programas antigos |

## Converter não é limpar
A conversão decide o destino dos metadados sem avisar você. Três resultados são comuns:

1. **Copia tudo.** O JPG gerado a partir do HEIC sai com o mesmo GPS.
2. **Copia uma parte.** Some a localização, ficam data e modelo.
3. **Acrescenta.** O editor grava o próprio nome, a data e, às vezes, o caminho do arquivo.

Além disso, passar de JPG para WebP ou outro formato com perda reduz a qualidade. Se o objetivo é privacidade, limpe; se é compatibilidade ou tamanho, converta e **depois** limpe.

## O que você perde em cada troca
| De → para | O que se perde |
|---|---|
| PNG → JPG | Transparência e nitidez em textos |
| HEIC → JPG | Espaço: o arquivo cresce |
| JPG → PNG | Nada na imagem, mas o arquivo fica bem maior |
| TIFF → JPG | Páginas extras, 16 bits de cor, camadas |
| GIF → JPG | Animação |

## Qual usar para publicar
- **Foto em site:** WebP ou JPG, limpo antes da conversão.
- **Foto para impressão:** JPG de alta qualidade ou TIFF, com perfil de cor.
- **Logotipo e captura de tela:** PNG.
- **Foto para enviar por mensagem:** JPG, que abre em qualquer lugar.

A escolha é por qualidade e compatibilidade. A privacidade se resolve com a limpeza, em qualquer um deles.

## Como a limpeza trata cada formato
A [ferramenta de fotos](remover-metadados-de-fotos) reconhece o formato pelo conteúdo e aplica o método certo: retira segmentos em JPG, blocos em PNG e WebP, itens em HEIC e AVIF, etiquetas em TIFF e extensões em GIF. Em todos, a imagem comprimida é copiada sem mudança.

## Perguntas frequentes
### Existe um formato que não aceita metadados?
O BMP simples chega perto, mas é enorme e pouco prático. Mesmo nele podem sobrar bytes depois do fim da imagem.

### Colar a imagem em um editor e salvar de novo resolve?
Costuma eliminar o EXIF, porque só os pixels passam pela área de transferência. O programa pode gravar dados novos, e há perda se você salvar em JPG.
