#!/usr/bin/env python3
"""Build all npm packages from a versioned public icon snapshot."""
import argparse
import json
import re
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

import adapters
import docs

ROOT = Path(__file__).resolve().parents[1]
VARIANTS = ('line', 'solid', 'duotone')
BASE_VERSION = '0.0.29'
SPRITE_SIZE = 48
REPOSITORY = 'git+https://github.com/uxthings/popicons.git'
NS = 'http://www.w3.org/2000/svg'
ET.register_namespace('', NS)
ELEMENTS = set('svg g path rect circle ellipse line polyline polygon defs mask clipPath linearGradient radialGradient stop'.split())
ATTRIBUTES = set('width height viewBox fill fill-rule fill-opacity clip-rule clip-path d id mask mask-type maskUnits maskContentUnits clipPathUnits stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-dasharray stroke-dashoffset cx cy rx ry x y r transform opacity x1 x2 y1 y2 points gradientUnits gradientTransform offset stop-color stop-opacity fx fy'.split())
PAINT = {'fill', 'stroke', 'mask', 'clip-path', 'stop-color'}
REFERENCE = re.compile(r'url\(#[\w.:-]+\)', re.ASCII)
COLOR = re.compile(r'#[0-9a-fA-F]{3,8}|[a-zA-Z]+|rgba?\([0-9.,% ]+\)')
SLUG = re.compile(r'[a-z][a-z0-9]*(?:-[a-z0-9]+)*')
VERSION = re.compile(r'(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)')


def version_key(value):
    if not VERSION.fullmatch(value):
        raise ValueError(f'Invalid release version: {value}')
    return tuple(map(int, value.split('.')))


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


def tag(element):
    return element.tag.removeprefix('{' + NS + '}')


def read_svg(source):
    if not isinstance(source, str) or len(source) > 160_000 or '<!' in source or '<?' in source:
        raise ValueError('Expected a standalone SVG without a document declaration')
    root = ET.fromstring(source)
    if root.tag != f'{{{NS}}}svg' or not re.fullmatch(r'0\s+0\s+2[01]\s+2[01]', root.get('viewBox', '')):
        raise ValueError('Expected an SVG on the 20px Popicons grid')
    for element in root.iter():
        if tag(element) not in ELEMENTS or (element is not root and tag(element) == 'svg'):
            raise ValueError(f'Unsupported SVG element: {element.tag}')
        if (element.text or '').strip() or (element.tail or '').strip():
            raise ValueError('SVGs must contain vector shapes only')
        for name, value in element.attrib.items():
            if name not in ATTRIBUTES or (name in PAINT and not (COLOR.fullmatch(value) or REFERENCE.fullmatch(value))):
                raise ValueError(f'Unsupported SVG attribute: {name}')
    return root


def catalog(path):
    data = read_json(path)
    if data['version'] != path.stem:
        raise ValueError(f'{path.name} must match the version in the file')
    records = {}
    for icon in data['icons']:
        slug, category, tags, styles = (icon[key] for key in ('slug', 'category', 'tags', 'styles'))
        if not SLUG.fullmatch(slug) or slug in records or len(slug) > 90:
            raise ValueError(f'Invalid or repeated icon name: {slug}')
        if not isinstance(category, str) or not category.strip() or len(category) > 100:
            raise ValueError(f'Invalid category for {slug}')
        if not isinstance(tags, list) or not all(isinstance(item, str) and len(item) <= 100 for item in tags):
            raise ValueError(f'Invalid tags for {slug}')
        if set(styles) != set(VARIANTS):
            raise ValueError(f'{slug} needs exactly Line, Solid and Duotone')
        for style, source in styles.items():
            try:
                read_svg(source)
            except (ValueError, ET.ParseError) as error:
                raise ValueError(f'{slug} ({style}): {error}') from error
        records[slug] = icon
    if not records:
        raise ValueError('The catalog is empty')
    for icon in records.values():
        target = icon.get('replacement')
        if target is not None and (target not in records or 'replacement' in records[target]
                                   or icon['styles'] != records[target]['styles']):
            raise ValueError(f"Invalid replacement for {icon['slug']}")
    return records


def check_removals(previous, icons, removed):
    # Only the exact set reviewed for this release may leave the public exports.
    missing = previous - icons.keys()
    if not isinstance(removed, dict) or set(removed) != missing:
        raise ValueError('Unreviewed change to existing icon exports: ' + ', '.join(sorted(missing)))
    targets = [target for target in removed.values() if target is not None]
    if (any(not isinstance(t, str) or t in previous or t not in icons or 'replacement' in icons[t]
            for t in targets) or len(set(targets)) != len(targets)):
        raise ValueError('Invalid replacement for a removed export')


def releases():
    paths = sorted((ROOT / 'catalog').glob('*.json'), key=lambda path: version_key(path.stem))
    if not paths or paths[0].stem != BASE_VERSION:
        raise ValueError(f'Missing baseline catalog {BASE_VERSION}')
    history = {}
    previous = set()
    for path in paths:
        icons = catalog(path)
        check_removals(previous, icons, read_json(path).get('removedExports', {}))
        history[path.stem] = icons
        previous = set(icons)
    return history


def component_name(slug, variant):
    return 'Popicons' + ''.join(part.title() for part in slug.split('-')) + variant.title()


def write_catalog(path, version, icons):
    metadata = [{'slug': slug, 'category': icon['category'], 'tags': icon['tags'], 'sheet': index // SPRITE_SIZE}
                for index, (slug, icon) in enumerate(icons.items())]
    # Keep historical exports for existing imports and older plugin builds.
    aliases = {slug: i['replacement'] for slug, i in icons.items() if 'replacement' in i}
    write_json(path / 'catalog.json', {'version': version, 'icons': metadata, 'aliases': aliases})
    # One request per style in Figma, without leaking any editor coordinates.
    for variant in VARIANTS:
        write_json(path / 'figma' / f'{variant}.json', {
            'version': version, 'style': variant,
            'icons': {slug: icon['styles'][variant] for slug, icon in icons.items()},
        })


def jsx_attribute(name):
    return re.sub(r'-([a-z])', lambda part: part[1].upper(), name)


def render(element, native, root=False):
    name = tag(element)
    target = name[:1].upper() + name[1:] if native else json.dumps(name)
    props = {jsx_attribute(key): val for key, val in element.attrib.items()}
    if root:
        props = {'xmlns': NS, 'width': '20', 'height': '20', **props}
    children = [render(child, native) for child in element]
    attrs = json.dumps(props, ensure_ascii=False, separators=(',', ':'))
    if root:
        attrs = attrs[:-1] + ', ...props}'
    return f'createElement({target}, {attrs}' + ''.join(f', {child}' for child in children) + ')'


def build_packages(path, version, icons):
    entries = [(f'{slug}-{variant}', component_name(slug, variant), read_svg(icon['styles'][variant]))
               for slug, icon in icons.items() for variant in VARIANTS]
    for kind in ('react', 'react-native', 'svg', *adapters.KINDS):
        directory = path / kind
        directory.mkdir(parents=True, exist_ok=True)
        native = kind == 'react-native'
        manifest = {
            'name': f'@popicons/{kind}', 'version': version,
            'description': 'Hand-drawn icons in Line, Solid, and Duotone.',
            'license': 'MIT', 'homepage': 'https://popicons.cc/',
            'repository': {'type': 'git', 'url': REPOSITORY},
            'bugs': {'url': 'https://github.com/uxthings/popicons/issues'},
            'publishConfig': {'access': 'public'},
        }
        if kind in adapters.KINDS:
            adapters.generate(directory, manifest, entries)
        elif kind == 'svg':
            manifest['files'] = [*VARIANTS, 'catalog.json', 'figma']
            write_catalog(directory, version, icons)
            for variant in VARIANTS:
                (directory / variant).mkdir(exist_ok=True)
                for slug, icon in icons.items():
                    (directory / variant / f'{slug}.svg').write_text(icon['styles'][variant], encoding='utf-8')
        else:
            manifest.update(main='popicons.js', module='popicons.mjs', types='popicons.d.ts', sideEffects=False,
                            files=['popicons.js', 'popicons.mjs', 'popicons.d.ts'], peerDependencies={'react': '*'})
            declarations = ['import type { FunctionComponent, SVGProps } from "react";']
            prop_type = 'SVGProps<SVGSVGElement>'
            if native:
                manifest['peerDependencies']['react-native-svg'] = '*'
                declarations.append('import type { SvgProps } from "react-native-svg";')
                prop_type = 'SvgProps'
            functions = []
            tags = set()
            names = []
            for slug, icon in icons.items():
                for variant in VARIANTS:
                    root = read_svg(icon['styles'][variant])
                    tags.update(tag(element) for element in root.iter())
                    name = component_name(slug, variant)
                    names.append(name)
                    functions.append(f'function {name}(props) {{\n  return {render(root, native, root=True)};\n}}\n')
                    declarations.append(f'export const {name}: FunctionComponent<{prop_type}>;')
            if len(names) != len(set(names)):
                raise ValueError('Two icon names generate the same React export')
            esm = ['import { createElement } from "react";']
            cjs = ['const { createElement } = require("react");']
            if native:
                imports = ', '.join(sorted(name[:1].upper() + name[1:] for name in tags))
                esm.append(f'import {{ {imports} }} from "react-native-svg";')
                cjs.append(f'const {{ {imports} }} = require("react-native-svg");')
            (directory / 'popicons.mjs').write_text('\n'.join(esm + [''] + ['export ' + function for function in functions]), encoding='utf-8')
            (directory / 'popicons.js').write_text('\n'.join(cjs + [''] + functions + [f'exports.{name} = {name};' for name in names]), encoding='utf-8')
            (directory / 'popicons.d.ts').write_text('\n'.join(declarations) + '\n', encoding='utf-8')
        docs.package(directory, manifest)
        write_json(directory / 'package.json', manifest)
        shutil.copyfile(ROOT / 'LICENSE', directory / 'LICENSE')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('target', choices=['packages', 'versions'])
    parser.add_argument('--out', type=Path, default=ROOT / 'dist')
    parser.add_argument('--version')
    args = parser.parse_args()
    history = releases()
    if args.target == 'versions':
        print('\n'.join(history))
        return
    version = args.version or next(reversed(history))
    if version == next(reversed(history)):
        for old in read_json(ROOT / 'catalog' / f'{version}.json').get('removedExports', {}):
            if any((ROOT / 'svg' / style / (old + '.svg')).exists() for style in VARIANTS):
                raise ValueError(f'Removed SVG still present: {old}')
        for slug, icon in history[version].items():
            for style, source in icon['styles'].items():
                if (ROOT / 'svg' / style / (slug + '.svg')).read_text() != source:
                    raise ValueError(f'SVG differs from the catalog: {style}/{slug}')
    build_packages(args.out, version, history[version])


if __name__ == '__main__':
    main()
