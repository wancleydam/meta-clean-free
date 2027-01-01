<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Entrega as páginas públicas. Cada uma é uma pasta com um index.php que informa MCF_ROTA. O HTML vem
// pronto do build; aqui entram só os trechos que dependem do painel: cabeçalho de busca, tema,
// privacidade, anúncios e contato.
$pedido = explode('?', (string) ($_SERVER['REQUEST_URI'] ?? '/'), 2)[0];
// Sem a rota, a chamada veio de um .htaccess de versão anterior que ficou no servidor.
$path = defined('MCF_ROTA') ? MCF_ROTA : '/' . str_replace('index.html', '', substr($pedido, strlen(Audit::path())));
$page = SeoRuntime::catalogo()[$path] ?? null;
if ($page === null) {
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    readfile(MCF_PUBLIC_DIR . '/404.html');
    exit;
}

// Um endereço só por página.
if (str_contains($pedido, '/index.php')) {
    header('Location: ' . Audit::path() . substr($path, 1), true, 301);
    exit;
}

// O aplicativo pede uma cópia neutra para usar sem internet: sem Google e sem registro.
$neutra = isset($_SERVER['HTTP_X_MCF_CACHE']);
$root = str_repeat('../', max(0, substr_count($path, '/') - 1)) ?: './';
$nonce = base64_encode(random_bytes(16));
$ga = !$neutra && SeoRuntime::gaPermitido($page) ? Ajustes::texto('google.medicao') : '';
$client = !$neutra && SeoRuntime::adsensePermitido($page) ? Ajustes::texto('adsense.cliente') : '';
$tema = Temas::ativo();
// Textos legais ficam sem enfeite; animações, só onde não atrapalham a leitura nem os anúncios.
$enfeite = !in_array($page['type'], ['legal', 'contato'], true);
$efeitos = in_array($page['type'], ['home', 'ferramenta'], true);

$partes = [
    'head' => SeoRuntime::head($page),
    'estilo' => Temas::estilo($tema, $root, $nonce, $enfeite, $efeitos)
        . ($ga !== '' || $client !== '' ? '<script type="module" src="' . $root . 'google.js?v=' . SeoRuntime::versao() . '"></script>' : ''),
    'faixa' => $enfeite ? Temas::faixa($tema, $root, $efeitos) : '',
    'cartaz' => $path === '/' ? Temas::cartaz($tema, $root) : '',
    'marca' => Ajustes::sim('criador.topo_ativo') ? '<span class="sign" aria-hidden="true"></span>' : '',
    'credito' => SeoRuntime::credito(),
    'consentimento' => SeoRuntime::consentimento($root, $ga, $client),
    'servicos' => SeoRuntime::textoServicos(),
    'registro' => SeoRuntime::textoRegistro(),
    'responsavel' => SeoRuntime::textoResponsavel(),
    'formulario' => SeoRuntime::formulario(),
];
if ($client !== '') {
    foreach (['meio', 'fim', 'lista'] as $posicao) {
        $partes['anuncio-' . $posicao] = SeoRuntime::anuncio($posicao);
    }
}

$html = (string) file_get_contents(MCF_PRIVATE_DIR . '/paginas' . $path . 'index.html');
$html = (string) preg_replace_callback(
    '~<!--([a-z-]+)-->(.*?)<!--/\1-->~s',
    static fn(array $m): string => $partes[$m[1]] ?? $m[2],
    $html
);
$html = str_replace('<script type="module"', '<script type="module" nonce="' . $nonce . '"', $html);

// O identificador da visita vai em um cookie, então precisa sair antes do conteúdo.
$registra = !$neutra && ($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && Audit::identificar();
if ($registra) {
    $html = str_replace('<body>', '<body data-registro="on" data-fuso="' . SeoRuntime::esc(Audit::fuso()) . '">', $html);
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: private, no-cache');
header('Content-Security-Policy: ' . SeoRuntime::csp($nonce, $ga !== '', $client !== ''));
echo $html;

if ($registra) {
    // O banco é usado depois da resposta, para não atrasar a página.
    Audit::finishResponse();
    Audit::optional()?->visit($path);
}
