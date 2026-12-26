// Shared test environment helpers. Individual suites mock the native modules
// they touch (camera, secure storage, sockets) so each contract stays explicit.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  const SafeAreaView = ({ children, ...props }) =>
    React.createElement(View, props, children);
  return {
    SafeAreaView,
    SafeAreaProvider: ({ children }) => React.createElement(React.Fragment, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 })
  };
});

// Decorative vector primitives are replaced with plain Views so component
// tests can focus on copy, accessibility state, and actions.
jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    { __esModule: true },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return function MockIcon(props) {
          return React.createElement(View, { ...props, testID: `icon-${String(prop)}` });
        };
      }
    }
  );
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Svg = ({ children, ...props }) => React.createElement(View, props, children);
  const Polyline = (props) => React.createElement(View, props);
  return { __esModule: true, default: Svg, Svg, Polyline };
});
