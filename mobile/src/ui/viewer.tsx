import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle
} from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';
import type {
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
  WebViewMessageEvent
} from 'react-native-webview/lib/WebViewTypes';
import { colors, fonts, radii, spacing } from '../../src/theme';
import { getViewerUrl, type ViewerMode } from '../viewer';

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}

type ViewerWebViewProps = WebViewProps & React.RefAttributes<WebViewHandle>;

// react-native-webview 14 types default the component generic to undefined,
// which collapses its props to never under React 19. The runtime component is
// unchanged; cast only the declared props/ref contract.
const ViewerWebView = WebView as unknown as React.ComponentType<ViewerWebViewProps>;

export interface ViewerPartLabel {
  componentKey: string;
  name: string;
  partNumber?: string;
}

export interface ChoreoBeatInfo {
  index: number;
  total: number;
  caption: string;
  progress: number;
  finished: boolean;
}

export interface MachineModelViewerProps {
  machineId: string;
  modelUrl?: string;
  mode?: ViewerMode;
  xray?: boolean;
  exploded?: boolean;
  showPartLabels?: boolean;
  showEnvironment?: boolean;
  partLabels?: ViewerPartLabel[];
  stepNumber?: number;
  choreoPlaying?: boolean;
  choreoSpeed?: number;
  choreoReplayKey?: number;
  highlightedComponent?: string;
  autoRotate?: boolean;
  modelScale?: number;
  modelOffset?: { x: number; y: number };
  lightingPreset?: string;
  height?: number;
  fill?: boolean;
  transparent?: boolean;
  resetSignal?: number;
  style?: StyleProp<ViewStyle>;
  onSelectComponent?: (componentKey: string) => void;
  onChoreoBeat?: (info: ChoreoBeatInfo) => void;
  onReadyChange?: (ready: boolean) => void;
  testID?: string;
}

interface ViewerMessage {
  type?: string;
  message?: string;
  componentKey?: string;
  index?: number;
  total?: number;
  caption?: string;
  progress?: number;
  finished?: boolean;
}

export function MachineModelViewer({
  machineId,
  modelUrl,
  mode = '3d',
  xray = false,
  exploded = false,
  showPartLabels = false,
  showEnvironment = true,
  partLabels,
  stepNumber = 0,
  choreoPlaying = true,
  choreoSpeed = 1,
  choreoReplayKey = 0,
  highlightedComponent = '',
  autoRotate = false,
  modelScale = 1,
  modelOffset,
  lightingPreset,
  height = 320,
  fill = false,
  transparent = false,
  resetSignal = 0,
  style,
  onSelectComponent,
  onChoreoBeat,
  onReadyChange,
  testID
}: MachineModelViewerProps) {
  const webViewRef = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const viewerTarget = useMemo(() => {
    try {
      return { url: getViewerUrl(machineId, modelUrl, mode), error: null as string | null };
    } catch (err) {
      return {
        url: '',
        error: err instanceof Error ? err.message : 'Unable to build the 3D viewer URL.'
      };
    }
  }, [machineId, modelUrl, mode]);
  const viewerUrl = viewerTarget.url;
  const configError = viewerTarget.error;
  const displayError = configError || error;
  const backendOrigin = useMemo(() => {
    if (!viewerUrl) return '';
    try {
      return new URL(viewerUrl).origin;
    } catch {
      return '';
    }
  }, [viewerUrl]);

  const prevViewerUrlRef = useRef(viewerUrl);
  const onSelectRef = useRef(onSelectComponent);
  const onChoreoBeatRef = useRef(onChoreoBeat);
  const onReadyChangeRef = useRef(onReadyChange);
  useEffect(() => {
    onSelectRef.current = onSelectComponent;
    onChoreoBeatRef.current = onChoreoBeat;
    onReadyChangeRef.current = onReadyChange;
  }, [onSelectComponent, onChoreoBeat, onReadyChange]);

  useEffect(() => {
    if (prevViewerUrlRef.current === viewerUrl) return;
    prevViewerUrlRef.current = viewerUrl;
    setReady(false);
    setError(null);
    onReadyChangeRef.current?.(false);
  }, [viewerUrl]);

  const updateReady = useCallback((next: boolean) => {
    setReady(next);
    onReadyChangeRef.current?.(next);
  }, []);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let payload: ViewerMessage;
      try {
        payload = JSON.parse(event.nativeEvent.data) as ViewerMessage;
      } catch {
        return;
      }
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'ready') {
        setError(null);
        updateReady(true);
      } else if (payload.type === 'error') {
        updateReady(false);
        setError(payload.message || 'Unable to load the 3D model.');
      } else if (payload.type === 'select' && typeof payload.componentKey === 'string') {
        onSelectRef.current?.(payload.componentKey);
      } else if (payload.type === 'choreoBeat') {
        onChoreoBeatRef.current?.({
          index: typeof payload.index === 'number' ? payload.index : 0,
          total: typeof payload.total === 'number' ? payload.total : 1,
          caption: typeof payload.caption === 'string' ? payload.caption : '',
          progress: typeof payload.progress === 'number' ? payload.progress : 0,
          finished: Boolean(payload.finished)
        });
      }
    },
    [updateReady]
  );

  const handleWebError = useCallback(
    (event: WebViewErrorEvent | WebViewHttpErrorEvent) => {
      const native = event.nativeEvent;
      if ('statusCode' in native) {
        const failedUrl = String(native.url || '');
        if (/\/favicon\.ico(?:$|\?)/i.test(failedUrl)) return;
        const isMainDocument = failedUrl === viewerUrl || failedUrl.includes('/mobile-viewer');
        const isModelAsset = /\.glb(?:$|\?)/i.test(failedUrl);
        if (failedUrl && !isMainDocument && !isModelAsset) return;
      }
      const description = native.description || 'Viewer request failed.';
      const status = 'statusCode' in native ? ` (${native.statusCode})` : '';
      updateReady(false);
      setError(`Unable to load the 3D viewer: ${description}${status}`);
    },
    [updateReady, viewerUrl]
  );

  const handleShouldStartLoad = useCallback(
    (request: { url?: string }) => {
      const nextUrl = String(request?.url || '');
      if (!nextUrl || nextUrl === 'about:blank') return true;
      if (!backendOrigin) return false;
      try {
        return new URL(nextUrl).origin === backendOrigin;
      } catch {
        return false;
      }
    },
    [backendOrigin]
  );

  const statePatch = useMemo(
    () => ({
      xray: Boolean(xray),
      exploded: Boolean(exploded),
      showPartLabels: Boolean(showPartLabels),
      showEnvironment: Boolean(showEnvironment),
      ...(partLabels ? { partLabels } : {}),
      stepNumber: Number.isFinite(stepNumber) ? stepNumber : 0,
      choreoPlaying: Boolean(choreoPlaying),
      choreoSpeed,
      choreoReplayKey,
      highlightedComponent: highlightedComponent || '',
      autoRotate: Boolean(autoRotate),
      modelScale,
      modelOffset: modelOffset || { x: 0, y: 0 },
      ...(lightingPreset ? { lightingPreset } : {})
    }),
    [
      xray,
      exploded,
      showPartLabels,
      showEnvironment,
      partLabels,
      stepNumber,
      choreoPlaying,
      choreoSpeed,
      choreoReplayKey,
      highlightedComponent,
      autoRotate,
      modelScale,
      modelOffset,
      lightingPreset
    ]
  );

  useEffect(() => {
    if (!ready) return;
    const serialized = JSON.stringify(statePatch);
    webViewRef.current?.injectJavaScript(
      `window.__indusxrViewer && window.__indusxrViewer.setState(${serialized}); true;`
    );
  }, [ready, statePatch]);

  useEffect(() => {
    if (!ready || !resetSignal) return;
    webViewRef.current?.injectJavaScript(
      'window.__indusxrViewer && window.__indusxrViewer.setState({ reset: true }); true;'
    );
  }, [ready, resetSignal]);

  const retry = () => {
    setError(null);
    setReady(false);
    onReadyChangeRef.current?.(false);
    setReloadToken((current) => current + 1);
  };

  return (
    <View
      style={[
        styles.root,
        fill ? styles.rootFill : { height },
        transparent ? styles.rootTransparent : null,
        style
      ]}
      testID={testID}
    >
      {viewerUrl ? (
        <ViewerWebView
          key={`${viewerUrl}:${reloadToken}`}
          ref={webViewRef}
          source={{ uri: viewerUrl }}
          originWhitelist={backendOrigin ? [backendOrigin, 'about:blank'] : ['about:blank']}
          onShouldStartLoadWithRequest={handleShouldStartLoad}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          androidLayerType="hardware"
          style={[styles.webview, transparent ? styles.webviewTransparent : null]}
          containerStyle={transparent ? styles.containerTransparent : styles.container}
          onMessage={handleMessage}
          onError={handleWebError}
          onHttpError={handleWebError}
          testID={testID ? `${testID}-webview` : undefined}
        />
      ) : null}

      {!ready && !displayError && viewerUrl ? (
        <View
          style={[
            styles.loadingOverlay,
            transparent ? styles.darkOverlay : styles.lightOverlay
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.loadingPill,
              transparent ? styles.darkPill : styles.lightPill
            ]}
          >
            <ActivityIndicator size="small" color={transparent ? colors.white : colors.accent} />
            <Text style={[styles.loadingText, transparent ? styles.lightText : styles.darkText]}>
              Loading 3D model...
            </Text>
          </View>
        </View>
      ) : null}

      {displayError ? (
        <View style={styles.errorOverlay}>
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{displayError}</Text>
            {!configError ? (
              <Pressable
                onPress={retry}
                accessibilityRole="button"
                accessibilityLabel="Retry loading 3D model"
                style={styles.retryButton}
                testID={testID ? `${testID}-retry` : undefined}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radii.md,
    backgroundColor: '#f5f1e8'
  },
  rootFill: {
    flex: 1,
    borderRadius: 0
  },
  rootTransparent: {
    backgroundColor: 'transparent'
  },
  webview: {
    flex: 1,
    backgroundColor: '#f5f1e8'
  },
  webviewTransparent: {
    backgroundColor: 'transparent'
  },
  container: {
    backgroundColor: '#f5f1e8'
  },
  containerTransparent: {
    backgroundColor: 'transparent'
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center'
  },
  lightOverlay: {
    backgroundColor: 'rgba(245, 241, 232, 0.72)'
  },
  darkOverlay: {
    backgroundColor: 'transparent'
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill
  },
  lightPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)'
  },
  darkPill: {
    backgroundColor: 'rgba(23, 21, 18, 0.72)'
  },
  loadingText: {
    fontFamily: fonts.medium,
    fontSize: 12
  },
  darkText: {
    color: colors.inkSoft
  },
  lightText: {
    color: colors.white
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg
  },
  errorCard: {
    maxWidth: 320,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.redSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.red
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: colors.red
  },
  retryButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.red
  },
  retryText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.white
  }
});
