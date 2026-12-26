"""Audit maintainer-generated kits against their source master with Blender."""
from pathlib import Path
import sys
import json
import zipfile
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
import zone

zone.bpy = bpy


def snapshot(obj):
    data = zone.buffers(obj.data)
    return ([zone.digest(a.tobytes()) for a in data[:-1]],
            {k: zone.digest(a.tobytes()) for k, a in data[-1].items()},
            list(obj.data.materials.keys()), obj.matrix_world.copy())


def audit(master, packs, folder, keys):
    bpy.ops.wm.open_mainfile(filepath=str(master), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    owners = zone.ownership(scene.objects)
    source = {n: snapshot(scene.objects[n]) for n in owners if owners[n] in keys}
    sha = zone.digest(master.read_bytes())
    seen = set()
    for key in keys:
        path = folder / (key + '.blend')
        if packs.joinpath(key + '.zip').exists():
            with zipfile.ZipFile(packs / (key + '.zip')) as z:
                assert set(z.namelist()) == {path.name, key + '.json', 'GUIDE.md'}
                assert z.read('GUIDE.md') == (HERE / 'GUIDE.md').read_bytes()
                path.write_bytes(z.read(path.name))
                meta = json.loads(z.read(key + '.json'))
        else:
            path = packs / path.name
            meta = json.loads(path.with_suffix('.json').read_bytes())
        assert meta['kit'] == zone.digest(path.read_bytes()) and meta['master'] == sha
        assert meta['zone'] == key and set(meta['original']) == {n for n in owners if owners[n] == key}
        patch = folder / 'changes.json'
        zone.inspect_file(path, meta, patch)
        assert not json.loads(patch.read_bytes()), key
        assert not bpy.utils.blend_paths() and not bpy.data.images
        scene = bpy.context.scene
        assert set(scene.objects.keys()) == set(meta['objects'])
        for n in meta['original']:
            obj = scene.objects[n]
            assert not obj.hide_select and obj.data.users == 1
            before, after = source[n], snapshot(obj)
            assert before[:3] == after[:3], (n, before[:3], after[:3])
            assert max(abs(x) for row in before[3]-after[3] for x in row) < 0.0001, n
            assert n not in seen
            seen.add(n)
        print('PASS', key, len(meta['original']), flush=True)
    assert seen == set(source)
    print('PASS total', len(seen), flush=True)


if __name__ == '__main__':
    master, packs, *keys = sys.argv[sys.argv.index('--') + 1:]
    with tempfile.TemporaryDirectory() as tmp:
        audit(Path(master).resolve(), Path(packs).resolve(), Path(tmp), keys or list(zone.ZONES))
