<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Consulta aos registros de uso: filtros, resumo, páginas e exportação. */
final class Report
{
    private const POR_PAGINA = 40;
    private const CAMPOS = ['de', 'ate', 'grupo', 'acao', 'resultado', 'formato', 'origem', 'pagina', 'ip', 'visitante', 'tarefa', 'http', 'dispositivo', 'fuso'];

    public array $filters = [];
    public array $options;
    private string $where = ' WHERE momento >= UTC_TIMESTAMP(3) - INTERVAL ' . Audit::DAYS . ' DAY';
    private array $values = [];

    /** Aceita só campos e valores conhecidos; o resto é recusado antes de chegar ao banco. */
    public function __construct(private Audit $audit, array $input)
    {
        $paginas = [...array_keys(SeoRuntime::catalogo()), '/admin/'];
        $aparelhos = ['Móvel', 'Computador', 'Robô'];
        $this->options = [
            'grupo' => Audit::GROUPS,
            'resultado' => Audit::RESULTS,
            'acao' => Audit::OPERATIONS,
            'origem' => ['php' => 'Servidor', 'navegador' => 'Navegador'],
            'formato' => array_combine(Audit::FORMATS, array_map('strtoupper', Audit::FORMATS)),
            'pagina' => array_combine($paginas, $paginas),
            'dispositivo' => array_combine($aparelhos, $aparelhos),
            'fuso' => [], // preenchida por overview() com os fusos da seleção
        ];
        foreach (self::CAMPOS as $campo) {
            $valor = trim($input[$campo] ?? '');
            if ($valor !== '') {
                $this->filters[$campo] = $this->filtrar($campo, $valor);
            }
        }
        if (($this->filters['de'] ?? '') > ($this->filters['ate'] ?? '9999-12-31')) {
            throw new DomainException('A data final deve ser igual ou posterior à inicial.');
        }
    }

    /** Confere um filtro, acrescenta à consulta e devolve o valor normalizado. */
    private function filtrar(string $campo, string $valor): string|int
    {
        if ($campo === 'de' || $campo === 'ate') {
            // O dia começa à meia-noite de Brasília; o banco compara em UTC.
            $data = DateTimeImmutable::createFromFormat('!Y-m-d', $valor, new DateTimeZone(Hora::BRASILIA));
            if (!$data || $data->format('Y-m-d') !== $valor) {
                throw new DomainException('Confira as datas.');
            }
            $this->where .= $campo === 'de' ? ' AND momento >= ?' : ' AND momento < ?';
            $this->values[] = Hora::utc($campo === 'de' ? $data : $data->modify('+1 day'));
            return $valor;
        }
        $valor = match (true) {
            $campo === 'ip' && filter_var($valor, FILTER_VALIDATE_IP) !== false => (string) inet_ntop((string) inet_pton($valor)),
            in_array($campo, ['tarefa', 'visitante'], true) && preg_match('/\A[a-f0-9]{32}\z/i', $valor) === 1 => strtolower($valor),
            $campo === 'http' && preg_match('/\A[1-5]\d\d\z/', $valor) === 1 => (int) $valor,
            $campo === 'fuso' && Hora::fusoValido($valor) !== '' => $valor,
            isset($this->options[$campo][$valor]) => $valor,
            default => throw new DomainException('Confira o IP, os identificadores e os filtros.'),
        };
        $this->where .= " AND $campo = ?";
        $this->values[] = $valor;
        return $valor;
    }

    /** Tela "Atividade": [título, explicação, corpo, coluna estreita, ações do topo]. */
    public static function tela(Audit $audit): array
    {
        $audit->record('painel', 'consulta', 'ok', '/admin/');
        $report = new self($audit, $_SESSION['filtros'] ?? []);
        extract($report->overview((int) ($_SESSION['folha'] ?? 1)), EXTR_SKIP);
        $ocultos = '';
        foreach ($report->filters as $campo => $valor) {
            $ocultos .= '<input type="hidden" name="' . Ui::e($campo) . '" value="' . Ui::e($valor) . '">';
        }
        ob_start();
        require __DIR__ . '/TelaRelatorio.php';
        return [
            'Atividade',
            'Últimos ' . Audit::DAYS . ' dias, na hora de Brasília. ' . Ui::num($sum['total']) . ' eventos nesta seleção.',
            (string) ob_get_clean(),
            false,
            Ui::form('csv', $ocultos . '<button class="btn">Exportar CSV</button>', ''),
        ];
    }

    private function query(string $select, string $end = ''): PDOStatement
    {
        return $this->audit->sql('SELECT ' . $select . ' FROM mcf_eventos' . $this->where . $end, $this->values);
    }

    /** Números, gráfico, páginas mais vistas e uma folha da lista. */
    private function overview(int $page): array
    {
        $sum = $this->query(
            "COUNT(*) AS total, SUM(grupo='pagina') AS visitas, COUNT(DISTINCT IF(grupo='pagina',visitante,NULL)) AS pessoas,
            SUM(grupo='motor' AND acao IN ('envio','limpeza') AND resultado='ok') AS limpas,
            SUM(acao='download') AS downloads, SUM(resultado IN ('erro','negado','limite')) AS erros,
            ROUND(AVG(IF(acao IN ('limpeza','envio') AND resultado='ok',duracao,NULL))) AS media"
        )->fetch();
        $days = Hora::porDia($this->query(Hora::POR_HORA . ' AS hora, COUNT(*)', ' GROUP BY hora')->fetchAll(PDO::FETCH_KEY_PAIR));
        $popular = $this->query('pagina, COUNT(*) AS total', " AND grupo='pagina' GROUP BY pagina ORDER BY total DESC, pagina LIMIT 6")->fetchAll(PDO::FETCH_KEY_PAIR);
        $zones = $this->query('fuso, COUNT(DISTINCT visitante) AS total', " AND grupo <> 'painel' AND dispositivo <> 'Robô' GROUP BY fuso ORDER BY total DESC, fuso")->fetchAll(PDO::FETCH_KEY_PAIR);
        foreach (array_filter([...array_keys($zones), $this->filters['fuso'] ?? '']) as $fuso) {
            $this->options['fuso'][$fuso] = Hora::nomeDoFuso($fuso);
        }
        $zones = array_slice(Hora::nomear($zones), 0, 6, true);
        $pages = max(1, (int) ceil((int) $sum['total'] / self::POR_PAGINA));
        $current = min($pages, max(1, $page));
        $rows = $this->query('*', ' ORDER BY momento DESC, id DESC LIMIT ' . self::POR_PAGINA . ' OFFSET ' . ($current - 1) * self::POR_PAGINA)->fetchAll();
        return compact('sum', 'days', 'popular', 'zones', 'pages', 'current', 'rows');
    }

    /** Envia a seleção linha por linha, sem montar o arquivo na memória. */
    public function csv(): never
    {
        $this->audit->record('painel', 'exportar', 'ok', '/admin/');
        session_write_close();
        $this->audit->db->setAttribute(PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, false);
        $linhas = $this->query(
            "id, '' AS brasilia, momento, grupo, acao, resultado, pagina, formato, duracao, http, origem, ip, visitante, tarefa, dispositivo, fuso, '' AS la",
            ' ORDER BY momento DESC, id DESC'
        );
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="meta-clean-' . date('Y-m-d-His') . '.csv"');
        $saida = fopen('php://output', 'wb');
        fwrite($saida, "\xEF\xBB\xBF");
        fputcsv($saida, ['Evento', 'Data e hora (Brasília)', 'Data e hora (UTC)', 'Grupo', 'Operação', 'Resultado', 'Página', 'Formato', 'Duração (ms)', 'HTTP', 'Origem', 'IP', 'Visitante', 'Tarefa', 'Dispositivo', 'Fuso do visitante', 'Data e hora no fuso do visitante'], ';', '"', '');
        while ($linha = $linhas->fetch()) {
            $linha['acao'] = Audit::OPERATIONS[$linha['acao']] ?? $linha['acao'];
            $linha['brasilia'] = Hora::mostrar($linha['momento'], 'd/m/Y H:i:s,v');
            $linha['la'] = $linha['fuso'] === '' ? '' : Hora::em($linha['momento'], $linha['fuso'])->format('d/m/Y H:i:s,v');
            foreach ($linha as $campo => $valor) {
                // Um valor iniciado por estes sinais viraria fórmula ao abrir na planilha.
                if (preg_match('/^[=\-+@\s]/u', (string) $valor)) {
                    $linha[$campo] = "'" . $valor;
                }
            }
            fputcsv($saida, array_values($linha), ';', '"', '');
        }
        exit;
    }
}
