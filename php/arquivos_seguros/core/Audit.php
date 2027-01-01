<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Conexão com o banco, registro de uso, limites por endereço e trilha do painel. */
final class Audit
{
    public const VERSION = '1.0.0';
    public const DAYS = 90;
    public const FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'heif', 'avif',
        'mp4', 'mov', 'm4v', 'm4a', 'mp3', 'pdf', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'];
    public const GROUPS = ['pagina' => 'Acessos', 'motor' => 'Motor', 'api' => 'Contato', 'painel' => 'Administração'];
    public const RESULTS = ['ok' => 'Sucesso', 'erro' => 'Erro', 'negado' => 'Recusado', 'cancelado' => 'Cancelado', 'limite' => 'Limite'];
    /** Etapas que o navegador pode informar. */
    public const BROWSER = ['selecao', 'validacao', 'leitura', 'imagem', 'midia', 'pdf', 'documento', 'conferencia', 'limpeza', 'download', 'descarte'];
    public const OPERATIONS = [
        'visita' => 'Acesso à página', 'selecao' => 'Seleção', 'validacao' => 'Validação', 'leitura' => 'Leitura',
        'imagem' => 'Limpeza de imagem', 'midia' => 'Limpeza de vídeo ou áudio', 'pdf' => 'Limpeza de PDF', 'documento' => 'Limpeza de documento',
        'conferencia' => 'Conferência da cópia', 'limpeza' => 'Limpeza completa', 'download' => 'Clique em baixar', 'descarte' => 'Liberar cópia',
        'contato' => 'Mensagem de contato',
        'abrir' => 'Acesso ao painel', 'instalar' => 'Instalação', 'login' => 'Entrada', 'sair' => 'Saída', 'expirar' => 'Sessão encerrada',
        'consulta' => 'Consulta ao relatório', 'exportar' => 'Exportação CSV', 'conta' => 'Alterar conta', 'recuperar' => 'Recuperar conta',
        'revogar' => 'Encerrar sessões', 'expurgo' => 'Limpeza de registros', 'rotina' => 'Rotina agendada', 'csrf' => 'Validação do formulário',
        'seo' => 'Ajuste de SEO', 'google' => 'Ajuste Google', 'adsense' => 'Ajuste AdSense', 'revisao' => 'Revisão editorial',
        'backup' => 'Backup cifrado', 'restaurar' => 'Restauração', 'config' => 'Configurações',
    ];

    /** Visitante desta requisição: identificador, prazo do cookie e fuso. Definidos por identificar(). */
    private static ?string $visitante = null;
    private static int $prazo = 0;
    private static string $fuso = '';

    public function __construct(public readonly PDO $db, private readonly string $key) {}

    // ---------- Ambiente ----------
    public static function privateDir(): string
    {
        return MCF_PRIVATE_DIR;
    }

    public static function configPath(): string
    {
        return MCF_PRIVATE_DIR . '/mcf-config.php';
    }

    public static function secure(): bool
    {
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
            return true;
        }
        return Ajustes::sim('sistema.ip_cdn') && strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    }

    public static function local(): bool
    {
        return in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
            && preg_match('/\A(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\z/iD', (string) ($_SERVER['HTTP_HOST'] ?? '')) === 1;
    }

    /** Aceita só pedidos feitos pelas páginas do próprio site. */
    public static function mesmaOrigem(): bool
    {
        if (($_SERVER['HTTP_X_MCF'] ?? '') !== '1' || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
            return false;
        }
        $origem = $_SERVER['HTTP_ORIGIN'] ?? null;
        return $origem === null || $origem === (self::secure() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    }

    public static function ip(): string
    {
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        if (Ajustes::sim('sistema.ip_cdn')) {
            // O último endereço é o que o proxy viu. Os anteriores podem ter sido inventados pelo visitante.
            $lista = explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''));
            $informado = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? '') ?: end($lista));
            if (filter_var($informado, FILTER_VALIDATE_IP)) {
                $ip = $informado;
            }
        }
        return filter_var($ip, FILTER_VALIDATE_IP) ? (string) inet_ntop((string) inet_pton($ip)) : '0.0.0.0';
    }

    /** Pasta do site no endereço, com barra no fim. Permite instalar em subpasta. */
    public static function path(): string
    {
        $pasta = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/'))), '/') . '/';
        // As páginas e o painel ficam em subpastas e informam qual: ela não faz parte do endereço do site.
        $rota = defined('MCF_ROTA') ? MCF_ROTA : '/';
        return str_ends_with($pasta, $rota) ? substr($pasta, 0, strlen($pasta) - strlen($rota) + 1) : $pasta;
    }

    public static function elapsed(): int
    {
        return max(0, (int) round(1000 * (microtime(true) - $_SERVER['REQUEST_TIME_FLOAT'])));
    }

    public static function finishResponse(): void
    {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
    }

    // ---------- Conexão ----------
    private static function config(): ?array
    {
        $texto = @file_get_contents(self::configPath());
        $cfg = $texto === false ? null : json_decode(substr($texto, strlen("<?php exit; ?>\n")), true, 8);
        return is_array($cfg) ? $cfg : null;
    }

    public static function connect(array $cfg): self
    {
        $host = (string) $cfg['host'];
        if (
            !preg_match('/\A[a-z0-9._-]{1,200}\z/iD', $host)
            || !preg_match('/\A[a-z0-9_-]{1,64}\z/iD', (string) $cfg['base'])
            || !filter_var($cfg['porta'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 65535]])
            || $cfg['usuario'] === '' || $cfg['senha'] === ''
        ) {
            throw new RuntimeException('Confira servidor, porta, banco, usuário e senha.');
        }
        $opcoes = [
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 3,
            PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
            PDO::MYSQL_ATTR_LOCAL_INFILE => false,
        ];
        $remoto = !in_array($host, ['localhost', '127.0.0.1'], true);
        if ($remoto) {
            $ca = MCF_PRIVATE_DIR . '/mcf-mysql-ca.pem';
            if (!is_readable($ca)) {
                throw new RuntimeException('Banco remoto exige TLS. Coloque o certificado em arquivos_seguros/mcf-mysql-ca.pem.');
            }
            $opcoes[PDO::MYSQL_ATTR_SSL_CA] = $ca;
            $opcoes[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        }
        $db = new PDO("mysql:host=$host;port={$cfg['porta']};dbname={$cfg['base']};charset=utf8mb4", $cfg['usuario'], $cfg['senha'], $opcoes);
        $db->exec("SET time_zone = '+00:00'");
        if ($remoto && !$db->query("SHOW SESSION STATUS LIKE 'Ssl_cipher'")->fetchColumn(1)) {
            throw new RuntimeException('A conexão com o banco não está cifrada.');
        }
        return new self($db, (string) $cfg['chave']);
    }

    public static function open(): ?self
    {
        $cfg = self::config();
        if (!$cfg) {
            return null;
        }
        $audit = self::connect($cfg);
        try {
            // Logo depois da troca dos arquivos, a primeira visita já atualiza as tabelas.
            Setup::atualizar($audit);
        } catch (Throwable $e) {
            error_log('Meta Clean Free, atualização do banco: ' . $e->getMessage());
        }
        return $audit;
    }

    public static function optional(): ?self
    {
        try {
            return self::open();
        } catch (Throwable) {
            return null;
        }
    }

    public function sql(string $sql, array $params = []): PDOStatement
    {
        $s = $this->db->prepare($sql);
        $s->execute($params);
        return $s;
    }

    // ---------- Visitante e limites ----------
    /**
     * Reconhece o navegador por um cookie assinado e o cria quando falta. Precisa rodar antes de
     * qualquer saída. Devolve false quando não há painel instalado ou a conexão não é segura.
     */
    public static function identificar(): bool
    {
        if (PHP_SAPI === 'cli') {
            self::$visitante = str_repeat('0', 32);
            return true;
        }
        if (self::$visitante !== null) {
            return true;
        }
        $chave = (string) (self::config()['chave'] ?? '');
        if ($chave === '' || (!self::secure() && !self::local())) {
            return false;
        }
        $valor = $_COOKIE['mcf_visita'] ?? '';
        if (
            is_string($valor) && preg_match('~\A([a-f0-9]{32})\.(\d{10})(?:\.([\w/+-]{1,32}))?\.([a-f0-9]{64})\z~', $valor, $p)
            && (int) $p[2] > time() && hash_equals(hash_hmac('sha256', substr($valor, 0, -65), $chave), $p[4])
        ) {
            self::$visitante = $p[1];
            self::$prazo = (int) $p[2];
            self::$fuso = $p[3];
            return true;
        }
        self::$visitante = bin2hex(random_bytes(16));
        self::$prazo = time() + 86400 * self::DAYS;
        self::marcar($chave);
        return true;
    }

    /** Entrega ao navegador o cookie assinado com identificador, prazo e fuso. */
    private static function marcar(string $chave): void
    {
        if (headers_sent()) {
            return;
        }
        $token = self::$visitante . '.' . self::$prazo . (self::$fuso !== '' ? '.' . self::$fuso : '');
        setcookie('mcf_visita', $token . '.' . hash_hmac('sha256', $token, $chave), [
            'path' => self::path(), 'expires' => self::$prazo, 'secure' => self::secure(), 'httponly' => true, 'samesite' => 'Lax',
        ]);
    }

    /** Fuso que este navegador já informou, ou vazio. */
    public static function fuso(): string
    {
        return self::$fuso;
    }

    /**
     * Guarda o fuso informado pelo navegador e completa o que ele fez há pouco. A primeira página é
     * registrada antes de qualquer JavaScript rodar, então nasce sem fuso.
     */
    public function informarFuso(string $fuso): void
    {
        if ($fuso === '' || !self::identificar() || $fuso === self::$fuso) {
            return;
        }
        self::$fuso = $fuso;
        self::marcar((string) (self::config()['chave'] ?? ''));
        $this->sql(
            "UPDATE mcf_eventos SET fuso = ? WHERE visitante = ? AND fuso = '' AND momento > UTC_TIMESTAMP(3) - INTERVAL 1 DAY",
            [$fuso, self::$visitante]
        );
    }

    /** Conta usos por janela de tempo. Guarda só um código derivado do endereço, nunca o endereço. */
    public function allowed(string $group, int $max, int $seconds = 60, bool $global = false): bool
    {
        $balde = hash_hmac('sha256', $group . ':' . ($global ? '*' : self::ip()) . ':' . intdiv(time(), $seconds), $this->key);
        $this->sql(
            'INSERT INTO mcf_limites (chave,vezes,expira) VALUES (?,1,?) ON DUPLICATE KEY UPDATE vezes=vezes+1',
            [$balde, time() + $seconds]
        );
        return (int) $this->sql('SELECT vezes FROM mcf_limites WHERE chave=?', [$balde])->fetchColumn() <= $max;
    }

    // ---------- Registros ----------
    /** `$atras`: há quantos milissegundos aconteceu. O navegador junta etapas antes de enviar. */
    public function record(string $group, string $op, string $result, string $page, string $ext = '', string $job = '', ?int $ms = null, ?int $code = null, string $origin = 'php', int $atras = 0): void
    {
        self::identificar();
        $agente = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
        $aparelho = match (1) {
            preg_match('/bot|spider|crawl|slurp|mediapartners|preview|lighthouse/i', $agente) => 'Robô',
            preg_match('/mobile|android|iphone|ipad|ipod|opera mini/i', $agente) => 'Móvel',
            default => 'Computador',
        };
        $this->sql(
            'INSERT INTO mcf_eventos (momento,grupo,acao,resultado,pagina,formato,tarefa,duracao,http,origem,ip,visitante,dispositivo,fuso)
             VALUES (UTC_TIMESTAMP(3) - INTERVAL ? MICROSECOND,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$atras * 1000, $group, $op, $result, $page, $ext, $job, $ms, $code, $origin, self::ip(), self::$visitante ?? str_repeat('0', 32), $aparelho, self::$fuso]
        );
    }

    public function safeRecord(mixed ...$args): void
    {
        try {
            $this->record(...$args);
        } catch (Throwable) {
            // Uma falha no registro não interrompe o site.
        }
    }

    public function visit(string $path): void
    {
        try {
            if (!$this->allowed('visitas', 240)) {
                return;
            }
            $this->record('pagina', 'visita', 'ok', $path, '', '', self::elapsed(), 200);
            if (random_int(1, 100) === 1) {
                $this->purge();
            }
        } catch (Throwable) {
            // Idem.
        }
    }

    public function history(string $acao, string $alvo = '', string $detalhe = ''): void
    {
        $this->sql(
            'INSERT INTO mcf_historico (acao, alvo, detalhe, ip) VALUES (?, ?, ?, ?)',
            [mb_substr($acao, 0, 40), mb_substr($alvo, 0, 120), mb_substr($detalhe, 0, 255), self::ip()]
        );
    }

    /** Apaga em lotes o que passou do prazo. */
    public function purge(int $rounds = 1): int
    {
        $this->sql('DELETE FROM mcf_limites WHERE expira < ? LIMIT 5000', [time()]);
        $total = 0;
        do {
            $n = (int) $this->db->exec('DELETE FROM mcf_eventos WHERE momento < UTC_TIMESTAMP(3) - INTERVAL ' . self::DAYS . ' DAY ORDER BY momento LIMIT 2000');
            $total += $n;
        } while ($n === 2000 && --$rounds > 0);
        return $total;
    }
}
