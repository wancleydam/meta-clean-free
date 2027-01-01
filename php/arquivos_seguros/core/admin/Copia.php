<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/**
 * Backups cifrados do Meta Clean Free (.mcfb) armazenados na pasta privada.
 * Compacta em gzip e cifra com Sodium (secretbox) ou OpenSSL (AES-256-GCM).
 * Toda cópia é lida e verificada antes de ser considerada válida.
 */
final class Copia
{
    /** O nome traz a data. Com "brt", na hora de Brasília; sem, em UTC, como nas versões anteriores. */
    private const NOME = '/\A(manual|diaria|antes)-(\d{8})-(\d{6})(-brt)?-[a-f0-9]{6}\.mcfb\z/D';
    private const SIMBOLOS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    private const TABELAS = ['mcf_conta', 'mcf_ajustes', 'mcf_seo', 'mcf_revisoes', 'mcf_historico'];
    private const TIPOS = [
        'manual' => 'Manual',
        'diaria' => 'Automática',
        'antes' => 'Pré-restauração',
    ];

    public static function pasta(): string
    {
        $dir = Audit::privateDir() . '/mcf-copias';
        if (!is_dir($dir)) {
            $old = umask(0077);
            @mkdir($dir, 0700, true);
            umask($old);
        }
        return $dir;
    }

    private static function arquivoChave(): string
    {
        return Audit::privateDir() . '/mcf-copias-chave.json';
    }

    private static function chaves(): array
    {
        $raw = @file_get_contents(self::arquivoChave());
        $d = is_string($raw) ? json_decode($raw, true) : null;
        return [
            'chaves' => array_values(array_filter((array) ($d['chaves'] ?? []), 'is_string')),
            'guardada' => (bool) ($d['guardada'] ?? false),
        ];
    }

    public static function chave(): string
    {
        $d = self::chaves();
        if (!$d['chaves']) {
            $chave = '';
            for ($i = 0; $i < 32; $i++) {
                $chave .= ($i > 0 && $i % 4 === 0 ? '-' : '') . self::SIMBOLOS[random_int(0, 31)];
            }
            $d['chaves'] = [$chave];
            self::gravarMeta($d);
        }
        return $d['chaves'][0];
    }

    public static function guardouChave(): bool
    {
        try {
            $d = self::chaves();
            return $d['chaves'] !== [] && $d['guardada'];
        } catch (Throwable) {
            return false;
        }
    }

    public static function confirmarChave(Audit $audit): string
    {
        $d = self::chaves();
        $atual = self::chave();
        $d['chaves'] = array_values(array_unique([$atual, ...$d['chaves']]));
        $d['guardada'] = true;
        self::gravarMeta($d);
        $audit->history('backup.chave_confirmada', 'mcf-copias-chave.json');
        return 'Anotado: a chave está guardada fora do servidor.';
    }

    private static function gravarMeta(array $d): void
    {
        $path = self::arquivoChave();
        $old = umask(0077);
        file_put_contents($path, json_encode($d, JSON_UNESCAPED_SLASHES), LOCK_EX);
        umask($old);
    }

    private static function derivarChave(string $chaveTexto): string
    {
        $limpa = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $chaveTexto));
        if (strlen($limpa) !== 32) {
            throw new DomainException('A chave de recuperação deve ter 8 grupos de 4 caracteres.');
        }
        return hash('sha256', 'mcf-backup-v1:' . $limpa, true);
    }

    private static function cifrar(string $plain, string $chaveTexto): string
    {
        $key = self::derivarChave($chaveTexto);
        $gz = function_exists('gzencode') ? gzencode($plain, 6) : $plain;
        if ($gz === false) {
            throw new RuntimeException('Falha ao compactar backup.');
        }
        if (function_exists('sodium_crypto_secretbox')) {
            $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
            $cipher = sodium_crypto_secretbox($gz, $nonce, $key);
            return "MCFB1S" . $nonce . $cipher;
        }
        if (function_exists('openssl_encrypt')) {
            $iv = random_bytes(12);
            $tag = '';
            $cipher = openssl_encrypt($gz, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'MCFB1O');
            if ($cipher === false || strlen($tag) !== 16) {
                throw new RuntimeException('Falha ao cifrar backup.');
            }
            return "MCFB1O" . $iv . $tag . $cipher;
        }
        throw new RuntimeException('Instale a extensão sodium ou openssl para backups cifrados.');
    }

    private static function decifrar(string $blob, string $chaveTexto): string
    {
        $key = self::derivarChave($chaveTexto);
        $magic = substr($blob, 0, 6);
        $gz = false;
        if ($magic === 'MCFB1S' && function_exists('sodium_crypto_secretbox_open')) {
            $nLen = SODIUM_CRYPTO_SECRETBOX_NONCEBYTES;
            $nonce = substr($blob, 6, $nLen);
            $cipher = substr($blob, 6 + $nLen);
            $gz = sodium_crypto_secretbox_open($cipher, $nonce, $key);
        } elseif ($magic === 'MCFB1O' && function_exists('openssl_decrypt')) {
            $iv = substr($blob, 6, 12);
            $tag = substr($blob, 18, 16);
            $cipher = substr($blob, 34);
            $gz = openssl_decrypt($cipher, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'MCFB1O');
        }
        if (!is_string($gz)) {
            throw new DomainException('Chave incorreta ou arquivo de backup corrompido.');
        }
        if (str_starts_with($gz, "\x1f\x8b") && function_exists('gzdecode')) {
            $plain = gzdecode($gz);
            if (!is_string($plain)) {
                throw new DomainException('Falha ao descompactar backup.');
            }
            return $plain;
        }
        return $gz;
    }

    /** Do mais novo para o mais antigo. `quando` é UTC, como no banco. @return list<array{nome:string,bytes:int,quando:string,tipo:string,rotulo:string}> */
    public static function lista(): array
    {
        try {
            $pasta = self::pasta();
        } catch (Throwable) {
            return [];
        }
        $itens = [];
        foreach (glob($pasta . '/*.mcfb') ?: [] as $arquivo) {
            $base = basename($arquivo);
            if (preg_match(self::NOME, $base, $m)) {
                $dt = DateTimeImmutable::createFromFormat('!YmdHis', $m[2] . $m[3], new DateTimeZone(($m[4] ?? '') === '' ? 'UTC' : Hora::BRASILIA));
                $itens[] = [
                    'nome' => $base,
                    'bytes' => (int) filesize($arquivo),
                    'quando' => $dt ? Hora::utc($dt) : '',
                    'tipo' => $m[1],
                    'rotulo' => self::TIPOS[$m[1]] ?? $m[1],
                ];
            }
        }
        usort($itens, static fn(array $a, array $b): int => $b['quando'] <=> $a['quando']);
        return $itens;
    }

    public static function caminho(string $nome): string
    {
        if (!preg_match(self::NOME, $nome)) {
            throw new DomainException('Nome de backup inválido.');
        }
        $path = self::pasta() . '/' . $nome;
        if (!is_file($path)) {
            throw new DomainException('Backup não encontrado.');
        }
        return $path;
    }

    /** Cria um backup cifrado, valida lendo de volta e aplica rotação se for automático. */
    public static function criar(Audit $audit, string $tipo = 'manual'): string
    {
        if (!in_array($tipo, ['manual', 'diaria', 'antes'], true)) {
            $tipo = 'manual';
        }
        $dados = [
            'versao' => Audit::VERSION,
            'criado_em' => date(DATE_ATOM),
            'tabelas' => [],
        ];
        foreach (self::TABELAS as $t) {
            try {
                $dados['tabelas'][$t] = $audit->sql('SELECT * FROM ' . $t)->fetchAll();
            } catch (Throwable) {
                $dados['tabelas'][$t] = [];
            }
        }
        $json = json_encode($dados, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $chave = self::chave();
        $cifrado = self::cifrar($json, $chave);

        $nome = $tipo . '-' . date('Ymd-His') . '-brt-' . bin2hex(random_bytes(3)) . '.mcfb';
        $destino = self::pasta() . '/' . $nome;
        $tmp = $destino . '.tmp';
        $old = umask(0077);
        $ok = file_put_contents($tmp, $cifrado, LOCK_EX);
        umask($old);
        if ($ok !== strlen($cifrado)) {
            @unlink($tmp);
            throw new RuntimeException('Não foi possível gravar o arquivo de backup.');
        }
        // Verificação de integridade: lê e decifra antes de aceitar
        $check = self::decifrar((string) file_get_contents($tmp), $chave);
        $parsed = json_decode($check, true);
        if (!is_array($parsed) || !isset($parsed['tabelas']['mcf_conta'])) {
            @unlink($tmp);
            throw new RuntimeException('A conferência de integridade do backup falhou.');
        }
        rename($tmp, $destino);

        if ($tipo === 'diaria') {
            self::rotacionar(Ajustes::inteiro('copia.manter', $audit));
        }
        $audit->record('painel', 'backup', 'ok', '/admin/');
        $audit->history('backup.criado', $nome, self::TIPOS[$tipo] . ' · ' . Ui::bytes(strlen($cifrado)));
        return $nome;
    }

    public static function rotacionar(int $manter): void
    {
        $diarias = array_values(array_filter(self::lista(), static fn(array $c): bool => $c['tipo'] === 'diaria'));
        foreach (array_slice($diarias, max(2, $manter)) as $velha) {
            @unlink(self::pasta() . '/' . $velha['nome']);
        }
    }

    public static function baixar(Audit $audit, string $nome): never
    {
        $path = self::caminho($nome);
        $audit->history('backup.baixado', $nome);
        session_write_close();
        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . $nome . '"');
        header('Content-Length: ' . (string) filesize($path));
        readfile($path);
        exit;
    }

    public static function apagar(Audit $audit, string $nome): string
    {
        $path = self::caminho($nome);
        if (!@unlink($path)) {
            throw new DomainException('Não foi possível apagar o backup.');
        }
        $audit->history('backup.apagado', $nome);
        return 'Backup apagado.';
    }

    /** Restaura tabelas de configuração/conteúdo/conta de forma transacional após backup prévio de segurança. */
    public static function restaurar(Audit $audit, string $nome, string $chaveDigitada): string
    {
        $path = self::caminho($nome);
        $plain = self::decifrar((string) file_get_contents($path), $chaveDigitada);
        $dados = json_decode($plain, true);
        if (!is_array($dados) || empty($dados['tabelas']) || empty($dados['tabelas']['mcf_conta'])) {
            throw new DomainException('Conteúdo do backup inválido.');
        }

        // Cria cópia de segurança automática antes de sobrescrever
        self::criar($audit, 'antes');

        $audit->db->beginTransaction();
        try {
            foreach (self::TABELAS as $t) {
                $rows = $dados['tabelas'][$t] ?? [];
                if (!is_array($rows)) {
                    continue;
                }
                $audit->db->exec('DELETE FROM ' . $t);
                foreach ($rows as $r) {
                    if (!is_array($r) || !$r) {
                        continue;
                    }
                    $cols = array_keys($r);
                    $place = implode(',', array_fill(0, count($cols), '?'));
                    $colList = implode(',', array_map(static fn(string $c): string => '`' . str_replace('`', '', $c) . '`', $cols));
                    $audit->sql("INSERT INTO {$t} ({$colList}) VALUES ({$place})", array_values($r));
                }
            }
            $audit->db->commit();
        } catch (Throwable $e) {
            if ($audit->db->inTransaction()) {
                $audit->db->rollBack();
            }
            throw $e;
        }
        // O backup pode ter vindo de uma versão anterior: a próxima tela passa de novo pela atualização.
        @unlink(MCF_PRIVATE_DIR . '/mcf-esquema.txt');
        Ajustes::invalidar();
        $audit->record('painel', 'restaurar', 'ok', '/admin/');
        $audit->history('backup.restaurado', $nome);
        return 'Backup restaurado. O estado anterior ficou guardado em outro backup.';
    }

    public static function render(Audit $audit): string
    {
        $chave = self::chave();
        $guardada = self::guardouChave();
        $lista = self::lista();

        $boxChave = '<section class="card pilha"><h2>Chave de recuperação dos backups '
            . ($guardada ? Ui::selo('Guardada', 'ok') : Ui::selo('Guarde fora do servidor', 'aviso')) . '</h2>'
            . '<p>Sem esta chave nenhum arquivo <code>.mcfb</code> pode ser restaurado em outro servidor. Salve no seu gerenciador de senhas.</p>'
            . '<pre data-copy-target>' . Ui::e($chave) . '</pre>'
            . '<div class="actions"><button type="button" class="btn" data-copiar-texto="' . Ui::e($chave) . '">Copiar chave</button>'
            . (!$guardada ? Ui::form('confirmar_chave', '<button class="primary">Já guardei a chave em local seguro</button>', '', 'copias') : '')
            . '</div></section>';

        $criar = Ui::form(
            'criar_backup',
            '<h2>Nova cópia de segurança</h2>'
            . '<p>Inclui conta do superusuário, ajustes de SEO/Google/AdSense, overrides por página, revisões editoriais e histórico administrativo.</p>'
            . '<div class="actions"><button class="primary">Criar backup cifrado agora</button></div>',
            'card pilha',
            'copias'
        );

        $linhas = '';
        foreach ($lista as $c) {
            $linhas .= '<tr>'
                . '<td>' . Hora::mostrar($c['quando']) . '<small>' . Ui::e($c['rotulo']) . ' · ' . Ui::e($c['nome']) . '</small></td>'
                . '<td>' . Ui::e(Ui::bytes($c['bytes'])) . '</td>'
                . '<td><div class="actions">'
                . Ui::form('baixar_backup', '<input type="hidden" name="nome" value="' . Ui::e($c['nome']) . '"><button class="btn">Baixar</button>', '', 'copias')
                . Ui::form('apagar_backup', '<input type="hidden" name="nome" value="' . Ui::e($c['nome']) . '"><button class="btn perigo" data-confirmar="Apagar permanentemente o backup ' . Ui::e($c['nome']) . '?">Apagar</button>', '', 'copias')
                . '</div></td></tr>';
        }

        $tabela = '<section class="card"><h2>Backups armazenados (' . count($lista) . ')</h2>'
            . ($lista
                ? '<div class="scroll"><table><thead><tr><th>Criado em (Brasília)</th><th>Tamanho</th><th>Ações</th></tr></thead><tbody>' . $linhas . '</tbody></table></div>'
                : '<p>Nenhum backup gerado ainda.</p>')
            . '</section>';

        $optBackups = '';
        foreach ($lista as $c) {
            $optBackups .= '<option value="' . Ui::e($c['nome']) . '">' . Ui::e(Hora::mostrar($c['quando']) . ' · ' . $c['rotulo']) . '</option>';
        }
        $restaurar = $lista ? Ui::form(
            'restaurar_backup',
            '<h2>Restaurar backup</h2>'
            . '<p>Antes de restaurar, o sistema cria automaticamente um backup <code>antes-...</code> do estado atual.</p>'
            . '<label class="campo"><span>Arquivo de backup</span><select name="nome" required>' . $optBackups . '</select></label>'
            . Ui::campo('Chave de recuperação', 'chave', '', ['max' => 60, 'exemplo' => 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', 'obrigatorio' => true])
            . '<div class="actions"><button class="btn perigo" data-confirmar="Restaurar este backup? Os ajustes e revisões atuais serão substituídos.">Restaurar agora</button></div>',
            'card pilha perigosa',
            'copias'
        ) : '';

        return $boxChave . $criar . $tabela . $restaurar;
    }
}
