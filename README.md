[![popicons • Free SVG icons for Figma, websites and apps](https://popicons.cc/popicons-share.jpg?v=d7a4eef426ce)](https://popicons.cc/)

# popicons

Hand-drawn icons for interfaces, drawn by [Filip](https://x.com/filip68k). Each icon comes in Line, Solid and Duotone on the same 20 × 20 grid.

[Browse icons](https://popicons.cc/icons/) · [Figma plugin](https://www.figma.com/community/plugin/1293959934134570572/popicons) · [Figma library](https://www.figma.com/community/file/1284451327063779637/popicons-icon-set)

## Try an icon

Search for [home](https://popicons.cc/icons/home/), switch styles and copy the example for your framework. In React, install `npm i @popicons/react` and import only the icons you use.

```jsx
import { PopiconsHomeLine } from '@popicons/react'

export function HomeLink() {
  return <a href="/"><PopiconsHomeLine width={20} height={20} aria-hidden="true" /> Home</a>
}
```

## Packages

| Framework | npm | Guide |
| --- | --- | --- |
| React | [@popicons/react](https://www.npmjs.com/package/@popicons/react) | [Get started](https://popicons.cc/react/) |
| React Native | [@popicons/react-native](https://www.npmjs.com/package/@popicons/react-native) | [Get started](https://popicons.cc/react-native/) |
| Vue 3 | [@popicons/vue](https://www.npmjs.com/package/@popicons/vue) | [Get started](https://popicons.cc/vue/) |
| Svelte 5 | [@popicons/svelte](https://www.npmjs.com/package/@popicons/svelte) | [Get started](https://popicons.cc/svelte/) |
| Astro | [@popicons/astro](https://www.npmjs.com/package/@popicons/astro) | [Get started](https://popicons.cc/astro/) |
| SolidJS | [@popicons/solid](https://www.npmjs.com/package/@popicons/solid) | [Get started](https://popicons.cc/solid/) |
| Angular | [@popicons/angular](https://www.npmjs.com/package/@popicons/angular) | [Get started](https://popicons.cc/angular/) |
| JavaScript | [@popicons/js](https://www.npmjs.com/package/@popicons/js) | [Get started](https://popicons.cc/js/) |
| jQuery | [@popicons/jquery](https://www.npmjs.com/package/@popicons/jquery) | [Get started](https://popicons.cc/jquery/) |
| Web Components | [@popicons/web-components](https://www.npmjs.com/package/@popicons/web-components) | [Get started](https://popicons.cc/web-components/) |
| SVG | [@popicons/svg](https://www.npmjs.com/package/@popicons/svg) | [Get started](https://popicons.cc/svg/) |

## AI assistants

[Set up the local MCP server](mcp/) to search by meaning, preview icons, get framework examples and optionally save SVGs to a project.

## Test locally

Use Node 24 and Python 3.10 or newer. These commands create and test npm archives locally without publishing.

```sh
(cd scripts/frameworks && npm ci --ignore-scripts)
bash scripts/frameworks/check.sh
node --test scripts/frameworks/recovery.test.mjs
```

The [package generator](scripts/build.py) reads [versioned catalogs](catalog/) and verifies the latest [SVGs](svg/). Framework tests render sample icons from packed archives. React Native tests simulate the SVG host components.

## Requests and support

[Suggest an icon or report a bug](https://github.com/uxthings/popicons/issues/new) on GitHub. For a custom set or animation, [book a call](https://cal.com/uxthings/popicons).

## License

[MIT](LICENSE)
