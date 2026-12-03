# 第三方资源

Windows x64 打包资源位于 `src-tauri/resources/`。安装包原有资源清单在 `src-tauri/tauri.conf.json`。下面的哈希来自本机 `Get-FileHash -Algorithm SHA256`。

| 文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| `sing-box.exe` | 57,745,408 | `4b470a735c8477263f5ebd34d9fb8a74189b28f23b9f3c682940e26df19012ec` |
| `xray.exe` | 31,348,224 | `dcb96351c4b777b11faf459f93f6e070501f0d3d3515cfe790333fe0172932b7` |
| `geoip.dat` | 16,570,425 | `a6271d3c96361d96156e6d3f7cf1550ef21b00d2f951deb772f464db91e89ac5` |
| `geoip.dat.sha256sum` | 76 | `f441d2313347ffaf8a5638e41a1a94211ab26a9a336ff61df9caa6bf0d5e19c2` |
| `GEOIP-NOTICE.txt` | 641 | `8250a60fcd1e5686ad76b623289000ac777d39db99aaf57864ba8727bcb00bc4` |
| `GEOIP-LICENSE.txt` | 35,149 | `3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986` |
| `XRAY-LICENSE.txt` | 17,098 | `2684de17300e0a434686f1ec7f8af6045207a4b457a3fe04b2b9ce655e7c5d50` |

## sing-box

随包程序的 `version` 返回 `unknown`。内嵌 Go 构建信息为 Go 1.26.2、`windows/amd64`、`CGO_ENABLED=0`、`-trimpath`、`with_quic,with_wireguard,with_utls`，模块路径为 `github.com/sagernet/sing-box/cmd/sing-box`，VCS 提交为 `ae78a7bcb0b8f1520756852adb4be58c9eb9438f`。Chimera 的 `core/sing-box` Git 子模块锁定 `a713aee3058f97f3facc98e85244a3e73c82dca1`，本机该提交标记为 `v1.14.6`。随包程序的提交在本机子模块对象中缺失，查询上游对应提交页返回 404。二进制的确切来源和完整重建命令仍缺少可核验记录。

Chimera 子模块的 `LICENSE` 为 GPL v3 或后续版本。all2uri 的资源目录和打包清单缺少该内核的独立许可证副本。上游项目和许可文本见 [SagerNet sing-box](https://github.com/SagerNet/sing-box)。

## Xray

`xray.exe version` 返回 26.10.21 Custom、Go 1.27.0、`windows/amd64`。Chimera 的 `core/xray-core` Git 子模块锁定 `1b1647cd9ddf0abc34b981d4611fc03bcac1ca74`，本机标记为 `v26.10.21`，上游标签对应同一个提交。随包文件的 Go 元数据包含 `-trimpath`、`CGO_ENABLED=0` 和目标架构。使用下述命令对照构建时，生成二进制的 SHA-256 与随包文件一致。仓库附带 MPL 2.0 许可文本。上游发布记录见 [Xray-core v26.10.21](https://github.com/XTLS/Xray-core/releases/tag/v26.10.21)。

源码位于外层 Chimera 仓库。独立克隆 all2uri 即可使用随包二进制构建 Tauri 应用。在已初始化 `core/xray-core` 的 Chimera 工作区根目录，可以把对照构建输出到临时位置。

```powershell
git -C core/xray-core rev-parse HEAD
Push-Location core/xray-core
$env:CGO_ENABLED = '0'
$env:GOOS = 'windows'
$env:GOARCH = 'amd64'
go build -trimpath -buildvcs=false '-ldflags=-s -w' -o (Join-Path $env:TEMP 'all2uri-xray-audit.exe') ./main
Pop-Location
Get-FileHash -Algorithm SHA256 (Join-Path $env:TEMP 'all2uri-xray-audit.exe')
```

## GeoIP

`GEOIP-NOTICE.txt` 记载下载日期为 2026-10-24，来源为 Loyalsoldier/v2ray-rules-dat，原记录的校验值与当前文件及 `geoip.dat.sha256sum` 一致。具体上游发布标签未记录。随包许可文本为 GPL 3，通知中含 MaxMind GeoLite2 归属。上游仓库说明生成流程使用 GeoLite2 Country CSV 及运营商 IP 数据。[Loyalsoldier v2ray-rules-dat 生成说明](https://github.com/Loyalsoldier/v2ray-rules-dat#规则文件生成方式)

```powershell
Get-ChildItem src-tauri/resources -File | Get-FileHash -Algorithm SHA256
& .\src-tauri\resources\sing-box.exe version
& .\src-tauri\resources\xray.exe version
go version -m .\src-tauri\resources\sing-box.exe .\src-tauri\resources\xray.exe
```

## 服务图标

`public/icons/services/` 中的 Google、Claude、Gemini、Meta、Perplexity、Netflix、Bilibili、DAZN、Max、YouTube、TikTok、Steam、Spotify 和 Wikipedia 图标来自 `simple-icons@16.39.0`。Simple Icons 项目采用 CC0；具体品牌图标的商标和使用状态以其[免责声明](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md)为准。其余服务图标是本项目制作的简化识别标记。

来源：[Simple Icons 16.39.0](https://www.npmjs.com/package/simple-icons/v/16.39.0)，[项目许可](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md)。
