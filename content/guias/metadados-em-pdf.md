---
titulo: Metadados em PDF: o que o documento revela
descricao: Autor, título, programa, datas, comentários e versões antigas podem estar no seu PDF. Veja onde ficam e o que conferir antes de enviar.
tema: Documentos
ordem: 1
palavra: metadados pdf
outras: propriedades do pdf; dados ocultos em pdf; ver autor do pdf
publicado: 2026-06-19
atualizado: 2026-12-31
ferramenta: remover-metadados-de-pdf
relacionados: como-remover-autor-de-pdf, comparacao-formatos-documentos-metadados, metadados-versus-conteudo-visivel
---
O PDF passa a impressão de documento fechado, como uma folha impressa. Por dentro, é um conjunto de objetos ligados entre si, e vários deles falam sobre quem fez o arquivo.

## As propriedades existem em dobro
O PDF guarda título, autor e datas em dois lugares: um dicionário antigo, chamado Info, e um bloco XMP, mais novo. Programas diferentes leem lugares diferentes. Quem corrige só um deles vê o nome certo na sua tela, enquanto o destinatário vê o errado na dele.

| Campo | De onde vem | Risco comum |
|---|---|---|
| Título | Primeira linha ou nome do modelo | Nome de outro cliente na aba do navegador |
| Autor | Usuário do computador ou da licença | Nome completo de quem digitou |
| Programa | Word, InDesign, conversor | Versão desatualizada, útil para um ataque |
| Datas | Criação e última mudança | Prazo, retrabalho, documento antedatado |

## O que mais pode estar lá
**Versões anteriores.** Salvar com atualização incremental acrescenta a mudança no fim e deixa o texto antigo no começo. A página mostra a versão nova; o arquivo contém as duas.

**Comentários.** Cada anotação traz nome e data de quem escreveu, mesmo que você só enxergue o balão.

**Fotos com EXIF.** Uma foto JPG inserida no documento costuma ser guardada como veio, com o GPS dentro dela.

**Anexos, formulários e scripts.** São conteúdo, não metadados, e precisam de revisão própria.

## Como ver as propriedades
- **Leitor da Adobe:** Arquivo → Propriedades → Descrição.
- **Chrome e Edge:** no menu do leitor de PDF, Propriedades do documento.
- **Mac:** Pré-Visualização → Command + I.
- **Tudo de uma vez:** `exiftool -a -G1 -s documento.pdf`.

Para saber se há versões antigas, abra o PDF em um editor de texto simples e procure `%%EOF`. Mais de duas ocorrências indicam que ele foi salvo por cima de si mesmo.

## O que a limpeza faz por dentro
O motor começa pelo catálogo do documento e segue as ligações até cada página, fonte e imagem. Só o que é alcançado vai para a cópia. Propriedades, XMP, dados próprios de programas e objetos de versões antigas ficam para trás.

O conteúdo é copiado sem recomprimir. Texto, links, sumário, camadas e formulários continuam iguais.

## Situações especiais
| Documento | O que fazer |
|---|---|
| Assinado digitalmente | Não limpe. Se precisar de uma versão sem dados, gere e limpe antes de assinar |
| Com senha | Salve uma cópia sem senha, limpe e proteja de novo |
| PDF/A para arquivamento | A cópia deixa de ser PDF/A. Mantenha o original no acervo |
| Digitalização | Limpe normalmente, e lembre que o texto da imagem é conteúdo |

## Perguntas frequentes
### Limpar muda a numeração ou a aparência?
Não. A cópia desenha as mesmas páginas. Comparamos a imagem de cada página antes e depois nos nossos testes.

### O destinatário percebe que o PDF foi limpo?
Ele pode notar que não há autor nem datas, o que é comum em muitos PDFs. Não há nenhuma marca da ferramenta no arquivo.
