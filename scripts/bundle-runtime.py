"""Bundle the installed Node runtime and its dylibs. No external package download."""
from pathlib import Path
import shutil,subprocess,plistlib
root=Path(__file__).resolve().parents[1]; workspace=root.parent
app=workspace/'outputs/Steady.app'; resources=app/'Contents/Resources'; runtime=resources/'runtime'
runtime.mkdir(parents=True,exist_ok=True)
for name in ['server.mjs','focus-service.mjs','focus-store.mjs','package.json']:
 shutil.copy2(root/name,runtime/name)
shutil.copytree(root/'dist',runtime/'dist',dirs_exist_ok=True)
shutil.copy2(root/'scripts/start-bundled.sh',runtime/'start-local.sh')
(runtime/'bin').mkdir(exist_ok=True); (runtime/'lib').mkdir(exist_ok=True)
node=Path(shutil.which('node')).resolve(); shutil.copy2(node,runtime/'bin/node')
queue=[(node,runtime/'bin/node')];seen=set()
while queue:
 source,dest=queue.pop(0)
 if source in seen:continue
 seen.add(source)
 deps=subprocess.check_output(['otool','-L',str(source)],text=True).splitlines()[1:]
 for line in deps:
  dep=line.strip().split(' (')[0]
  if not dep.startswith('/opt/homebrew/'):continue
  original=Path(dep); target=runtime/'lib'/original.name
  if not target.exists():shutil.copy2(original,target)
  queue.append((original.resolve(),target))
  relative='@loader_path/'+('../lib/' if dest.parent.name=='bin' else '')+original.name
  subprocess.run(['install_name_tool','-change',dep,relative,str(dest)],check=True,capture_output=True)
 if dest.parent.name=='lib':subprocess.run(['install_name_tool','-id','@loader_path/'+dest.name,str(dest)],check=True,capture_output=True)
for target in [*(runtime/'lib').iterdir(),runtime/'bin/node']:
 subprocess.run(['codesign','--force','--sign','-',str(target)],check=True,capture_output=True)
subprocess.run(['ditto',str(workspace/'work/ollama-runtime/Ollama.app/Contents/Resources'),str(runtime/'ollama')],check=True)
shutil.copytree(workspace/'outputs/Steady Focus 0.2.app',resources/'Steady Focus.app',dirs_exist_ok=True)
shutil.copy2(root/'native/assets/SteadyAzan.wav',resources/'SteadyAzan.wav')
info=app/'Contents/Info.plist'
with info.open('rb') as f:p=plistlib.load(f)
p.pop('SteadyStartScript',None);p.pop('SteadyFocusApp',None);p['CFBundleVersion']='4';p['CFBundleShortVersionString']='0.3'
with info.open('wb') as f:plistlib.dump(p,f)
subprocess.run(['codesign','--force','--deep','--sign','-',str(app)],check=True)
subprocess.run([str(runtime/'bin/node'),'--version'],check=True)
print(app)
