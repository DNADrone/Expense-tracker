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

# LibreOffice profile setting: always recalculate Excel files when loading them (0 = always).
REGISTRY = """<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="ODFRecalcMode" oor:op="fuse"><value>0</value></prop></item>
</oor:items>
"""
ERRORS = ('#VALUE!', '#DIV/0!', '#REF!', '#NAME?', '#NULL!', '#NUM!', '#N/A')


def recalc(src: Path, timeout: int) -> Path:
    """Open the workbook in LibreOffice with recalculate-on-load switched on and save it again as .xlsx,
    so every formula's stored value is freshly computed. No macros, so nothing waits for a prompt."""
    soffice = shutil.which('soffice') or shutil.which('libreoffice')
    if not soffice:
        sys.exit('LibreOffice (soffice) is not installed')
    work = Path(tempfile.mkdtemp(prefix='xlsxcheck-'))
    profile = work / 'profile'
    (profile / 'user').mkdir(parents=True)
    (profile / 'user' / 'registrymodifications.xcu').write_text(REGISTRY)
    src_copy = work / 'in' / src.name
    src_copy.parent.mkdir()
    shutil.copy(src, src_copy)
    out_dir = work / 'out'
    cmd = [soffice, f'-env:UserInstallation=file://{profile}', '--headless', '--norestore', '--nologo',
           '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', str(out_dir), str(src_copy)]
    env = dict(os.environ, SAL_USE_VCLPLUGIN='svp')
    r = subprocess.run(cmd, timeout=timeout, env=env, capture_output=True, text=True)
    out = out_dir / src.name
    if not out.exists():
        sys.exit(f'LibreOffice did not convert the file:\n{r.stdout}\n{r.stderr}')
    return out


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
