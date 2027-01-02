"""收窄人物：按行删掉一列，后面的像素左移。用法：slim.py <id> 行范围:列 [行范围:列 ...]，列从 0 数，例如 slim.py ff 17-33:9"""
import sys
from pathlib import Path

f = Path(__file__).parent / 'people' / f'{sys.argv[1]}.txt'
lines = f.read_text(encoding='utf-8').splitlines()
cut = {}
for item in sys.argv[2:]:
    rows, col = item.split(':')
    a, _, b = rows.partition('-')
    for y in range(int(a), int(b or a) + 1):
        cut[y] = int(col)
for i, line in enumerate(lines):
    if i <= lines.index('图'):
        continue
    c = line.split()
    if len(c) == 3 and c[2].isdigit() and int(c[2]) in cut:
        k = cut[int(c[2])]
        lines[i] = '   '.join([c[0][:k] + c[0][k + 1:] + '.', c[1][:k] + c[1][k + 1:] + '.', c[2]])
f.write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
