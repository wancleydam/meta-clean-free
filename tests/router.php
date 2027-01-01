<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Faz o servidor embutido do PHP obedecer ao .htaccess do pacote. Interpreta só as diretivas usadas
// nele e imita dois servidores, que diferem quando o endereço é uma pasta:
// - LiteSpeed (padrão, conferido em hospedagem real): %{REQUEST_FILENAME} vem sem a barra do fim, e as
//   regras não valem de novo quando a pasta é trocada pelo seu arquivo inicial;
// - Apache (MCF_SERVIDOR=apache): a barra fica, e as regras valem de novo. Uma regra sobre index.php
//   vira então um redirecionamento sem fim.
$apache = getenv('MCF_SERVIDOR') === 'apache';
$raiz = $_SERVER['DOCUMENT_ROOT'];
$uri = rawurldecode(explode('?', $_SERVER['REQUEST_URI'], 2)[0]);
$linhas = array_map('trim', file($raiz . '/.htaccess', FILE_IGNORE_NEW_LINES));

/** Devolve null, ['ir', código, endereço] ou ['abrir', arquivo, consulta]. */
$regras = static function (string $caminho) use ($raiz, $linhas, $apache): ?array {
    $variavel = static fn(string $texto): string => preg_replace_callback('/%\{([^}]+)\}/', static fn(array $m): string => match (true) {
        $m[1] === 'HTTPS' => $_SERVER['HTTPS'] ?? 'off',
        $m[1] === 'REQUEST_FILENAME' => $raiz . '/' . ($apache ? $caminho : rtrim($caminho, '/')),
        str_starts_with($m[1], 'HTTP:') => $_SERVER['HTTP_' . strtoupper(strtr(substr($m[1], 5), '-', '_'))] ?? '',
        default => (string) ($_SERVER[$m[1]] ?? ''),
    }, $texto);
    $condicoes = [];
    foreach ($linhas as $linha) {
        if (preg_match('/^RewriteCond (\S+) (\S+)(?: \[(.+)\])?$/', $linha, $m)) {
            $condicoes[] = [$variavel($m[1]), $m[2], ($m[3] ?? '') === 'OR'];
            continue;
        }
        if (!preg_match('/^RewriteRule (\S+) (\S+)(?: \[(.+)\])?$/', $linha, $m)) {
            continue;
        }
        [, $regra, $destino, $opcoes] = $m + [3 => ''];
        $vale = true;
        $grupo = false;
        foreach ($condicoes as [$valor, $teste, $ou]) {
            $ok = match (true) {
                $teste === '-f' => is_file($valor),
                str_starts_with($teste, '!=') => $valor !== substr($teste, 2),
                str_starts_with($teste, '!') => !preg_match('~' . substr($teste, 1) . '~', $valor),
                default => (bool) preg_match('~' . $teste . '~', $valor),
            };
            $grupo = $grupo || $ok;
            if (!$ou) {
                $vale = $vale && $grupo;
                $grupo = false;
            }
        }
        $condicoes = [];
        if (!$vale || !preg_match('~' . $regra . '~', $caminho, $partes) || $destino === '-') {
            continue;
        }
        $destino = preg_replace_callback('/\$(\d)/', static fn(array $n): string => $partes[(int) $n[1]] ?? '', $variavel($destino));
        if (preg_match('/R=(\d+)/', $opcoes, $r)) {
            return ['ir', (int) $r[1], str_starts_with($destino, 'http') ? $destino : '/' . preg_replace('~^\./~', '', $destino)];
        }
        return ['abrir', ...(explode('?', $destino, 2) + [1 => ''])];
    }
    return null;
};

$caminho = ltrim($uri, '/');
if (preg_match('~(?:^|/)\.|\.(?:md|sql|log|bak|old|dist)$~', $caminho)) {
    http_response_code(403);
    return;
}
$acao = $regras($caminho);
if (!$acao && is_dir($raiz . '/' . $caminho)) {
    if (!str_ends_with($uri, '/')) {
        header('Location: ' . $uri . '/', true, 301);
        return;
    }
    foreach (preg_split('/\s+/', substr((string) current(preg_grep('/^DirectoryIndex /', $linhas)), 15)) as $inicial) {
        if (is_file($raiz . '/' . $caminho . $inicial)) {
            $caminho .= $inicial;
            $acao = $apache ? $regras($caminho) : null;
            break;
        }
    }
}
if ($acao && $acao[0] === 'ir') {
    header('Location: ' . $acao[2], true, $acao[1]);
    return;
}
if ($acao) {
    $caminho = $acao[1];
    parse_str($acao[2], $_GET);
}
$alvo = $raiz . '/' . $caminho;
if (!is_file($alvo)) {
    http_response_code(404);
    $alvo = $raiz . '/404.html';
}
if (str_ends_with($alvo, '.php')) {
    $_SERVER['SCRIPT_NAME'] = '/' . $caminho;
    require $alvo;
    return;
}
if (str_ends_with($alvo, '.html')) {
    header('Content-Type: text/html; charset=utf-8');
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', filemtime($alvo)) . ' GMT');
    readfile($alvo);
    return;
}
return false;
