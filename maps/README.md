# 珠海一中 · Blender 分区协作

建模只需要 **Blender 4.5 LTS**。先在 [Issues](https://github.com/revalue-o/zh1z-campus/issues) 或 QQ 群 1134964794 留言认领，再下载一个 ZIP，解压并另存其中的 .blend。改完后把局部工程压成 ZIP，连同前后截图发回原帖或群里。无需操作全校母版，也不用安装 Git。

## 选一个区域

首次参与可试试给艺体楼七楼补充器材，或给耕读园补一组座椅。先核对现状和参考照片。建筑有些部分共用网格，认领时请注明具体对象。

| 分区下载 | 可编辑 / 参考对象 | 大小 | 编辑范围 |
| --- | ---: | ---: | --- |
| [艺体楼七楼](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/badminton.zip) | 9 / 4 | 0.57 MiB | 球场、球网、灯具、长窗、标识和长凳 |
| [孔雀园](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/peacock.zip) | 14 / 62 | 2.44 MiB | 网舍、孔雀、绿植和周边弧形步道 |
| [博物馆](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/museum.zip) | 16 / 94 | 2.06 MiB | 展厅、门窗、展板和告示牌 |
| [耕读园](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/garden.zip) | 30 / 57 | 4.63 MiB | 大小池、曲溪、亭桥、石卷和园路 |
| [运动场](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/pitch.zip) | 16 / 2 | 1.04 MiB | 跑道、主席台、裁判台、升旗台、歼-5 展区和足球场 |
| [天文台](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/tower.zip) | 4 / 165 | 1.41 MiB | 钟盘、穹顶、楼梯和观景层 |
| [厚德楼②观景露台](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/terrace.zip) | 4 / 202 | 2.31 MiB | 矮栏、护网、环椅和绿植 |
| [图书馆](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/library.zip) | 3 / 230 | 4.95 MiB | 主体与连廊 |
| [西门](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-79d51baa-v1/west.zip) | 50 / 165 | 4.24 MiB | 门楼、车辆、停车位和街景 |

[打包下载全部分区](https://github.com/revalue-o/zh1z-campus/archive/refs/tags/kits-79d51baa-v1.zip) · [浏览标签中的文件](https://github.com/revalue-o/zh1z-campus/tree/kits-79d51baa-v1) · [校验值](SHA256SUMS) · [交稿说明与模板](GUIDE.md)

V3.2.0 分区来自 Web 母版 79d51baa，模型摘要前缀 fffea98764ad63f8。包内 JSON 记录原始对象和校验信息，请保留原 ZIP。参考集合只为对齐，不包含完整周边环境。工程使用简化颜色预览，保留原位置和 UV。已有材质在合并时按名称复用母版对应材质。

| 集合 | 用法 |
| --- | --- |
| 01 编辑 | 修改已有对象，保留名称 |
| 02 参考（锁定） | 只用于对齐 |
| 03 新增 | 用 M 移入新物体，物体名与新材质名都以分区键加下划线开头，如 `garden_seat` |
| 04 申请删除 | 移入想移除的原物体并说明原因。直接删除会导致校验失败 |

已用 [V3.1.0 分区包](https://github.com/revalue-o/zh1z-campus/tree/kits-2bd09d22-v1)、[V2.11 分区包](https://github.com/revalue-o/zh1z-campus/tree/kits-481ccbc5-v1) 或[旧版分区包](https://github.com/revalue-o/zh1z-campus/tree/kits-536e5891-v1)开工的同学，请保留原包和版本号，交稿时注明基线。维护者需用对应版本的校验值核对原包，再检查与最新母版的冲突。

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
5. 更新 [分区表](zones.json) 时，每行依次是显示名、可编辑对象名前缀、参考对象名前缀。按前缀匹配，请检查匹配范围。生成新包请用空目录，去掉 --only 即导出全部。新包与已发布校验值不同，仅维护者自己生成并检查过的新包可通过 `--local-kit` 参数试合并。正式发布时同步维护标签、校验值与本表。

```powershell
python -X utf8 maps/zone.py make latest.blend output/new-kits --only garden
```

### 回归演练

用匹配的原始母版与已发布的 9 个 ZIP 所在目录执行下列测试，先显式设置 BLENDER。脚本在临时目录制造两份投稿，检查参考物、删除审批和重复合入冲突，再比对全校对象，原母版保持不变。

```powershell
python -X utf8 maps/test_zones.py latest.blend output/kits-79d51baa
```

分区工程包含基于 [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的校园地理数据，适用 ODbL 1.0。原创工具代码沿用仓库 MIT 许可。
