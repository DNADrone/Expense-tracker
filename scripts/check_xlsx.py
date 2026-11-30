#!/usr/bin/env python3
"""Phase 4 gate: open an exported workbook in LibreOffice, recalculate every formula, and check that
no cell shows an error and the Dashboard totals match the hand-worked example year.

Usage: python3 scripts/check_xlsx.py build-test/sample-export.xlsx [--expect-income 24000 --expect-spent 10520]
Needs LibreOffice (soffice) and openpyxl.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

MACRO = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE script:module PUBLIC "-//OpenOffice.org//DTD OfficeDocument 1.0//EN" "module.dtd">
<script:module xmlns:script="http://openoffice.org/2000/script" script:name="Module1" script:language="StarBasic">
Sub RecalculateAndSave()
  ThisComponent.calculateAll()
  ThisComponent.store()
  ThisComponent.close(True)
End Sub
</script:module>
"""
SCRIPT_XLB = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE library:library PUBLIC "-//OpenOffice.org//DTD OfficeDocument 1.0//EN" "library.dtd">
<library:library xmlns:library="http://openoffice.org/2000/library" library:name="Standard" library:readonly="false" library:passwordprotected="false">
 <library:element library:name="Module1"/>
</library:library>
"""
ERRORS = ('#VALUE!', '#DIV/0!', '#REF!', '#NAME?', '#NULL!', '#NUM!', '#N/A')


def recalc(src: Path, timeout: int) -> Path:
    soffice = shutil.which('soffice') or shutil.which('libreoffice')
    if not soffice:
        sys.exit('LibreOffice (soffice) is not installed')
    work = Path(tempfile.mkdtemp(prefix='xlsxcheck-'))
    copy = work / src.name
    shutil.copy(src, copy)
    profile = work / 'profile'
    basic = profile / 'user' / 'basic' / 'Standard'
    basic.mkdir(parents=True)
    (basic / 'Module1.xba').write_text(MACRO)
    (basic / 'script.xlb').write_text(SCRIPT_XLB)
    (basic / 'dialog.xlb').write_text(SCRIPT_XLB.replace('script:', 'dialog:').replace('<library:element library:name="Module1"/>', ''))
    (profile / 'user' / 'basic' / 'script.xlc').write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE library:libraries PUBLIC "-//OpenOffice.org//DTD OfficeDocument 1.0//EN" "libraries.dtd">\n'
        '<library:libraries xmlns:library="http://openoffice.org/2000/library" xmlns:xlink="http://www.w3.org/1999/xlink">\n'
        ' <library:library library:name="Standard" xlink:href="$(USER)/basic/Standard/script.xlb/" xlink:type="simple" library:link="false"/>\n</library:libraries>\n')
    cmd = [soffice, f'-env:UserInstallation=file://{profile}', '--headless', '--norestore', '--nologo',
           'vnd.sun.star.script:Standard.Module1.RecalculateAndSave?language=Basic&location=application', str(copy)]
    env = dict(os.environ, SAL_USE_VCLPLUGIN='svp')
    subprocess.run(cmd, check=False, timeout=timeout, env=env, capture_output=True)
    return copy


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('file')
    ap.add_argument('--expect-income', type=float, default=24000)
    ap.add_argument('--expect-spent', type=float, default=10520)
    ap.add_argument('--timeout', type=int, default=120)
    ap.add_argument('--no-recalc', action='store_true', help='check the values already stored in the file')
    ap.add_argument('--recalc-script', help='use another recalculation script (e.g. one that works in a sandbox) instead of soffice directly')
    a = ap.parse_args()

    import openpyxl
    if a.no_recalc:
        path = Path(a.file)
    elif a.recalc_script:
        work = Path(tempfile.mkdtemp(prefix='xlsxcheck-'))
        path = work / Path(a.file).name
        shutil.copy(a.file, path)
        r = subprocess.run([sys.executable, a.recalc_script, str(path), str(a.timeout)], capture_output=True, text=True)
        print(r.stdout.strip()[:2000])
    else:
        path = recalc(Path(a.file), a.timeout)
    wb = openpyxl.load_workbook(path, data_only=True)
    errors, formulas = [], 0
    for ws in wb:
        for row in ws.iter_rows():
            for c in row:
                if isinstance(c.value, str) and c.value.strip() in ERRORS:
                    errors.append(f'{ws.title}!{c.coordinate} = {c.value}')
    wbf = openpyxl.load_workbook(path)
    for ws in wbf:
        for row in ws.iter_rows():
            formulas += sum(1 for c in row if isinstance(c.value, str) and c.value.startswith('='))

    d = wb['Dashboard']
    income, spent = d['C24'].value, d['D24'].value
    print(f'{formulas} formulas recalculated, {len(errors)} errors')
    print(f'Dashboard: income {income}, spent {spent}, saved {d["E24"].value}')
    ok = not errors
    for e in errors[:50]:
        print('  ' + e)
    if income is None or abs(float(income) - a.expect_income) > 0.005:
        print(f'  income {income} does not match the expected {a.expect_income}')
        ok = False
    if spent is None or abs(float(spent) - a.expect_spent) > 0.005:
        print(f'  spent {spent} does not match the expected {a.expect_spent}')
        ok = False
    print('Export check passed' if ok else 'Export check FAILED')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
