# 校园分区自检与维护

[分区下载](README.md) · [认领与交稿](GUIDE.md)

## 历史版本与冲突处理

下载标签固定在发包时的母版，地图更新不影响已认领任务。保留每位作者所用的原包、标签和对象清单。维护者从对应标签自行取原 ZIP，勿信任随投稿附上的原包。历史版本有 [7e202e05（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-7e202e05-v1)、[610c2214（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-610c2214-v1)、[e167282f（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-e167282f-v1)、[e77de0d7（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-e77de0d7-v1)、[175a29af（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-175a29af-v1)、[b6cfadce（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-b6cfadce-v1)、[51763a1e（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-51763a1e-v1)、[557edc4b（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-557edc4b-v1)、[18a8b2c4（全校 54 区）](https://github.com/revalue-o/zh1z-campus/tree/kits-18a8b2c4-v1)、[79d51baa](https://github.com/revalue-o/zh1z-campus/tree/kits-79d51baa-v1)、[2bd09d22](https://github.com/revalue-o/zh1z-campus/tree/kits-2bd09d22-v1)、[481ccbc5](https://github.com/revalue-o/zh1z-campus/tree/kits-481ccbc5-v1)、[536e5891](https://github.com/revalue-o/zh1z-campus/tree/kits-536e5891-v1)。校验值和旧分区规则见 [legacy.json](legacy.json)。旧包中的创美园现名耕读园，改名对象须手工迁移。旧露台包在新版中对应 hd2，旧七楼包对应 badminton。

按对象认领，楼栋只决定下载范围。同一物件一次只由一人负责。建筑、地形和通道有新改动时，群内同步涉及的对象、位置和基线。母版由地图维护者统一管理。分区维护者只对已交付的固定副本导出，在独立目录验稿。合入前记录当前母版摘要，使用最新副本，合入后交回候选及报告。若主稿已更新，从新主稿重新比对，勿覆盖并行成果。不同对象也可能空间重叠，门、楼梯和通行面必须实测。

## 可选自检

需要 Python 3.10+ 和 Blender 4.5。下面在仓库根目录执行。脚本优先读取 BLENDER 环境变量，其次查找 PATH 和 Windows 默认安装位置。如果 Blender 装在其他地方，先在 PowerShell 设置路径。

```powershell
$env:BLENDER = 'D:\Blender 4.5\blender.exe'
python -X utf8 maps/zone.py check badminton.zip my-work.blend
```

第一个参数是下载的原 ZIP，第二个是改好的 .blend。通过后同目录生成 my-work.check.json，列出新增、替换、申请删除的对象、面数和材质。空清单表示没有检测到可合并的几何变化。请检查是否只改了节点、灯光或其他不支持的属性。

## 维护者操作

1. 使用自己保管的分区原包和最新 Web 母版。交稿文件按不可信输入处理。在无凭据、隔离的环境检查，禁用自动运行脚本。工具会用独立 Blender 进程读取投稿，再通过几何数据重建改动。禁用自动运行不提供完整安全隔离。
2. 先 check，复核对象、截图和素材授权。工具只支持无父级的静态网格，不导入作者的脚本、节点树和任意自定义属性。新对象可设置字符串 collision=visual-only。范围限制为原可编辑区包围盒向各方向扩展 4 米。单件变更最多 50 万顶点。需要例外时先协调分区。
3. merge 只写新文件。申请删除默认拒绝，逐项审查后才能附加 `--approve-deletions`。没有改动的对象不会被替换。若目标的几何、位置、材质槽或对象属性已变，或新增对象重名，停止并重新发包。不同物体间的空间重叠、材质节点和修改器的变化仍需人工检查。

```powershell
python -X utf8 maps/zone.py merge badminton.zip my-work.blend latest.blend candidate-1.blend
python -X utf8 maps/zone.py merge peacock.zip another.blend candidate-1.blend candidate-2.blend
```

4. 保存旁边的 .merge.json，记录作者与 Issue。检查新增物体是否影响导航、碰撞、相机和灯光。涉及球门要同步检查足球规则。候选稿仍需另行导出 GLB，在本地进行网页回归。合并不会更新线上地图。
5. [分区表](zones.json) 每行依次是显示名、编辑前缀、参考前缀。公寓家具、餐桌、乔木等按[精确名称](members.json)分配，新增对象按分区键加下划线匹配。开包前检查全部可见校园网格唯一归属，漏分、重复或空区均会停止。改动编号时按实际位置重新核对家具和树木。生成新包请用空目录，去掉 --only 即导出全部。新包与已发布校验值不同，仅维护者自己生成并检查过的新包可通过 `--local-kit` 参数试合并。正式发布时同步维护标签、校验值与本表。

```powershell
python -X utf8 maps/zone.py make latest.blend output/new-kits --only garden
```

合并报告的 review 列出改动物件的世界包围盒、重叠对象 overlaps，以及其中自发包后改变的同区原对象 changedNeighbors。重叠包含正常的室内嵌套，只供人审。共用网格按物件独立替换。新版会核对原物件的倒角修改器参数。对旧包、材质节点、特殊效果及新旧物体衔接仍需人工复核。

### 增量发包

从最新交付的固定母版副本开始。目标、参考物、材质、说明或分区规则变化时重发受影响的包。只重发局部时，记录每个沿用包的原基线，并用对应母版和工具版本验收。将旧标签的校验值及适用规则存档，保留旧标签，勿替换同名标签。新标签采用 kits-母版摘要前八位-v序号，独立根提交只含 ZIP、GUIDE.md 和 SHA256SUMS。先验证标签可下载，再更新主分支下载表、校验值和说明。母版、工作稿和本机配置不纳入仓库。

### 回归演练

用匹配的原始母版与已发布的 54 个 ZIP 所在目录执行下列测试，先显式设置 BLENDER。脚本在临时目录制造两份投稿，检查参考物、删除审批和重复合入冲突，再比对全校对象，原母版保持不变。

```powershell
& $env:BLENDER -b --factory-startup --disable-autoexec -t 4 --python-exit-code 1 -P maps/audit_zones.py -- latest.blend output/kits-8a7a0fdd
python -X utf8 maps/test_zones.py latest.blend output/kits-8a7a0fdd
```

分区工程包含基于 [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的校园地理数据，适用 ODbL 1.0。原创工具代码沿用仓库 MIT 许可。
