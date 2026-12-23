# popicons for AI assistants

Search the official catalog, preview a drawing and get installation instructions without leaving your editor. The server reads the latest version in this checkout and works offline. Run `git pull --ff-only` and restart the server to pick up a new catalog.

## Setup

Use Node 22 or newer and an MCP client with stdio support.

```sh
git clone https://github.com/uxthings/popicons.git
cd popicons/mcp
npm ci --ignore-scripts
npm test
```

Replace the example path with the absolute path to the server in your checkout. Add this entry to your client's MCP configuration and restart the client.

```json
{
  "mcpServers": {
    "popicons": {
      "command": "node",
      "args": ["/absolute/path/to/popicons/mcp/server.mjs"]
    }
  }
}
```

## Try it

> Find an icon for residence. Show me the duotone preview and give me its Vue import.

- `search_icons` ranks names, tags and categories.
- `get_icon` returns a PNG preview, original SVG and an example for any of the [official packages](../README.md#packages). You decide when to run the npm command.
- `save_svg` is available only if you append `"--output-dir", "/absolute/path/to/project/icons"` to the args array. Use an existing directory dedicated to icons. The tool creates files like `home-duotone.svg` and refuses to replace existing files.

No API keys or hosted service are required. The MCP client receives tool results and may share them with your model provider.
