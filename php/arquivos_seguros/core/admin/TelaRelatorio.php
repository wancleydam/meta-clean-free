<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
if (!isset($sum, $days, $popular, $zones, $report, $rows, $current, $pages)) {
    http_response_code(404);
    exit;
}
?>
<div class="stats">
<?php foreach ([
    'visitas' => ['Acessos', 'visitas às páginas'],
    'pessoas' => ['Identificadores', 'navegadores nas visitas'],
    'limpas' => ['Limpezas concluídas', $sum['media'] !== null ? Ui::num($sum['media']) . ' ms em média' : 'sem duração média'],
    'downloads' => ['Downloads', 'cliques em baixar'],
    'erros' => ['Ocorrências', 'erros, recusas e limites'],
] as $key => [$label, $caption]): ?>
<div class="card stat"><span><?= Ui::e($label) ?></span><b><?= Ui::num($sum[$key]) ?></b><small><?= Ui::e($caption) ?></small></div>
<?php endforeach; ?>
</div>

<section class="card"><h2>Eventos por dia</h2><small>Últimas 14 datas com atividade, de meia-noite a meia-noite em Brasília</small>
<?= $days ? Ui::barras($days) : '<p>Sem atividade no período.</p>' ?>
</section>
<div class="pair">
<?= Ui::ranking('Páginas mais acessadas', $popular, 'Nenhum acesso nesta seleção.') ?>
<?= Ui::ranking('Fuso dos visitantes', $zones, 'Nenhum acesso nesta seleção.') ?>
</div>

<section class="card filters"><h2>Explorar registros</h2>
<form method="post" action="./?t=relatorio"><?= Ui::csrf() ?><input type="hidden" name="acao_painel" value="filtrar">
<div class="fields">
<?php
$labels = ['de' => 'Início', 'ate' => 'Fim', 'grupo' => 'Categoria', 'acao' => 'Operação', 'resultado' => 'Resultado', 'formato' => 'Formato', 'origem' => 'Origem', 'pagina' => 'Página', 'ip' => 'Endereço IP', 'visitante' => 'Identificador', 'tarefa' => 'Tarefa', 'http' => 'HTTP', 'dispositivo' => 'Dispositivo', 'fuso' => 'Fuso do visitante'];
foreach ($labels as $field => $label):
    $val = $report->filters[$field] ?? '';
?>
<label class="campo"><span><?= Ui::e($label) ?></span>
<?php if (isset($report->options[$field])): ?>
<select name="<?= $field ?>"><option value="">Todos</option>
<?php foreach ($report->options[$field] as $k => $v): ?><option value="<?= Ui::e($k) ?>" <?= $k === $val ? 'selected' : '' ?>><?= Ui::e($v) ?></option><?php endforeach; ?></select>
<?php else: ?><input name="<?= $field ?>" type="<?= in_array($field, ['de', 'ate'], true) ? 'date' : 'text' ?>" value="<?= Ui::e($val) ?>" maxlength="45">
<?php endif; ?></label>
<?php endforeach; ?>
</div>
<div class="actions"><button class="primary">Aplicar filtros</button><button class="btn" name="limpar_filtros" value="1" formnovalidate>Limpar filtros</button></div>
</form></section>

<section class="card logs"><h2>Histórico detalhado</h2>
<p>Clique em um IP, identificador ou código de tarefa para isolar todos os eventos relacionados.</p>
<form method="post" action="./?t=relatorio"><?= Ui::csrf() ?><input type="hidden" name="acao_painel" value="filtrar">
<div class="scroll" role="region" aria-label="Histórico de registros" tabindex="0">
<table><thead><tr><th>Hora de Brasília</th><th>Operação</th><th>Resultado</th><th>Formato</th><th>Duração</th><th>Visitante</th><th>Página e tarefa</th></tr></thead>
<tbody><?php foreach ($rows as $r): $quando = Hora::em($r['momento']); $local = Hora::doVisitante($r['momento'], $r['fuso']); ?>
<tr>
<td><time datetime="<?= $quando->format(DATE_ATOM) ?>"><?= $quando->format('d/m/Y') ?></time><small><?= $quando->format('H:i:s,v') ?> · #<?= Ui::e($r['id']) ?></small></td>
<td><?= Ui::e(Audit::OPERATIONS[$r['acao']] ?? $r['acao']) ?><small><?= Ui::e(Audit::GROUPS[$r['grupo']]) ?> · <?= $r['origem'] === 'php' ? 'PHP' : 'Navegador' ?></small></td>
<td><span class="selo <?= Ui::e($r['resultado']) ?>"><?= Ui::e(Audit::RESULTS[$r['resultado']]) ?></span><?php if ($r['http']): ?><small>HTTP <?= Ui::e($r['http']) ?></small><?php endif; ?></td>
<td><?= Ui::e(strtoupper($r['formato']) ?: '—') ?></td>
<td><?= $r['duracao'] === null ? '—' : Ui::num($r['duracao']) . ' ms' ?></td>
<td><button class="link" name="ver_ip" value="<?= Ui::e($r['ip']) ?>"><?= Ui::e($r['ip']) ?></button><small><?= Ui::e($r['dispositivo'] . ($r['fuso'] !== '' ? ' · ' . Hora::nomeDoFuso($r['fuso'], $r['momento']) : '')) ?></small><?php if ($local !== ''): ?><small>Hora local: <?= $local ?></small><?php endif; ?><button class="link code" name="ver_visitante" value="<?= Ui::e($r['visitante']) ?>"><?= Ui::e($r['visitante']) ?></button></td>
<td><?= Ui::e($r['pagina']) ?><?php if ($r['tarefa']): ?><button class="link code" name="ver_tarefa" value="<?= Ui::e($r['tarefa']) ?>"><?= Ui::e($r['tarefa']) ?></button><?php endif; ?></td>
</tr>
<?php endforeach; ?></tbody></table></div>
<?php if (!$rows): ?><p>Nenhum registro encontrado. Confira os filtros.</p><?php endif; ?>
<div class="bar pager"><button class="btn" name="folha" value="<?= $current - 1 ?>" <?= $current <= 1 ? 'disabled' : '' ?>>Anterior</button>
<span><?= Ui::num($current) ?> de <?= Ui::num($pages) ?></span>
<button class="btn" name="folha" value="<?= $current + 1 ?>" <?= $current >= $pages ? 'disabled' : '' ?>>Próxima</button></div>
<?php foreach ($report->filters as $key => $v): ?><input type="hidden" name="<?= Ui::e($key) ?>" value="<?= Ui::e($v) ?>"><?php endforeach; ?>
</form></section>
