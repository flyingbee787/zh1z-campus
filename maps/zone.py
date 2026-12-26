"""Blender 4.5 LTS. Export local kits, inspect submissions and merge into a copy."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ZONES = json.loads((HERE / "zones.json").read_bytes())
MEMBERS = json.loads((HERE / "members.json").read_bytes())
LEGACY = json.loads((HERE / "legacy.json").read_bytes())
EXCLUDED = {"摄影棚地面"}  # Render backdrop, outside the campus.


def owns(key, name):
    return name.startswith((*ZONES[key][1], key + "_")) or name in MEMBERS.get(key, ())


def ownership(objects):
    owners = {}
    for obj in objects:
        if obj.type != 'MESH' or obj.hide_render or obj.name in EXCLUDED:
            continue
        matches = [key for key in ZONES if owns(key, obj.name)]
        need(len(matches) == 1, f"{obj.name} 归属异常 {matches}")
        owners[obj.name] = matches[0]
    need(set(owners.values()) == set(ZONES), "分区为空")
    return owners


def modifiers(o):
    result = []
    for mod in o.modifiers:
        need(mod.type == 'BEVEL', o.name + " 请复核新增修改器")
        props = {}
        for prop in mod.bl_rna.properties:
            if prop.is_readonly or prop.type in {'POINTER', 'COLLECTION'}:
                continue
            value = getattr(mod, prop.identifier)
            props[prop.identifier] = list(value) if getattr(prop, 'is_array', False) else value
        result.append(props)
    return result


EDIT, REF, ADD, DROP = "01 编辑", "02 参考（锁定）", "03 新增", "04 申请删除"


def encoded(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def need(condition, msg):
    if not condition:
        raise ValueError(msg)


def rounded(values):
    return [round(float(x), 6) or 0 for x in values]


def bounds(objects):
    from mathutils import Vector
    pts = [o.matrix_world @ Vector(v) for o in objects for v in o.bound_box]
    return [[f(p[i] for p in pts) for i in range(3)] for f in (min, max)]


def geometry(o):
    m = o.data
    return dict(vertices=[rounded(v.co) for v in m.vertices],
                faces=[list(p.vertices) for p in m.polygons],
                smooth=[p.use_smooth for p in m.polygons],
                slots=[p.material_index for p in m.polygons],
                uv={l.name: [rounded(u.uv) for u in l.data] for l in m.uv_layers},
                transform=[rounded(row) for row in o.matrix_world])


def fingerprint(o):
    materials = [m.name if m else None for m in o.data.materials]
    return digest(encoded([geometry(o), materials, sorted((k, v.to_list() if hasattr(v,"to_list") else str(v)) for k, v in o.items()
                                                           if k != '_RNA_UI')]))


def mesh_from(name, data, materials):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(data["vertices"], [], data["faces"])
    for material in materials:
        mesh.materials.append(material)
    for p, smooth, index in zip(mesh.polygons, data["smooth"], data["slots"], strict=True):
        p.use_smooth = smooth
        p.material_index = index
    for key, values in data["uv"].items():
        layer = mesh.uv_layers.new(name=key, do_init=False)
        for u, uv in zip(layer.data, values, strict=True):
            u.uv = uv
    mesh.update()
    return mesh


def palette(obj):
    return {m.name: rounded(m.diffuse_color) for m in obj.data.materials if m}


def buffers(mesh):
    # Use Blender's bulk API for foliage and repeated furniture. No custom data,
    # scripts or links cross from the source scene into the blank kit.
    from array import array
    def read(items, attr, kind='i', size=1):
        data = array(kind, [0]) * (len(items) * size)
        items.foreach_get(attr, data)
        return data
    return (read(mesh.vertices, "co", "f", 3), read(mesh.loops, "vertex_index"),
            read(mesh.polygons, "loop_start"), read(mesh.polygons, "material_index"),
            read(mesh.polygons, "use_smooth", "b"),
            {uv.name: read(uv.data, "uv", "f", 2) for uv in mesh.uv_layers})


def kit_mesh(name, data, materials):
    coords, indices, starts, slots, smooth, uvs = data
    m = bpy.data.meshes.new(name)
    for mat in materials:
        m.materials.append(mat)
    m.vertices.add(len(coords) // 3)
    m.loops.add(len(indices))
    m.polygons.add(len(starts))
    m.vertices.foreach_set("co", coords)
    m.loops.foreach_set("vertex_index", indices)
    m.polygons.foreach_set("loop_start", starts)
    m.polygons.foreach_set("material_index", slots)
    m.polygons.foreach_set("use_smooth", smooth)
    for key, values in uvs.items():
        m.uv_layers.new(name=key, do_init=False).data.foreach_set("uv", values)
    m.update(calc_edges=True)
    return m


def signature(o, master=False, data=None):
    data = data or buffers(o.data)
    h = hashlib.sha256()
    for values in (*data[:-1], *data[-1].values()):
        h.update(len(values).to_bytes(8, "little"))
        h.update(values)
    props = sorted((k, v.to_list() if hasattr(v, 'to_list') else str(v))
                   for k, v in o.items() if k != '_RNA_UI') if master else []
    h.update(encoded([list(data[-1]), [rounded(row) for row in o.matrix_world],
                      [m.name if m else None for m in o.data.materials], props]))
    return h.hexdigest()


def make(master, key, dest):
    from mathutils import Vector
    title, _, refs = ZONES[key]
    bpy.ops.wm.open_mainfile(filepath=str(master), load_ui=False, use_scripts=False)
    owners = ownership(bpy.context.scene.objects)
    original, colors, records, bevels = {}, {}, {}, {}
    for o in bpy.context.scene.objects:
        if o.name not in owners or (owners[o.name] != key and not o.name.startswith(tuple(refs))):
            continue
        data = buffers(o.data)
        if owners[o.name] == key:
            need(not o.parent, o.name + " 有父级")
            original[o.name] = signature(o, True, data)
            bevels[o.name] = modifiers(o)
        colors.update(palette(o))
        records[o.name] = (data, list(o.data.materials.keys()), o.matrix_world.copy())
    # Only numeric mesh data crosses into the new file. No Blender library paths.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mats = {}
    for name, color in colors.items():
        m = mats[name] = bpy.data.materials.new(name)
        m.diffuse_color = color
    groups = {}
    for label in [EDIT, REF, ADD, DROP]:
        groups[label] = bpy.data.collections.new(label)
        scene.collection.children.link(groups[label])
    groups[REF].hide_select = True
    edits = []
    for name, (geo, slots, matrix) in records.items():
        editable = name in original
        obj = bpy.data.objects.new(name, kit_mesh(name, geo, [mats[m] for m in slots]))
        groups[EDIT if editable else REF].objects.link(obj)
        obj.matrix_world = matrix
        obj.hide_select = not editable
        if editable:
            edits.append(obj)
    need(edits, "分区没有对象")
    bpy.context.view_layer.update()
    lo, hi = bounds(edits)
    center = (Vector(lo) + Vector(hi)) / 2
    scene.cursor.location = center
    scene.unit_settings.system = 'METRIC'
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[EDIT]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                view = area.spaces.active
                view.region_3d.view_location = center
                view.region_3d.view_distance = max(6, (Vector(hi)-Vector(lo)).length * .85)
                view.shading.color_type = 'MATERIAL'
                view.overlay.show_floor = False
    scene["zone"] = key
    scene["baseline"] = digest(master.read_bytes())
    path = dest / (key + ".blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    # Compute the comparison baseline from a real round trip through Blender.
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    need(not bpy.utils.blend_paths(), "存在外部路径")
    objs = list(bpy.context.scene.objects)
    meta = dict(format=2, modifiers=bevels, zone=key, title=title, master=digest(master.read_bytes()), original=original,
                bounds=[lo, hi], palette=colors, kit=digest(path.read_bytes()),
                objects={o.name: signature(o) for o in objs})
    (dest / (key + ".json")).write_bytes(encoded(meta))
    print(key, len(original), len(objs), path.stat().st_size, flush=True)


def inspect_file(file, meta, patch):
    bpy.ops.wm.open_mainfile(filepath=str(file), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    key = meta['zone']
    need(scene.get('zone') == key and scene.get('baseline') == meta['master'], "分区或母版不匹配")
    need(not bpy.data.libraries and not bpy.data.texts and len(bpy.data.scenes) == 1, "禁止外链、脚本或额外场景")
    groups = scene.collection.children
    need(set(groups.keys()) == {EDIT, REF, ADD, DROP}, "请保留四个原始集合")
    missing = set(meta['objects']) - set(scene.objects.keys())
    need(not missing, f"原对象缺失或改名，请改用申请删除集合 {sorted(missing)}")
    changes = {}
    lo, hi = meta['bounds']
    for o in scene.objects:
        name = o.name
        need(abs(o.matrix_world.determinant()) > 1e-12, name + " 零缩放")
        need(len(o.users_collection) == 1, name + " 必须归属一个集合")
        group = o.users_collection[0].name
        need(o.type == 'MESH' and not o.parent and not o.constraints and not o.modifiers and
             not o.animation_data and not o.data.animation_data and not o.data.shape_keys
             and not o.instance_collection, name + " 仅支持静态独立网格，请应用修改器")
        new = name not in meta['objects']
        if new:
            need(group == ADD and name.startswith(key + '_'), name + " 新物体放入新增集合并以 " + key + "_ 开头")
        elif name in meta['original']:
            need(group in [EDIT, DROP], name + " 集合不正确")
        else:
            need(group == REF, name + " 不得移动参考物")
        if group == DROP:
            changes[name] = dict(action='delete')
            continue
        need(all(m and not m.use_nodes for m in o.data.materials), name + " 材质需使用简单视图颜色")
        for mat, color in palette(o).items():
            need(meta['palette'].get(mat) == color or (mat not in meta['palette'] and mat.startswith(key+'_')),
                 name + " 材质颜色改变或新材质缺少分区前缀 " + mat)
        modern = meta.get("format") == 2
        if not new and modern and signature(o) == meta["objects"][name]:
            continue
        geo = geometry(o)
        names = list(o.data.materials.keys())
        if not new and not modern and digest(encoded([geo, names])) == meta['objects'][name]:
            continue
        need(group != REF, name + " 参考对象被改动")
        need(len(geo['faces']) and len(geo['vertices']) <= 500000 and names, name + " 需要有面、材质且不超过50万顶点")
        need(not o.hide_render and not o.hide_viewport, name + " 不可隐藏")
        need(not o.data.validate(verbose=False, clean_customdata=False), name + " 网格无效")
        a, b = bounds([o])
        need(all(a[i] >= lo[i]-4 and b[i] <= hi[i]+4 for i in range(3)), name + " 超出分区边界")
        changes[name] = dict(action='add' if new else 'replace', geometry=geo,
                             materials=names, colors=palette(o), visual=o.get("collision") == "visual-only")
    patch.write_bytes(encoded(changes))
    print("检查通过", key, {n:c['action'] for n,c in changes.items()}, flush=True)


def spatial_review(scene, changes, meta):
    """World AABBs are review hints. A desk inside a building is expected."""
    boxes = {o.name: bounds([o]) for o in scene.objects
             if o.type == 'MESH' and not o.hide_render and o.name not in EXCLUDED}
    review = {}
    cache = {}
    for n in changes:
        if n not in boxes:
            continue
        a, b = boxes[n]
        hits = [other for other, (lo, hi) in boxes.items() if other != n and
                all(min(b[i], hi[i]) - max(a[i], lo[i]) > .001 for i in range(3))]
        changed = []
        for other in hits:
            if other in changes:
                continue
            if other not in meta['original']:
                continue
            obj = scene.objects[other]
            if other not in cache:
                cache[other] = signature(obj, True) if meta.get('format') == 2 else fingerprint(obj)
            if cache[other] != meta['original'][other]:
                changed.append(other)
        review[n] = dict(bounds=[a, b], overlaps=hits, changedNeighbors=changed)
    return review


def merge(master, meta, patch, out):
    from mathutils import Matrix
    bpy.ops.wm.open_mainfile(filepath=str(master), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    changes = json.loads(patch.read_bytes())
    need(changes, "空交稿")
    need(not out.exists() and out.suffix == '.blend', "另存文件应为不存在的 .blend")
    conflicts = []
    for name, c in changes.items():
        obj = scene.objects.get(name)
        if c['action'] == 'add':
            if name in bpy.data.objects:
                conflicts.append(name)
        elif (not obj or obj.type != 'MESH' or obj.hide_render or obj.parent
              or (signature(obj, True) if meta.get('format') == 2 else fingerprint(obj)) != meta['original'][name]
              or ('modifiers' in meta and modifiers(obj) != meta['modifiers'][name])):
            conflicts.append(name)
    need(not conflicts, "母版冲突，请重新分区 " + str(conflicts))
    before = set(scene.objects.keys())
    protected = {name: modifiers(scene.objects[name]) for name, c in changes.items()
                 if c['action'] == 'replace'}
    shared = {name: scene.objects[name].data for name in protected if scene.objects[name].data.users > 1}
    siblings = {o.name: o.data for o in scene.objects if o.type == 'MESH'
                and o.name not in changes and o.data in shared.values()}
    for name, c in changes.items():
        obj = scene.objects.get(name)
        if c['action'] == 'delete':
            need(not obj.children, name + " 有子物体")
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        mats = []
        for label in c['materials']:
            m = bpy.data.materials.get(label)
            if label in meta['palette']:
                need(m and rounded(m.diffuse_color) == meta['palette'][label], "母版材质冲突 " + label)
            elif not m:
                m = bpy.data.materials.new(label)
                m.diffuse_color = c['colors'][label]
            else:
                need(not m.use_nodes and rounded(m.diffuse_color) == c['colors'][label], "新增材质重名 " + label)
            mats.append(m)
        data = c['geometry']
        if obj and list(obj.data.materials) == mats:
            current = geometry(obj)
            current["transform"] = data["transform"]
            if current == data:
                obj.matrix_world = Matrix(data["transform"])
                continue
        mesh = mesh_from(name, data, mats)
        if obj:
            obj.data = mesh
        else:
            obj = bpy.data.objects.new(name, mesh)
            scene.collection.objects.link(obj)
            if c['visual']:
                obj["collision"] = "visual-only"
        obj.matrix_world = Matrix(data['transform'])
    bpy.context.view_layer.update()
    after = set(scene.objects.keys())
    need(all(scene.objects[n].data == mesh for n, mesh in siblings.items()), "共用网格被改动")
    need(all(modifiers(scene.objects[n]) == mods for n, mods in protected.items()), "修改器被改动")
    need((before ^ after) == {n for n,c in changes.items() if c['action'] != 'replace'}, "对象清单异常")
    patch.with_suffix('.review.json').write_bytes(encoded(spatial_review(scene, changes, meta)))
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True, relative_remap=True)
    print("已另存", out)


def cli():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    mk = sub.add_parser('make')
    mk.add_argument('master', type=Path)
    mk.add_argument('folder', type=Path)
    mk.add_argument('--only', choices=ZONES)
    for op in ['check','merge']:
        p = sub.add_parser(op)
        p.add_argument('kit', type=Path)
        p.add_argument('submission', type=Path)
        if op == 'merge':
            p.add_argument('master', type=Path)
            p.add_argument('output', type=Path)
            p.add_argument('--local-kit', action='store_true')
            p.add_argument('--approve-deletions', action='store_true')
    args = ap.parse_args()
    binary = os.getenv("BLENDER") or shutil.which("blender")
    if not binary and os.name == "nt":
        default = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation/Blender 4.5/blender.exe"
        if default.is_file():
            binary = str(default)
    need(binary, "请将 BLENDER 环境变量指向 Blender 4.5 可执行文件")
    def run(*parts):
        env = os.environ.copy()
        if parts[0] == 'make' and os.name == 'posix':
            env['HOME'] = '/tmp'
        subprocess.run([binary, '-b', '--factory-startup', '--disable-autoexec', '-t','4',
                        '--python-exit-code','1','-P',str(Path(__file__).resolve()),'--',
                        *map(str,parts)],check=True,env=env)
    with tempfile.TemporaryDirectory() as folder:
        tmp = Path(folder)
        if args.cmd == 'make':
            args.folder.mkdir(exist_ok=True,parents=True)
            keys = [args.only] if args.only else list(ZONES)
            for key in keys:
                need(not (args.folder / (key+'.zip')).exists(), '请使用空目录')
            run('make',args.master.resolve(),tmp,*keys)
            for key in keys:
                with zipfile.ZipFile(args.folder / (key+'.zip'),'x',zipfile.ZIP_DEFLATED) as z:
                    for path in [tmp/(key+'.blend'),tmp/(key+'.json'),HERE/'GUIDE.md']:
                        z.write(path,path.name)
            return
        # Only trusted, maintainer-produced manifests define permissible objects.
        official = {line.split()[1]: line.split()[0] for line in
                    (HERE/'SHA256SUMS').read_text().splitlines()}
        checksum = digest(args.kit.read_bytes())
        history = {line.split()[0] for lines in LEGACY['tags'].values() for line in lines if line.strip()}
        legacy = checksum in history and checksum not in official.values()
        if legacy:
            print("历史分区，请人工复核最新楼体和参考物")
        elif checksum not in official.values():
            need(args.cmd != 'merge' or args.local_kit,
                 '不是已发布的分区包，仅对自己导出的新包使用 --local-kit')
            print('注意：当前包与已发布版本不同')
        with zipfile.ZipFile(args.kit) as z:
            manifest = next(n for n in z.namelist() if n.endswith('.json'))
            meta = tmp/'baseline.json'
            meta.write_bytes(z.read(manifest))
        baseline = json.loads(meta.read_bytes())
        key = baseline["zone"]
        if legacy and baseline.get("format") != 2:
            prefixes = LEGACY["prefixes"].get(key, [])
            valid = all(n.startswith(tuple(prefixes)) for n in baseline["original"])
        else:
            valid = key in ZONES and all(owns(key, n) for n in baseline["original"])
        need(valid, "不匹配的分区定义")
        patch = tmp/'changes.json'
        run('check',args.submission.resolve(),meta,patch)
        changes = json.loads(patch.read_bytes())
        report = dict(zone=key, archive=checksum, baseline=baseline['master'], submission=digest(args.submission.read_bytes()),
                      changes={n:dict(action=c['action'], faces=len(c.get('geometry',{}).get('faces',[])),
                                      materials=c.get('materials',[])) for n,c in changes.items()})
        if args.cmd == 'merge':
            removed = [n for n,c in changes.items() if c['action'] == 'delete']
            need(not removed or args.approve_deletions, '请先审核删除请求 ' + str(removed))
            report.update(master=digest(args.master.read_bytes()))
            run('merge',args.master.resolve(),meta,patch,args.output.resolve())
            report.update(result=digest(args.output.read_bytes()),
                          review=json.loads(patch.with_suffix('.review.json').read_bytes()))
        dest = (args.output if args.cmd=='merge' else args.submission).with_suffix('.'+args.cmd+'.json')
        need(dest.resolve() not in (args.submission.resolve(), args.kit.resolve()), "报告路径冲突")
        dest.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        print(dest)


if __name__ == '__main__':
    if '--' not in sys.argv:
        try:
            cli()
        except (ValueError, OSError, zipfile.BadZipFile, subprocess.CalledProcessError) as exc:
            sys.exit('操作未完成，请检查上方提示。' + str(exc))
    else:
        import bpy
        op, *args = sys.argv[sys.argv.index('--')+1:]
        if op == 'make':
            for key in args[2:]:
                make(Path(args[0]), key, Path(args[1]))
        else:
            meta = json.loads(Path(args[1]).read_bytes())
            if op == 'check':
                inspect_file(Path(args[0]), meta, Path(args[2]))
            elif op == 'merge':
                merge(Path(args[0]), meta, Path(args[2]), Path(args[3]))
