# 依赖图

基线为 `c75752a0a042d9801df7c02cee3828517a3bcca2`。箭头从发起引用的文件组指向目标。TypeScript 数据包含类型导入与静态 Worker URL。下图中的 core 与 Worker 往返是基线目录聚合产生的关系，基线文件级检查未发现环。

## 重构前

```mermaid
flowchart LR
    main["src/main.ts"] --> ui["src/ui"]
    main --> tests["src/node-test.ts"]
    main --> core["src/core"]
    ui --> tests
    ui --> core
    tests --> core
    core -->|Worker URL| worker["src/workers"]
    worker -->|流水线| core
    bin["Rust main.rs"] --> lib["Rust lib.rs"]
    lib --> node_test["node_test.rs"]
    lib --> lookup["region_lookup.rs"]
```

## 重构后 TypeScript

应用和十个业务模块的引用如下。所有业务模块直接使用 `shared`。除 conversion 和 settings 外的业务模块还使用 `core`，`core` 依赖 `shared`。应用也直接使用共享 DOM 工具。这些公共边为图表可读性列在文字中。

```mermaid
flowchart LR
    app["app"] --> worker["workers"]
    app --> conversion["conversion"]
    app --> subscription["subscription"]
    app --> node["node"]
    app --> rename["rename"]
    app --> testing["testing"]
    app --> location["location"]
    app --> ingest["import"]
    app --> exporter["export"]
    app --> output["output"]
    app --> settings["settings"]
    worker --> conversion
    ingest --> conversion
    conversion --> node
    conversion --> subscription
    node --> testing
    rename --> node
    rename --> testing
    rename --> location
    location --> node
    location --> testing
    exporter --> node
    output --> node
    output --> testing
    output --> location
```

订阅响应的 Worker 探测和重命名后的 URI 编码由 `app/main.ts` 注入。两条运行时调用通过参数建立，静态模块没有反向引用。

## 重构后 Rust

```mermaid
flowchart LR
    bin["main.rs"] --> lib["lib.rs"]
    lib --> app["app"]
    app --> subscription["subscription"]
    app --> testing["testing"]
    app --> location["location"]
    app --> files["file"]
    app --> capture["capture"]
    testing --> engine["infrastructure/engine"]
    testing --> network["infrastructure/network"]
    location --> network
    subscription --> network
    subscription --> error["shared/command_error"]
    files --> error
    capture --> error
```

## 导出完整图

```powershell
npm run --silent architecture -- --graph files
npm run --silent architecture -- --graph modules
npm run --silent architecture -- --graph files --json
npm run --silent architecture -- --graph modules --json
```

默认输出 Graphviz DOT。JSON 中的文件边带有原始导入路径、行号和引用类型。基线采集到 46 个 TypeScript 文件和 167 条内部引用。当前采集到 136 个源码或静态 JSON 文件、14 个组、426 条内部引用及 45 条组间引用。当前文件和业务组均无环。
