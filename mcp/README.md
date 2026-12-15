# Pro Components MCP Server

在 AI 编辑器中通过 stdio 查询 Pro Components 的中文或英文文档、API 参数表和 TSX 示例。服务使用打包时的文档快照，启动后无需联网。查询结果标明组件库版本和文档路径，版本以当前包附带的数据为准。

## 从源码安装

需要 Node.js 20 或更高版本。在仓库根目录执行以下命令，生成并全局安装本地 npm 包。

```sh
cd mcp
npm ci
npm test
npm pack
npm install -g ./ant-design-pro-components-mcp-0.1.0.tgz
```

将下面的配置加入支持 MCP 的客户端。客户端会启动服务，无需单独运行命令。

```json
{
  "mcpServers": {
    "pro-components": {
      "command": "pro-components-mcp",
      "args": []
    }
  }
}
```

也可以跳过全局安装，执行 `npm run build` 后将 `command` 设为 `node`，将 `args` 设为包含 `mcp/cli.mjs` 绝对路径的数组，例如 `["C:/projects/pro-components/mcp/cli.mjs"]`。修改文档或示例后重新构建并重启服务。

## 查询示例

所有工具接受可选的 `locale` 参数，默认使用 `zh-CN`，英文使用 `en-US`。组件名称不区分大小写，也可用文档页名称，例如 `layout`。

| 工具       | 示例参数                                                | 返回内容                                     |
| ---------- | ------------------------------------------------------- | -------------------------------------------- |
| `pro_list` | `{}`                                                    | 组件名和文档页名称                           |
| `pro_info` | `{"component":"ProLayout","prop":"navTheme"}`           | 按属性名筛选参数表，省略 `prop` 查看全部表格 |
| `pro_doc`  | `{"component":"ProFormCascader","locale":"en-US"}`      | 组件所在页的 Markdown 文档                   |
| `pro_demo` | `{"component":"ProLayout"}`                             | 当前页的示例 ID 和标题                       |
| `pro_demo` | `{"component":"ProLayout","id":"layout/nav-theme.tsx"}` | 对应的 TSX 源码                              |

部分组件共用一个文档页。示例保留仓库内的相对导入，复制到项目时需要一并处理依赖。服务只读取打包的目录数据，不执行示例代码。

## Development

Use Node.js 20 or newer. Run `npm ci` and `npm test` in this directory. The test builds the bilingual catalog and connects an MCP client over stdio. For local use, configure the client to run `node` with the absolute path to `mcp/cli.mjs`. Run `npm pack` to rebuild the catalog and create a standalone package. The CLI and its dependencies are distributed separately from the React components.
