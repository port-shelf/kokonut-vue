import type { Component, FunctionalComponent } from 'vue'
import type { PageNode } from './fold'
import { cloneVNode, createTextVNode, h, isVNode } from 'vue'

/**
 * Renders one page's content. The same page can be on screen twice at once
 * (under the turning sheet and on it), so a vnode is cloned before it is used.
 */
export const PageContent: FunctionalComponent<{ node: PageNode | undefined }> = (props) => {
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
PageContent.props = ['node']
