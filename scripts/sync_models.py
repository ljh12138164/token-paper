"""Collect public metadata. Only the separate publish step holds a write credential."""
import concurrent.futures
import json
import http.client
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

def fetch(url, data=None):
    headers = {'User-Agent':'TokenPaper-Catalog/1.0'}
    if data is not None:
        headers.update({'Authorization':'Bearer '+os.environ['CATALOG_SYNC_KEY'],'Content-Type':'application/json'})
        data = json.dumps(data).encode()
    for attempt in range(3):
        try:
            with urlopen(Request(url,data=data,headers=headers),timeout=90) as r:
                return r.read().decode()
        except HTTPError as e:
            if data is not None:
                raise RuntimeError('Sync failed: '+str(e.code)+' '+e.read(240).decode()) from None
            if e.code < 500 and e.code != 429: raise
            if attempt==2: raise
        except OSError:
            if attempt==2 or data is not None: raise
        time.sleep(3)

def gpt():
    root='https://developers.openai.com/api/docs/models'
    page=fetch(root+'.md').split('## Featured models')[1].split('\n## ')[0]
    ids=list(dict.fromkeys(re.findall(r'/models/(gpt-\d+(?:\.\d+)?-[a-z0-9-]+)\.md',page)))
    if not 1<=len(ids)<=20: raise ValueError('Check OpenAI featured catalog format')
    encoding=fetch('https://developers.openai.com/api/docs/tokenizer')
    rows=[]
    for name in ids:
        if not re.fullmatch(r'gpt-6(?:\.\d+)?-(?:astra|sol|terra|luna)',name) or 'GPT-6.x' not in encoding:
            print('::warning::Unverified encoding, review '+name)
            continue
        doc=fetch(root+'/'+name+'.md').replace(',','')
        if 'Model ID: '+chr(96)+name+chr(96) not in doc: raise ValueError(name)
        row=dict(id=name,contextWindow=int(re.search(r'(\d+) context window',doc)[1]),maxOutput=int(re.search(r'(\d+) max output tokens',doc)[1]))
        ceiling=re.search(r'Maximum input tokens: (\d+)',doc)
        if ceiling: row['maxInput']=int(ceiling[1])
        rows.append(row)
    if not rows: raise ValueError('No approved GPT families')
    return rows

def deepseek():
    text=' '.join(re.sub('<[^>]+>',' ',fetch('https://api-docs.deepseek.com/quick_start/pricing/')).split())
    flash,pro=re.search(r'MODEL VERSION (DeepSeek-V[\d.]+-Flash(?:-\d+)?) (DeepSeek-V[\d.]+-Pro(?:-\d+)?) ',text).groups()
    window,output=re.search(r'CONTEXT LENGTH (\d+)M MAX OUTPUT MAXIMUM: (\d+)K',text).groups()
    rows=[]
    for name,repo in [('deepseek-flash',flash),('deepseek-v4-pro',pro)]:
        try: meta=json.loads(fetch('https://huggingface.co/api/models/deepseek-ai/'+repo))
        except HTTPError as e:
            if repo!='DeepSeek-V4-Pro-0813' or e.code not in (401,404): raise
            repo='DeepSeek-V4-Pro'
            meta=json.loads(fetch('https://huggingface.co/api/models/deepseek-ai/'+repo))
        sha=meta['sha']
        if not re.fullmatch('[0-9a-f]{40}',sha): raise ValueError('Missing revision')
        with tempfile.TemporaryDirectory() as tmp:
            for file in ['tokenizer.json','tokenizer_config.json']:
                Path(tmp,file).write_text(fetch('https://huggingface.co/deepseek-ai/'+repo+'/resolve/'+sha+'/'+file),encoding='utf8')
            subprocess.run(['node','scripts/verify-vocab.cjs',tmp],check=True)
        rows.append(dict(id=name,repository=repo,revision=sha,contextWindow=int(window)*1000000,maxOutput=int(output)*1000))
    return rows

def collect():
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        a,b=pool.submit(gpt),pool.submit(deepseek)
        result={'gpt':a.result(),'deepseek':b.result()}
    Path('candidate.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    print(result)

def publish():
    root=os.environ['CATALOG_API']
    if root!='https://token-api.ljhboard.cn': raise ValueError('Check target')
    url=root+'/internal/sync'
    candidate=json.loads(Path('candidate.json').read_text())
    try:
        result=json.loads(fetch(url,candidate))
    except (http.client.RemoteDisconnected,TimeoutError,ConnectionResetError):
        time.sleep(10)
        result=json.loads(fetch(url,candidate))
    expected=result['catalog']
    print('Published revision',expected['updated'],'changed',result['changed'])
    for attempt in range(5):
        try:
            if json.loads(fetch(root+'/api/catalog'))==expected:
                if 'GITHUB_OUTPUT' in os.environ:
                    with open(os.environ['GITHUB_OUTPUT'],'a') as output:
                        print('revision='+expected['updated'],file=output)
                        print('month='+time.strftime('%Y-%m',time.gmtime()),file=output)
                print('Verified', {k:len(expected[k]) for k in ('gpt','deepseek','gemini')})
                return
        except (ValueError,OSError): pass
        time.sleep(18)
    if result.get('canRollback'): print(fetch(url,{'rollback':expected['updated']}))
    raise RuntimeError('Public catalog mismatch')

if __name__=='__main__':
    {'collect':collect,'publish':publish}[sys.argv[1]]()
