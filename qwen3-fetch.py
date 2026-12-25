import hashlib, shutil, urllib.request as http
from pathlib import Path
root=Path('private/qwen3')
root.mkdir(exist_ok=True,parents=True)
base='https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/'
name='Qwen3-0.6B-Q8_0.gguf'
size=639446688
sha='9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'
if shutil.disk_usage(root).free<4_000_000_000: raise OSError('storage reserve')
license=root/'LICENSE'
if not license.exists(): license.write_bytes(http.urlopen(base+'LICENSE',timeout=45).read())
assert 'Apache License' in license.read_text() and 'Version 2.0' in license.read_text()
dest=root/name
tmp=root/'model.part'
if not dest.exists():
 start=tmp.stat().st_size if tmp.exists() else 0
 if start<size:
    with http.urlopen(http.Request(base+name,headers={'Range':f'bytes={start}-'}),timeout=120) as r:
        if r.status==206: assert r.headers['Content-Range'].startswith(f'bytes {start}-')
        with tmp.open('ab' if r.status==206 else 'wb') as f:
            while chunk:=r.read(1048576):
                f.write(chunk)
                if f.tell()>size: raise ValueError('size exceeded')
p=dest if dest.exists() else tmp
with p.open('rb') as f: assert p.stat().st_size==size and hashlib.file_digest(f,'sha256').hexdigest()==sha
if p==tmp: tmp.replace(dest)
print('Verified Q8_0',sha)
