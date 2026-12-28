import hashlib, json, os, sys
root=sys.argv[1]; files={}
for d,_,n in os.walk(root):
    for f in sorted(n):
        p=os.path.join(d,f); r=os.path.relpath(p,root)
        if r!='files.json' and not r.startswith('tests'+os.sep): files[r]=hashlib.sha256(open(p,'rb').read()).hexdigest()
json.dump({**json.load(open(root+'/build.json')),'files':dict(sorted(files.items()))},open(root+'/files.json','w'),indent=1)
print(len(files),'files', sum(os.path.getsize(os.path.join(root,f)) for f in files)//1024,'KB')
