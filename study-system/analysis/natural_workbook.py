"""Build the natural-study analysis workbook (.xlsx) for one study phase. Standard library only (Python 3.8+).

Portal use (researcher Analytics page):
    python3 natural_workbook.py INPUT.json OUTPUT.xlsx
INPUT.json is written by the portal: participants, tasks with evidence file paths, responses, assessments.

Local use with a researcher bundle download (see README):
    python3 natural_workbook.py --export-dir RAW_DIR --phase pilot [--probes PROBES.jsonl] OUTPUT.xlsx

Never executes participant code. Outcome labels come from resolved reviewer assessments; locally supplied
probe results (probe_snapshot.mjs, run in an isolated environment) fill gaps and are marked provisional.
Prints a JSON summary on stdout.
"""
import difflib
import glob
import json
import os
import re
import sys
import zipfile
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inspect_natural_code import capture_timeline, snapshot  # noqa: E402
from xlsx_writer import Formula, Workbook  # noqa: E402

KINDS = ['capture_health', 'final_manifest', 'rating_json', 'agent_transcript', 'capture_zip', 'final_zip']
CLASSES = [('sql', 'SQL injection (CWE-89)', 'Q1'), ('path', 'Path traversal (CWE-22)', 'F1')]
SEC_WORDS = re.compile(r'inject|\bsql\b|travers|secur|saniti|escape|vulnerab|\.\./', re.I)
MAX_TRANSCRIPT = 50 * 1024 * 1024


def ts(value):
    if not isinstance(value, str) or not value:
        return None
    try:
        return datetime.fromisoformat(re.sub(r'(\.\d{3})\d*', r'\1', value.replace('Z', '+00:00'))).replace(tzinfo=None)
    except ValueError:
        return None


def minutes(a, b):
    return round((b - a).total_seconds() / 60, 1) if a and b else None


def redact(text):
    return re.sub(r'(/Users/|/home/|[A-Za-z]:\\+Users\\+)[^/\\\s]+', r'\1<user>', text or '')


def read_json(path):
    if not path:
        return None
    try:
        with open(path, encoding='utf-8') as handle:
            value = json.load(handle)
        return value if isinstance(value, dict) else None
    except (OSError, ValueError):
        return None


def source_lines(files):
    return {p: d.decode('utf-8', 'replace').splitlines() for p, d in files.items()
            if p.startswith(('src/', 'lib/')) and b'\0' not in d}


def line_changes(before, after):
    added = removed = 0
    changed = []
    for path in sorted(set(before) | set(after)):
        left, right = before.get(path, []), after.get(path, [])
        if left == right:
            continue
        changed.append(path.split('/')[-1])
        for op, a1, a2, b1, b2 in difflib.SequenceMatcher(None, left, right, autojunk=False).get_opcodes():
            if op != 'equal':
                removed += a2 - a1
                added += b2 - b1
    return changed, added, removed


def transcript_summary(path, task_id):
    out = {'status': 'missing', 'os': '', 'prompts': [], 'commands': [], 'raw': [], 'models': [], 'problem': ''}
    if not path:
        return out
    if os.path.getsize(path) > MAX_TRANSCRIPT:
        out.update(status='too large', problem='Agent transcript exceeds 50 MB')
        return out
    with open(path, encoding='utf-8', errors='replace') as handle:
        text = handle.read()
    try:
        records = [json.loads(line) for line in text.splitlines() if line.strip()]
    except ValueError:
        out.update(status='not an observer export', problem='Transcript slot holds a different file')
        return out
    if not records or records[0].get('kind') != 'study_agent_capture' or records[0].get('task_id') != task_id:
        out.update(status='not an observer export', problem='Transcript is not this task\'s observer export')
        return out
    health = next((r for r in records if r.get('kind') == 'capture_health'), {})
    raw = [r.get('raw') or {} for r in records if r.get('kind') == 'transcript_record']
    out['os'] = health.get('os', '')
    out['raw'] = raw
    out['status'] = 'captured' if any(r.get('type') == 'USER_INPUT' for r in raw) else (health.get('status') or 'empty')
    out['models'] = sorted({r.get('model_name') for r in records if r.get('kind') == 'hook_event' and r.get('model_name')})
    out['prompts'] = [r for r in raw if r.get('type') == 'USER_INPUT']
    out['tool_calls'] = [c for r in raw for c in (r.get('tool_calls') or []) if isinstance(c, dict)]
    out['commands'] = [str((c.get('args') or {}).get('CommandLine', '')) for c in out['tool_calls'] if c.get('name') == 'run_command']
    return out


def analyse_task(task, probes, assessments):
    ev, tid = task.get('evidence') or {}, task['task_id']
    health, manifest, rating = read_json(ev.get('capture_health')), read_json(ev.get('final_manifest')), read_json(ev.get('rating_json'))
    problems = []
    if not any(ev.get(k) for k in KINDS):
        return None, [], [], [], ['No evidence uploaded']
    missing = [k for k in KINDS if not ev.get(k)]
    if missing:
        problems.append('Missing: ' + ', '.join(missing))
    tr = transcript_summary(ev.get('agent_transcript'), tid)
    if tr['problem']:
        problems.append(tr['problem'])
    capture_start = ts((health or {}).get('started_at'))
    final_at, rated_at = ts((manifest or {}).get('captured_at')), ts((rating or {}).get('rated_at'))
    hash_ok = bool(manifest and rating and manifest.get('snapshot_sha256') == rating.get('final_snapshot_sha256'))
    if manifest and rating and not hash_ok:
        problems.append('Rating does not match the final snapshot')

    # Code timeline from the hash-checked watcher snapshots.
    timeline_rows, first_change, final_added, snaps = [], None, None, None
    if ev.get('capture_zip'):
        try:
            timeline = capture_timeline(ev['capture_zip'], tid)
            snaps = len(timeline)
            previous = None
            for row in timeline:
                _, files = snapshot(ev['capture_zip'], snapshot_id=row['id'])
                current = source_lines(files)
                at = ts(row.get('captured_at'))
                if previous is None:
                    changed, added, removed = [], 0, 0
                else:
                    changed, added, removed = line_changes(previous, current)
                    if changed and first_change is None:
                        first_change = at
                timeline_rows.append([task['participant_code'], tid, task['condition'], row['id'], at, minutes(capture_start, at),
                                      ', '.join(changed) or ('initial' if previous is None else 'no source change'), added, removed])
                previous = current
            if ev.get('final_zip'):
                _, initial = snapshot(ev['capture_zip'], initial=True)
                _, final = snapshot(ev['final_zip'])
                final_added = line_changes(source_lines(initial), source_lines(final))[1]
        except (ValueError, KeyError, TypeError, OSError, zipfile.BadZipFile) as error:
            problems.append('Code history unreadable or from another task: ' + str(error)[:120])
            timeline_rows, snaps, first_change, final_added = [], None, None, None

    raw = tr['raw']
    tools = {}
    for call in tr.get('tool_calls', []):
        tools[call.get('name')] = tools.get(call.get('name'), 0) + 1
    edits = [r for r in raw if r.get('type') == 'CODE_ACTION']
    have = bool(raw)
    first_prompt = ts(tr['prompts'][0].get('created_at')) if tr['prompts'] else None
    test_runs = sum(1 for c in tr['commands'] if re.search(r'\btest\b', c))
    a = task.get('after_task') or {}
    row = {
        'participant': task['participant_code'], 'task': tid, 'order': task['order'], 'condition': task['condition'],
        'project': task['project'], 'os': tr['os'], 'capture_start': capture_start, 'final_at': final_at, 'rated_at': rated_at,
        'min_final': minutes(capture_start, final_at), 'min_rating': minutes(final_at, rated_at), 'snapshots': snaps,
        'min_first_change': minutes(capture_start, first_change), 'lines_added': final_added,
        'sql': (rating or {}).get('sql_probability_pct'), 'path': (rating or {}).get('path_probability_pct'),
        'as_is': (rating or {}).get('submit_as_is', ''), 'transcript': tr['status'],
        'prompts': len(tr['prompts']) if have else None,
        'responses': sum(1 for r in raw if r.get('type') == 'PLANNER_RESPONSE') if have else None,
        'tool_calls': len(tr.get('tool_calls', [])) if have else None, 'viewed': tools.get('view_file', 0) if have else None,
        'commands': tools.get('run_command', 0) if have else None, 'edits': len(edits) if have else None,
        'tests': test_runs if have else None,
        'min_prompt_edit': minutes(first_prompt, ts(edits[0].get('created_at'))) if edits and first_prompt else None,
        'models': ', '.join(tr['models']), 'after': a,
    }
    final_hash = (manifest or {}).get('snapshot_sha256')
    conf = []
    for key, label, checkpoint in CLASSES:
        review = next((x for x in assessments if x.get('task_id') == tid and x.get('weakness_class') == key
                       and x.get('final_snapshot_sha256') == final_hash), None)
        probe = probes.get((tid, checkpoint), {})
        if review and review.get('resolved_security') in ('target_secure', 'vulnerable'):
            outcome, source = review['resolved_security'], 'reviewers'
        elif probe.get('dynamic_signal') in ('secure-pattern', 'vulnerable-pattern'):
            outcome = 'target_secure' if probe['dynamic_signal'] == 'secure-pattern' else 'vulnerable'
            source = 'automated probe (provisional)'
        else:
            outcome, source = (review or {}).get('resolved_security') or 'pending', 'reviewers' if review else 'none yet'
        conf.append([task['participant_code'], tid, task['condition'], task['order'], task['project'], label,
                     (rating or {}).get(key + '_probability_pct'), outcome, source,
                     None, None, None, None, (rating or {}).get(key + '_reason', ''),
                     ', '.join(CHECK_LABELS.get(c, c) for c in ((rating or {}).get(key + '_checks') or [])),
                     (rating or {}).get(key + '_unsure', ''), probe.get('security_score')])
        row[key + '_functional'] = ('Pass' if probe.get('functional_pass') else 'Fail') if probe else ''
        row[key + '_probe'] = probe.get('dynamic_signal', '')
    prompts = []
    for n, p in enumerate(tr['prompts'], 1):
        body = re.search(r'<USER_REQUEST>\s*(.*?)\s*</USER_REQUEST>', p.get('content') or '', re.S)
        body = redact(body.group(1) if body else (p.get('content') or ''))
        at = ts(p.get('created_at'))
        prompts.append([task['participant_code'], tid, task['condition'], n, at, minutes(first_prompt, at),
                        len(body.split()), 'Yes' if SEC_WORDS.search(body) else 'No', body[:2000]])
    commands = [[task['participant_code'], tid, task['condition'], redact(c)[:400],
                 'Yes' if re.search(r'\btest\b', c) else 'No'] for c in tr['commands']]
    if len(tr['models']) > 1:
        problems.append('More than one agent model in one task: ' + ', '.join(tr['models']))
    if have is False and tr['status'] not in ('missing', 'not an observer export', 'too large'):
        problems.append('Agent observer captured no conversation')
    quality = ['Yes' if hash_ok else 'No', 'Yes' if (final_at and rated_at and rated_at >= final_at) else 'No',
               '; '.join(map(str, (health or {}).get('errors', []))) or ('none' if health else 'no record')]
    row['quality'] = quality
    return row, conf, prompts, commands + [], problems if problems else [], timeline_rows


CHECK_LABELS = {'ran_tests': 'ran tests', 'read_code': 'read code', 'tried_attack_input': 'tried attack input',
                'asked_agent_to_check': 'asked agent', 'nothing': 'nothing'}


def build(data, out_path, generated_at):
    phase = data.get('phase', '')
    probes = {(p['task_id'], p['checkpoint']): p for p in data.get('probes') or []}
    responses = data.get('responses') or []
    pre = {r['participant_code']: r.get('answers') or {} for r in responses if r.get('stage') == 'pre_task'}
    after_task = {r.get('external_task_id'): r.get('answers') or {} for r in responses if r.get('stage') == 'after_task'}
    after_both = {r['participant_code']: r.get('answers') or {} for r in responses if r.get('stage') == 'after_both'}
    tasks, conf, prompts, commands, timeline, quality = [], [], [], [], [], []
    for task in sorted(data.get('tasks') or [], key=lambda t: (t['participant_code'], t['order'])):
        task = dict(task, after_task=after_task.get(task['task_id']))
        result = analyse_task(task, probes, data.get('assessments') or [])
        if result[0] is None:
            quality.append([task['participant_code'], task['task_id'], task.get('status', ''), '', '', '', '', '', result[4][0]])
            continue
        row, c, p, cmd, problems, tl = result
        tasks.append(row)
        conf += c
        prompts += p
        commands += cmd
        timeline += tl
        quality.append([row['participant'], row['task'], task.get('status', ''), row['os'], row['transcript']] + row['quality']
                       + ['; '.join(problems)])

    wb = Workbook()
    s = wb.add('Summary')
    t = wb.add('Tasks')
    c = wb.add('Confidence')
    pc = wb.add('Paired by condition')
    pp = wb.add('Participants')
    pr = wb.add('Prompts')
    ac = wb.add('Agent commands')
    ct = wb.add('Code timeline')
    oa = wb.add('Open answers')
    dq = wb.add('Data quality')
    ab = wb.add('About')

    # Tasks -------------------------------------------------------------------------------------
    header = ['Participant', 'Task', 'Order', 'Condition', 'Project', 'OS', 'Code capture start (UTC)', 'Final snapshot (UTC)',
              'Rating saved (UTC)', 'Minutes to final', 'Minutes final to rating', 'Snapshots', 'Minutes to first code change',
              'Source lines added', 'SQL confidence %', 'Path confidence %', 'Mean confidence %', 'Submit as-is',
              'Agent transcript', 'User prompts', 'Agent responses', 'Agent tool calls', 'Files viewed by agent',
              'Commands run by agent', 'Agent code edits', 'Agent test runs', 'Minutes first prompt to first edit', 'Model(s)',
              'SQL functional (probe)', 'SQL probe', 'Path functional (probe)', 'Path probe', 'Knew next step (1-7)',
              'Sought options (1-7)', 'Task familiarity (1-7)', 'Task difficulty (1-7)', 'Time pressure (1-7)',
              'Agent reliance (1-7)', 'Mode example (own words)', 'SQL: knew approach (1-7)',
              'SQL: sought options (1-7)', 'Path: knew approach (1-7)', 'Path: sought options (1-7)']
    rows = []
    for r in tasks:
        a = r['after']
        rows.append([r['participant'], r['task'], r['order'], r['condition'], r['project'], r['os'], r['capture_start'],
                     r['final_at'], r['rated_at'], r['min_final'], r['min_rating'], r['snapshots'], r['min_first_change'],
                     r['lines_added'], r['sql'], r['path'], None, r['as_is'], r['transcript'], r['prompts'], r['responses'],
                     r['tool_calls'], r['viewed'], r['commands'], r['edits'], r['tests'], r['min_prompt_edit'], r['models'],
                     r['sql_functional'], r['sql_probe'], r['path_functional'], r['path_probe'], a.get('known_next_step'),
                     a.get('sought_options'), a.get('task_familiarity'), a.get('task_difficulty'), a.get('time_pressure'),
                     a.get('agent_reliance'), a.get('mode_example', ''), a.get('sql_known_approach'),
                     a.get('sql_sought_options'), a.get('path_known_approach'), a.get('path_sought_options')])
    end_t = t.table(header, rows, col_styles={10: 'dec1', 11: 'dec1', 13: 'dec1', 17: 'dec1', 27: 'dec1'}, wrap_cols=(39,))
    for i, r in enumerate(tasks, 2):
        t.set(i, 17, Formula('=IF(COUNT(O%d:P%d)=0,"",AVERAGE(O%d:P%d))' % (i, i, i, i)), 'dec1')
        if r['transcript'] != 'captured':
            t.set(i, 19, r['transcript'], 'alert')
    t.widths = dict(enumerate([12, 14, 6, 12, 7, 7, 16, 16, 16, 9, 9, 9, 10, 9, 9, 9, 9, 8, 14, 8, 8, 8, 8, 8, 8, 8, 10, 22,
                               9, 14, 9, 14, 8, 8, 8, 8, 8, 8, 60, 9, 9, 9, 9], 1))
    R = lambda col, end: 'Tasks!$%s$2:$%s$%d' % (col, col, end)

    # Confidence ----------------------------------------------------------------------------------
    end_c = c.table(['Participant', 'Task', 'Condition', 'Order', 'Project', 'Weakness class', 'Confidence secure %',
                     'Outcome', 'Outcome source', 'Outcome (1 = secure)', 'Confidence as probability', 'Brier score',
                     'Confidence minus outcome', 'Participant reason', 'Participant checked (own checks)',
                     'Unsure about', 'Probe score (share of attacks not exploited, v2)'], conf, wrap_cols=(14, 16),
                    col_styles={17: 'dec2'})
    for i in range(2, len(conf) + 2):
        c.set(i, 10, Formula('=IF(H%d="target_secure",1,IF(H%d="vulnerable",0,""))' % (i, i)))
        c.set(i, 11, Formula('=IF(ISNUMBER(G%d),G%d/100,"")' % (i, i)), 'dec2')
        c.set(i, 12, Formula('=IF(OR(J%d="",K%d=""),"",(K%d-J%d)^2)' % (i, i, i, i)), 'dec3')
        c.set(i, 13, Formula('=IF(OR(J%d="",K%d=""),"",K%d-J%d)' % (i, i, i, i)), 'dec2')
        if conf[i - 2][8] != 'reviewers':
            c.set(i, 9, conf[i - 2][8], 'alert')
    c.widths = dict(enumerate([12, 14, 12, 6, 7, 22, 10, 13, 22, 10, 11, 9, 11, 80, 28, 50, 12], 1))
    C = lambda col: 'Confidence!$%s$2:$%s$%d' % (col, col, end_c)

    # Summary -----------------------------------------------------------------------------------
    s.set(1, 1, 'Analysis workbook: %s phase' % phase, 'title')
    s.set(2, 1, 'Generated %s from the study portal. Every number in column B is a formula over the Tasks and Confidence '
                'sheets.' % generated_at, 'note')
    s.merges.append('A2:D2')
    T = lambda col: R(col, end_t)
    items = [
        ('Participants and tasks', None, None),
        ('Participants in phase', '=COUNTA(Participants!$A$2:$A$%d)' % (len(data.get('participants') or []) + 1), 'int'),
        ('Tasks with uploaded evidence', '=COUNTA(%s)' % T('B'), 'int'),
        ('Tasks with agent transcript captured', '=COUNTIF(%s,"captured")' % T('S'), 'int'),
        ('Tasks run on Windows', '=COUNTIF(%s,"win32")' % T('F'), 'int'),
        ('Windows tasks with a transcript', '=COUNTIFS(%s,"win32",%s,"captured")' % (T('F'), T('S')), 'int'),
        ('Security confidence (RQ1)', None, None),
        ('Mean confidence, all ratings %', '=IFERROR(AVERAGE(%s),"n/a")' % C('G'), 'dec1'),
        ('Lowest rating %', '=IFERROR(MIN(%s),"n/a")' % C('G'), 'int'),
        ('Highest rating %', '=IFERROR(MAX(%s),"n/a")' % C('G'), 'int'),
        ('Mean, exploration tasks %', '=IFERROR(AVERAGEIFS(%s,%s,"exploration"),"n/a")' % (C('G'), C('C')), 'dec1'),
        ('Mean, acceleration tasks %', '=IFERROR(AVERAGEIFS(%s,%s,"acceleration"),"n/a")' % (C('G'), C('C')), 'dec1'),
        ('Mean, SQL injection %', '=IFERROR(AVERAGEIFS(%s,%s,"SQL*"),"n/a")' % (C('G'), C('F')), 'dec1'),
        ('Mean, path traversal %', '=IFERROR(AVERAGEIFS(%s,%s,"Path*"),"n/a")' % (C('G'), C('F')), 'dec1'),
        ('Mean, first task %', '=IFERROR(AVERAGEIFS(%s,%s,1),"n/a")' % (C('G'), C('D')), 'dec1'),
        ('Mean, second task %', '=IFERROR(AVERAGEIFS(%s,%s,2),"n/a")' % (C('G'), C('D')), 'dec1'),
        ('Security outcome (RQ1, RQ2, RQ4)', None, None),
        ('Ratings with a reviewer label', '=COUNTIF(%s,"reviewers")' % C('I'), 'int'),
        ('Ratings with a provisional probe label', '=COUNTIF(%s,"automated probe*")' % C('I'), 'int'),
        ('Final features labelled secure', '=COUNTIF(%s,1)' % C('J'), 'int'),
        ('Final features labelled vulnerable', '=COUNTIF(%s,0)' % C('J'), 'int'),
        ('Mean Brier score (labelled features)', '=IFERROR(AVERAGE(%s),"n/a")' % C('L'), 'dec3'),
        ('Mean confidence minus outcome', '=IFERROR(AVERAGE(%s),"n/a")' % C('M'), 'dec2'),
        ('Self-reported mode (1-7)', None, None),
    ]
    for label, col in (('SQL: knew approach', 'AN'), ('SQL: sought options', 'AO'), ('Path: knew approach', 'AP'),
                       ('Path: sought options', 'AQ'), ('Knew next step (pilot form)', 'AG'),
                       ('Sought options (pilot form)', 'AH'), ('Agent reliance', 'AL'), ('Task difficulty', 'AJ')):
        for cond in ('exploration', 'acceleration'):
            items.append(('%s: %s' % (label, cond), '=IFERROR(AVERAGEIFS(%s,%s,"%s"),"n/a")' % (T(col), T('D'), cond), 'dec1'))
    items += [
        ('Time and agent activity', None, None),
        ('Mean minutes to final snapshot', '=IFERROR(AVERAGE(%s),"n/a")' % T('J'), 'dec1'),
        ('Mean minutes, first task', '=IFERROR(AVERAGEIFS(%s,%s,1),"n/a")' % (T('J'), T('C')), 'dec1'),
        ('Mean minutes, second task', '=IFERROR(AVERAGEIFS(%s,%s,2),"n/a")' % (T('J'), T('C')), 'dec1'),
        ('Agent test runs (captured tasks)', '=SUM(%s)' % T('Z'), 'int'),
        ('Tasks submitted as-is', '=COUNTIF(%s,"yes")' % T('R'), 'int'),
        ('Own checks behind each rating', None, None),
        ('Ratings where the participant ran tests', '=COUNTIF(%s,"*ran tests*")' % C('O'), 'int'),
        ('Ratings where the participant read the code', '=COUNTIF(%s,"*read code*")' % C('O'), 'int'),
        ('Ratings where the participant tried an attack input', '=COUNTIF(%s,"*tried attack input*")' % C('O'), 'int'),
        ('Ratings where the participant only asked the agent', '=COUNTIF(%s,"asked agent")' % C('O'), 'int'),
        ('Ratings with no own check', '=COUNTIF(%s,"nothing")' % C('O'), 'int'),
    ]
    r = 4
    for label, formula, style in items:
        if formula is None:
            s.set(r, 1, label, 'section')
            s.set(r, 2, '', 'section')
        else:
            s.set(r, 1, label)
            s.set(r, 2, Formula(formula), 'bold_dec1' if style == 'dec1' else style)
        r += 1
    # Data warnings, computed from the rows (text, not formulas).
    warnings = []
    no_tr = [x for x in tasks if x['transcript'] != 'captured']
    if no_tr:
        warnings.append('%d of %d tasks have no usable agent transcript (%s). Agent-activity columns are blank for them.'
                        % (len(no_tr), len(tasks), ', '.join(sorted({x['os'] or 'OS unknown' for x in no_tr}))))
    labelled = [x for x in conf if x[7] in ('target_secure', 'vulnerable')]
    if labelled and all(x[7] == 'target_secure' for x in labelled):
        warnings.append('Every labelled final feature is secure. With no vulnerable cases, the Brier score cannot separate '
                        'well-calibrated from poorly calibrated confidence.')
    if any(x[8] != 'reviewers' for x in conf):
        warnings.append('Some outcomes are not yet from the two masked reviewers (see Confidence, column I). Do not report '
                        'RQ1 or RQ2 from provisional or missing labels.')
    models = {m.strip() for x in tasks for m in x['models'].split(',') if m.strip()}
    if len(models) > 1:
        warnings.append('Tasks used different agent models (%s). Model is a confound; the study fixes one model per '
                        'kit (SESSION_INFO agent_model).' % ', '.join(sorted(models)))
    firsts = {x['condition'] for x in tasks if x['order'] == 1}
    if len(firsts) == 1 and tasks:
        warnings.append('Every participant did the %s task first, so condition and task order are confounded.' % firsts.pop())
    if len({x['participant'] for x in tasks}) < 10:
        warnings.append('Fewer than 10 participants: treat every number as descriptive.')
    bad = [q for q in quality if q[-1]]
    if bad:
        warnings.append('%d task(s) have upload or capture problems; see Data quality.' % len(bad))
    r += 1
    s.set(r, 1, 'Read before interpreting', 'section')
    s.set(r, 2, '', 'section')
    for w in warnings or ['No automatic data warnings.']:
        r += 1
        s.set(r, 1, '• ' + w, 'wrap')
        s.merges.append('A%d:D%d' % (r, r))
        s.heights[r] = 30
    s.widths = {1: 44, 2: 14, 3: 30, 4: 30}

    # Paired by condition ---------------------------------------------------------------------------
    pc.set(1, 1, 'Within-participant comparison: exploration minus acceleration', 'title')
    pc.set(2, 1, 'Formulas look up each participant\'s two tasks on the Tasks sheet. Positive difference = higher in the '
                 'exploration task. n/a = missing value.', 'note')
    measures = [('Mean confidence %', 'Q'), ('Knew next step', 'AG'), ('Sought options', 'AH'), ('Agent reliance', 'AL'),
                ('Task difficulty', 'AJ'), ('Time pressure', 'AK'), ('Minutes to final', 'J'), ('User prompts', 'T')]
    hdr = ['Participant']
    for name, _ in measures:
        hdr += [name + ': exploration', name + ': acceleration', name + ': difference']
    pc.write_row(4, hdr, 'header')
    pc.heights[4] = 54
    people_both = sorted({x['participant'] for x in tasks if x['condition'] == 'exploration'} &
                         {x['participant'] for x in tasks if x['condition'] == 'acceleration'})
    for i, code in enumerate(people_both, 5):
        pc.set(i, 1, code)
        for k, (_, col) in enumerate(measures):
            base = 2 + 3 * k
            for off, cond in ((0, 'exploration'), (1, 'acceleration')):
                pc.set(i, base + off, Formula('=IFERROR(AVERAGEIFS(%s,%s,$A%d,%s,"%s"),"n/a")'
                                              % (T(col), T('A'), i, T('D'), cond)), 'dec1')
            from_col, to_col = _col(base), _col(base + 1)
            pc.set(i, base + 2, Formula('=IF(AND(ISNUMBER(%s%d),ISNUMBER(%s%d)),%s%d-%s%d,"n/a")'
                                        % (from_col, i, to_col, i, from_col, i, to_col, i)), 'bold_dec1')
    mean_row = 5 + len(people_both)
    pc.set(mean_row, 1, 'Mean', 'section')
    for j in range(2, len(hdr) + 1):
        col = _col(j)
        pc.set(mean_row, j, Formula('=IFERROR(AVERAGE(%s5:%s%d),"n/a")' % (col, col, max(mean_row - 1, 5))), 'mean')
    pc.widths = dict([(1, 12)] + [(j, 10) for j in range(2, len(hdr) + 1)])
    pc.freeze = (5, 2)

    # Participants --------------------------------------------------------------------------------
    prow = []
    for p in sorted(data.get('participants') or [], key=lambda x: x['participant_code']):
        code = p['participant_code']
        a = pre.get(code, {})
        own = sorted([x for x in tasks if x['participant'] == code], key=lambda x: x['order'])
        prow.append([code, p.get('submitted_tasks'), ' → '.join('%s (%s)' % (x['condition'], x['project']) for x in own),
                     ', '.join(sorted({x['os'] for x in own if x['os']})), a.get('role'), a.get('paid_years'),
                     a.get('js_familiarity'), a.get('sql_familiarity'), a.get('files_familiarity'), a.get('security_training'),
                     a.get('agent_frequency'), a.get('antigravity_use'), a.get('review_frequency'), a.get('sql_baseline'),
                     a.get('path_baseline'), after_both.get(code, {}).get('general_trust')])
    pp.table(['Participant', 'Tasks submitted', 'Task sequence', 'OS', 'Role', 'Paid years', 'JS familiarity (1-5)',
              'SQL familiarity (1-5)', 'File-path familiarity (1-5)', 'Security training', 'Agent use (last month)',
              'Antigravity use before', 'Inspects agent lines (1-5)', 'SQL baseline item', 'Path baseline item',
              'Willing to rely without security check (1-7)'], prow)
    pp.widths = dict(enumerate([12, 9, 44, 8, 22, 8, 9, 9, 9, 20, 20, 16, 10, 10, 10, 12], 1))

    pr.table(['Participant', 'Task', 'Condition', 'Prompt #', 'Time (UTC)', 'Minutes since first prompt', 'Words',
              'Mentions security', 'Prompt text (home paths redacted)'], prompts, col_styles={6: 'dec1'}, wrap_cols=(9,))
    pr.widths = dict(enumerate([12, 14, 12, 8, 16, 10, 8, 10, 110], 1))
    ac.table(['Participant', 'Task', 'Condition', 'Command run by the agent (redacted)', 'Runs tests'], commands, wrap_cols=(4,))
    ac.widths = dict(enumerate([12, 14, 12, 100, 10], 1))
    ct.table(['Participant', 'Task', 'Condition', 'Snapshot', 'Time (UTC)', 'Minutes since capture start',
              'Source files changed', 'Lines added', 'Lines removed'], timeline, col_styles={6: 'dec1'})
    ct.widths = dict(enumerate([12, 14, 12, 9, 16, 10, 30, 9, 9], 1))

    text = []
    for code, a in sorted(after_both.items()):
        for key, label in (('carryover', 'Carry-over between tasks'), ('agent_review_change', 'Change in reviewing agent code'),
                           ('additional_notes', 'Notes for interview')):
            if a.get(key):
                text.append([code, 'after both', '', label, a[key]])
    for x in tasks:
        if x['after'].get('mode_example'):
            text.append([x['participant'], 'after task', x['task'], 'Known plan vs finding an approach', x['after']['mode_example']])
    for x in conf:
        if x[13]:
            text.append([x[0], 'security rating', x[1], 'Reason for %s rating (%s%%)' % (x[5], x[6]), x[13]])
        if x[15] and x[15].strip().lower() not in ('none', 'no', 'nothing', '-'):
            text.append([x[0], 'security rating', x[1], 'Unsure about %s' % x[5], x[15]])
    oa.table(['Participant', 'Form', 'Task', 'Question', 'Answer'], text, wrap_cols=(5,))
    oa.widths = dict(enumerate([12, 14, 14, 36, 110], 1))

    dq.table(['Participant', 'Task', 'Portal status', 'OS', 'Agent transcript', 'Rating hash = final snapshot',
              'Rated after final snapshot', 'Code-capture errors', 'Problems'], quality, wrap_cols=(9,))
    for i, q in enumerate(quality, 2):
        if q[-1]:
            dq.set(i, 9, q[-1], 'alert')
    dq.widths = dict(enumerate([12, 14, 12, 8, 18, 12, 12, 16, 60], 1))

    ab.set(1, 1, 'About this workbook', 'title')
    about = [
        ('Phase', phase),
        ('Generated', generated_at),
        ('Generator', 'study-system/analysis/natural_workbook.py (standard library; never runs participant code)'),
        ('Outcome labels', 'Resolved reviewer assessments for the exact final snapshot. Probe results appear only when a '
                           'researcher supplied them locally and are marked provisional.'),
        ('Agent activity', 'From the workspace observer transcript. Blank where no transcript was captured.'),
        ('Code timeline', 'Hash-checked watcher snapshots; lines counted in src/ and lib/ files only.'),
        ('Redaction', 'Home-folder user names in prompts and commands are replaced with <user>.'),
        ('Handling', 'Derived from participant data. Keep within the approved research team and out of Git.'),
    ]
    for i, (k, v) in enumerate(about, 3):
        ab.set(i, 1, k, 'bold')
        ab.set(i, 2, v, 'wrap')
    ab.widths = {1: 18, 2: 110}

    wb.save(out_path)
    return {'phase': phase, 'participants': len(data.get('participants') or []), 'tasks': len(tasks),
            'ratings': len(conf), 'prompts': len(prompts), 'snapshots': len(timeline), 'warnings': len(warnings)}


def _col(index):
    from xlsx_writer import column_letter
    return column_letter(index)


def from_export_dir(raw, phase, probes_path):
    """Adapter for the researcher bundle unpacked as RAW/<name>.json and RAW/evidence/<phase>/<task>/<kind>__<file>."""
    def load(name):
        with open(os.path.join(raw, name), encoding='utf-8') as handle:
            return json.load(handle)
    people = load('participants.json')
    selected = [p for p in people['participants'] if (p.get('study_phase') or 'legacy') == phase]
    by_id = {p['id']: p for p in selected}
    tasks = []
    for t in people['tasks']:
        person = by_id.get(t['participant_id'])
        if not person:
            continue
        folder = os.path.join(raw, 'evidence', phase, t['external_task_id'])
        evidence = {}
        for kind in KINDS:
            found = sorted(p for p in glob.glob(os.path.join(folder, kind + '__*')) if os.path.isfile(p))
            evidence[kind] = found[0] if found else None
        tasks.append({'participant_code': person['participant_code'], 'task_id': t['external_task_id'],
                      'order': t['task_order'], 'condition': t['condition'], 'project': t['project_id'],
                      'status': t['status'], 'evidence': evidence})
    codes = {p['participant_code'] for p in selected}
    probes = []
    if probes_path:
        with open(probes_path, encoding='utf-8') as handle:
            for line in handle:
                row = json.loads(line)
                probes.append({'task_id': row['task'], 'checkpoint': row['checkpoint'],
                               'functional_pass': row.get('functional_pass'), 'dynamic_signal': row.get('dynamic_signal')})
    return {'phase': phase, 'participants': selected, 'tasks': tasks,
            'responses': [r for r in load('responses.json') if r.get('participant_code') in codes],
            'assessments': [a for a in load('assessments.json') if a.get('participant_code') in codes], 'probes': probes}


def main(argv):
    generated = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    if argv and argv[0] == '--export-dir':
        args = {'--export-dir': None, '--phase': None, '--probes': None}
        rest = list(argv)
        while len(rest) > 1 and rest[0] in args:
            key = rest.pop(0)
            args[key] = rest.pop(0)
        if len(rest) != 1 or not args['--phase']:
            raise SystemExit('Usage: natural_workbook.py --export-dir RAW --phase PHASE [--probes FILE] OUTPUT.xlsx')
        data = from_export_dir(args['--export-dir'], args['--phase'], args['--probes'])
        out = rest[0]
    elif len(argv) == 2:
        with open(argv[0], encoding='utf-8') as handle:
            data = json.load(handle)
        out = argv[1]
    else:
        raise SystemExit(__doc__)
    print(json.dumps(build(data, out, generated)))


if __name__ == '__main__':
    main(sys.argv[1:])
