<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Tabelas, instalação, atualização e recuperação da conta. */
final class Setup
{
    /** Aumente ao mudar DDL ou atualizar(). O painel aplica a mudança uma única vez. */
    public const ESQUEMA = '4';
    public const SENHA_MIN = 12;
    public const SENHA_MAX = 72; // limite do bcrypt, em bytes

    public const DDL = [
        "CREATE TABLE IF NOT EXISTS mcf_conta (
            id TINYINT UNSIGNED PRIMARY KEY, email VARCHAR(190) NOT NULL,
            segredo VARCHAR(255) NOT NULL, revisao INT UNSIGNED NOT NULL DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "CREATE TABLE IF NOT EXISTS mcf_eventos (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            momento DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
            grupo VARCHAR(12) NOT NULL, acao VARCHAR(24) NOT NULL, resultado VARCHAR(12) NOT NULL,
            pagina VARCHAR(180) NOT NULL, formato VARCHAR(6) NOT NULL, tarefa CHAR(32) NOT NULL,
            duracao INT UNSIGNED NULL, http SMALLINT UNSIGNED NULL, origem VARCHAR(12) NOT NULL,
            ip VARCHAR(45) NOT NULL, visitante CHAR(32) NOT NULL, dispositivo VARCHAR(14) NOT NULL,
            fuso VARCHAR(32) NOT NULL DEFAULT '',
            INDEX idx_data (momento), INDEX idx_grupo (grupo,momento),
            INDEX idx_ip (ip,momento), INDEX idx_visitante (visitante,momento), INDEX idx_tarefa (tarefa,momento),
            INDEX idx_acao (acao,momento)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin",
        "CREATE TABLE IF NOT EXISTS mcf_limites (
            chave CHAR(64) PRIMARY KEY, vezes INT UNSIGNED NOT NULL, expira BIGINT UNSIGNED NOT NULL,
            INDEX idx_expira (expira)
        ) ENGINE=InnoDB DEFAULT CHARSET=ascii",
        "CREATE TABLE IF NOT EXISTS mcf_ajustes (
            chave VARCHAR(64) PRIMARY KEY,
            valor TEXT NOT NULL,
            atualizado_em DATETIME NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "CREATE TABLE IF NOT EXISTS mcf_seo (
            caminho VARCHAR(180) PRIMARY KEY,
            titulo VARCHAR(140) NOT NULL DEFAULT '',
            descricao VARCHAR(240) NOT NULL DEFAULT '',
            oculta TINYINT(1) UNSIGNED NOT NULL DEFAULT 0,
            atualizado_em DATETIME NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "CREATE TABLE IF NOT EXISTS mcf_revisoes (
            slug VARCHAR(120) PRIMARY KEY,
            digest CHAR(64) NOT NULL,
            nota TEXT NOT NULL,
            revisado_em DATETIME NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "CREATE TABLE IF NOT EXISTS mcf_contatos (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(120) NOT NULL DEFAULT '',
            email VARCHAR(190) NOT NULL,
            assunto VARCHAR(120) NOT NULL DEFAULT '',
            mensagem TEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'nova',
            confirmacao_enviada TINYINT(1) NOT NULL DEFAULT 0,
            criado_em DATETIME NOT NULL,
            fuso VARCHAR(32) NOT NULL DEFAULT '',
            KEY idx_status_data (status, criado_em)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "CREATE TABLE IF NOT EXISTS mcf_historico (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            momento DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
            acao VARCHAR(40) NOT NULL,
            alvo VARCHAR(120) NOT NULL DEFAULT '',
            detalhe VARCHAR(255) NOT NULL DEFAULT '',
            ip VARCHAR(45) NOT NULL DEFAULT '',
            INDEX idx_hist_data (momento)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    ];

    /**
     * Traz bancos de versões anteriores para o formato atual, sem perder dados. Roda na primeira vez
     * que o banco é aberto depois da troca dos arquivos. Várias visitas podem chegar juntas: a marca em
     * disco serve de trava, e só uma delas faz o trabalho.
     */
    public static function atualizar(Audit $audit): void
    {
        $marca = MCF_PRIVATE_DIR . '/mcf-esquema.txt';
        if (@file_get_contents($marca) === self::ESQUEMA) {
            return;
        }
        $trava = fopen($marca, 'c+b');
        if (!$trava || !flock($trava, LOCK_EX)) {
            throw new RuntimeException('Sem permissão de escrita em arquivos_seguros/.');
        }
        try {
            if (stream_get_contents($trava) === self::ESQUEMA) {
                return;
            }
            self::tabelas($audit);
            // Versões antigas gravavam a senha de e-mail em texto aberto no histórico.
            $audit->sql("UPDATE mcf_historico SET detalhe = '(valor oculto)' WHERE alvo = 'smtp.google_senha'");
            $audit->sql("DELETE FROM mcf_ajustes WHERE chave = 'motor.exiftool_path'");
            self::datasMoveis($audit);
            foreach (self::paginasAntigas() as $arquivo) {
                @unlink($arquivo);
            }
            self::semear($audit);
            ftruncate($trava, 0);
            rewind($trava);
            fwrite($trava, self::ESQUEMA);
        } finally {
            fclose($trava);
        }
    }

    /** Cria só o que falta: o usuário do banco pode ter perdido a permissão de mexer nas tabelas. */
    private static function tabelas(Audit $audit): void
    {
        $existem = $audit->db->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        foreach (self::DDL as $sql) {
            if (preg_match('/mcf_\w+/', $sql, $tabela) && !in_array($tabela[0], $existem, true)) {
                $audit->db->exec($sql);
            }
        }
        // Fuso de quem acessou. No fim da tabela, o banco acrescenta a coluna sem copiar os dados.
        foreach (['mcf_eventos', 'mcf_contatos'] as $tabela) {
            if (!$audit->db->query("SHOW COLUMNS FROM $tabela LIKE 'fuso'")->fetch()) {
                $audit->db->exec("ALTER TABLE $tabela ADD COLUMN fuso VARCHAR(32) NOT NULL DEFAULT ''");
            }
        }
    }

    /**
     * Carnaval, Dia das Mães, Dia dos Pais e Black Friday mudam a cada ano. A tela de aparência gravava
     * as datas do ano em que foi salva, e elas continuavam valendo no ano seguinte.
     */
    private static function datasMoveis(Audit $audit): void
    {
        $salvo = json_decode(Ajustes::texto('tema.calendario', $audit) ?: '[]', true, 8) ?: [];
        $antes = $salvo;
        foreach (array_keys(array_filter(Temas::SAZONAIS, static fn(array $t): bool => $t['inicio'] === 'auto')) as $tema) {
            for ($ano = 2025; $ano <= (int) date('Y') + 1; $ano++) {
                if ([$salvo[$tema]['inicio'] ?? '', $salvo[$tema]['fim'] ?? ''] === Temas::janelaMovel($tema, $ano)) {
                    unset($salvo[$tema]['inicio'], $salvo[$tema]['fim']);
                }
            }
        }
        if ($salvo !== $antes) {
            $audit->sql(
                "UPDATE mcf_ajustes SET valor = ?, atualizado_em = UTC_TIMESTAMP() WHERE chave = 'tema.calendario'",
                [json_encode($salvo, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE)]
            );
        }
    }

    /**
     * Páginas fixas de versões anteriores que sobraram na pasta pública. Alguns servidores preferem
     * index.html a index.php, e a página sairia sem passar pelo painel.
     */
    public static function paginasAntigas(): array
    {
        $antigas = [];
        foreach (array_keys(SeoRuntime::catalogo()) as $rota) {
            $arquivo = MCF_PUBLIC_DIR . $rota . 'index.html';
            if (is_file($arquivo) && str_contains((string) file_get_contents($arquivo), 'Meta Clean')) {
                $antigas[] = $arquivo;
            }
        }
        return $antigas;
    }

    /** Aplica os valores iniciais do pacote, sem tocar no que já foi configurado. */
    public static function semear(Audit $audit): void
    {
        $arquivo = MCF_PRIVATE_DIR . '/mcf-padroes.php';
        foreach (is_file($arquivo) ? require $arquivo : [] as $chave => $valor) {
            $audit->sql(
                'INSERT IGNORE INTO mcf_ajustes (chave, valor, atualizado_em) VALUES (?, ?, UTC_TIMESTAMP())',
                [$chave, Ajustes::conferir($chave, $valor)]
            );
        }
        Ajustes::invalidar();
    }

    /** Escreve um arquivo privado, legível só pelo dono. */
    public static function gravar(string $caminho, string $texto): void
    {
        $antes = umask(0077);
        $ok = file_put_contents($caminho, $texto, LOCK_EX);
        umask($antes);
        if ($ok !== strlen($texto)) {
            throw new RuntimeException('Não foi possível gravar em arquivos_seguros/. Confira a permissão da pasta.');
        }
    }

    /** Valida e devolve [e-mail, hash da senha]. */
    public static function conta(string $email, string $senha, string $repetida): array
    {
        $email = strtolower(trim($email));
        if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new DomainException('Confira o e-mail.');
        }
        if (strlen($senha) < self::SENHA_MIN || strlen($senha) > self::SENHA_MAX || str_contains($senha, "\0") || trim($senha) === '') {
            throw new DomainException('A senha precisa ter de ' . self::SENHA_MIN . ' a ' . self::SENHA_MAX . ' caracteres.');
        }
        if ($senha !== $repetida) {
            throw new DomainException('As duas senhas estão diferentes.');
        }
        return [$email, password_hash($senha, PASSWORD_DEFAULT)];
    }

    /** Cria as tabelas, a conta e, por último, o arquivo de configuração. */
    public static function instalar(array $cfg, string $email, string $hash, string $site): void
    {
        if (is_file(Audit::configPath())) {
            throw new DomainException('O sistema já está instalado.');
        }
        $audit = Audit::connect($cfg);
        foreach (self::DDL as $sql) {
            $audit->db->exec($sql);
        }
        $audit->sql(
            'INSERT INTO mcf_conta (id, email, segredo, revisao) VALUES (1, ?, ?, 1)
             ON DUPLICATE KEY UPDATE email = VALUES(email), segredo = VALUES(segredo), revisao = revisao + 1',
            [$email, $hash]
        );
        self::semear($audit);
        if ($site !== '') {
            $audit->sql('INSERT IGNORE INTO mcf_ajustes (chave, valor, atualizado_em) VALUES (?, ?, UTC_TIMESTAMP())', ['site.url', $site]);
        }
        $audit->history('sistema.instalado', 'mcf_conta', $email);
        self::gravar(Audit::configPath(), "<?php exit; ?>\n" . json_encode($cfg, JSON_THROW_ON_ERROR));
        Ajustes::invalidar();
    }

    // ---------- Recuperação da conta ----------
    /**
     * Quem controla a hospedagem prova isso criando arquivos_seguros/mcf-recuperar.txt com o código
     * mostrado na tela. O arquivo vale por 30 minutos e só uma vez.
     */
    public static function provaValida(string $codigo): bool
    {
        $arquivo = MCF_PRIVATE_DIR . '/mcf-recuperar.txt';
        return $codigo !== '' && is_file($arquivo) && filesize($arquivo) < 200 && filemtime($arquivo) > time() - 1800
            && hash_equals($codigo, trim((string) file_get_contents($arquivo)));
    }

    public static function recuperar(Audit $audit, string $codigo, array $dados): void
    {
        if (!self::provaValida($codigo)) {
            throw new DomainException('O arquivo mcf-recuperar.txt não foi encontrado, venceu ou tem outro código.');
        }
        [$email, $hash] = self::conta($dados['email'] ?? '', $dados['senha'] ?? '', $dados['confirmar'] ?? '');
        if (!unlink(MCF_PRIVATE_DIR . '/mcf-recuperar.txt')) {
            throw new DomainException('Apague o arquivo mcf-recuperar.txt e repita com um código novo.');
        }
        $audit->sql('UPDATE mcf_conta SET email = ?, segredo = ?, revisao = revisao + 1 WHERE id = 1', [$email, $hash]);
        $audit->record('painel', 'recuperar', 'ok', '/admin/');
        $audit->history('conta.recuperada', 'mcf_conta', $email);
    }
}
