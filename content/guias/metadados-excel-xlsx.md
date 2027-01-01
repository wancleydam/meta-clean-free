---
titulo: Metadados em Excel: o que revisar em uma planilha
descricao: Planilhas guardam autor, caminho de pastas, abas ocultas, comentários e tabelas dinâmicas com a base inteira. Confira antes de enviar.
tema: Documentos
ordem: 4
palavra: metadados excel
outras: remover autor do excel; aba oculta excel; dados ocultos em planilha
publicado: 2026-06-22
atualizado: 2026-12-31
ferramenta: remover-metadados-de-word-e-excel
relacionados: metadados-word-docx, dados-ocultos-documentos-profissionais, comparacao-formatos-documentos-metadados
---
De todos os documentos de escritório, a planilha é a que mais esconde. Uma tabela de dez linhas pode carregar milhares de registros que ninguém vê.

## O resumo que leva a base inteira
Você cria uma tabela dinâmica com o total por região e apaga a aba de dados. Parece seguro. Mas a tabela dinâmica guarda uma cópia da base para funcionar. Quem recebe pode dar dois cliques em um total e ver cada linha: nomes, salários, CPF.

Para evitar isso, copie a tabela e cole em outro arquivo como **valores**. Ou, nas opções da tabela dinâmica, desmarque **Salvar dados de origem com o arquivo**.

Isso não é metadado, é conteúdo. Nenhuma ferramenta de metadados resolve por você.

## Onde olhar em uma planilha
| Item | Como encontrar |
|---|---|
| Abas ocultas | Botão direito em qualquer aba → Reexibir |
| Linhas e colunas ocultas | Selecione tudo → botão direito no cabeçalho → Reexibir |
| Texto branco no fundo branco | Selecione tudo e mude a cor da fonte |
| Nomes definidos | Fórmulas → Gerenciador de Nomes |
| Vínculos externos | Dados → Editar Links ou Pastas de Trabalho Vinculadas |
| Comentários e notas | Revisão → Mostrar Comentários |

Uma aba pode estar no modo "muito oculta" e não aparecer em Reexibir. O **Inspecionar Documento**, em Arquivo → Informações, encontra essas.

## Os metadados propriamente ditos
- **Autor, último editor e empresa**, nas propriedades.
- **Caminho completo da pasta** em que o arquivo foi salvo, como `C:\Users\maria\Clientes\Alfa\`. Fica gravado dentro do arquivo e não aparece em nenhuma tela do Excel.
- **Nome da impressora**, que em empresas costuma trazer o nome do servidor ou do setor.
- **Autores de comentários**, com e-mail da conta nos comentários com respostas.

A [limpeza de documentos](remover-metadados-de-word-e-excel) remove os três primeiros e troca os autores por números. Células, fórmulas, gráficos e formatação não mudam.

## Vínculos para outros arquivos
Uma fórmula que busca dados em outra planilha guarda o endereço dela. O destinatário vê o caminho da sua rede e recebe um aviso de atualização. Se o vínculo não é necessário, use **Quebrar Vínculo**, que troca a fórmula pelo valor. A ferramenta avisa quando encontra vínculos, mas não os remove, porque isso mudaria o cálculo.

## O caminho mais seguro para enviar números
1. Copie só o que o destinatário precisa.
2. Cole como valores em um arquivo novo.
3. Refaça a formatação básica.
4. Limpe os metadados do arquivo novo.
5. Se ele só precisa ler, exporte para PDF.

## Perguntas frequentes
### CSV tem metadados?
Não. É texto puro. Em compensação, perde fórmulas, abas e formatação, e pode levar colunas que estavam ocultas.

### Proteger a planilha com senha esconde as abas?
A senha de estrutura dificulta, mas não criptografa o conteúdo. Não conte com ela para proteger dado sensível.
