import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { View } from "react-native";

export type MapHandle = {
  updatePro: (lat: number, lng: number) => void;
};

type Props = {
  html: string;
  onMessage?: (data: string) => void;
};

// Browser version: shows the same map page inside an iframe
const LeafletMap = forwardRef<MapHandle, Props>(function LeafletMap({ html, onMessage }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);

  useImperativeHandle(ref, () => ({
    updatePro: (lat: number, lng: number) => {
      frame.current?.contentWindow?.postMessage({ fn: "updatePro", lat, lng }, "*");
    },
  }));

  useEffect(() => {
    function handler(e: MessageEvent) {
      if (e.source === frame.current?.contentWindow && typeof e.data === "string") {
        onMessage?.(e.data);
      }
    }
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [onMessage]);

  return (
    <View style={{ flex: 1 }}>
      <iframe
        ref={frame}
        srcDoc={html}
        title="map"
        style={{ border: 0, width: "100%", height: "100%" }}
      />
    </View>
  );
});

export default LeafletMap;
