"""Generate package documentation and search metadata from the version being packed."""

SITE = 'https://popicons.cc/'
REPO = 'https://github.com/uxthings/popicons'
BANNER = f'[![popicons • Free SVG icons for Figma, websites and apps]({SITE}popicons-share.jpg?v=d7a4eef426ce)]({SITE})'
EXAMPLES = {
    'react': ('React', 'jsx', 'react nextjs jsx', 'Use width and height to size the SVG. It inherits the surrounding text color.', '<PopiconsHomeLine width={20} height={20} />'),
    'react-native': ('React Native', 'jsx', 'react-native expo react-native-svg', 'In Expo projects, use `npx expo install react-native-svg` for the SDK-compatible version.', '<PopiconsHomeLine width={20} height={20} color="#201f29" />'),
    'vue': ('Vue 3', 'vue', 'vue vue3 nuxt', 'In a Vue 3.3+ single-file component, bind size to a number or a reactive value.', '<script setup>\nIMPORT\n</script>\n<template>\n  <PopiconsHomeLine :size="20" />\n</template>'),
    'svelte': ('Svelte 5', 'svelte', 'svelte sveltekit', 'Add the import to your Svelte component. Pass a size or other SVG attributes in the markup.', '<script>\n  IMPORT\n</script>\n<PopiconsHomeLine size={20} />'),
    'astro': ('Astro', 'astro', 'astro astro-component', 'Import the component in the frontmatter of an Astro 5+ page. It renders without client hydration.', '---\nIMPORT\n---\n<PopiconsHomeLine size={20} />'),
    'solid': ('SolidJS', 'jsx', 'solid-js solidjs', 'Use in a SolidJS 1.8+ component. Pass a signal value for reactive sizing.', '<PopiconsHomeLine size={20} />'),
    'angular': ('Angular', 'ts', 'angular standalone', 'For Angular 20+, add the standalone icon to the imports array.', """import { Component } from '@angular/core'
IMPORT

@Component({
  selector: 'app-example',
  imports: [PopiconsHomeLine],
  template: '<popicons-home-line [size]="20" />'
})
export class Example {}"""),
    'js': ('JavaScript', 'js', 'javascript vanilla-js dom', 'Use createIcon for a single element or createIcons() for existing data-popicons attributes.', """import { createIcon } from '@popicons/js'

document.body.append(createIcon('home-line'))"""),
    'jquery': ('jQuery', 'js', 'jquery jquery-plugin', 'Install once on jQuery 3+. The plugin replaces the selected element’s contents.', """import $ from 'jquery'
import { install } from '@popicons/jquery'

install($)
$('<span>').appendTo('body').popicons('home-line')"""),
    'web-components': ('Web Components', 'js', 'web-components custom-elements html', 'Call register once in a browser module. Change the name attribute to switch styles.', """import { register } from '@popicons/web-components'

register()
const icon = document.createElement('pop-icon')
icon.setAttribute('name', 'home-line')
document.body.append(icon)"""),
    'svg': ('SVG', 'js', 'svg-icons svg-files figma', 'Import the SVG as a URL in Vite, or copy files from line/, solid/ and duotone/ into your project. Inline SVGs inherit text color.', """import home from '@popicons/svg/line/home.svg'

const icon = new Image(20, 20)
icon.src = home
icon.alt = ''
document.body.append(icon)"""),
}


def package(directory, manifest):
    key = directory.name
    label, language, keywords, note, example = EXAMPLES[key]
    name = manifest['name']
    manifest.update(homepage=SITE+key+'/', keywords=['popicons','icons','svg','icon-library','duotone',*keywords.split()],
                    description=f'Hand-drawn icons for {label} in Line, Solid and Duotone styles.')
    if key in ('react','react-native','solid'):
        example = 'IMPORT\n\nexport function HomeIcon() {\n  return '+example+'\n}'
    example = example.replace('IMPORT', "import { PopiconsHomeLine } from '"+name+"'")
    install = name + {'react-native':' react-native-svg','jquery':' jquery'}.get(key,'')
    classic = ''
    if key in ('js','jquery','web-components'):
        hint = {'js':'Call `window.popicons.createIcons()` after the markup is available.',
                'jquery':'Load jQuery first. The plugin installs itself.',
                'web-components':'The script registers `<pop-icon>` automatically.'}[key]
        classic = f'## Classic scripts\n\n{hint}\n\n```html\n<script src="https://cdn.jsdelivr.net/npm/{name}@{manifest["version"]}/browser.js"></script>\n```\n\n'
    (directory/'README.md').write_text(f"""{BANNER}

# popicons for {label}

{manifest['description']} Drawn on a 20 × 20 grid with a 1.5 px Line stroke.

[Browse icons]({SITE}icons/?package={key}) · [Interactive {label} guide]({manifest['homepage']}) · [Source]({REPO})

## Installation

```sh
npm i {install}
```

## Home icon

{note}

```{language}
{example}
```

[Compare all three styles]({SITE}icons/home/?package={key}) or [find another icon]({SITE}icons/?package={key}).

{classic}## License

[MIT]({REPO}/blob/main/LICENSE) · [Request an icon]({REPO}/issues/new)
""")
