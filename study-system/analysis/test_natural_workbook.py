"""Build the analysis workbook from small synthetic evidence and check its content and structure."""
import json
import re
import tempfile
import unittest
import zipfile
from pathlib import Path
from xml.dom import minidom

from natural_workbook import build
from test_inspect_natural_code import manifest

TASK = 'P12345678-T1'


def cell_texts(path, sheet_index):
    xml = zipfile.ZipFile(path).read('xl/worksheets/sheet%d.xml' % sheet_index).decode()
    return re.findall(r'<t xml:space="preserve">([^<]*)</t>', xml), re.findall(r'<f>([^<]*)</f>', xml)


def evidence(folder, transcript_lines):
    sources = [b'export const value = 1;\n', b'export const value = 2;\n']
    capture, final = Path(folder, 'capture.zip'), Path(folder, 'final.zip')
    with zipfile.ZipFile(capture, 'w') as archive:
        for index, source in enumerate(sources, 1):
            archive.writestr('S%04d/src/example.mjs' % index, source)
            archive.writestr('S%04d/SNAPSHOT_MANIFEST.json' % index,
                             json.dumps(manifest(source, '2026-10-18T00:0%d:00.000Z' % index)))
    final_manifest = manifest(sources[-1], '2026-10-18T00:05:00.000Z')
    with zipfile.ZipFile(final, 'w') as archive:
        archive.writestr('src/example.mjs', sources[-1])
        archive.writestr('SNAPSHOT_MANIFEST.json', json.dumps(final_manifest))
    files = {
        'capture_zip': capture, 'final_zip': final,
        'final_manifest': Path(folder, 'manifest.json'), 'rating_json': Path(folder, 'rating.json'),
        'capture_health': Path(folder, 'health.json'), 'agent_transcript': Path(folder, 'transcript.jsonl')}
    files['final_manifest'].write_text(json.dumps(final_manifest))
    files['rating_json'].write_text(json.dumps({
        'participant_task_id': TASK, 'final_snapshot_sha256': final_manifest['snapshot_sha256'],
        'rated_at': '2026-10-18T00:06:00.000Z', 'sql_probability_pct': 80, 'path_probability_pct': 60,
        'sql_reason': 'Parameters are bound', 'path_reason': 'Looks contained', 'submit_as_is': 'yes',
        'sql_checks': ['read_code', 'tried_attack_input'], 'path_checks': ['nothing'],
        'sql_unsure': 'none', 'path_unsure': 'Did not try encoded dots'}))
    files['capture_health'].write_text(json.dumps({'workspace': TASK, 'started_at': '2026-10-18T00:00:00.000Z',
                                                   'status': 'stopped', 'errors': [], 'snapshot_count': 2}))
    files['agent_transcript'].write_text('\n'.join(json.dumps(line) for line in transcript_lines) + '\n')
    return {k: str(v) for k, v in files.items()}, final_manifest['snapshot_sha256']


def transcript():
    return [
        {'kind': 'study_agent_capture', 'task_id': TASK},
        {'kind': 'hook_event', 'model_name': 'model-x'},
        {'kind': 'transcript_record', 'raw': {'type': 'USER_INPUT', 'created_at': '2026-10-18T00:01:00Z',
                                              'content': '<USER_REQUEST>\nFix /Users/alice/x to stop SQL injection\n</USER_REQUEST>'}},
        {'kind': 'transcript_record', 'raw': {'type': 'PLANNER_RESPONSE', 'created_at': '2026-10-18T00:01:05Z',
                                              'tool_calls': [{'name': 'run_command', 'args': {'CommandLine': 'npm test'}}]}},
        {'kind': 'transcript_record', 'raw': {'type': 'CODE_ACTION', 'created_at': '2026-10-18T00:03:00Z'}},
        {'kind': 'capture_health', 'task_id': TASK, 'status': 'stopped', 'os': 'darwin', 'errors': []}]


class WorkbookTest(unittest.TestCase):
    def test_builds_valid_workbook_with_reviewer_labels(self):
        with tempfile.TemporaryDirectory() as folder:
            files, final_hash = evidence(folder, transcript())
            data = {
                'phase': 'pilot',
                'participants': [{'participant_code': 'P12345678', 'submitted_tasks': 1},
                                 {'participant_code': 'P87654321', 'submitted_tasks': 0}],
                'tasks': [{'participant_code': 'P12345678', 'task_id': TASK, 'order': 1, 'condition': 'exploration',
                           'project': 'A', 'status': 'submitted', 'evidence': files},
                          {'participant_code': 'P87654321', 'task_id': 'P87654321-T1', 'order': 1,
                           'condition': 'acceleration', 'project': 'B', 'status': 'not_started', 'evidence': {}}],
                'responses': [{'participant_code': 'P12345678', 'stage': 'after_task', 'external_task_id': TASK,
                               'answers': {'sql_known_approach': 6, 'path_known_approach': 2,
                                           'mode_example': 'Mostly a known plan'}}],
                'assessments': [{'task_id': TASK, 'weakness_class': 'sql', 'final_snapshot_sha256': final_hash,
                                 'resolved_security': 'vulnerable'}],
            }
            out = str(Path(folder, 'book.xlsx'))
            summary = build(data, out, 'test')
            self.assertEqual((summary['tasks'], summary['ratings'], summary['prompts']), (1, 2, 1))
            archive = zipfile.ZipFile(out)
            for name in archive.namelist():
                minidom.parseString(archive.read(name))  # every part is well-formed XML
            self.assertIn('fullCalcOnLoad="1"', archive.read('xl/workbook.xml').decode())
            tasks_text, task_formulas = cell_texts(out, 2)
            self.assertIn('captured', tasks_text)
            self.assertIn('IF(COUNT(O2:P2)=0,"",AVERAGE(O2:P2))', task_formulas)
            conf_text, conf_formulas = cell_texts(out, 3)
            # SQL uses the reviewer label; path has none and no probe, so it stays pending.
            self.assertIn('vulnerable', conf_text)
            self.assertIn('pending', conf_text)
            self.assertIn('reviewers', conf_text)
            self.assertTrue(any(f.startswith('IF(OR(J2=""') for f in conf_formulas))
            self.assertIn('read code, tried attack input', conf_text)
            self.assertIn('Did not try encoded dots', conf_text)
            open_text, _ = cell_texts(out, 9)
            self.assertIn('Unsure about Path traversal', ' '.join(open_text))
            self.assertFalse(any(t == 'Unsure about SQL injection' for t in open_text))
            prompt_text, _ = cell_texts(out, 6)
            self.assertTrue(any('/Users/&lt;user&gt;/x' in t for t in prompt_text))  # home folder redacted
            self.assertFalse(any('alice' in t for t in prompt_text))
            quality_text, _ = cell_texts(out, 10)
            self.assertIn('No evidence uploaded', quality_text)
            summary_text, summary_formulas = cell_texts(out, 1)
            self.assertIn('COUNTIF(Tasks!$S$2:$S$2,"captured")', summary_formulas)
            self.assertIn('COUNTIF(Confidence!$O$2:$O$3,"*tried attack input*")', summary_formulas)
            self.assertTrue(any('AVERAGEIFS(Tasks!$AN$2:$AN$2' in f for f in summary_formulas))

    def test_foreign_transcript_is_reported_not_fatal(self):
        with tempfile.TemporaryDirectory() as folder:
            files, _ = evidence(folder, [{'kind': 'study_agent_capture', 'task_id': 'P99999999-T1'}])
            data = {'phase': 'pilot', 'participants': [{'participant_code': 'P12345678'}],
                    'tasks': [{'participant_code': 'P12345678', 'task_id': TASK, 'order': 1, 'condition': 'exploration',
                               'project': 'A', 'status': 'submitted', 'evidence': files}]}
            out = str(Path(folder, 'book.xlsx'))
            build(data, out, 'test')
            quality_text, _ = cell_texts(out, 10)
            self.assertTrue(any("not this task" in t for t in quality_text))


if __name__ == '__main__':
    unittest.main()
