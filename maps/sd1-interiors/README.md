# 尚德楼①一层 · 信息部与校团委办公室

两间办公室位于北廊东端。可以分别从走廊进入，也可以沿窗边从信息部穿过值班区走到团委长桌旁。下图左列为 [V1.59 原分区](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e77de0d7-v1/sd1.zip)，右列为交稿分区按相同机位渲染的结果。预览假定维护者同意移除下列旧物件。

![信息部入口、后排工位、团委长桌和两室通道](previews/compare.webp)

## 分区改动

- 在共用网格 `尚德楼 ①` 的一层东端改门窗与隔墙，保留原楼板和楼梯。与其他楼层共用该对象，合入前需核对并行改动。
- 新增 328 个静态网格，含信息部器材架、工位、团委值班桌、荣誉柜、长桌与玻璃隔断。113 个装饰网格标为 `collision=visual-only`，包括线缆、防护网和部分墙面饰件。
- `04 申请删除` 中的 0345、0350 是与新灯位重叠的旧吊灯。0347–0349、0352–0354 是原教室课桌椅，0351 是原讲台、显示屏和绿板，保留它们会占用新工位与通道。0346 保留。请按[维护说明](../MAINTAINERS.md)逐件审核。
- 参照现场影像建模，尺寸按画面估算。机房的照片墙、签名板和公告栏保留了原有排布，团委门牌两面均使用珠海一中校徽。

![机房器材架、双工位、团委值班桌与桌底接线](previews/interiors.webp)

![独立 GLB 中的机房照片墙、公告栏与签名板](previews/walls.webp)

## 生成模型

使用 Blender 4.5 LTS。将 V1.59 分区原包保存为 `local/sd1.zip`，按 [SHA256SUMS](../SHA256SUMS) 核对后，在仓库根目录执行以下命令。再次生成时请更换输出目录，避免覆盖已有分区稿。

```sh
export BLENDER="$(command -v blender)"  # 或填 Blender 可执行文件的绝对路径
SD=maps/sd1-interiors
KIT=local/sd1.zip
OUT=local/sd1-public
NAME=sd1-youth-league-information
run_blender() {
  "$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 "$@"
}
run_blender -P "$SD/rebuild_video_verified.py" -- --output "$OUT"
run_blender -P "$SD/make_submission.py" -- --source "$OUT/$NAME.blend" --kit "$KIT" --output "$OUT/sd1-submission.blend"
```

独立 GLB 内嵌贴图。`sd1-submission.blend` 使用分区允许的静态网格、`ClearPane` 和纯色材质，127 张图面用带 UV 的色块表示，近看细字和木纹会有差别。需要恢复贴图时，维护者可在 `zone.py merge` 通过后运行以下命令。脚本会核对候选文件与同目录的 `.merge.json`，另存一份供导出评审。

```sh
run_blender -P "$SD/restore_finishes.py" -- --source local/candidate.blend --output local/textured.blend
```

## 渲染预览

以下命令分别渲染分区稿和独立 GLB 的墙面近景。将第一条命令的输入文件换成原包中的 `sd1.blend`，输出目录换成 `"$OUT/before"`，即可生成同机位对照图。

```sh
run_blender -P "$SD/review_delivery.py" -- --source "$OUT/sd1-submission.blend" --output "$OUT/after" \
  --views 01-corridor-information 02-corridor-youth 05-information-workstations 07-youth-long-table \
  08-youth-duty-stations 13-youth-under-desk 24-info-to-youth
run_blender -P "$SD/review_delivery.py" -- --source "$OUT/$NAME.glb" --output "$OUT/detail" \
  --views 29-information-wall 41-signature-board
```

校园基底数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0。
