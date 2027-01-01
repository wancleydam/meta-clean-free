---
titulo: Metadados em vídeos MP4 e MOV: GPS, data e telemetria
descricao: Vídeos de celular, drone e câmera de ação guardam local, data e trajeto. Veja como conferir e remover sem converter nem perder qualidade.
tema: Vídeo e áudio
ordem: 1
palavra: metadados de vídeo
outras: remover metadados mp4; tirar localização de vídeo; vídeo gopro gps remover
publicado: 2026-12-31
atualizado: 2026-12-31
ferramenta: remover-metadados-de-videos
relacionados: metadados-em-audio-mp3-m4a, privacidade-fotos-redes-sociais, metadados-heic-heif
---
Muita gente já ouviu falar do GPS das fotos. Poucos lembram que o vídeo gravado no mesmo celular leva as mesmas coordenadas. Em drones e câmeras de ação, leva o trajeto inteiro.

## Três lugares diferentes no mesmo arquivo
**O cabeçalho.** Guarda local da gravação, data, marca, modelo e versão do sistema. É o equivalente ao EXIF.

**Cada trilha.** Imagem, som e legenda têm data de criação e o nome do componente que as gravou.

**A trilha de telemetria.** Câmeras de ação e drones gravam, ao lado da imagem, uma trilha com GPS, altitude, velocidade, giroscópio e temperatura, várias vezes por segundo. Ela não aparece ao tocar o vídeo, mas programas gratuitos desenham o percurso em um mapa.

## Como conferir
No **iPhone**, abra o vídeo e toque no botão de informações: se houver mapa, há localização. No **Windows**, Propriedades → Detalhes mostra pouca coisa. Para ver tudo, use o ExifTool:

```
exiftool -a -G1 -s -ee video.mp4
```

A opção `-ee` lê também a telemetria embutida. Se surgirem centenas de linhas com `GPSLatitude`, o trajeto está ali.

## O que a limpeza faz
| Dado | Tratamento |
|---|---|
| Localização, aparelho, título, autor | Apagados do cabeçalho |
| Datas do vídeo e das trilhas | Zeradas |
| Trilha de telemetria e código de tempo | Retiradas, e os bytes são apagados |
| Legenda de drone com coordenadas | Tratada como telemetria |
| Imagem, som, legendas comuns | Copiados sem mudança |

O vídeo não é convertido. Por isso o processo é rápido e a qualidade é a mesma, seja um clipe de 10 MB, seja um de 1 GB.

## Editar não basta
Cortar o vídeo no celular mantém a localização. Exportar de um editor costuma trocar a data e gravar o nome do programa. Alguns editores copiam a telemetria para o arquivo final. Limpe sempre a versão que vai sair, por último.

## O que o motor não alcança
- Texto de configuração que certos codificadores deixam dentro do primeiro quadro.
- Data, velocidade ou coordenada gravadas **sobre** a imagem, como em câmeras de carro.
- Vozes, placas e lugares reconhecíveis.

Para a data impressa na imagem, só cortando ou cobrindo em um editor, com conversão.

## Atenção em casos de prova
Vídeos de câmera de segurança, de carro ou de um acidente têm valor justamente por causa da data e do trajeto. Entregue o original às autoridades e use a cópia limpa apenas para divulgar.

## Perguntas frequentes
### O arquivo ficou do mesmo tamanho. Limpou mesmo?
Sim. O espaço dos metadados é preenchido com zeros para não deslocar imagem e som. Confira com o ExifTool.

### MKV, AVI e WebM são aceitos?
Ainda não. Os formatos aceitos são MP4, MOV e M4V, que cobrem celulares, câmeras de ação e drones.

### Perco a possibilidade de estabilizar o vídeo depois?
Em câmeras que estabilizam no computador usando o giroscópio, sim: esse dado fica na telemetria. Estabilize primeiro e limpe o resultado.
