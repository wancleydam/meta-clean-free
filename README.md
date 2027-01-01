# Meta Clean Free

Remove metadados de fotos, vídeos, PDFs e documentos no próprio navegador. O arquivo não é enviado a nenhum servidor. Versão 1.0.0.

- **Formatos:** JPG, PNG, WebP, GIF, BMP, TIFF, HEIC, HEIF, AVIF, MP4, MOV, M4V, M4A, MP3, PDF, DOCX, XLSX, PPTX, ODT, ODS e ODP.
- **Tamanho:** até 1 GB por arquivo, com pouca memória.
- **Qualidade:** pixels, som e texto não são recomprimidos.
- **Sem internet:** a ferramenta continua funcionando depois da primeira visita.
- **Painel:** SEO, AdSense, Analytics, aparência, mensagens, backups e diagnóstico, em PHP e MySQL.

## Por onde começar
| Quero | Leia |
|---|---|
| Colocar o site no ar ou atualizar | [Instalar e atualizar](docs/INSTALACAO.md) |
| Usar o painel | [Painel](docs/PAINEL.md) |
| Aparecer no Google e usar o AdSense | [SEO, Google e marketing](docs/MARKETING.md) |
| Saber o que é removido de cada formato | [Motor de limpeza](docs/MOTOR.md) |
| Entender as escolhas técnicas | [Arquitetura](docs/ARQUITETURA.md) |
| Ver o que mudou nesta entrega | [Análise e mudanças](docs/ANALISE.md) |
| Ver as etapas e o que falta | [Plano de ação](docs/PLANO.md) |
| Conferir os testes e os limites deles | [Testes](docs/TESTES.md) |
| Encontrar um arquivo ou uma função | [Código](docs/CODIGO.md) |

## Desenvolver
É preciso Node 22 ou mais novo.

```sh
npm ci
npm run build
npm start
```

O site abre em `http://127.0.0.1:4173/`, sem o painel. A pasta `dist` recebe exatamente o que vai para o servidor.

| Comando | O que faz |
|---|---|
| `npm run build` | Gera `dist/public_html` e `dist/arquivos_seguros` |
| `npm start` | Abre a parte estática no computador |
| `npm test` | Compila e roda todos os testes. Veja os requisitos em [Testes](docs/TESTES.md). |
| `npm run benchmark` | Mede o motor com arquivos de 1 GB |
| `npm run docs` | Gera o manual em um arquivo HTML |
| `npm run package` | Testa tudo e monta o pacote final |

## Códigos do Google
O repositório não traz nenhum. Para que uma instalação nova já comece com os seus, crie na raiz o arquivo `padroes.local.json` antes de compilar. Ele é ignorado pelo Git.

```json
{
  "google.verificacao": "código do Search Console",
  "google.medicao": "G-XXXXXXXXXX",
  "adsense.cliente": "ca-pub-0000000000000000",
  "adsense.fase": "analise"
}
```

## Licença
Software livre, sob a [GNU General Public License v3.0 ou posterior](LICENSE). As licenças das fontes e dos ícones estão em `public/licenses.txt`.
