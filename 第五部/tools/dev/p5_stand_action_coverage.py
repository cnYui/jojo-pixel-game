"""复用共享检查入口，第五部独立核对调用动作。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools/dev/full'))
from test_stand_action_coverage import main

if __name__ == '__main__':
    raise SystemExit(main(5))
