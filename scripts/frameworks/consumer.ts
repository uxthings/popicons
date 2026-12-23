import { PopiconsHomeLine as Vue } from '@popicons/vue'
import { PopiconsHomeLine as Solid } from '@popicons/solid'
import { PopiconsHomeLine as Svelte } from '@popicons/svelte'
import { PopiconsHomeLine as Astro } from '@popicons/astro'
import { PopiconsHomeLine as Angular } from '@popicons/angular'
import { PopiconsHomeLine as React } from '@popicons/react'
import { createIcon } from '@popicons/js'
import { register } from '@popicons/web-components'
import { install } from '@popicons/jquery'
import $ from 'jquery'
install($)
$('span').popicons('home-line', {size: 24}).addClass('icon')
register()
createIcon('heart-solid', {size: 24})
Solid({size:24})
Astro({size:24})
new Angular().size = 24
void [React, Svelte, Vue]
