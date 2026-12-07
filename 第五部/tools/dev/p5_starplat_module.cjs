// 两部复用同一组动作合同，避免验收标准分叉；第五部使用自己的页面、引擎和正式训练场。
'use strict';
require('../../../第四部/tools/dev/p4_starplat_module.cjs').run(5).catch(error => {
  console.error(error); process.exitCode = 1;
});
