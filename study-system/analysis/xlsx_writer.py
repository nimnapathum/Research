"""Minimal standard-library .xlsx writer (Python 3.8+) for study analysis workbooks.

Supports several sheets, text, numbers, dates, formulas, a fixed set of styles, column widths, frozen
header rows, auto-filters, merged cells and row heights. Formulas are written without cached values
and the workbook asks the spreadsheet app to recalculate on open.
"""
import re
import zipfile
from datetime import datetime
from xml.sax.saxutils import escape

STYLES = {  # name -> index in cellXfs below
    'default': 0, 'header': 1, 'title': 2, 'note': 3, 'date': 4, 'dec1': 5, 'dec2': 6, 'dec3': 7,
    'wrap': 8, 'bold': 9, 'section': 10, 'mean': 11, 'int': 12, 'alert': 13, 'bold_dec1': 14,
}
_ILLEGAL = re.compile('[\x00-\x08\x0b\x0c\x0e-\x1f]')
_EPOCH = datetime(1899, 12, 30)


class Formula(str):
    """A cell formula, written with or without the leading '='."""


def column_letter(index):
    letters = ''
    while index:
        index, rest = divmod(index - 1, 26)
        letters = chr(65 + rest) + letters
    return letters


class Sheet:
    def __init__(self, name):
        if len(name) > 31 or re.search(r'[\[\]:*?/\\]', name):
            raise ValueError('Invalid sheet name: ' + name)
        self.name = name
        self.rows = {}
        self.widths = {}
        self.heights = {}
        self.merges = []
        self.freeze = None
        self.auto_filter = None

    def set(self, row, col, value, style='default'):
        self.rows.setdefault(row, {})[col] = (value, style)

    def write_row(self, row, values, style='default', styles=None):
        for col, value in enumerate(values, 1):
            self.set(row, col, value, (styles or {}).get(col, style))

    def table(self, header, rows, start_row=1, col_styles=None, wrap_cols=(), height=42):
        """Header row plus data rows; returns the last data row number (at least start_row + 1)."""
        self.write_row(start_row, header, 'header')
        self.heights[start_row] = height
        for offset, values in enumerate(rows, 1):
            for col, value in enumerate(values, 1):
                style = (col_styles or {}).get(col)
                if style is None:
                    style = 'wrap' if col in wrap_cols else ('date' if isinstance(value, datetime) else 'default')
                self.set(start_row + offset, col, value, style)
        last = start_row + max(len(rows), 1)
        self.auto_filter = 'A%d:%s%d' % (start_row, column_letter(len(header)), last)
        self.freeze = (start_row + 1, 2)
        return last

    def _cell(self, ref, value, style):
        s = STYLES[style]
        if value is None or value == '':
            return '<c r="%s" s="%d"/>' % (ref, s) if s else ''
        if isinstance(value, Formula):
            body = escape(_ILLEGAL.sub('', value[1:] if value.startswith('=') else value))
            return '<c r="%s" s="%d"><f>%s</f></c>' % (ref, s, body)
        if isinstance(value, bool):
            return '<c r="%s" s="%d" t="b"><v>%d</v></c>' % (ref, s, int(value))
        if isinstance(value, datetime):
            serial = (value.replace(tzinfo=None) - _EPOCH).total_seconds() / 86400
            return '<c r="%s" s="%d"><v>%.8f</v></c>' % (ref, STYLES['date'] if style == 'default' else s, serial)
        if isinstance(value, (int, float)):
            return '<c r="%s" s="%d"><v>%s</v></c>' % (ref, s, repr(value))
        text = escape(_ILLEGAL.sub('', str(value)))[:32000]
        return '<c r="%s" s="%d" t="inlineStr"><is><t xml:space="preserve">%s</t></is></c>' % (ref, s, text)

    def xml(self):
        parts = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
                 '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">']
        if self.freeze:
            row, col = self.freeze
            parts.append('<sheetViews><sheetView workbookViewId="0"><pane xSplit="%d" ySplit="%d" topLeftCell="%s%d" '
                         'activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'
                         % (col - 1, row - 1, column_letter(col), row))
        if self.widths:
            parts.append('<cols>' + ''.join('<col min="%d" max="%d" width="%s" customWidth="1"/>' % (c, c, w)
                                            for c, w in sorted(self.widths.items())) + '</cols>')
        parts.append('<sheetData>')
        for row in sorted(self.rows):
            cells = ''.join(self._cell(column_letter(col) + str(row), *self.rows[row][col])
                            for col in sorted(self.rows[row]))
            height = ' ht="%s" customHeight="1"' % self.heights[row] if row in self.heights else ''
            parts.append('<row r="%d"%s>%s</row>' % (row, height, cells))
        parts.append('</sheetData>')
        if self.auto_filter:
            parts.append('<autoFilter ref="%s"/>' % self.auto_filter)
        if self.merges:
            parts.append('<mergeCells count="%d">%s</mergeCells>'
                         % (len(self.merges), ''.join('<mergeCell ref="%s"/>' % m for m in self.merges)))
        parts.append('</worksheet>')
        return ''.join(parts)


_STYLES_XML = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    '<numFmts count="4"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm"/><numFmt numFmtId="165" formatCode="0.0"/>'
    '<numFmt numFmtId="166" formatCode="0.00"/><numFmt numFmtId="167" formatCode="0.000"/></numFmts>'
    '<fonts count="6">'
    '<font><sz val="10"/><name val="Arial"/></font>'
    '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>'
    '<font><b/><sz val="14"/><color rgb="FF1F3A5F"/><name val="Arial"/></font>'
    '<font><i/><sz val="10"/><color rgb="FF555555"/><name val="Arial"/></font>'
    '<font><b/><sz val="10"/><name val="Arial"/></font>'
    '<font><b/><sz val="11"/><color rgb="FF1F3A5F"/><name val="Arial"/></font></fonts>'
    '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
    '<fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/></patternFill></fill>'
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF5"/></patternFill></fill>'
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF8D7DA"/></patternFill></fill>'
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF4D6"/></patternFill></fill></fills>'
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    '<cellXfs count="15">'
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">'
    '<alignment vertical="center" wrapText="1"/></xf>'
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">'
    '<alignment vertical="top" wrapText="1"/></xf>'
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="0" fontId="5" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
    '<xf numFmtId="165" fontId="4" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'
    '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="top"/></xf>'
    '<xf numFmtId="165" fontId="4" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>'
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')


class Workbook:
    def __init__(self):
        self.sheets = []

    def add(self, name):
        sheet = Sheet(name)
        self.sheets.append(sheet)
        return sheet

    def save(self, path):
        n = len(self.sheets)
        content_types = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                         '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                         '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                         '<Default Extension="xml" ContentType="application/xml"/>'
                         '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                         '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
                         + ''.join('<Override PartName="/xl/worksheets/sheet%d.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' % i
                                   for i in range(1, n + 1)) + '</Types>')
        root_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                     '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                     '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
                     '</Relationships>')
        filters = ''.join('<definedName name="_xlnm._FilterDatabase" localSheetId="%d" hidden="1">\'%s\'!%s</definedName>'
                          % (i, s.name.replace("'", "''"), re.sub(r'([A-Z]+)(\d+)', r'$\1$\2', s.auto_filter))
                          for i, s in enumerate(self.sheets) if s.auto_filter)
        workbook = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
                    + ''.join('<sheet name="%s" sheetId="%d" r:id="rId%d"/>' % (escape(s.name, {'"': '&quot;'}), i, i)
                              for i, s in enumerate(self.sheets, 1)) + '</sheets>'
                    + ('<definedNames>%s</definedNames>' % filters if filters else '')
                    + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>')
        rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                + ''.join('<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet%d.xml"/>' % (i, i)
                          for i in range(1, n + 1))
                + '<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' % (n + 1)
                + '</Relationships>')
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as archive:
            archive.writestr('[Content_Types].xml', content_types)
            archive.writestr('_rels/.rels', root_rels)
            archive.writestr('xl/workbook.xml', workbook)
            archive.writestr('xl/_rels/workbook.xml.rels', rels)
            archive.writestr('xl/styles.xml', _STYLES_XML)
            for i, sheet in enumerate(self.sheets, 1):
                archive.writestr('xl/worksheets/sheet%d.xml' % i, sheet.xml())
