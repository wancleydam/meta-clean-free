---
titulo: Como ver os metadados de uma foto
descricao: Veja câmera, data, GPS e programa usado em uma foto no iPhone, Android, Windows, Mac e pelo ExifTool, e entenda o que cada campo diz.
tema: Fotos
ordem: 3
palavra: como ver metadados de uma foto
outras: ver dados da foto; descobrir data da foto; ver exif online
publicado: 2026-06-13
atualizado: 2026-12-31
ferramenta: remover-metadados-de-fotos
relacionados: o-que-e-exif, como-verificar-arquivo-limpo, metadados-jpg-jpeg
---
Todo sistema tem um jeito de mostrar parte dos metadados. Nenhum mostra tudo. Comece pelo caminho do seu aparelho e, se precisar de certeza, use um leitor completo.

## No celular
**iPhone e iPad.** Abra a foto no aplicativo Fotos e toque no botão de informações, ou deslize a imagem para cima. Aparecem data, câmera, lente, ajustes, tamanho e um mapa, se houver GPS.

**Android com Google Fotos.** Abra a foto e deslize para cima. Data, local, nome do arquivo e modelo da câmera ficam nessa tela. Outras galerias escondem isso em um menu chamado **Detalhes** ou **Informações**.

## No computador
**Windows.** Clique com o botão direito → **Propriedades** → **Detalhes**. A lista é dividida em origem, imagem, câmera, foto avançada, GPS e arquivo.

**Mac.** Na Pré-Visualização, use **Ferramentas → Mostrar Inspetor**. As abas Geral, Exif e GPS aparecem conforme o conteúdo.

**Qualquer sistema.** O ExifTool lê também notas do fabricante, XMP, IPTC e dados de edição:

```
exiftool -a -G1 -s foto.jpg
```

## Como ler o resultado
| Campo | O que ele conta | Cuidado ao interpretar |
|---|---|---|
| Data da captura | Quando a foto foi feita | Depende do relógio do aparelho |
| Data de modificação | Última edição | Muda ao salvar, não ao copiar |
| Software | Sistema ou editor | "Photoshop" não prova montagem, só passagem pelo programa |
| GPS | Onde o aparelho estava | Pode ser o último ponto conhecido, não o exato |
| Orientação | Como girar a imagem | Não é dado pessoal |
| Artista, direitos | Quem assinou | Preenchido à mão ou pela câmera |

## O que a ausência de dados significa
Uma foto sem metadados não é, por si, suspeita. Redes sociais, mensageiros e muitos sites refazem a imagem e descartam quase tudo. A falta de EXIF só indica que o arquivo passou por algum programa depois da câmera.

Do mesmo modo, um EXIF completo não prova autenticidade, porque os campos podem ser editados.

## Imagens feitas por inteligência artificial
Dois tipos de registro ajudam a identificar:

- **Texto do gerador.** Programas de código aberto costumam gravar em PNG o comando usado, o modelo e a semente.
- **Credenciais de conteúdo (C2PA).** Algumas câmeras, editores e geradores anexam uma ficha assinada com a origem da imagem. Ela aparece no ExifTool no grupo JUMBF.

Os dois são metadados e podem ser removidos ou perdidos no caminho.

## Antes de enviar a foto adiante
Se você encontrou algo que não quer compartilhar, crie uma [cópia limpa](remover-metadados-de-fotos) e repita a conferência nela. Guarde o original: é nele que estão a data e o local verdadeiros.

## Perguntas frequentes
### Dá para descobrir a data de uma foto sem EXIF?
Às vezes, pelo nome do arquivo, como `IMG_20260102_030405`, ou pela data da mensagem em que ela chegou. São pistas, não provas.

### Por que o Windows mostra uma data diferente da minha galeria?
O Windows exibe várias datas. A de criação é a do disco; a **Data da captura** é a que veio da câmera.
