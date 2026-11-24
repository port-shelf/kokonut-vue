import type { Component, FunctionalComponent, VNode } from 'vue'
import { cloneVNode, Comment, createTextVNode, Fragment, h, isVNode, Text } from 'vue'

/** Renders a shape's content: plain text, a ready-made vnode or a component. */
export const ShapeContent: FunctionalComponent<{ node: Component | VNode | string | null | undefined }> = (props) => {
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
ShapeContent.props = ['node']

/** True when slot output shows something: not just comments, empty text or empty fragments. */
export function hasContent(nodes: VNode[] | undefined): boolean {
  return (nodes ?? []).some((node) => {
    if (node.type === Comment) {
      return false
    }
    if (node.type === Text) {
      return typeof node.children === 'string' && node.children.trim() !== ''
    }
    if (node.type === Fragment) {
      return Array.isArray(node.children) && hasContent(node.children as VNode[])
    }
    return true
  })
}
