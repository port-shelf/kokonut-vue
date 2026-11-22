<!--
  Empty State: an empty list that shows what is missing and turns into it. The card in the drawing becomes your first project, ready to rename.
  Ported from Kokonut UI's empty-state (https://kokonutui.com/docs/feedback/empty-state, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { EmptyProject } from './defaults'
import { FolderGit2, Plus } from '@lucide/vue'
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, ref, useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { IMPORT_MS, REVEAL } from './defaults'
import Drawing from './Drawing.vue'
import Roll from './Roll.vue'
import Row from './Row.vue'

export interface EmptyStateProps {
  /** Headline shown while the list is empty. */
  title?: string
  /** Text under the headline. */
  description?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<EmptyStateProps>(), {
  title: 'No projects yet',
  description: 'A project keeps your pages, assets and deploys in one place.',
})

const emit = defineEmits<{
  /** Called with the project once it has been made: when it is added, or when an import has finished. */
  create: [project: EmptyProject]
}>()

const HEADER_BUTTON_EXIT = {
  opacity: 0,
  filter: 'blur(2px)',
  transition: { duration: 0.12 },
}
const HEADER_BUTTON_ANIMATE = { opacity: 1, filter: 'blur(0px)' }
const HEADER_BUTTON_INITIAL = { opacity: 0, filter: 'blur(2px)' }
const HEADER_BUTTON_TRANSITION = { duration: 0.2, delay: 0.15 }
const REVEAL_TRANSITION = { staggerChildren: 0.05, delayChildren: 0.1 }

const uid = useId()
const projects = ref<EmptyProject[]>([])
const editing = ref<number | null>(null)
const importing = ref<number | null>(null)
// Hovering the main button lifts the card that's about to be made.
const primed = ref(false)
let nextId = 1
let timer: number | undefined

onBeforeUnmount(() => window.clearTimeout(timer))

function add(from: EmptyProject['from']): void {
  const project: EmptyProject = {
    id: nextId++,
    name: from === 'github' ? 'kokonutui' : 'Untitled project',
    from,
  }
  primed.value = false
  projects.value = [project, ...projects.value]
  if (from === 'new') {
    editing.value = project.id
    emit('create', project)
  }
  else {
    importing.value = project.id
    timer = window.setTimeout(() => {
      importing.value = null
      emit('create', project)
    }, IMPORT_MS)
  }
}

function rename(id: number, name: string): void {
  projects.value = projects.value.map(p => p.id === id ? { ...p, name: name.trim() || p.name } : p)
}

function remove(id: number): void {
  projects.value = projects.value.filter(p => p.id !== id)
}

function onPointerEnter(event: PointerEvent): void {
  if (event.pointerType === 'mouse')
    primed.value = true
}

const empty = computed(() => projects.value.length === 0)
// The card in the drawing turns into the oldest row, and back again.
const morphId = computed(() => `${uid}-card`)
</script>

<template>
  <MotionConfig reduced-motion="user">
    <LayoutGroup :id="uid">
      <div
        v-bind="$attrs"
        :class="cn(
          'flex min-h-[380px] w-full max-w-md flex-col overflow-hidden rounded-[24px] border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
          props.class,
        )"
      >
        <div class="flex h-14 items-center justify-between border-zinc-200 border-b px-4 dark:border-zinc-800">
          <span class="flex items-center gap-1.5 font-medium text-[14px]">
            Projects
            <span class="text-zinc-500 tabular-nums dark:text-zinc-400">
              <Roll :value="projects.length" />
            </span>
          </span>
          <AnimatePresence :initial="false">
            <motion.button
              v-if="!empty"
              key="new"
              :animate="HEADER_BUTTON_ANIMATE"
              class="flex h-8 items-center gap-1.5 rounded-full bg-zinc-900 px-3 font-medium text-[12.5px] text-white outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
              :exit="HEADER_BUTTON_EXIT"
              :initial="HEADER_BUTTON_INITIAL"
              :transition="HEADER_BUTTON_TRANSITION"
              type="button"
              @click="add('new')"
            >
              <Plus aria-hidden="true" class="size-3.5" />
              New
            </motion.button>
          </AnimatePresence>
        </div>

        <div class="relative flex flex-1 flex-col">
          <div v-if="empty" class="flex flex-1 flex-col items-center justify-center px-8 py-8 text-center">
            <Drawing :morph-id="morphId" :primed="primed" />
            <motion.div
              animate="shown"
              initial="hidden"
              :transition="REVEAL_TRANSITION"
            >
              <motion.p
                class="mt-6 font-semibold text-[17px] tracking-tight"
                :variants="REVEAL"
              >
                {{ title }}
              </motion.p>
              <motion.p
                class="mx-auto mt-1 max-w-[260px] text-[13.5px] text-zinc-500 leading-snug dark:text-zinc-400"
                :variants="REVEAL"
              >
                {{ description }}
              </motion.p>
              <motion.div
                class="mt-5 flex items-center justify-center gap-2"
                :variants="REVEAL"
              >
                <button
                  class="flex h-9 items-center gap-1.5 rounded-full bg-zinc-900 px-4 font-medium text-[13px] text-white outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
                  type="button"
                  @blur="primed = false"
                  @click="add('new')"
                  @focus="primed = true"
                  @pointerenter="onPointerEnter"
                  @pointerleave="primed = false"
                >
                  <Plus aria-hidden="true" class="size-4" />
                  New project
                </button>
                <button
                  class="flex h-9 items-center gap-1.5 rounded-full bg-zinc-100 px-4 font-medium text-[13px] outline-hidden transition-colors duration-150 hover:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:bg-zinc-300 dark:bg-zinc-900 dark:active:bg-zinc-700 dark:hover:bg-zinc-800"
                  type="button"
                  @click="add('github')"
                >
                  <FolderGit2 aria-hidden="true" class="size-4" />
                  Import
                </button>
              </motion.div>
            </motion.div>
          </div>
          <ul v-else class="flex flex-col gap-1 p-2">
            <AnimatePresence :initial="false" mode="popLayout">
              <Row
                v-for="(project, index) in projects"
                :key="project.id"
                :editing="editing === project.id"
                :importing="importing === project.id"
                :layout-id="index === projects.length - 1 ? morphId : undefined"
                :project="project"
                @delete="remove(project.id)"
                @rename="(name) => {
                  rename(project.id, name)
                  editing = null
                }"
              />
            </AnimatePresence>
          </ul>
        </div>
      </div>
    </LayoutGroup>
  </MotionConfig>
</template>
