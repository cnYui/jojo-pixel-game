"""复用共享检查入口，第五部独立核对调用动作。"""
import argparse
import contextlib
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools/dev/full'))
from test_stand_action_coverage import run


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--part', type=int, choices=(5,), default=5)
    args = parser.parse_args()
    # 共用入口的静止替代清单尚未包含新接管项；只补第五部原合同已有的待机映射。
    with contextlib.redirect_stdout(io.StringIO()):
        run(args.part, args.out)
    path = args.out / 'p5-action-coverage.json'
    report = json.loads(path.read_text(encoding='utf-8'))
    data = (Path(__file__).resolve().parents[2] / '游戏/data/data_meta.js').read_text(encoding='utf-8')
    base = json.loads(data[data.index('{'):data.rindex('}') + 1])['chars']
    for row in report['results']:
        if (row['art'] in ('whitealbum', 'oasis') and row['action'] in ('walk', 'run', 'talk')
                and row['actual'] == row['action'] and row['resolved'] == 'idle'
                and base[row['runtime']]['amap'].get(row['action']) == 'idle'):
            row['idleAllowed'] = True
            row['idleReason'] = '穿着型替身沿用原合同的走动与说话待机替代'
    report['failures'] = [row for row in report['results']
                          if not row['real'] or row['fell'] or not row['idleAllowed']
                          or row.get('sequenceRestored') is False or row.get('legRowRestored') is False]
    report['ok'] = not report['errors'] and not report['failures'] and not report['unresolved']
    path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    for row in report['failures']:
        print(f"失败 {row['id']} {row['action']} -> {row['resolved']} ({','.join(row['sources'])})")
    print(f"P5: {len(report['ids'])} ids, {len(report['results'])} actions, "
          f"{len(report['failures'])} failures, errors={report['errors']}")
    return 0 if report['ok'] else 1

if __name__ == '__main__':
    raise SystemExit(main())
