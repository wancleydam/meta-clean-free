---
titulo: Como saber se um arquivo tem metadados
descricao: Confira metadados de fotos, vídeos, PDF e Word no Windows, no Mac, no celular e com o ExifTool, e saiba interpretar o que restou na cópia limpa.
tema: Fundamentos
ordem: 3
palavra: como saber se um arquivo tem metadados
outras: verificar metadados de um arquivo; ver propriedades do arquivo; exiftool como usar
publicado: 2026-06-11
atualizado: 2026-12-31
relacionados: como-ver-metadados-de-uma-foto, limites-da-remocao-de-metadados, checklist-privacidade-de-arquivos
---
Confiar é bom; conferir leva um minuto. Use um programa diferente daquele que fez a limpeza, porque dois leitores independentes dificilmente erram do mesmo jeito.

## A conferência rápida
**Windows:** clique com o botão direito no arquivo, escolha **Propriedades** e abra a aba **Detalhes**. Fotos mostram câmera e GPS; documentos mostram autores e datas de conteúdo.

**Mac:** abra a foto ou o PDF na **Pré-Visualização** e pressione Command + I. A aba com a letra "i" mostra EXIF e, se houver, o GPS com um mapa.

**iPhone:** na galeria, abra a foto e toque no botão de informações. Local, câmera e data aparecem ali.

**Android:** no Google Fotos, abra a imagem e deslize para cima.

Essas telas mostram os campos mais conhecidos. A ausência deles é um bom sinal, mas não esgota o assunto.

## A conferência completa
O ExifTool é um programa gratuito, usado por fotógrafos e peritos, que lê centenas de formatos. Depois de instalar, abra o terminal na pasta do arquivo e digite:

```
exiftool -a -G1 -s foto-limpo.jpg
```

Cada linha traz o grupo, o campo e o valor. O que importa é o grupo.

| Grupo que aparece | O que significa |
|---|---|
| `System`, `File` | Nome, tamanho e datas do disco. Não estão dentro do arquivo |
| `Composite` | Valores calculados na hora, como megapixels |
| `JFIF`, `ICC_Profile`, `PNG` | Dados técnicos de resolução e cor |
| `IFD0` só com `Orientation` | Posição da foto, recriada para ela não virar |
| `GPS`, `ExifIFD`, `XMP`, `IPTC`, `MakerNotes` | Metadados de verdade. Não deveriam estar em uma cópia limpa |

Para vídeo, o comando `ffprobe -show_format video.mp4` lista as etiquetas do cabeçalho.

## Como conferir documentos do Office
Um DOCX, XLSX ou PPTX é um pacote compactado. Faça uma cópia, troque a extensão para `.zip` e abra:

- a pasta `docProps` não deve existir;
- em `word/media`, `xl/media` ou `ppt/media`, as fotos podem ser conferidas como qualquer imagem;
- em `word/comments.xml`, o autor dos comentários deve aparecer como "Autor 1".

No próprio Word, **Arquivo → Informações** mostra autor e datas.

## Verifique também se nada quebrou
1. Abra a cópia no programa em que ela será usada.
2. Em fotos, veja se a orientação e as cores continuam iguais.
3. Em PDF, percorra as páginas e teste um link e um campo de formulário.
4. Em vídeo, avance até o fim e confira se o som acompanha.
5. Em planilhas, confira uma fórmula e um gráfico.

## A data que você vê pode não ser do arquivo
É comum estranhar que a cópia tenha "data de hoje". Essa é a data do disco, criada quando o arquivo foi salvo no seu computador. Ela não acompanha o envio por e-mail ou mensagem. A data que viaja é a que fica dentro do arquivo, e essa a limpeza remove.

## Perguntas frequentes
### Vi um "perfil de cor" na cópia. É um problema?
Não. O perfil ICC diz como mostrar as cores e costuma ser igual em milhões de arquivos. Sem ele, a foto pode mudar de tom.

### Posso usar um site para ver metadados?
Pode, mas verifique se ele lê o arquivo no navegador. Enviar o original para descobrir se ele tem dados sensíveis é o contrário do que você quer.
