---
titulo: O que é EXIF e quais dados da foto ele guarda
descricao: EXIF é o bloco que a câmera grava em cada foto: data, aparelho, ajustes e GPS. Veja a lista de campos, para que servem e quando apagar.
tema: Fotos
ordem: 1
palavra: o que é exif
outras: dados exif; exif de foto; exif gps
publicado: 2026-06-11
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: como-ver-metadados-de-uma-foto, como-remover-gps-de-fotos, metadados-jpg-jpeg
---
EXIF é a sigla de *Exchangeable Image File Format*, um padrão criado pela indústria de câmeras nos anos 1990. Ele define como gravar, dentro da própria foto, os dados do momento em que ela foi feita.

## O que fica registrado
| Campo | Exemplo | Quem usa |
|---|---|---|
| Data original | 2026:01:02 03:04:05 | Galeria, para ordenar o álbum |
| Marca e modelo | Fabricante e nome do aparelho | Programas de edição e correção de lente |
| Tempo, abertura, ISO | 1/120 s, f/1.8, ISO 400 | Fotógrafos, para estudar a exposição |
| Orientação | Girar 90 graus | Todo visualizador |
| GPS | Latitude, longitude, altitude e direção | Mapas e agrupamento por lugar |
| Número de série | Código do corpo ou da lente | Assistência técnica e perícia |
| Notas do fabricante | Dados próprios de cada marca | O próprio fabricante |
| Miniatura | Prévia de baixa resolução | Exibição rápida em listas |

As **notas do fabricante** merecem atenção. O formato delas não é público, e cada marca grava o que quer: contagem de disparos, temperatura, rosto detectado, nome dado ao aparelho.

## EXIF, XMP e IPTC: qual a diferença
Os três costumam conviver no mesmo arquivo.

- **EXIF** vem da câmera e descreve a captura.
- **XMP** foi criado pela Adobe e guarda edições, classificação por estrelas, histórico e autoria.
- **IPTC** nasceu no jornalismo e traz legenda, crédito, cidade e direitos de uso.

Apagar só o EXIF deixa os outros dois. Uma foto pode perder o GPS do EXIF e continuar com a cidade escrita no IPTC.

## Por que a foto vira quando o EXIF some
O sensor do celular grava a imagem sempre na mesma posição. Se você fotografa em pé, o aparelho não gira os pixels: apenas anota no EXIF "mostre girada". Ferramentas que apagam tudo sem critério perdem essa anotação, e a foto aparece deitada.

A solução é apagar o bloco inteiro e criar outro, contendo só a orientação. É assim que a [nossa ferramenta](remover-metadados-de-fotos) trabalha em JPG, PNG e WebP.

## Quando o EXIF é útil para você
Antes de apagar, pense no acervo. Sem a data interna, a foto pode ir parar no fim da galeria, com a data do download. Por isso, limpe a **cópia que vai sair** e mantenha o original guardado.

Fotos usadas como prova, em vistoria de imóvel, acidente ou entrega, também devem permanecer intactas. Quem analisa vai querer ver a data e o local gravados pelo aparelho.

## Como evitar que o GPS seja gravado
**iPhone:** Ajustes → Privacidade e Segurança → Serviços de Localização → Câmera → Nunca.

**Android:** abra a câmera, entre nas configurações e desligue a opção de localização ou de tags de local. O nome muda conforme a marca.

Isso vale para as próximas fotos. As antigas continuam com o que já foi gravado.

## Perguntas frequentes
### Captura de tela tem EXIF?
Costuma ter pouco: data, dimensões e, em alguns aparelhos, o nome do modelo. Não tem GPS.

### O EXIF pode ser falsificado?
Pode. Qualquer editor altera data e local. Por isso, em perícia, ele é um indício que precisa de outras confirmações.

### Foto recebida por mensagem ainda tem EXIF?
Depende do envio. Fotos comuns são refeitas pelo aplicativo e chegam quase sem dados. Enviadas como documento ou arquivo, chegam completas.
