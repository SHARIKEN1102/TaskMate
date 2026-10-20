import { forwardRef, useImperativeHandle, useRef } from "react";
import { WebView } from "react-native-webview";

export type MapHandle = {
  updatePro: (lat: number, lng: number) => void;
};

type Props = {
  html: string;
  onMessage?: (data: string) => void;
};

// Phone version: shows the map page inside a WebView
const LeafletMap = forwardRef<MapHandle, Props>(function LeafletMap({ html, onMessage }, ref) {
  const web = useRef<WebView>(null);

  useImperativeHandle(ref, () => ({
    updatePro: (lat: number, lng: number) => {
      web.current?.injectJavaScript(`updatePro(${lat}, ${lng}); true;`);
    },
  }));

  return (
    <WebView
      ref={web}
      style={{ flex: 1 }}
      originWhitelist={["*"]}
      source={{ html, baseUrl: "https://localhost/" }}
      javaScriptEnabled
      onMessage={(e) => onMessage?.(e.nativeEvent.data)}
    />
  );
});

export default LeafletMap;
