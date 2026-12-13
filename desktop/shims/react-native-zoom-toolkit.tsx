/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

/**
 * react-native-zoom-toolkit replacement for desktop.
 *
 * The Android library gives the photo viewer pinch/double-tap zoom, pan when
 * zoomed, swipe between photos and a tap to toggle the chrome. The same gestures
 * are rebuilt here on Gesture Handler + RN Animated, with mouse and keyboard
 * support added for Windows (drag to change photo, wheel to zoom, arrow keys).
 */

/** Exact copy of the library's helper (kept identical so images fit the same). */
export function fitContainer(
  aspectRatio: number,
  container: { width: number; height: number },
): { width: number; height: number } {
  let width = container.width;
  let height = container.width / aspectRatio;
  if (height > container.height) {
    width = container.height * aspectRatio;
    height = container.height;
  }
  return { width, height };
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export interface GalleryProps<T> {
  data: T[];
  initialIndex?: number;
  keyExtractor: (item: T, index: number) => string;
  renderItem: (item: T) => React.ReactElement;
  maxScale?: number;
  gap?: number;
  onIndexChange?: (index: number) => void;
  onTap?: () => void;
}

export function Gallery<T>({
  data,
  initialIndex = 0,
  keyExtractor,
  renderItem,
  maxScale = 5,
  onIndexChange,
  onTap,
}: GalleryProps<T>) {
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const pinchStart = useRef(1);
  const indexRef = useRef(index);
  const pageX = useRef(new Animated.Value(-initialIndex * width)).current;
  const stageRef = useRef<any>(null);

  indexRef.current = index;
  zoomRef.current = zoom;
  panRef.current = pan;

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const goTo = useCallback(
    (next: number, animated = true) => {
      const target = clamp(next, 0, data.length - 1);
      setIndex(target);
      indexRef.current = target;
      onIndexChange?.(target);
      resetZoom();
      if (animated) {
        Animated.spring(pageX, {
          toValue: -target * width,
          useNativeDriver: false,
          friction: 11,
          tension: 90,
        }).start();
      } else {
        pageX.setValue(-target * width);
      }
    },
    [data.length, onIndexChange, pageX, resetZoom, width],
  );

  // Keep the strip aligned when the window is resized.
  useEffect(() => {
    pageX.setValue(-indexRef.current * width);
  }, [pageX, width]);

  // Wheel zoom (desktop) — RN has no wheel event, so the host DOM node is used.
  useEffect(() => {
    const node = stageRef.current as unknown as HTMLElement | null;
    if (!node || typeof node.addEventListener !== 'function') return;
    const onWheel = (event: WheelEvent) => {
      if (data.length === 0) return;
      event.preventDefault();
      const next = clamp(zoomRef.current * Math.exp(-event.deltaY * 0.002), 1, maxScale);
      setZoom(next);
      if (next === 1) setPan({ x: 0, y: 0 });
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [data.length, maxScale]);

  // Arrow keys move between photos (desktop).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (zoomRef.current > 1) return;
      if (event.key === 'ArrowRight') goTo(indexRef.current + 1);
      else if (event.key === 'ArrowLeft') goTo(indexRef.current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .onUpdate((event) => {
          if (zoomRef.current > 1) {
            const maxX = (width * (zoomRef.current - 1)) / 2;
            const maxY = (height * (zoomRef.current - 1)) / 2;
            setPan({
              x: clamp(panRef.current.x + event.changeX, -maxX, maxX),
              y: clamp(panRef.current.y + event.changeY, -maxY, maxY),
            });
            return;
          }
          pageX.setValue(-indexRef.current * width + event.translationX);
        })
        .onEnd((event) => {
          if (zoomRef.current > 1) return;
          const moved = -event.translationX / width;
          let target = indexRef.current;
          if (Math.abs(moved) > 0.2 || (Math.abs(event.velocityX) > 500 && Math.abs(moved) > 0.03)) {
            target = indexRef.current + (moved > 0 ? 1 : -1);
          }
          goTo(target, true);
        }),
    [goTo, height, pageX, width],
  );

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .runOnJS(true)
        .onStart(() => {
          pinchStart.current = zoomRef.current;
        })
        .onUpdate((event) => {
          setZoom(clamp(pinchStart.current * event.scale, 1, maxScale));
        })
        .onEnd(() => {
          if (zoomRef.current <= 1.01) {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }
        }),
    [maxScale],
  );

  const doubleTap = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .runOnJS(true)
        .onEnd(() => {
          setZoom((current) => {
            if (current > 1) {
              setPan({ x: 0, y: 0 });
              return 1;
            }
            return 2.5;
          });
        }),
    [],
  );

  const singleTap = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(1)
        .runOnJS(true)
        .onEnd(() => {
          onTap?.();
        }),
    [onTap],
  );

  const gesture = useMemo(
    () => Gesture.Simultaneous(panGesture, pinchGesture, Gesture.Exclusive(doubleTap, singleTap)),
    [doubleTap, panGesture, pinchGesture, singleTap],
  );

  const itemStyle =
    zoom !== 1 || pan.x !== 0 || pan.y !== 0
      ? { transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: zoom }] }
      : undefined;

  return (
    <GestureDetector gesture={gesture}>
      <View ref={stageRef} style={styles.stage}>
        <Animated.View
          style={{
            flexDirection: 'row',
            width: width * Math.max(data.length, 1),
            height,
            transform: [{ translateX: pageX }],
          }}
        >
          {data.map((item, itemIndex) => (
            <View key={keyExtractor(item, itemIndex)} style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
              {Math.abs(itemIndex - index) <= 1 ? (
                <Animated.View style={itemStyle}>{renderItem(item)}</Animated.View>
              ) : null}
            </View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, overflow: 'hidden', direction: 'ltr' },
});

export const Zoomable = Gallery;
export default { Gallery, fitContainer, Zoomable };
