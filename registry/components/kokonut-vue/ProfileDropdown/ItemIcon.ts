import type { Component, FunctionalComponent, VNode } from 'vue'
import { cloneVNode, createTextVNode, h, isVNode } from 'vue'

/**
 * Renders a menu item's icon as given. The same vnode (the sample items) can
 * be on screen more than once, so a vnode is cloned before it is used.
 */
export const ItemIcon: FunctionalComponent<{ icon: Component | VNode | string | null | undefined }> = (props) => {
  const icon = props.icon
  if (icon === null || icon === undefined) {
    return null
  }
  if (typeof icon === 'string') {
    return createTextVNode(icon)
  }
  if (isVNode(icon)) {
    return cloneVNode(icon)
  }
  return h(icon)
}
ItemIcon.props = ['icon']
