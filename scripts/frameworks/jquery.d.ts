declare global {
  interface JQuery<TElement = HTMLElement> {
    popicons(name: IconName, options?: {size?: string | number; color?: string; label?: string}): this;
  }
}
export function install($: {fn: object}): void;
