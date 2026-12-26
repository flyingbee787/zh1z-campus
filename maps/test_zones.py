"""Optional integration test. Requires a maintainer's Web master and the matching packs."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent


def fixture(folder):
    import bpy
    for key in ['badminton', 'peacock']:
        bpy.ops.wm.open_mainfile(filepath=str(folder / (key+'.blend')), load_ui=False, use_scripts=False)
        assert not bpy.utils.blend_paths() and not bpy.data.images and not bpy.data.texts
        edit = bpy.data.collections['01 编辑']
        original = edit.objects[0]
        original.location.x += .05
        if key == 'badminton':
            obj = edit.objects[-1]
            edit.objects.unlink(obj)
            bpy.data.collections['04 申请删除'].objects.link(obj)
            bpy.ops.mesh.primitive_cube_add(size=.2, location=bpy.context.scene.cursor.location)
            cube = bpy.context.object
            for c in list(cube.users_collection):
                c.objects.unlink(cube)
            bpy.data.collections['03 新增'].objects.link(cube)
            cube.name = 'badminton_test'
            cube.data.materials.append(bpy.data.materials.new('badminton_test_mat'))
            cube['collision'] = 'visual-only'
        else:
            original.data.vertices[0].co.x += .02
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / (key+'-edit.blend')), compress=True)
    bpy.data.collections['02 参考（锁定）'].objects[0].location.x += .3
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'ref.blend'), compress=True)


def compare(folder, master):
    import bpy
    sys.path.insert(0, str(HERE))
    import zone
    def snapshot(path):
        bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
        result = {}
        for o in bpy.context.scene.objects:
            if o.type == 'MESH':
                result[o.name] = (zone.signature(o, True), zone.modifiers(o))
            else:
                result[o.name] = str(o.matrix_world)
        return result
    a, b = snapshot(master), snapshot(folder / 'two.blend')
    changed = {n for n in a.keys() | b.keys() if a.get(n) != b.get(n)}
    expected = set()
    for name in ['one','two']:
        expected.update(json.loads((folder/(name+'.merge.json')).read_bytes())['changes'])
    assert changed == expected and len(changed) == 4, (changed ^ expected, expected)
    assert bpy.data.objects['badminton_test']['collision'] == 'visual-only'
    print('PASS', len(a), 'objects checked, exactly four changes')


def test(folder, master, packs):
    sha = hashlib.sha256(master.read_bytes()).hexdigest()
    def blender(op):
        subprocess.run([os.environ['BLENDER'], '-b','--factory-startup','--disable-autoexec',
                        '-t','4','--python-exit-code','1','-P',str(HERE/'test_zones.py'),
                        '--',op,str(folder),str(master)], check=True)
    def run(key, file, *args, error=None):
        op = 'merge' if args else 'check'
        result = subprocess.run([sys.executable, '-X', 'utf8', HERE/'zone.py', op, packs/(key+'.zip'), folder/file, *args],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if error:
            assert result.returncode and error.encode() in result.stdout, result.stdout.decode(errors='replace')
        elif result.returncode:
            raise RuntimeError(result.stdout.decode(errors='replace'))
    for key in ['badminton','peacock']:
        with zipfile.ZipFile(packs/(key+'.zip')) as z:
            (folder/(key+'.blend')).write_bytes(z.read(key+'.blend'))
    blender('fixture')
    run('peacock','ref.blend',error='参考对象被改动')
    one, two = folder/'one.blend', folder/'two.blend'
    run('badminton','badminton-edit.blend',master,one,error='请先审核删除请求')
    assert not one.exists()
    run('badminton','badminton-edit.blend',master,one,'--approve-deletions')
    run('peacock','peacock-edit.blend',one,two)
    run('peacock','peacock-edit.blend',two,folder/'conflict.blend',error='母版冲突')
    assert not (folder/'conflict.blend').exists()
    assert 'badminton_test' in json.loads((folder / 'one.merge.json').read_bytes())['review']
    assert hashlib.sha256(master.read_bytes()).hexdigest() == sha
    blender('compare')


if __name__ == '__main__':
    if '--' in sys.argv:
        op, folder, master = sys.argv[sys.argv.index('--')+1:]
        if op == 'fixture':
            fixture(Path(folder))
        else:
            compare(Path(folder),Path(master))
    else:
        with tempfile.TemporaryDirectory() as tmp:
            test(Path(tmp),Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
