import type { Component, FunctionalComponent } from 'vue'
import type { TabNode } from './tabs'
import { cloneVNode, createTextVNode, h, isVNode } from 'vue'

/** Renders one tab's panel content: a component, a vnode (cloned, so it can be reused), plain text, or nothing. */
export const TabContent: FunctionalComponent<{ node: TabNode | undefined }> = (props) => {
  const node = props.node
  if (node === null || node === undefined) {
    return null
  }
  if (typeof node === 'string') {
    return createTextVNode(node)
  }
  if (isVNode(node)) {
    return cloneVNode(node)
  }
  return h(node as Component)
}
TabContent.props = ['node']
