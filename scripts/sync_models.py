"""Collect public metadata. Only the separate publish step holds a write credential."""
import concurrent.futures
import http.client
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

HF_HOSTS = ('https://hf-mirror.com', 'https://huggingface.co')

OPEN_MODEL_SPECS = [
    {
        'id': 'qwen-3.5',
        'provider': 'qwen',
        'label': 'Qwen 3.5 (397B)',
        'repository': 'Qwen/Qwen3.5-397B-A17B',
        'contextWindow': 262_144,
        'maxOutput': 65_536
    },
    {
        'id': 'glm-5',
        'provider': 'glm',
        'label': 'GLM 5',
        'repository': 'zai-org/GLM-5',
        'contextWindow': 200_000,
        'maxOutput': 65_536
    },
    {
        'id': 'kimi-k3',
        'provider': 'kimi',
        'label': 'Kimi K3',
        'repository': 'Xenova/Kimi-K3-tokenizer',
        'contextWindow': 256_000,
        'maxOutput': 65_536
    }
]


def fetch(url, data=None, timeout=90):
    headers = {'User-Agent': 'TokenPaper-Catalog/1.0'}
    if data is not None:
        headers.update({
            'Authorization': 'Bearer ' + os.environ['CATALOG_SYNC_KEY'],
            'Content-Type': 'application/json'
        })
        data = json.dumps(data).encode()
    for attempt in range(3):
        try:
            with urlopen(Request(url, data=data, headers=headers), timeout=timeout) as r:
                return r.read().decode()
        except HTTPError as e:
            if data is not None:
                raise RuntimeError('Sync failed: ' + str(e.code) + ' ' + e.read(240).decode()) from None
            if e.code < 500 and e.code != 429:
                raise
            if attempt == 2:
                raise
        except OSError:
            if attempt == 2 or data is not None:
                raise
        time.sleep(3)


def fetch_hf(path):
    last_error = None
    for host in HF_HOSTS:
        try:
            return fetch(host + path, timeout=60)
        except Exception as e:
            last_error = e
    raise last_error


def verify_openai_gpt6_encoding():
    """Verify directly from OpenAI's tokenizer bundle whether GPT-6.x maps to o200k_base."""
    html = fetch('https://developers.openai.com/api/docs/tokenizer')
    match = re.search(r'component-url="([^"]*[Tt]okenizer[^"]*)"', html)
    if match:
        js = fetch('https://developers.openai.com' + match.group(1))
        if re.search(r"value:\s*[`'\"]o200k_base[`'\"],\s*label:\s*[`'\"][^`'\"]*GPT-6\.x", js):
            return True
    return False


def gpt():
    root = 'https://developers.openai.com/api/docs/models'
    page = fetch(root + '.md').split('## Featured models')[1].split('\n## ')[0]
    ids = list(dict.fromkeys(re.findall(r'/models/(gpt-\d+(?:\.\d+)?-[a-z0-9-]+)\.md', page)))
    if not 1 <= len(ids) <= 24:
        raise ValueError('Check OpenAI featured catalog format')
    verified_o200k = verify_openai_gpt6_encoding()
    if verified_o200k:
        subprocess.run(['node', 'scripts/verify-gpt-encoding.mjs'], check=True)
    rows = []
    unverified = []
    for name in ids:
        if not re.fullmatch(r'gpt-6(?:\.\d+)?-(?:astra|sol|terra|luna)', name) or not verified_o200k:
            reason = (
                'GPT-6.x o200k_base mapping not confirmed in official bundle'
                if not verified_o200k
                else 'New model family requires manual tokenizer verification'
            )
            print('::warning::Unverified encoding, review ' + name)
            unverified.append({
                'provider': 'gpt',
                'id': name,
                'reason': reason,
                'source': root + '/' + name + '.md'
            })
            continue
        doc = fetch(root + '/' + name + '.md').replace(',', '')
        if 'Model ID: ' + chr(96) + name + chr(96) not in doc:
            raise ValueError(name)
        row = dict(
            id=name,
            contextWindow=int(re.search(r'(\d+) context window', doc)[1]),
            maxOutput=int(re.search(r'(\d+) max output tokens', doc)[1]),
            encoding='o200k_base',
            encodingVerified=True
        )
        ceiling = re.search(r'Maximum input tokens: (\d+)', doc)
        if ceiling:
            row['maxInput'] = int(ceiling[1])
        rows.append(row)
    if not rows:
        raise ValueError('No approved GPT families')
    return rows, unverified


def deepseek():
    text = ' '.join(re.sub('<[^>]+>', ' ', fetch('https://api-docs.deepseek.com/quick_start/pricing/')).split())
    flash, pro = re.search(r'MODEL VERSION (DeepSeek-V[\d.]+-Flash(?:-\d+)?) (DeepSeek-V[\d.]+-Pro(?:-\d+)?) ', text).groups()
    window, output = re.search(r'CONTEXT LENGTH (\d+)M MAX OUTPUT MAXIMUM: (\d+)K', text).groups()
    rows = []
    unverified = []
    for name, repo in [('deepseek-flash', flash), ('deepseek-v4-pro', pro)]:
        try:
            meta = json.loads(fetch_hf('/api/models/deepseek-ai/' + repo))
        except HTTPError as e:
            if repo != 'DeepSeek-V4-Pro-0813' or e.code not in (401, 404):
                raise
            repo = 'DeepSeek-V4-Pro'
            meta = json.loads(fetch_hf('/api/models/deepseek-ai/' + repo))
        sha = meta['sha']
        if not re.fullmatch('[0-9a-f]{40}', sha):
            raise ValueError('Missing revision')
        with tempfile.TemporaryDirectory() as tmp:
            for file in ['tokenizer.json', 'tokenizer_config.json']:
                Path(tmp, file).write_text(
                    fetch_hf('/deepseek-ai/' + repo + '/resolve/' + sha + '/' + file),
                    encoding='utf8'
                )
            subprocess.run(['node', 'scripts/verify-vocab.cjs', tmp], check=True)
        rows.append(dict(
            id=name,
            repository=repo,
            revision=sha,
            contextWindow=int(window) * 1000000,
            maxOutput=int(output) * 1000
        ))
    return rows, unverified


def extra_open_models():
    """Verify open-weight Hugging Face tokenizers (Qwen, GLM, Kimi) without blocking core sync."""
    rows = []
    unverified = []
    for spec in OPEN_MODEL_SPECS:
        repo = spec['repository']
        try:
            meta = json.loads(fetch_hf('/api/models/' + repo))
            sha = meta['sha']
            if not re.fullmatch('[0-9a-f]{40}', sha):
                raise ValueError('Missing revision for ' + repo)
            with tempfile.TemporaryDirectory() as tmp:
                for file in ['tokenizer.json', 'tokenizer_config.json']:
                    Path(tmp, file).write_text(
                        fetch_hf('/' + repo + '/resolve/' + sha + '/' + file),
                        encoding='utf8'
                    )
                subprocess.run(['node', 'scripts/verify-vocab.cjs', '--generic', tmp], check=True)
            rows.append({
                'id': spec['id'],
                'provider': spec['provider'],
                'label': spec['label'],
                'repository': repo,
                'revision': sha,
                'contextWindow': spec['contextWindow'],
                'maxOutput': spec['maxOutput']
            })
        except Exception as e:
            print('::warning::Skipping open model ' + spec['id'] + ': ' + str(e))
            unverified.append({
                'provider': spec['provider'],
                'id': spec['id'],
                'reason': 'Tokenizer verification failed: ' + str(e)[:120],
                'source': 'https://huggingface.co/' + repo
            })
    return rows, unverified


def write_summary(result, unverified):
    Path('pending-review.json').write_text(
        json.dumps({'unverified': unverified}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf8'
    )
    summary_path = os.environ.get('GITHUB_STEP_SUMMARY')
    if not summary_path:
        return
    lines = ['## Token Paper 模型同步摘要', '']
    lines.append(f"- 已核验 GPT：{len(result['gpt'])} 项（o200k_base 官方映射校验通过）")
    lines.append(f"- 已核验 DeepSeek：{len(result['deepseek'])} 项")
    lines.append(f"- 已核验开源词表（Qwen/GLM/Kimi）：{len(result.get('extra', []))} 项")
    if unverified:
        lines.extend(['', '### 待人工审核的新模型 / 异常项', '', '| 厂商 | 模型 | 原因 | 来源 |', '|---|---|---|---|'])
        for item in unverified:
            lines.append(f"| {item['provider']} | `{item['id']}` | {item['reason']} | {item['source']} |")
    else:
        lines.append('- 待人工审核：0 项')
    with open(summary_path, 'a', encoding='utf8') as fh:
        fh.write('\n'.join(lines) + '\n')


def collect():
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        a = pool.submit(gpt)
        b = pool.submit(deepseek)
        c = pool.submit(extra_open_models)
        gpt_rows, gpt_pending = a.result()
        ds_rows, ds_pending = b.result()
        extra_rows, extra_pending = c.result()
    unverified = gpt_pending + ds_pending + extra_pending
    result = {'gpt': gpt_rows, 'deepseek': ds_rows}
    if extra_rows:
        result['extra'] = extra_rows
    if unverified:
        result['unverified'] = unverified
    Path('candidate.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf8')
    write_summary(result, unverified)
    print(result)


def publish():
    root = os.environ['CATALOG_API']
    if root != 'https://token-api.ljhboard.cn':
        raise ValueError('Check target')
    url = root + '/internal/sync'
    candidate = json.loads(Path('candidate.json').read_text(encoding='utf8'))
    try:
        result = json.loads(fetch(url, candidate))
    except (http.client.RemoteDisconnected, TimeoutError, ConnectionResetError):
        time.sleep(10)
        result = json.loads(fetch(url, candidate))
    expected = result['catalog']
    print('Published revision', expected['updated'], 'changed', result['changed'])
    for _ in range(5):
        try:
            if json.loads(fetch(root + '/api/catalog')) == expected:
                if 'GITHUB_OUTPUT' in os.environ:
                    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf8') as output:
                        print('revision=' + expected['updated'], file=output)
                        print('month=' + time.strftime('%Y-%m', time.gmtime()), file=output)
                print('Verified', {k: len(expected[k]) for k in ('gpt', 'deepseek', 'gemini')})
                return
        except (ValueError, OSError):
            pass
        time.sleep(18)
    if result.get('canRollback'):
        print(fetch(url, {'rollback': expected['updated']}))
    raise RuntimeError('Public catalog mismatch')


if __name__ == '__main__':
    {'collect': collect, 'publish': publish}[sys.argv[1]]()
