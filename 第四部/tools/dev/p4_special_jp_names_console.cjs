// 旧页面测试未检查 warning；统一从浏览器入口旁听，避免将画布警告漏报为通过。
'use strict';
const fs = require('node:fs');
const {chromium} = require('playwright');
const seen = new WeakSet(), messages = [];
function observe(page) {
  if (seen.has(page)) return;
  seen.add(page);
  // 多部同时验收时资源解码会争用 CPU；仍等待真实页面就绪，不放宽游戏判据。
  page.setDefaultNavigationTimeout(120000);
  page.setDefaultTimeout(120000);
  page.on('console',m => {
    if (m.type() === 'warning' || m.type() === 'error') messages.push({type:m.type(),text:m.text()});
  });
  page.on('pageerror',e => messages.push({type:'pageerror',text:e.message}));
}
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  const newContext = browser.newContext.bind(browser), newPage = browser.newPage.bind(browser);
  browser.newContext = async (...args) => {
    const context = await newContext(...args); context.on('page',observe); return context;
  };
  browser.newPage = async (...args) => { const page = await newPage(...args); observe(page); return page; };
  return browser;
};
process.on('exit',() => {
  if (process.env.JP_NAMES_CONSOLE_OUT) fs.writeFileSync(process.env.JP_NAMES_CONSOLE_OUT,JSON.stringify(messages,null,2));
  if (messages.length) { console.error('页面 warning/error',messages); process.exitCode = 1; }
});
