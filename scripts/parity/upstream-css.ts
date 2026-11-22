/**
 * 步骤文件 `upstreamCss` 里常用的几段：把 a11y-adjustments.json 里记录的非文字对比度调整（多是聚焦环）套到上游上。
 * 上游是 Tailwind v4，`ring-*` 只设 `--tw-ring-color`，覆盖这个变量就能换掉 ring 的颜色而不动形状。
 * 选择器从 `.preview-surface` 出发，只命中带着被改掉的那个 class 的元素。
 */
export const ZINC_400 = 'oklch(70.5% 0.015 286.067)'
export const ZINC_500 = 'oklch(55.2% 0.016 285.938)'

/** 亮色 `focus-visible:ring-zinc-400` → zinc-500（暗色保留 zinc-400 的写法：`ring-zinc-500 dark:ring-zinc-400`）。 */
export const LIGHT_FOCUS_RING_500 = `html:not(.dark) .preview-surface .focus-visible\\:ring-zinc-400:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`

/** 任意 ring class（如 `group-focus-visible:ring-zinc-400`、`has-[:focus-visible]:ring-zinc-400`）在亮色下换成 zinc-500：传入转义好的 class 名。 */
export function lightRing500(escapedClass: string): string {
  return `html:not(.dark) .preview-surface .${escapedClass} { --tw-ring-color: ${ZINC_500} !important; }`
}
