# 全校 Blender 分区下载

**54 个工程 · 4,343 个可编辑校园网格对象 · Web V1.62 + PR #9**

[全部下载](https://github.com/revalue-o/zh1z-campus/archive/refs/tags/kits-e167282f-v1.zip) · [逐包浏览](https://github.com/revalue-o/zh1z-campus/tree/kits-e167282f-v1) · [交稿单](GUIDE.md) · [校验值](SHA256SUMS) · [维护与自检](MAINTAINERS.md)

本次合入 [PR #9](sd1-interiors/README.md)，sd1 包包含尚德楼①一层 ID 机房与校团委办公室。另更新体育馆、笃行楼、博物馆、风雨廊和校道。分区工程使用简化材质，完整贴图在整校快照中。已开工的同学可用原包交稿，请注明原标签、楼层和改动范围。

## 怎么改教室

1. 在 QQ 群 **1134964794** 或 [Issues](https://github.com/revalue-o/zh1z-campus/issues) 报楼名、楼层、对象和预计交稿时间。同栋不同物件可以并行。共用同一墙体或楼板时先协调。
2. 点下表楼名下载 ZIP，解压后用 **Blender 4.5 LTS** 打开 .blend 并另存。无需 Git。保留原 ZIP 和 JSON，别用游戏缓存当工作稿。
3. 教学楼每栋一个工程，包含全部楼层。例如 [尚德楼③](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/sd3.zip) 的二楼可搜索「2F」「课桌椅」「讲台」。选中对象后按小键盘句号聚焦，按小键盘 / 隔离。搜不到时用大纲视图按位置找，部分楼体跨层共用一张网格。
4. 按[交稿单](GUIDE.md)把工作稿压成 ZIP，附前后截图发回群内维护者或原 Issue。地图更新后仍可按开工时的原包交稿。

| Blender 集合 | 操作 |
| --- | --- |
| 01 编辑 | 改现有网格，保留名称、世界位置基准、材质名和 UV |
| 02 参考（锁定） | 仅用于对齐。有的包不带参考物，周边环境省略 |
| 03 新增 | 按 M 移入。新物体与新材质均以分区键和下划线开头，如 sd3_poster |
| 04 申请删除 | 将拟删除的原物体移到这里，写清理由，勿直接删除 |

## 下载目录

按楼名或旧称查找。点击名称下载单个 ZIP。表中数字按 Blender 物件计数，一件可能包含多套桌椅。教学楼室内、校医室和游泳馆随所在楼栋提供。至美楼五、六栋共用楼体，合在一个包内。厚德楼②露台和艺体楼七楼已并入整栋。立德楼三栋共用的屋面步廊内墙和外栏板在「教学区连廊与北端饮水平台」包内。

### 教学楼、实验楼与行政楼

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [立德楼①（教学楼1栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/ld1.zip) | ld1 | 94 | 1 | 1.09 MiB |
| [立德楼②（教学楼2栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/ld2.zip) | ld2 | 142 | 1 | 1.26 MiB |
| [立德楼③（教学楼3栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/ld3.zip) | ld3 | 138 | 1 | 1.09 MiB |
| [尚德楼①（实验楼2栋、ID 机房与校团委办公室）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/sd1.zip) | sd1 | 388 | 1 | 9.42 MiB |
| [尚德楼②（实验楼3栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/sd2.zip) | sd2 | 70 | 1 | 0.81 MiB |
| [尚德楼③（教学楼4栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/sd3.zip) | sd3 | 109 | 1 | 0.92 MiB |
| [格致楼①（行政楼西）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/gz1.zip) | gz1 | 169 | 1 | 1.00 MiB |
| [格致楼②（行政楼东）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/gz2.zip) | gz2 | 68 | 1 | 0.68 MiB |
| [格致楼③（实验楼1栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/gz3.zip) | gz3 | 68 | 1 | 0.68 MiB |
| [厚德楼①（高三楼）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/hd1.zip) | hd1 | 237 | 1 | 1.74 MiB |
| [厚德楼②（高三楼对面）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/hd2.zip) | hd2 | 209 | 1 | 2.70 MiB |
| [笃行楼（新楼、校医室、游泳馆与风雨廊）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/duxing.zip) | duxing | 240 | 1 | 2.26 MiB |

### 阶梯教室与公共建筑

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [北阶梯教室](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/northhall.zip) | northhall | 8 | 2 | 0.44 MiB |
| [南阶梯教室](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/southhall.zip) | southhall | 8 | 2 | 0.45 MiB |
| [报告厅](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/report.zip) | report | 1 | 2 | 0.25 MiB |
| [艺体楼（含七楼羽毛球馆）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/badminton.zip) | badminton | 68 | 1 | 2.08 MiB |
| [图书馆与连廊](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/library.zip) | library | 4 | 1 | 2.61 MiB |
| [梦想剧场](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/theater.zip) | theater | 62 | 1 | 1.62 MiB |
| [博物馆](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/museum.zip) | museum | 22 | 1 | 0.56 MiB |
| [天文台与钟楼](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/tower.zip) | tower | 4 | 1 | 0.46 MiB |

### 宿舍与教师公寓

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [至诚楼（男生一栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dorm1.zip) | dorm1 | 115 | 0 | 1.88 MiB |
| [至明楼（男生二栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dorm2.zip) | dorm2 | 115 | 0 | 1.85 MiB |
| [至贤楼（男生三栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dorm3.zip) | dorm3 | 115 | 0 | 1.88 MiB |
| [至善楼（女生四栋）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dorm4.zip) | dorm4 | 72 | 0 | 1.33 MiB |
| [至美楼与内院（女生五、六栋共用楼体）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dorm56.zip) | dorm56 | 83 | 0 | 5.17 MiB |
| [雁德楼（教师公寓1）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/staff1.zip) | staff1 | 16 | 0 | 0.50 MiB |
| [教师公寓2](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/staff2.zip) | staff2 | 2 | 0 | 0.30 MiB |

### 饭堂、外院与饮水区

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [一饭堂（含长桌）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dining1.zip) | dining1 | 183 | 1 | 0.81 MiB |
| [二饭堂（含长桌）](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/dining2.zip) | dining2 | 120 | 1 | 1.37 MiB |
| [饭堂外院与游泳馆侧院](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/yard.zip) | yard | 4 | 0 | 0.27 MiB |
| [疯狂水世界与瓶装水排](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/water.zip) | water | 321 | 1 | 3.37 MiB |

### 体育设施

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [体育馆](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/gym.zip) | gym | 76 | 1 | 8.84 MiB |
| [运动场、足球场与歼五展区](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/pitch.zip) | pitch | 17 | 2 | 1.05 MiB |
| [高三网球场](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/tennis.zip) | tennis | 31 | 0 | 3.67 MiB |
| [东南角篮球棚](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/basket.zip) | basket | 3 | 0 | 0.42 MiB |
| [宿舍区篮球场与树径、厚德楼旁篮球场](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/courts.zip) | courts | 19 | 0 | 2.02 MiB |
| [室外排球场](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/volley.zip) | volley | 4 | 0 | 0.10 MiB |

### 园林与广场

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [孔雀园](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/peacock.zip) | peacock | 14 | 22 | 1.46 MiB |
| [耕读园与南侧步道](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/garden.zip) | garden | 37 | 2 | 3.24 MiB |
| [创美泉](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/fountain.zip) | fountain | 2 | 1 | 0.24 MiB |
| [胜券广场与四水归堂](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/square.zip) | square | 8 | 2 | 0.87 MiB |

### 连廊、校门与道路

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [教学区连廊与北端饮水平台](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/bridges.zip) | bridges | 7 | 1 | 0.35 MiB |
| [厚德楼三拱连廊、内院与高三藤廊](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/arches.zip) | arches | 16 | 2 | 1.10 MiB |
| [格致楼双塔、校门细部与中轴](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/axis.zip) | axis | 25 | 1 | 1.44 MiB |
| [南门与苏铁](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/south.zip) | south | 23 | 1 | 2.76 MiB |
| [东门与过街天桥](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/east.zip) | east | 3 | 2 | 0.80 MiB |
| [西门、停车位与车辆](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/west.zip) | west | 50 | 0 | 3.17 MiB |
| [校园基座、校界、环路与步道](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/roads.zip) | roads | 221 | 1 | 22.25 MiB |

### 绿化与乔木

| 分区下载 | 分区键 | 可编辑 | 参考 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [花园林带、庭院榕荫与棕榈大道](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/green.zip) | green | 39 | 0 | 2.74 MiB |
| [北区林荫道与厚德楼树阵](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/grove.zip) | grove | 15 | 0 | 1.68 MiB |
| [南区乔木](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/treesS.zip) | treesS | 177 | 0 | 19.90 MiB |
| [教学区乔木](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/treesM.zip) | treesM | 172 | 0 | 19.62 MiB |
| [生活区乔木](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/treesD.zip) | treesD | 85 | 0 | 8.50 MiB |
| [北区乔木](https://github.com/revalue-o/zh1z-campus/raw/refs/tags/kits-e167282f-v1/treesN.zip) | treesN | 44 | 0 | 4.83 MiB |

## 版本和范围

本批标签为 `kits-e167282f-v1`，来自 Web V1.62 + PR #9，配套地图原图摘要前缀为 `20e884c1a1de025e`。游戏快照与建模包分开更新。已开工的旧包继续保留，详见[历史版本与冲突处理](MAINTAINERS.md)。

每个可见校园网格只在一个包里可编辑。摄影棚背景地面、隐藏物、相机、光源和控制对象不参与分区。工程只提供静态网格及简单颜色，贴图、节点和母版倒角效果在合并时由维护者复核。部分道路、林带、栏杆跨区域共用网格，请先说明修改位置。乔木按世界坐标 Y 从南向北划为四组，边界为 −145、0、150 米。

校园地理数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 ODbL 1.0。原创工具代码沿用仓库 MIT 许可。
