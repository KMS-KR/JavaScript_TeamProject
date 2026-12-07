// 지금 티빙 TOP 20 을 받아 server/tving-backup.json 에 저장합니다. (npm run tving:backup)
// 배포 서버는 해외에 있어 티빙 순위를 못 받으므로, 한국에 있는 PC 에서 실행한 뒤 커밋합니다.
const fs = require('fs/promises');
const { parseTving, TVING_URL, TVING_BACKUP, USER_AGENT } = require('../server/api_top10');

async function main() {
    const res = await fetch(TVING_URL, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { items } = parseTving(await res.text());
    await fs.writeFile(TVING_BACKUP, JSON.stringify({ fetchedAt: new Date().toISOString(), items }, null, 2) + '\n');
    console.log(`티빙 예비 순위 ${items.length}개를 저장했어요. 1위: ${items[0].title}`);
}

main().catch(e => {
    console.error('티빙 예비 순위를 저장하지 못했어요:', e.message);
    process.exitCode = 1;
});
