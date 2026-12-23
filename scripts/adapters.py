"""Generate framework entry points from the same validated SVG tree as React."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).parent / 'frameworks'
PEERS = {'vue': ('vue', '^3.3.0'), 'svelte': ('svelte', '^5.0.0'),
         'solid': ('solid-js', '^1.8.0'), 'angular': ('@angular/core', '>=20'),
         'astro': ('astro', '>=5'), 'jquery': ('jquery', '>=3')}
TYPES = {
    'vue': ('import type { FunctionalComponent, SVGAttributes } from "vue"', 'FunctionalComponent<SVGAttributes & { size?: string | number }>'),
    'solid': ('import type { Component, JSX } from "solid-js"', 'Component<JSX.SvgSVGAttributes<SVGSVGElement> & { size?: number | string }>'),
    'svelte': ('import type { Component } from "svelte"; import type { SVGAttributes } from "svelte/elements"', 'Component<SVGAttributes<SVGSVGElement> & { size?: number | string }>'),
    'astro': ('import type { HTMLAttributes } from "astro/types"', '(props: HTMLAttributes<"svg"> & { size?: number | string }) => any'),
}
KINDS = ('vue', 'svelte', 'angular', 'js', 'astro', 'solid', 'web-components', 'jquery')


def generate(path, manifest, entries):
    kind = path.name
    manifest.update(type='module', sideEffects=False, main='./index.js', types='./index.d.ts',
                    files=['index.js', 'index.d.ts'])
    if kind in PEERS:
        module, version = PEERS[kind]
        manifest['peerDependencies'] = {module: version}
    lines, types, sources = [], [], {}
    if kind in TYPES:
        types.append(TYPES[kind][0] + ';')
    if kind == 'angular':
        lines.append('import { Component, Input, ChangeDetectionStrategy } from "@angular/core";')
    if kind == 'vue':
        lines.append('import { h } from "vue";')
    if kind == 'solid':
        lines.append('import { mergeProps, splitProps } from "solid-js"; import { Dynamic } from "solid-js/web";')
    if kind in ('svelte', 'astro'):
        (path / 'icons').mkdir(exist_ok=True)
        manifest['files'].append('icons/')
        if kind == 'svelte':
            manifest.update(svelte='./index.js', exports={'.': {'types':'./index.d.ts', 'svelte':'./index.js','default':'./index.js'}})
    for key, name, root in entries:
        attrs = dict(root.attrib)
        attrs.pop('width', None)
        attrs.pop('height', None)
        body = ''.join(ET.tostring(child, encoding='unicode').replace(' xmlns="http://www.w3.org/2000/svg"', '') for child in root)
        # Keep template languages out of SVG attribute values.
        if any(c in body + ''.join(attrs.values()) for c in '{}'):
            raise ValueError(f'Unexpected template syntax in {key}')
        if kind in TYPES:
            types.append(f'export declare const {name}: {TYPES[kind][1]};')
        if kind == 'vue':
            lines.append(f'export function {name}({{size=20,...props}}) {{return h("svg",{{...{json.dumps(attrs)},width:size,height:size,...props,innerHTML:{json.dumps(body)}}})}}')
            lines.append(f'{name}.inheritAttrs=false;')
        elif kind == 'solid':
            lines.append(f'export function {name}(props) {{const [local,rest]=splitProps(props,["size"]); return Dynamic(mergeProps({{...{json.dumps(attrs)},get width(){{return local.size??20}},get height(){{return local.size??20}}}},rest,{{component:"svg",innerHTML:{json.dumps(body)}}}))}}')
        elif kind in ('astro', 'svelte', 'angular'):
            opening = ET.tostring(ET.Element('svg',attrs),encoding='unicode',short_empty_elements=False).split('>')[0]
            if kind == 'angular':
                template = opening + ' [attr.width]="size" [attr.height]="size">' + body + '</svg>'
                lines.append(f'@Component({{selector:"popicons-{key}",standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,template:{json.dumps(template)}}}) export class {name} {{ @Input() size: number|string = 20; }}')
            else:
                front = ('---\nconst {size=20,...attrs}=Astro.props;\n---' if kind == 'astro' else
                         '<script>let {size=20,...attrs}=$props();</script>')
                file = f'icons/{name}.{kind}'
                (path / file).write_text(front+'\n'+opening+' width={size} height={size} {...attrs}>'+body+'</svg>\n')
                lines.append(f'export {{ default as {name} }} from "./{file}";')
        else:
            sources[key] = ET.tostring(root, encoding='unicode')
    if kind == 'angular':
        (path/'index.ts').write_text('\n'.join(lines))
        (path/'tsconfig.json').write_text(json.dumps({'files':['index.ts'], 'compilerOptions':{
            'target':'ES2022','module':'ES2022','moduleResolution':'bundler','experimentalDecorators':True,
            'skipLibCheck':True,'declaration':True,'types':[]},'angularCompilerOptions':{'compilationMode':'partial'}}))
    elif sources:
        common = 'const icons='+json.dumps(sources,separators=(',',':'))+';\n'+(HERE/'dom.js').read_text()
        api = (HERE/f'{kind}.js').read_text()
        exports = {'js':'createIcon, createIcons','jquery':'install','web-components':'register'}[kind]
        lines = [common, api, 'export { '+exports+' };']
        types = ['export type IconName = '+ ' | '.join(map(json.dumps,sources))+';', (HERE/f'{kind}.d.ts').read_text()]
        init = {'js':'window.popicons={createIcon,createIcons}', 'jquery':'install(window.jQuery)', 'web-components':'register()'}[kind]
        (path/'browser.js').write_text('(()=>{\n'+common+api+'\n'+init+';})();')
        manifest.update(jsdelivr='browser.js',unpkg='browser.js',sideEffects=['./browser.js'])
        manifest['files'].append('browser.js')
    if kind != 'angular':
        (path/'index.js').write_text('\n'.join(lines)+'\n')
        (path/'index.d.ts').write_text('\n'.join(types)+'\n')
