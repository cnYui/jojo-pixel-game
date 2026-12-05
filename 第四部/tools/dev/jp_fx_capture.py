"""复用同一条件截图器，确保第三、四、五部对照没有夹具差异。"""
import importlib.util
from pathlib import Path
import sys

path=Path(__file__).resolve().parents[3]/'tools/dev/jp_fx_capture.py'
spec=importlib.util.spec_from_file_location('jp_fx_capture',path)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
if __name__=='__main__':
    raise SystemExit(module.main(['--part','4',*sys.argv[1:]]))
