'use strict';
// .env 파일을 읽어 process.env 에 넣습니다. 서버 시작 때 server.js 가 한 번만 부릅니다.
// (API 키는 브라우저 코드에 두면 누구나 볼 수 있어서 .env 에만 두고 서버에서만 씁니다)
const fs = require('fs');

// 이 프로젝트에서 사용하는 단순 KEY=value .env 형식만 읽습니다.
// 이미 배포 환경에 설정된 환경변수는 덮어쓰지 않습니다. 실행 위치와 무관합니다.
function loadLocalEnv(filename) {
  let content;
  try { content = fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''); }
  catch (err) { if (err.code === 'ENOENT') return; throw err; }
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || Object.prototype.hasOwnProperty.call(process.env, match[1])) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '').trim();
    process.env[match[1]] = value;
  }
}

module.exports = { loadLocalEnv };
