<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/**
 * Fonte única de ajustes do Meta Clean Free em runtime (alinhado ao padrão NewLinky).
 * Grava no MySQL (mcf_ajustes) e mantém espelho em disco na pasta privada para leitura zero-SQL.
 */
final class Ajustes
{
    /** chave => [tipo, padrao, limite_ou_regra, rotulo] */
    public const LISTA = [
        'site.nome' => ['texto', 'Meta Clean Free', 60, 'Nome do site'],
        'site.url' => ['url', '', 255, 'URL pública oficial (HTTPS)'],
        'site.responsavel' => ['texto', '', 120, 'Responsável pelo site'],
        'site.email' => ['email', '', 190, 'E-mail público de contato'],
        'site.contato_url' => ['url', '', 255, 'Link externo de contato (opcional)'],
        'contato.ativo' => ['sim', true, null, 'Habilitar página de contato pública'],
        'contato.destinatario' => ['email', '', 190, 'E-mail destinatário das mensagens'],
        'smtp.google_email' => ['email', '', 190, 'E-mail Google (SMTP Gmail)'],
        'smtp.google_senha' => ['texto', '', 32, 'Senha de app do Google (16 dígitos)'],
        'smtp.google_porta' => ['opcao', 'auto', ['auto', '465', '587'], 'Porta SMTP do Google'],

        'seo.visivel' => ['sim', true, null, 'Mostrar o site nas buscas'],

        'google.verificacao' => ['codigo', '', '/\A[A-Za-z0-9_=-]{5,256}\z/D', 'Código do Search Console'],
        'google.medicao' => ['codigo', '', '/\AG-[A-Z0-9]{5,20}\z/D', 'ID de medição GA4'],
        'bing.verificacao' => ['codigo', '', '/\A[A-Za-z0-9_=-]{5,120}\z/D', 'Código do Bing Webmaster'],
        'meta.verificacao' => ['codigo', '', '/\A[a-z0-9]{10,80}\z/D', 'Código de domínio da Meta'],

        'adsense.fase' => ['opcao', 'desligado', ['desligado', 'analise', 'aprovado'], 'Situação da conta AdSense'],
        'adsense.cliente' => ['codigo', '', '/\Aca-pub-[0-9]{16}\z/D', 'ID de editor (ca-pub)'],
        'adsense.onde' => ['opcao', 'guias', ['guias', 'guias_inicio'], 'Onde o AdSense pode aparecer'],
        'adsense.modo' => ['opcao', 'blocos', ['blocos', 'automatico'], 'Formato dos anúncios'],
        'adsense.meio' => ['codigo', '', '/\A[0-9]{6,14}\z/D', 'Bloco no meio do guia'],
        'adsense.fim' => ['codigo', '', '/\A[0-9]{6,14}\z/D', 'Bloco no fim do guia'],
        'adsense.lista' => ['codigo', '', '/\A[0-9]{6,14}\z/D', 'Bloco no índice de guias'],
        'adsense.linhas' => ['longo', '', 4000, 'Outras linhas do ads.txt'],
        'adsense.consentimento_ok' => ['sim', false, null, 'Consentimento e Privacidade revisados no AdSense'],

        'tema.base' => ['opcao', 'padrao', ['padrao', 'claro', 'nevoa', 'noite', 'marca', 'menta', 'areia', 'rosa', 'grafite'], 'Tema visual base'],
        'tema.cor_fundo' => ['texto', '', 7, 'Cor de fundo personalizada (#RRGGBB)'],
        'tema.cor_destaque' => ['texto', '', 7, 'Cor de destaque personalizada (#RRGGBB)'],
        'tema.forma' => ['opcao', 'suave', ['suave', 'redondo', 'reto'], 'Formato dos botões'],
        'tema.estilo' => ['opcao', 'cheio', ['cheio', 'contorno', 'sombra'], 'Estilo dos botões'],
        'tema.fonte' => ['opcao', 'inter', ['inter', 'manrope', 'sistema', 'serifa', 'mono'], 'Fonte principal'],
        'tema.animacoes' => ['sim', true, null, 'Micro-animações visuais sazonais'],
        'tema.banner' => ['sim', true, null, 'Banner visual sazonal no topo'],
        'tema.sazonal_auto' => ['sim', true, null, 'Troca automática de tema por data'],
        'tema.sazonal_forcar' => ['texto', '', 32, 'Forçar tema sazonal (prévia)'],
        'tema.calendario' => ['longo', '', 8000, 'Datas e banners dos temas sazonais (JSON)'],
        'criador.ativo' => ['sim', true, null, 'Exibir assinatura do desenvolvedor no rodapé'],
        'criador.topo_ativo' => ['sim', true, null, 'Exibir logo discreta do desenvolvedor ao lado da marca no topo'],
        'criador.frase' => ['texto', 'Desenvolvido por', 60, 'Frase exibida antes do nome do desenvolvedor'],
        'criador.nome' => ['texto', 'Wancley Dambrovski', 100, 'Nome do desenvolvedor'],
        'criador.url' => ['url', 'https://github.com/wancleydam', 255, 'Link do desenvolvedor'],
        'criador.animacao' => ['sim', true, null, 'Ativar animação metálica arco-íris na logo do desenvolvedor'],
        'sistema.ip_cdn' => ['sim', false, null, 'Ler IP enviado por CDN/Proxy (CF-Connecting-IP / X-Forwarded-For)'],
        'copia.diaria' => ['sim', true, null, 'Backup automático diário'],
        'copia.manter' => ['inteiro', 14, [2, 90], 'Quantidade de backups automáticos mantidos'],
    ];

    /** Nunca aparecem no histórico nem no espelho em disco. */
    public const SECRETAS = ['smtp.google_senha'];

    private static ?array $cacheAjustes = null;
    private static ?array $cacheSeo = null;
    private static ?array $cacheRevisoes = null;

    private static function cachePath(string $name): ?string
    {
        try {
            return Audit::privateDir() . '/mcf-cache-' . $name . '.json';
        } catch (Throwable) {
            return null;
        }
    }

    private static function writeAtomic(string $path, array $data): void
    {
        $tmp = $path . '.tmp.' . bin2hex(random_bytes(4));
        $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            return;
        }
        $old = umask(0077);
        $ok = @file_put_contents($tmp, $json, LOCK_EX);
        umask($old);
        if ($ok !== false) {
            @rename($tmp, $path);
        } else {
            @unlink($tmp);
        }
    }

    private static function readJson(string $name): ?array
    {
        $path = self::cachePath($name);
        if ($path === null || !is_file($path)) {
            return null;
        }
        $raw = @file_get_contents($path);
        if ($raw === false || $raw === '') {
            return null;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }

    /** Carrega ajustes do cache em disco (zero SQL) ou sincroniza do banco se necessário. */
    public static function todos(?Audit $audit = null): array
    {
        if (self::$cacheAjustes !== null) {
            return self::$cacheAjustes;
        }
        $cached = self::readJson('ajustes');
        if ($cached !== null) {
            return self::$cacheAjustes = $cached;
        }
        $db = $audit ?? Audit::optional();
        if (!$db) {
            return self::$cacheAjustes = [];
        }
        try {
            $rows = $db->sql('SELECT chave, valor FROM mcf_ajustes')->fetchAll(PDO::FETCH_KEY_PAIR);
            $data = array_diff_key(is_array($rows) ? $rows : [], array_flip(self::SECRETAS));
            if (($path = self::cachePath('ajustes')) !== null) {
                self::writeAtomic($path, $data);
            }
            return self::$cacheAjustes = $data;
        } catch (Throwable) {
            return self::$cacheAjustes = [];
        }
    }

    private static function raw(string $chave, ?Audit $audit = null): string|int|bool
    {
        if (!isset(self::LISTA[$chave])) {
            throw new LogicException('Ajuste desconhecido: ' . $chave);
        }
        [$tipo, $padrao] = self::LISTA[$chave];
        $all = self::todos($audit);
        if (!array_key_exists($chave, $all)) {
            return $padrao;
        }
        $val = (string) $all[$chave];
        return match ($tipo) {
            'inteiro' => (int) $val,
            'sim' => $val === '1',
            default => $val,
        };
    }

    public static function texto(string $chave, ?Audit $audit = null): string
    {
        return (string) self::raw($chave, $audit);
    }

    /** Lê um valor secreto direto do banco. */
    public static function segredo(string $chave, ?Audit $audit = null): string
    {
        $db = $audit ?? Audit::optional();
        try {
            return (string) ($db?->sql('SELECT valor FROM mcf_ajustes WHERE chave = ?', [$chave])->fetchColumn() ?: '');
        } catch (Throwable) {
            return '';
        }
    }

    public static function inteiro(string $chave, ?Audit $audit = null): int
    {
        return (int) self::raw($chave, $audit);
    }

    public static function sim(string $chave, ?Audit $audit = null): bool
    {
        return (bool) self::raw($chave, $audit);
    }

    /** URL oficial normalizada com barra final, ou inferida da requisição atual quando em HTTPS. */
    public static function siteUrl(?Audit $audit = null): string
    {
        $configured = self::texto('site.url', $audit);
        if ($configured !== '') {
            return rtrim($configured, '/') . '/';
        }
        if (Audit::secure() && !empty($_SERVER['HTTP_HOST'])) {
            $host = preg_replace('/[^a-zA-Z0-9.:-]/', '', (string) $_SERVER['HTTP_HOST']);
            return 'https://' . $host . Audit::path();
        }
        return '';
    }

    /** Valida um ajuste conforme tipo e regra. */
    public static function conferir(string $chave, mixed $valor): string
    {
        if (!isset(self::LISTA[$chave])) {
            throw new DomainException('Ajuste desconhecido.');
        }
        [$tipo, , $regra, $rotulo] = self::LISTA[$chave];
        if ($tipo === 'sim') {
            return in_array($valor, [true, 1, '1', 'on', 'sim'], true) ? '1' : '0';
        }
        if (!is_string($valor) && !is_int($valor)) {
            throw new DomainException($rotulo . ': formato inválido.');
        }
        $v = trim((string) $valor);
        if ($tipo !== 'longo') {
            $v = (string) preg_replace('/[\x00-\x1f\x7f]+/', ' ', $v);
        }
        // Extrai automaticamente o valor de content="..." se o usuário colou uma <meta> completa
        if (in_array($chave, ['google.verificacao', 'bing.verificacao', 'meta.verificacao'], true) && str_contains($v, '<meta')) {
            if (preg_match('/content\s*=\s*["\']([^"\']+)["\']/i', $v, $m)) {
                $v = trim($m[1]);
            }
        }
        if ($chave === 'google.medicao') {
            $v = strtoupper($v);
        }
        if ($chave === 'site.url' && $v !== '') {
            $v = rtrim($v, '/') . '/';
        }
        $erro = match ($tipo) {
            'texto', 'longo' => mb_strlen($v) > $regra ? 'pode ter até ' . $regra . ' caracteres' : '',
            'inteiro' => !preg_match('/\A[0-9]{1,9}\z/D', $v) || (int) $v < $regra[0] || (int) $v > $regra[1]
                ? 'use um número entre ' . $regra[0] . ' e ' . $regra[1] : '',
            'opcao' => in_array($v, $regra, true) ? '' : 'escolha uma opção válida',
            'email' => $v === '' || (mb_strlen($v) <= $regra && filter_var($v, FILTER_VALIDATE_EMAIL)) ? '' : 'informe um e-mail válido',
            'url' => $v === '' || (mb_strlen($v) <= $regra && preg_match('~\Ahttps://[a-z0-9.-]+\.[a-z]{2,}(?:[/?#][^\s"<>]*)?\z~iD', $v))
                ? '' : 'informe uma URL HTTPS completa (ex.: https://seusite.com.br/)',
            'codigo' => $v === '' || preg_match($regra, $v) ? '' : 'o formato do código está incorreto',
            default => throw new LogicException('Tipo de ajuste inválido.'),
        };
        if ($erro !== '') {
            throw new DomainException($rotulo . ': ' . $erro . '.');
        }
        return $v;
    }

    /** Grava um lote de ajustes no banco, registra no histórico e atualiza o cache em disco. */
    public static function gravar(Audit $audit, array $valores): void
    {
        $prontos = [];
        foreach ($valores as $chave => $v) {
            $prontos[$chave] = self::conferir($chave, $v);
        }
        $atuais = self::todos($audit);
        foreach (self::SECRETAS as $chave) {
            $atuais[$chave] = self::segredo($chave, $audit);
        }
        $audit->db->beginTransaction();
        try {
            foreach ($prontos as $chave => $v) {
                if (($atuais[$chave] ?? null) === $v) {
                    continue;
                }
                $audit->sql(
                    'INSERT INTO mcf_ajustes (chave, valor, atualizado_em) VALUES (?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE valor = VALUES(valor), atualizado_em = VALUES(atualizado_em)',
                    [$chave, $v]
                );
                $rotulo = self::LISTA[$chave][3];
                $resumo = $v === '' ? '(vazio)' : (in_array($chave, self::SECRETAS, true) ? '(valor oculto)' : mb_substr($v, 0, 140));
                $audit->history('ajuste.alterado', $chave, $rotulo . ': ' . $resumo);
            }
            $audit->db->commit();
        } catch (Throwable $e) {
            if ($audit->db->inTransaction()) {
                $audit->db->rollBack();
            }
            throw $e;
        }
        self::invalidar('ajustes');
    }

    /** Overrides de SEO por rota (cache em disco zero-SQL). */
    public static function seoOverrides(?Audit $audit = null): array
    {
        if (self::$cacheSeo !== null) {
            return self::$cacheSeo;
        }
        $cached = self::readJson('seo');
        if ($cached !== null) {
            return self::$cacheSeo = $cached;
        }
        $db = $audit ?? Audit::optional();
        if (!$db) {
            return self::$cacheSeo = [];
        }
        try {
            $rows = $db->sql('SELECT caminho, titulo, descricao, oculta FROM mcf_seo')->fetchAll();
            $map = [];
            foreach ($rows as $r) {
                $map[$r['caminho']] = [
                    'titulo' => (string) $r['titulo'],
                    'descricao' => (string) $r['descricao'],
                    'oculta' => (int) $r['oculta'] === 1,
                ];
            }
            if (($path = self::cachePath('seo')) !== null) {
                self::writeAtomic($path, $map);
            }
            return self::$cacheSeo = $map;
        } catch (Throwable) {
            return self::$cacheSeo = [];
        }
    }

    /** Revisões editoriais aprovadas (slug => ['digest' => ..., 'nota' => ..., 'revisado_em' => ...]). */
    public static function revisoes(?Audit $audit = null): array
    {
        if (self::$cacheRevisoes !== null) {
            return self::$cacheRevisoes;
        }
        $cached = self::readJson('revisoes');
        if ($cached !== null) {
            return self::$cacheRevisoes = $cached;
        }
        $db = $audit ?? Audit::optional();
        if (!$db) {
            return self::$cacheRevisoes = [];
        }
        try {
            $rows = $db->sql('SELECT slug, digest, nota, revisado_em FROM mcf_revisoes')->fetchAll();
            $map = [];
            foreach ($rows as $r) {
                $map[$r['slug']] = [
                    'digest' => (string) $r['digest'],
                    'nota' => (string) $r['nota'],
                    'revisado_em' => (string) $r['revisado_em'],
                ];
            }
            if (($path = self::cachePath('revisoes')) !== null) {
                self::writeAtomic($path, $map);
            }
            return self::$cacheRevisoes = $map;
        } catch (Throwable) {
            return self::$cacheRevisoes = [];
        }
    }

    public static function invalidar(?string $alvo = null): void
    {
        $targets = $alvo === null ? ['ajustes', 'seo', 'revisoes'] : [$alvo];
        foreach ($targets as $name) {
            if ($name === 'ajustes') {
                self::$cacheAjustes = null;
            } elseif ($name === 'seo') {
                self::$cacheSeo = null;
            } elseif ($name === 'revisoes') {
                self::$cacheRevisoes = null;
            }
            if (($path = self::cachePath($name)) !== null && is_file($path)) {
                @unlink($path);
            }
        }
    }
}
