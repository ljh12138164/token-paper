"""Keep one independently readable, validated catalog per month."""
import json
import os
from pathlib import Path
from datetime import datetime, timezone
from urllib.request import urlopen

now = datetime.now(timezone.utc)
target = Path('history', now.strftime('%Y-%m.json'))
if target.exists():
    raise SystemExit(0)
with urlopen('https://token-api.ljhboard.cn/api/catalog', timeout=20) as response:
    snapshot = json.load(response)
if snapshot['updated'] != os.environ['VERIFIED_REVISION']:
    raise ValueError('Revision changed during archive')
report = {
    'verified': now.date().isoformat(),
    'sources': [
        'https://developers.openai.com/api/docs/models.md',
        'https://api-docs.deepseek.com/quick_start/pricing/',
        'https://ai.google.dev/api/models'
    ],
    'catalog': snapshot
}
target.parent.mkdir(exist_ok=True)
target.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
