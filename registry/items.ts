/**
 * registry 条目清单：每个条目对应上游 registry 里的同名条目（名字保持一致，方便对照同步）。
 *
 * 这里只写名字、类型、文件和描述。dependencies 和 registryDependencies 不手写，
 * 由 scripts/registry/generate.ts 根据源码里的 import 推导，避免声明和代码不一致。
 *
 * 文件路径相对 registry/ 目录。目录结构决定了 shadcn-vue 把文件装到用户项目的哪里：
 * - `lib/utils.ts` → 用户的 lib 目录
 * - `composables/<useX>.ts` → 用户的 composables 目录
 * - `components/kokonut-vue/<Name>/*` → 用户的 components 目录下的 kokonut-vue/<Name>/，避免和用户自己的组件重名
 *
 * 源码里引用 registry 内部文件时统一写成 `@/registry/kokonut-vue/...`（仓库里这个别名指向 registry/），
 * shadcn-vue 安装时会把它改写成用户项目的别名：
 * - `@/registry/kokonut-vue/lib/utils` → 用户的 utils（shadcn-vue init 时生成，提供 cn），不算依赖
 * - `@/registry/kokonut-vue/ui/<name>` → 用户的 ui 目录，记为 shadcn-vue 官方组件 `<name>` 的 registryDependency
 * - 其他内部文件（composable、别的组件）→ 记为它所属条目的 URL registryDependency，由那个条目单独安装
 */

export type RegistryFileType = 'registry:component' | 'registry:composable' | 'registry:lib'

export interface RegistryItemSource {
  name: string
  type: RegistryFileType
  title?: string
  description: string
  files: Array<{
    path: string
    type: RegistryFileType
    target?: string
  }>
}

export const items: RegistryItemSource[] = [
  {
    name: 'utils',
    type: 'registry:lib',
    description: 'The cn utility for merging Tailwind CSS classes, built on clsx and tailwind-merge.',
    files: [{ path: 'lib/utils.ts', type: 'registry:lib' }],
  },
  {
    name: 'use-auto-resize-textarea',
    type: 'registry:composable',
    description: 'Vue composable that auto-resizes a textarea to fit its content between a min and max height.',
    files: [{ path: 'composables/useAutoResizeTextarea.ts', type: 'registry:composable' }],
  },
  {
    name: 'use-click-outside',
    type: 'registry:composable',
    description: 'Vue composable that runs a callback when the user clicks outside the referenced element.',
    files: [{ path: 'composables/useClickOutside.ts', type: 'registry:composable' }],
  },
  {
    name: 'use-copy-to-clipboard',
    type: 'registry:composable',
    description: 'Vue composable that copies text to the clipboard and exposes a copied state with a reset timeout.',
    files: [{ path: 'composables/useCopyToClipboard.ts', type: 'registry:composable' }],
  },
  {
    name: 'use-mobile',
    type: 'registry:composable',
    description: 'Vue composable that reports whether the viewport is below the 768px mobile breakpoint.',
    files: [{ path: 'composables/useMobile.ts', type: 'registry:composable' }],
  },
  {
    name: 'hold-button',
    type: 'registry:component',
    title: 'Hold Button',
    description: 'Press and hold to confirm, with a fill that drains back on early release and a drawn check on completion.',
    files: [
      { path: 'components/kokonut-vue/HoldButton/HoldButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/HoldButton/index.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'ai-prompt',
    type: 'registry:component',
    title: 'AI Input Selector',
    description: 'AI chat input with a model menu, a separate Effort control, file chips you can drop or paste, a / command menu, and Stop while replying.',
    files: [
      { path: 'components/kokonut-vue/AiPrompt/AiPrompt.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AiPrompt/AttachmentChip.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AiPrompt/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/AiPrompt/EffortBars.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AiPrompt/ModelIcon.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AiPrompt/index.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'morphic-navbar',
    type: 'registry:component',
    title: 'Split Nav',
    description: 'Navigation bar that splits around the active link, with drag-to-scrub, flick projection and an optional compact fold.',
    files: [
      { path: 'components/kokonut-vue/MorphicNavbar/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MorphicNavbar/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MorphicNavbar/MorphicNavbar.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MorphicNavbar/NavSegment.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MorphicNavbar/utils.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'halftone-background',
    type: 'registry:component',
    title: 'Halftone Background',
    description: 'Any image, or a lit sphere, printed as a halftone dot screen, with a loupe that looks closer under the cursor, built with React and canvas.',
    files: [
      { path: 'components/kokonut-vue/HalftoneBackground/halftone.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/HalftoneBackground/HalftoneBackground.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/HalftoneBackground/index.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'smooth-drawer',
    type: 'registry:component',
    title: 'Smooth Drawer',
    description: 'Checkout bottom sheet on Vaul snap points, peeking at the total and dragging up for details.',
    files: [
      { path: 'components/kokonut-vue/SmoothDrawer/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SmoothDrawer/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SmoothDrawer/RollingAmount.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SmoothDrawer/SmoothDrawer.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'notification-stack',
    type: 'registry:component',
    title: 'Notification Stack',
    description: 'Stacked notifications that fan out on hover and swipe away, built with React and Tailwind CSS.',
    files: [
      { path: 'components/kokonut-vue/NotificationStack/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/NotificationStack/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/NotificationStack/NotificationStack.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'morph-popover',
    type: 'registry:component',
    title: 'Morph Popover',
    description: 'A button that grows into the form it opens, with its label sliding up to become the title, then shrinks into a confirmation.',
    files: [
      { path: 'components/kokonut-vue/MorphPopover/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MorphPopover/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MorphPopover/MorphPopover.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'particle-button',
    type: 'registry:component',
    title: 'Particle Button',
    description: 'A status button for async actions, with a spinner, a drawn check and a particle burst on success.',
    files: [
      { path: 'components/kokonut-vue/ParticleButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ParticleButton/ParticleBurst.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/ParticleButton/ParticleButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/ParticleButton/particles.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'v0-button',
    type: 'registry:component',
    title: 'V0 Button',
    description: 'Open in v0 button that sends a component registry JSON to v0.dev for instant editing, built with React, the shadcn Button, and Tailwind CSS.',
    files: [
      { path: 'components/kokonut-vue/V0Button/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/V0Button/V0Button.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'gradient-button',
    type: 'registry:component',
    title: 'Gradient Button',
    description: 'Layered gradient button with emerald, purple and orange variants, a gradient border, a soft inner glow, press feedback and an optional icon.',
    files: [
      { path: 'components/kokonut-vue/GradientButton/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/GradientButton/GradientButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/GradientButton/index.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'attract-button',
    type: 'registry:component',
    title: 'Magnet Button',
    description: 'A call-to-action button wrapped in a field of iron filings that align to its magnetic field and lean toward your cursor.',
    files: [
      { path: 'components/kokonut-vue/AttractButton/attract.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/AttractButton/AttractButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AttractButton/index.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'command-button',
    type: 'registry:component',
    title: 'Command Button',
    description: 'A button with its shortcut drawn as keycaps that sink as you press the real keys.',
    files: [
      { path: 'components/kokonut-vue/CommandButton/CommandButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CommandButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CommandButton/Keycap.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CommandButton/shortcut.ts', type: 'registry:component' },
    ],
  },
  {
    name: 'switch-button',
    type: 'registry:component',
    title: 'Switch Button',
    description: 'Light and dark theme toggle whose sun folds into a moon while the new theme spreads from the button as a circle.',
    files: [
      { path: 'components/kokonut-vue/SwitchButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SwitchButton/switch.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SwitchButton/SwitchButton.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'slide-text-button',
    type: 'registry:component',
    title: 'Slide Text Button',
    description: 'Animated link button with a vertical text slide on hover and default and ghost variants, built with React, Next.js Link, and Tailwind CSS.',
    files: [
      { path: 'components/kokonut-vue/SlideTextButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SlideTextButton/SlideTextButton.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'pull-cord',
    type: 'registry:component',
    title: 'Pull Cord',
    description: 'A lamp switch you pull on a swinging cord, built with React and a rope simulation.',
    files: [
      { path: 'components/kokonut-vue/PullCord/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PullCord/cord.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PullCord/PullCord.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'tear-button',
    type: 'registry:component',
    title: 'Tear Button',
    description: 'A confirm button you tear off like a ticket stub, hole by hole.',
    files: [
      { path: 'components/kokonut-vue/TearButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/TearButton/tear.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/TearButton/TearButton.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'bell-button',
    type: 'registry:component',
    title: 'Bell Button',
    description: 'A subscribe button whose bell swings and rings, with a clapper that really strikes.',
    files: [
      { path: 'components/kokonut-vue/BellButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BellButton/bell.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BellButton/BellButton.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'undo-button',
    type: 'registry:component',
    title: 'Undo Button',
    description: 'An action button that gives you a few seconds to take it back, with the time left drawn around its own edge.',
    files: [
      { path: 'components/kokonut-vue/UndoButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/UndoButton/UndoButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/UndoButton/UndoCountdown.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'slide-to-confirm',
    type: 'registry:component',
    title: 'Slide to Confirm',
    description: 'A confirm control for payments and other actions you can\'t take back. Slide the thumb to the end, or flick it.',
    files: [
      { path: 'components/kokonut-vue/SlideToConfirm/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SlideToConfirm/SlideToConfirm.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'save-button',
    type: 'registry:component',
    title: 'Save Button',
    description: 'A bookmark button that files into collections. Tap to save to the last one, then change it or make a new one from the strip.',
    files: [
      { path: 'components/kokonut-vue/SaveButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SaveButton/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SaveButton/SaveButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SaveButton/Ribbon.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SaveButton/SavePicker.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'cart-button',
    type: 'registry:component',
    title: 'Cart Button',
    description: 'An Add button that opens into a quantity stepper in place, with a bin at one and press-and-hold to repeat.',
    files: [
      { path: 'components/kokonut-vue/CartButton/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CartButton/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CartButton/CartButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CartButton/AddToCartButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CartButton/MinusGlyph.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CartButton/RollingText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'type-writer',
    type: 'registry:component',
    title: 'Typing Text',
    description: 'Typewriter text that makes the odd typo and corrects it, erases by selecting, and blinks its caret only when idle, built with React and Motion.',
    files: [
      { path: 'components/kokonut-vue/TypeWriter/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/TypeWriter/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/TypeWriter/typewriter.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/TypeWriter/TypeWriter.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'dynamic-text',
    type: 'registry:component',
    title: 'Dynamic Text',
    description: 'Morphing text where shared letters travel, old ones fall and new ones land, with decode and cycle modes.',
    files: [
      { path: 'components/kokonut-vue/DynamicText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/DynamicText/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/DynamicText/dynamic-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/DynamicText/DecodeLayer.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/DynamicText/MorphLayer.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/DynamicText/DynamicText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'glitch-text',
    type: 'registry:component',
    title: 'Glitch Text',
    description: 'Flat text that cuts into hard-shifted bands with a thin red/cyan split, on idle, hover or text change.',
    files: [
      { path: 'components/kokonut-vue/GlitchText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/GlitchText/glitch-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/GlitchText/LayerText.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/GlitchText/GlitchText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'swoosh-text',
    type: 'registry:component',
    title: 'Extruded Text',
    description: 'Zinc 3D extruded text lit by your pointer, with letters that press in like keycaps.',
    files: [
      { path: 'components/kokonut-vue/SwooshText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SwooshText/swoosh-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SwooshText/SwooshLetter.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SwooshText/SwooshText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'plucked-text',
    type: 'registry:component',
    title: 'Plucked Text',
    description: 'A headline sitting on a string you can pluck, strum and let ring, built with React and real string physics.',
    files: [
      { path: 'components/kokonut-vue/PluckedText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PluckedText/plucked-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PluckedText/PluckedText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'cradle-text',
    type: 'registry:component',
    title: 'Cradle Text',
    description: 'A headline hung like a Newton\'s cradle, so a knock on one letter clacks through the word, built with React and pendulum physics.',
    files: [
      { path: 'components/kokonut-vue/CradleText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CradleText/cradle-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CradleText/CradleText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'spoiler-text',
    type: 'registry:component',
    title: 'Spoiler Text',
    description: 'Inline text hidden under drifting specks, like a chat spoiler. A click blows the specks away from the point you touched.',
    files: [
      { path: 'components/kokonut-vue/SpoilerText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SpoilerText/spoiler-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SpoilerText/Spoiler.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SpoilerText/SpoilerText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'marker-text',
    type: 'registry:component',
    title: 'Marker Text',
    description: 'Hand-drawn highlights, underlines, circles, boxes and strikes that draw themselves in reading order when the text comes into view.',
    files: [
      { path: 'components/kokonut-vue/MarkerText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MarkerText/marker-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MarkerText/Mark.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MarkerText/MarkerLayer.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MarkerText/MarkerText.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MarkerText/MarkerTextDemo.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'shadow-text',
    type: 'registry:component',
    title: 'Shadow Text',
    description: 'A headline that works as a sundial. Each letter casts a long, soft shadow set by the reader\'s clock, and bringing the pointer close turns it into a lamp.',
    files: [
      { path: 'components/kokonut-vue/ShadowText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ShadowText/shadow-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ShadowText/ShadowText.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/ShadowText/ShadowTextDemo.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'split-flap-text',
    type: 'registry:component',
    title: 'Split Flap Text',
    description: 'Departure-board lettering for headlines and status lines. Each tile flips only as far as its new letter, on a hinge, a beat after its neighbour.',
    files: [
      { path: 'components/kokonut-vue/SplitFlapText/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SplitFlapText/split-flap-text.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SplitFlapText/SplitFlapHalf.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SplitFlapText/SplitFlapTile.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/SplitFlapText/SplitFlapText.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'card-flip',
    type: 'registry:component',
    title: 'Flick Card',
    description: 'A two-sided card you spin with a drag or a flick, with thickness, light and a floor shadow that follow the angle.',
    files: [
      { path: 'components/kokonut-vue/CardFlip/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardFlip/flick.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardFlip/ticket.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardFlip/TicketField.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardFlip/TicketFront.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardFlip/TicketBack.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardFlip/CardFlip.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'card-stack',
    type: 'registry:component',
    title: 'Throw Deck',
    description: 'A pile of image cards you drag, flick off the top and send under the deck, with arrow keys and a details view.',
    files: [
      { path: 'components/kokonut-vue/CardStack/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardStack/physics.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardStack/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardStack/DeckArt.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CardStack/CardStack.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'liquid-glass-card',
    type: 'registry:component',
    title: 'Now Playing',
    description: 'Music card with a spinning disc you can grab and turn to scrub, built with Vue and Tailwind CSS.',
    files: [
      { path: 'components/kokonut-vue/LiquidGlassCard/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/engine.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/glass.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/GlassFilter.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/Disc.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/Tonearm.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/RollDigit.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/RollingTime.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/LiquidButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/LiquidGlassCard.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGlassCard/NowPlaying.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'apple-activity-card',
    type: 'registry:component',
    title: 'Apple Activity Card',
    description: 'Activity rings that draw with a count-up, lap past 100% with a shadowed end cap and dim to focus, built with Vue and Motion.',
    files: [
      { path: 'components/kokonut-vue/AppleActivityCard/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/AppleActivityCard/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/AppleActivityCard/ring.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/AppleActivityCard/ActivityRing.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AppleActivityCard/ActivityLegend.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/AppleActivityCard/AppleActivityCard.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'bento-grid',
    type: 'registry:component',
    title: 'Widget Grid',
    description: 'Dashboard widgets you lift, drag and resize on a 6-column grid, with spring physics and full keyboard support.',
    files: [
      { path: 'components/kokonut-vue/BentoGrid/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/engine.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/layout.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/styles.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/NodeOut.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/RevenueWidget.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/UsersWidget.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/TimelineWidget.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/NotesWidget.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/UptimeWidget.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/StorageWidget.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/WidgetCell.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BentoGrid/BentoGrid.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'currency-transfer',
    type: 'registry:component',
    title: 'Currency Transfer',
    description: 'Transfer tracker that converts the amount in place, walks through each step on a filling rail and ends with a copyable reference.',
    files: [
      { path: 'components/kokonut-vue/CurrencyTransfer/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/format.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/useProgress.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/RollingNumber.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/SwapSymbol.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/StepNode.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/TxnId.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CurrencyTransfer/CurrencyTransfer.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'carousel-cards',
    type: 'registry:component',
    title: 'Momentum Rail',
    description: 'A card rail you flick with momentum, snapping on a spring, with scroll-driven cover-flow depth and parallax.',
    files: [
      { path: 'components/kokonut-vue/CarouselCards/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/scenes.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/momentum.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/RailScene.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/FavoriteButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/RailCard.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/CarouselCards/CarouselCards.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'liquid-gauge',
    type: 'registry:component',
    title: 'Liquid Gauge',
    description: 'A usage meter filled with liquid that sloshes, ripples and bubbles, built with React and a wave simulation.',
    files: [
      { path: 'components/kokonut-vue/LiquidGauge/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGauge/liquid.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGauge/GaugeText.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LiquidGauge/LiquidGauge.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'activity-terrain',
    type: 'registry:component',
    title: 'Activity Terrain',
    description: 'A contribution heatmap that tilts up into a 3D terrain you can turn, built with React and canvas.',
    files: [
      { path: 'components/kokonut-vue/ActivityTerrain/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ActivityTerrain/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ActivityTerrain/terrain.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ActivityTerrain/ActivityTerrain.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'page-flip',
    type: 'registry:component',
    title: 'Page Flip',
    description: 'A book you turn by the corner. Drag a page over the spine or tap to turn it.',
    files: [
      { path: 'components/kokonut-vue/PageFlip/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/fold.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/PageContent.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/Paper.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/NavButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/CoverPage.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/WelcomePage.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/CoursePage.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/BackPage.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/PageFlip/PageFlip.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'receipt-printer',
    type: 'registry:component',
    title: 'Receipt Printer',
    description: 'A receipt that prints line by line, then tears off and falls when you pull it, built with React.',
    files: [
      { path: 'components/kokonut-vue/ReceiptPrinter/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ReceiptPrinter/printer.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/ReceiptPrinter/Receipt.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/ReceiptPrinter/ReceiptPrinter.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'metric-card',
    type: 'registry:component',
    title: 'Metric Card',
    description: 'A revenue KPI card. Scrub a day, drag a range, or pick a segment; the number rolls, the line morphs and the breakdown follows.',
    files: [
      { path: 'components/kokonut-vue/MetricCard/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MetricCard/metric.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/MetricCard/RollingNumber.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MetricCard/Breakdown.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/MetricCard/MetricCard.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'uptime-card',
    type: 'registry:component',
    title: 'Uptime Card',
    description: 'A status page card with 90 days per service that swell under the cursor, and a day you click opens its incident log.',
    files: [
      { path: 'components/kokonut-vue/UptimeCard/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/UptimeCard/uptime.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/UptimeCard/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/UptimeCard/UptimeCard.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'spending-ring',
    type: 'registry:component',
    title: 'Spending Ring',
    description: 'A spending breakdown you spin like a dial; flick the ring and it settles with a category under the marker.',
    files: [
      { path: 'components/kokonut-vue/SpendingRing/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SpendingRing/spending.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SpendingRing/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/SpendingRing/SpendingRing.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'boarding-pass',
    type: 'registry:component',
    title: 'Boarding Pass',
    description: 'A boarding pass that keeps itself current. When the gate or times change, only the changed characters roll over, the old value struck through.',
    files: [
      { path: 'components/kokonut-vue/BoardingPass/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BoardingPass/boarding.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/BoardingPass/BoardingFlap.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BoardingPass/BoardingField.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BoardingPass/BoardingBarcode.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/BoardingPass/BoardingPass.vue', type: 'registry:component' },
    ],
  },
  {
    name: 'lightbox-grid',
    type: 'registry:component',
    title: 'Lightbox Grid',
    description: 'A photo grid whose thumbnails grow into a full view and fly back to their slot when you drag them down.',
    files: [
      { path: 'components/kokonut-vue/LightboxGrid/index.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LightboxGrid/geometry.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LightboxGrid/defaults.ts', type: 'registry:component' },
      { path: 'components/kokonut-vue/LightboxGrid/LightboxButton.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LightboxGrid/LightboxViewer.vue', type: 'registry:component' },
      { path: 'components/kokonut-vue/LightboxGrid/LightboxGrid.vue', type: 'registry:component' },
    ],
  },
]
