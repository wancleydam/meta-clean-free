<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Checklist real de prontidão para análise e ativação do Google AdSense. */
final class Prontidao
{
    public const MIN_PALAVRAS = 400;

    /** @return list<array{ok:bool,obrigatorio:bool,titulo:string,texto:string,ir:string}> */
    public static function itens(Audit $audit): array
    {
        $site = Ajustes::siteUrl($audit);
        $host = (string) (parse_url($site, PHP_URL_HOST) ?: '');
        $httpsOk = str_starts_with($site, 'https://') && $host !== '' && !in_array($host, ['localhost', '127.0.0.1'], true);

        $catalogo = SeoRuntime::catalogo();
        $guias = array_filter($catalogo, static fn(array $p): bool => ($p['type'] ?? '') === 'artigo');
        $totalGuias = count($guias);
        $comConteudo = count(array_filter($guias, static fn(array $p): bool => ($p['words'] ?? 0) >= self::MIN_PALAVRAS));

        $revisoes = Ajustes::revisoes($audit);
        $aprovados = 0;
        $comNota = 0;
        foreach ($guias as $g) {
            $rev = $revisoes[$g['slug']] ?? null;
            if ($rev && ($rev['digest'] ?? '') === ($g['digest'] ?? '')) {
                $aprovados++;
                if (trim((string) ($rev['nota'] ?? '')) !== '') {
                    $comNota++;
                }
            }
        }

        $legais = ['/sobre/', '/privacidade/', '/cookies/', '/lgpd/', '/termos/'];
        $legaisOk = true;
        foreach ($legais as $rota) {
            if (!isset($catalogo[$rota])) {
                $legaisOk = false;
            }
        }

        $diasComVisita = 0;
        try {
            $diasComVisita = count(Hora::porDia($audit->sql(
                'SELECT ' . Hora::POR_HORA . " AS hora, COUNT(*) FROM mcf_eventos
                 WHERE grupo='pagina' AND momento >= UTC_TIMESTAMP(3) - INTERVAL 30 DAY GROUP BY hora"
            )->fetchAll(PDO::FETCH_KEY_PAIR)));
        } catch (Throwable) {
            $diasComVisita = 0;
        }

        $item = static fn(bool $ok, bool $obrigatorio, string $titulo, string $texto, string $ir): array => compact('ok', 'obrigatorio', 'titulo', 'texto', 'ir');

        return [
            $item($httpsOk, true, 'Site em HTTPS com domínio próprio', $httpsOk ? 'URL oficial: ' . $site : 'Defina a URL HTTPS oficial em Configurações.', './?t=config'),
            $item(Ajustes::sim('seo.visivel', $audit), true, 'Site liberado para indexação', 'O Google precisa rastrear páginas e sitemap.xml.', './?t=seo'),
            $item(Ajustes::texto('adsense.cliente', $audit) !== '', true, 'ID de editor (ca-pub) preenchido', 'Gera a metatag google-adsense-account e a linha do ads.txt automaticamente.', '#ajustes-adsense'),
            $item($comConteudo >= 20, true, 'Conteúdo editorial consistente nos guias', $comConteudo . ' de ' . $totalGuias . ' guias com ' . self::MIN_PALAVRAS . '+ palavras.', './?t=revisao'),
            $item($totalGuias > 0 && $aprovados === $totalGuias, true, 'Todos os guias revisados na versão atual', $aprovados . ' de ' . $totalGuias . ' aprovados com hash SHA-256 correspondente.', './?t=revisao'),
            $item($legaisOk, true, 'Páginas institucionais e legais publicadas', 'Sobre, Privacidade, Cookies, LGPD e Termos disponíveis no catálogo.', './?t=seo'),
            $item(Ajustes::texto('site.responsavel', $audit) !== '' && Ajustes::texto('site.email', $audit) !== '', true, 'Responsável e e-mail público informados', 'Demonstram autoria e transparência operacional ao Google.', './?t=config'),
            $item(Ajustes::sim('adsense.consentimento_ok', $audit), true, 'Consentimento e Privacidade revisados', 'Confirme a configuração de Privacidade e mensagens na conta AdSense.', '#ajustes-adsense'),
            $item($comNota >= 10, false, 'Notas de validação / casos reais nos guias', $comNota . ' de ' . $totalGuias . ' guias com anotação editorial registrada.', './?t=revisao'),
            $item(Ajustes::texto('google.verificacao', $audit) !== '', false, 'Google Search Console conectado', 'Permite monitorar indexação, sitemap e erros de rastreamento.', './?t=google'),
            $item($diasComVisita >= 10, false, 'Tráfego recorrente nos últimos 30 dias', 'Dias com visitas registradas: ' . $diasComVisita . '/30.', './?t=relatorio'),
        ];
    }

    /** @return array{faltam:int,total:int} */
    public static function resumo(Audit $audit): array
    {
        $obrig = array_filter(self::itens($audit), static fn(array $i): bool => $i['obrigatorio']);
        return [
            'faltam' => count(array_filter($obrig, static fn(array $i): bool => !$i['ok'])),
            'total' => count($obrig),
        ];
    }
}
