import type { FunctionalComponent, VNode, VNodeChild } from 'vue'

/** Renders a vnode (or text) handed over as data, such as a widget's icon or body. */
export const NodeOut: FunctionalComponent<{ node: VNodeChild }> = props => props.node as VNode
NodeOut.props = ['node']
