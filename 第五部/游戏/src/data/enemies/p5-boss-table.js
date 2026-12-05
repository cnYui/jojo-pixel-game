// 第五部章节 Boss 的血量、阶段阈值、招式组合和出招间隔；出招逻辑在 story/p5_boss.js，这个文件排在它后面加载。
'use strict';
(function () {
  const B=window.G.P5.boss;
  B.table={
    b_p5_ch2_2:[900,[.5],['blink','jab','zones']],
    b_p5_ch3_2:[950,[.5],['jab','dash','grab']],
    b_p5_ch3_3:[1100,[.5],['shot','zones','sweep']],
    b_p5_ch4_1:[1125,[.5],['jab','rain','dash']],
    b_p5_ch4_3:[1150,[.5],['blink','zones','shot']],
    b_p5_ch5_2:[1175,[.6,.3],['jab','zones','rain']],
    b_p5_ch5_3:[1200,[.5],['grab','sweep','shot']],
    b_p5_ch6_2:[1250,[.6,.3],['zones','blink','jab']],
    b_p5_ch6_3:[1300,[.6,.3],['dash','shot','sweep']],
    b_p5_ch7_2:[1450,[.5],['blink','jab','dash']],
    b_p5_ch7_3:[1500,[.75],['shot','zones','sweep']],
    b_p5_ch7_4:[1550,[.7],['blink','dash','sweep']],
    b_p5_ch8_2:[1600,[.6,.3],['blink','rain','grab']],
    b_p5_final_1:[1650,[.5],['rain','shot','zones']],
    b_p5_final_2:[1700,[.5],['blink','jab','dash']],
    b_p5_final_5:[1800,[.66,.33],['blink','grab','sweep']],
  };
  B.intervals=[2.4,1.9,1.5];
  // 镜中人的正式场景已用8/7.5秒覆盖；备用表保持一致，防止独立夹具误禁用首阶段。
  B.tunedIntervals={b_p5_ch3_2:[4.8,4],b_p5_ch3_3:[5.2,4.6],b_p5_ch4_1:[5.2,4.6],b_p5_ch4_3:[8,7.5]};
})();
