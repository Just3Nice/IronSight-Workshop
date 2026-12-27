"""Browser regression tests. Usage: python dev/lab/tests/run.py --editors <private Editors.zip>"""
import argparse
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import smoke
import probe
import cattest
import shelftest

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--editors',type=Path,required=True)
    parser.add_argument('--only',nargs='+')
    args=parser.parse_args()
    if not __debug__:sys.exit('Run Python without -O')
    with sync_playwright() as pw:
        browser=smoke.browser_from(pw)
        try:
            print('Chromium',browser.version,flush=True)
            smoke.make(browser,args.editors.resolve())
            for name in args.only or ['original','smoke','skin','gestures','render','transfer','assembly','fitting_ui','catalog','shelf','map','geometry','map_ui','map_audit']:
                if name=='smoke':smoke.run(browser)
                elif name=='original':
                    import before
                    before.check(browser,args.editors)
                    before.check_map(browser,args.editors)
                elif name=='fitting_ui':
                    import fitting_ui
                    fitting_ui.run(browser)
                elif name=='map_audit':
                    import map_audit
                    map_audit.run(browser)
                elif name=='map_ui':
                    import map_ui
                    map_ui.run(browser)
                elif name=='shelf':
                    for kind in ['skin','map']:shelftest.run(browser,kind)
                elif name=='catalog':
                    for kind in ['skin','map']:cattest.check(browser,kind,kind=='map')
                else:probe.verify(browser,name)
        finally:browser.close()
    print('PASS all requested suites')

if __name__=='__main__':main()
