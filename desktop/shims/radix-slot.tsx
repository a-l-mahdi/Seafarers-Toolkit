/* eslint-disable @typescript-eslint/no-explicit-any */
import { createElement, forwardRef, Children, cloneElement, isValidElement } from 'react';
import { StyleSheet } from 'react-native';

/**
 * Radix's Slot, adapted for React Native Web.
 *
 * Radix merges `style` with `{ ...slotStyle, ...childStyle }`. In React Native a
 * style is often an ARRAY, and spreading it produces numeric keys (`{0: ..., 1: ...}`)
 * which react-native-web then tries to write to CSSStyleDeclaration and crashes.
 * This drop-in replacement merges with `StyleSheet.flatten`, so expo-router's
 * `<Link asChild><Pressable style={[...]}>` works exactly like on Android.
 */

const RADIX_SLOTTABLE = Symbol.for('radix.slottable');

function composeRefs(...refs: any[]) {
  return (node: any) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(node);
      else if (ref && typeof ref === 'object') ref.current = node;
    }
  };
}

function mergeProps(slotProps: any, childProps: any) {
  const override: any = { ...childProps };
  for (const propName of Object.keys(childProps)) {
    const slotValue = slotProps[propName];
    const childValue = childProps[propName];
    if (/^on[A-Z]/.test(propName)) {
      if (slotValue && childValue) {
        override[propName] = (...args: any[]) => {
          const result = childValue(...args);
          slotValue(...args);
          return result;
        };
      } else if (slotValue) {
        override[propName] = slotValue;
      }
    } else if (propName === 'style') {
      const flattened = StyleSheet.flatten([slotValue, childValue]);
      if (flattened) override[propName] = flattened;
      else delete override[propName];
    } else if (propName === 'className') {
      override[propName] = [slotValue, childValue].filter(Boolean).join(' ');
    }
  }
  return { ...slotProps, ...override };
}

function isSlottable(node: any): boolean {
  return isValidElement(node) && typeof node.type === 'function' && (node.type as any).__radixId === RADIX_SLOTTABLE;
}

function getChild(children: any) {
  let target: any = null;
  let hasSlottable = false;
  Children.forEach(children, (child) => {
    if (isSlottable(child)) {
      hasSlottable = true;
      const inner = (child as any).props?.child ?? (child as any).props?.children;
      if (isValidElement(inner)) target = inner;
    } else if (!target && isValidElement(child)) {
      target = child;
    }
  });
  return { target, hasSlottable };
}

export const Slot = forwardRef(function Slot(props: any, forwardedRef: any) {
  const { children, ...slotProps } = props;
  const { target, hasSlottable } = getChild(children);
  if (!target) {
    if (children !== null && children !== undefined) {
      throw new Error(
        hasSlottable
          ? 'Slot failed to slot onto its Slottable. Expected a single element child.'
          : 'Slot failed to slot onto its children. Expected a single React element child.',
      );
    }
    return children;
  }
  const merged = mergeProps(slotProps, target.props ?? {});
  const childRef = (target as any).props?.ref ?? (target as any).ref;
  merged.ref = forwardedRef ? composeRefs(forwardedRef, childRef) : childRef;
  return cloneElement(target, merged);
}) as any;

export const Root = Slot;

export function createSlot(_ownerName: string) {
  return Slot;
}

const Slottable = (props: any) => {
  if ('child' in props) return typeof props.children === 'function' ? props.children(props.child) : props.children;
  return props.children;
};
(Slottable as any).__radixId = RADIX_SLOTTABLE;
(Slottable as any).displayName = 'Slottable';
export { Slottable };

export function createSlottable(_ownerName: string) {
  return Slottable;
}

export default Slot;
export { createElement };
