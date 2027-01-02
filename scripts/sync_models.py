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


def _to_per_1m(raw):
    if raw is None or raw == '':
        return None
    try:
        v = float(raw)
    except (TypeError, ValueError):
        return None
    if v < 0:
        return None
    return round(v * 1_000_000.0, 6)


def _extract_vg_price_entry(item):
    p = item.get('pricing')
    if not isinstance(p, dict):
        return None
    base_in = _to_per_1m(p.get('input'))
    base_out = _to_per_1m(p.get('output'))
    if base_in is None or base_out is None:
        return None
    base_cache = _to_per_1m(p.get('input_cache_read'))
    base_cw = _to_per_1m(p.get('input_cache_write'))

    in_tiers = p.get('input_tiers') if isinstance(p.get('input_tiers'), list) else []
    out_tiers = p.get('output_tiers') if isinstance(p.get('output_tiers'), list) else []
    cr_tiers = p.get('input_cache_read_tiers') if isinstance(p.get('input_cache_read_tiers'), list) else []

    tiers = []
    if len(in_tiers) >= 2:
        for idx, it in enumerate(in_tiers[:6]):
            t_in = _to_per_1m(it.get('cost'))
            t_out = _to_per_1m(out_tiers[idx].get('cost')) if idx < len(out_tiers) else base_out
            t_cr = _to_per_1m(cr_tiers[idx].get('cost')) if idx < len(cr_tiers) else base_cache
            if t_in is None or t_out is None:
                continue
            raw_max = it.get('max')
            max_in = int(raw_max) - 1 if isinstance(raw_max, (int, float)) and raw_max > 1 else None
            if max_in is not None:
                label = f'短上下文 (≤{max_in // 1000}K)'
            else:
                raw_min = it.get('min')
                min_k = (int(raw_min) - 1) // 1000 if isinstance(raw_min, (int, float)) and raw_min > 1 else 0
                label = f'长上下文 (>{min_k}K)' if min_k > 0 else '长上下文'
            row = {'maxInput': max_in, 'label': label, 'input': t_in, 'output': t_out}
            if t_cr is not None:
                row['cache'] = t_cr
            tiers.append(row)

    if not tiers:
        row = {'maxInput': None, 'label': '标准价', 'input': base_in, 'output': base_out}
        if base_cache is not None:
            row['cache'] = base_cache
        tiers.append(row)

    entry = {
        'tiers': tiers,
        'sourceUrl': 'https://vercel.com/ai-gateway/models',
    }
    if base_cw is not None and base_in > 0:
        mult = round(base_cw / base_in, 2)
        if 1.01 <= mult <= 5.0:
            entry['cacheWriteMult'] = mult
    return entry


def vercel_gateway_catalog(gpt_rows, ds_rows):
    """Fetch zero-auth, zero-markup pricing & Claude catalog from Vercel AI Gateway."""
    try:
        raw = json.loads(fetch('https://ai-gateway.vercel.sh/v1/models', timeout=25))
    except Exception as e:
        print('::warning::Vercel AI Gateway sync skipped: ' + str(e))
        return [], {}

    items = raw.get('data') if isinstance(raw, dict) else []
    by_id = {
        m['id']: m
        for m in items
        if isinstance(m, dict) and isinstance(m.get('id'), str) and m.get('type') == 'language'
    }

    claude_rows = []
    claude_map = {}
    claude_re = re.compile(r'^anthropic/claude-(opus|sonnet|haiku|fable)-([5-9](?:\.\d+)?)$')
    for vg_id, m in sorted(by_id.items()):
        match = claude_re.match(vg_id)
        if not match:
            continue
        family, ver = match.groups()
        norm_id = f'claude-{family}-{ver.replace(".", "-")}'
        ctx = int(m.get('context_window') or 200_000)
        max_out = int(m.get('max_tokens') or 64_000)
        if ctx < 1 or ctx > 10_000_000:
            ctx = 200_000
        if max_out < 1 or max_out > ctx:
            max_out = min(64_000, ctx)
        claude_rows.append({
            'id': norm_id,
            'label': f'Claude {family.capitalize()} {ver}',
            'contextWindow': ctx,
            'maxOutput': max_out,
        })
        claude_map[norm_id] = vg_id

    pricing = {}

    def record(model_id, *vg_candidates):
        for vg_id in vg_candidates:
            m = by_id.get(vg_id)
            if not m:
                continue
            entry = _extract_vg_price_entry(m)
            if entry:
                pricing[model_id] = entry
                return

    for row in gpt_rows:
        record(row['id'], 'openai/' + row['id'])

    for row in ds_rows:
        repo_slug = row.get('repository', '').lower()
        if row['id'] == 'deepseek-flash':
            record('deepseek-flash', 'deepseek/' + repo_slug, 'deepseek/deepseek-v4.1-flash-1214', 'deepseek/deepseek-v4.1-flash')
        elif row['id'] == 'deepseek-v4-pro':
            record('deepseek-v4-pro', 'deepseek/' + repo_slug, 'deepseek/deepseek-v4-pro-0813', 'deepseek/deepseek-v4-pro')

    gemini_re = re.compile(r'^google/(gemini-(?:[3-9]\d*(?:\.\d+)?-(?:flash(?:-lite)?|pro|carbon|hydrogen|neon)(?:-preview)?|helium))$')
    for vg_id in sorted(by_id):
        m = gemini_re.match(vg_id)
        if m:
            record(m.group(1), vg_id)

    for cid, vg_id in claude_map.items():
        record(cid, vg_id)
    record('claude-opus-4-6', 'anthropic/claude-opus-4.6')
    record('claude-sonnet-4-6', 'anthropic/claude-sonnet-4.6')

    record('glm-5', 'zai/glm-5')
    record('kimi-k3', 'moonshotai/kimi-k3')

    return claude_rows[:20], pricing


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
    lines.append(f"- 自动同步 Claude 目录：{len(result.get('claude', []))} 项（零鉴权上游）")
    lines.append(f"- 自动同步实时价表：{len(result.get('pricing', {}))} 项（零加价上游）")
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
    claude_rows, live_pricing = vercel_gateway_catalog(gpt_rows, ds_rows)
    result = {'gpt': gpt_rows, 'deepseek': ds_rows}
    if extra_rows:
        result['extra'] = extra_rows
    if claude_rows:
        result['claude'] = claude_rows
    if live_pricing:
        result['pricing'] = live_pricing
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
